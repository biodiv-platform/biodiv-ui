/** West, south, east, north in degrees */
export type BBox = [number, number, number, number];

/** Polygons ([outer ring, ...holes], each ring [[lon, lat], ...]) in any GeoJSON geometry */
const getPolygons = (geometry): number[][][][] => {
  switch (geometry?.type) {
    case "Polygon":
      return [geometry.coordinates];
    case "MultiPolygon":
      return geometry.coordinates;
    case "GeometryCollection":
      return geometry.geometries.flatMap(getPolygons);
    case "Feature":
      return getPolygons(geometry.geometry);
    case "FeatureCollection":
      return geometry.features.flatMap(getPolygons);
    default:
      return [];
  }
};

/** Polygons of the area that enclose something, without the rings that do not */
const getAreaPolygons = (area) =>
  getPolygons(area)
    .map((polygon) => polygon.filter((ring) => ring.length > 3))
    .filter((polygon) => polygon.length);

/** @returns the bounding box of the area's polygons, or undefined when it has none */
export const getAreaBBox = (area): BBox | undefined => {
  const polygons = getAreaPolygons(area);
  if (!polygons.length) return undefined;

  let [west, south, east, north] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [outer] of polygons) {
    for (const [x, y] of outer) {
      west = Math.min(west, x);
      east = Math.max(east, x);
      south = Math.min(south, y);
      north = Math.max(north, y);
    }
  }
  return [west, south, east, north];
};

/** Encoded polylines keep 5 decimals, about 1 m */
const POLYLINE_FACTOR = 1e5;

/** A whole number as encoded-polyline characters: 5 bits each, low bits first */
const encodeNumber = (value: number) => {
  let rest = value < 0 ? ~(value * 2) : value * 2;
  let chars = "";
  while (rest >= 0x20) {
    chars += String.fromCharCode((0x20 | (rest & 0x1f)) + 63);
    rest = Math.floor(rest / 32);
  }
  return chars + String.fromCharCode(rest + 63);
};

/**
 * A ring ([[lon, lat], ...]) as an encoded polyline (Google's algorithm, latitude first): each
 * point is the change from the one before, so most points take a few characters
 */
const encodeRing = (ring: number[][]) => {
  let latitude = 0;
  let longitude = 0;
  return ring
    .map(([lon, lat]) => {
      const nextLatitude = Math.round(lat * POLYLINE_FACTOR);
      const nextLongitude = Math.round(lon * POLYLINE_FACTOR);
      const chars = encodeNumber(nextLatitude - latitude) + encodeNumber(nextLongitude - longitude);
      latitude = nextLatitude;
      longitude = nextLongitude;
      return chars;
    })
    .join("");
};

/**
 * The area's polygons as encoded polylines, for sending to the GBIF service: about a tenth of
 * the GeoJSON's size (a 57,000-point state boundary is 2.1 MB of GeoJSON, 180 KB encoded)
 *
 * @returns an array of polygons, each its rings (outer first), or undefined when it has none
 */
export const encodeArea = (area): string[][] | undefined => {
  const polygons = getAreaPolygons(area);
  return polygons.length ? polygons.map((polygon) => polygon.map(encodeRing)) : undefined;
};

/** The whole Web Mercator world, as far north and south as the map goes */
const WORLD_RING = [
  [-180, -85.06],
  [180, -85.06],
  [180, 85.06],
  [-180, 85.06],
  [-180, -85.06]
];

/**
 * The area's negative: the whole world with the area's polygons cut out, drawn over a map to
 * dim everything outside the area. A hole in the area (a lake, an enclave) is outside it, so
 * it is masked again
 *
 * @returns a GeoJSON MultiPolygon, or undefined when the area has no polygons
 */
export const getAreaMask = (area) => {
  const polygons = getAreaPolygons(area);
  if (!polygons.length) return undefined;

  return {
    type: "MultiPolygon",
    coordinates: [
      [WORLD_RING, ...polygons.map(([outer]) => outer)],
      ...polygons.flatMap(([, ...holes]) => holes.map((hole) => [hole]))
    ]
  };
};

/** MapLibre's tile size, the pixels the whole world spans at zoom 0 */
const TILE_SIZE = 512;

const toMercatorY = (latitude: number) =>
  Math.log(Math.tan(Math.PI / 4 + (latitude * Math.PI) / 360));
const fromMercatorY = (y: number) => ((2 * Math.atan(Math.exp(y)) - Math.PI / 2) * 180) / Math.PI;

/**
 * Map view that fits a bounding box into a map of the given size, with some room around it
 *
 * @param maxZoom closest zoom, so a small area (a lake, a campus) still shows its surroundings
 */
export const fitViewState = (
  [west, south, east, north]: BBox,
  width: number,
  height: number,
  maxZoom = 13
) => {
  const top = toMercatorY(north);
  const bottom = toMercatorY(south);
  const lonZoom = Math.log2((width * 360) / (TILE_SIZE * Math.max(east - west, 1e-6)));
  const latZoom = Math.log2((height * 2 * Math.PI) / (TILE_SIZE * Math.max(top - bottom, 1e-6)));
  // a third of a zoom level out leaves a margin around the area
  const zoom = Math.min(lonZoom, latZoom, maxZoom) - 0.35;

  return {
    longitude: (west + east) / 2,
    latitude: fromMercatorY((top + bottom) / 2),
    zoom,
    bearing: 0,
    pitch: 0
  };
};
