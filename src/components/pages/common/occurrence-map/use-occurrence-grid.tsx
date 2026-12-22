import {
  axGetGBIFFilteredGrid,
  axGetGBIFGrid,
  axGetGBIFTaxonGrid,
  GBIFGridFilter
} from "@services/external-occurrences.service";
import { useMemo, useState } from "react";

import { getAreaMask } from "./area";
import OccurrenceCellSummary from "./cell-summary";
import {
  DENSITY_BREAKS,
  DENSITY_CELL_OUTLINE,
  DENSITY_PALETTE,
  getOccurrenceLayerId,
  GROUP_AREA_COLOR,
  GROUP_AREA_LINE_LAYER_ID,
  GROUP_AREA_LINE_WIDTH,
  GROUP_AREA_MASK_LAYER_ID,
  OCCURRENCE_SOURCES,
  OccurrenceSource,
  OUTSIDE_AREA_COLOR,
  OUTSIDE_AREA_OPACITY
} from "./constants";

interface OccurrenceGridOptions {
  /** without a taxonId, only the GBIF records that match it (a user group's taxonomic rules) */
  gbifFilter?: GBIFGridFilter;
  /** a user group's area (GeoJSON): outlined over the grid, which is dimmed outside it */
  area?: object;
  /** false: IBP observations only, without the GBIF and combined layers. Default true */
  withGbif?: boolean;
}

/**
 * naksha layers that draw an area's border and dim everything outside it: naksha passes
 * `source` to a MapLibre source and draws the style in `data.styles`, so a GeoJSON source with
 * its own style needs no naksha service
 */
const getAreaLayers = (area: object) => {
  const mask = getAreaMask(area);
  if (!mask) return [];

  return [
    {
      id: GROUP_AREA_LINE_LAYER_ID,
      data: area,
      style: {
        type: "line",
        paint: { "line-color": GROUP_AREA_COLOR, "line-width": GROUP_AREA_LINE_WIDTH }
      }
    },
    {
      id: GROUP_AREA_MASK_LAYER_ID,
      data: mask,
      style: {
        type: "fill",
        paint: { "fill-color": OUTSIDE_AREA_COLOR, "fill-opacity": OUTSIDE_AREA_OPACITY }
      }
    }
  ].map(({ id, data, style }) => ({
    id,
    title: "Group area",
    // drawn over the grid, so hover and click pass through to it
    interactive: false,
    source: { type: "geojson", data },
    data: { styleIndex: 0, styles: [{ colors: { id, ...style } }] }
  }));
};

const LAYER_DATA = {
  index: "extended_observation",
  type: "extended_records",
  geoField: "location",
  summaryColumn: ["count"],
  propertyMap: { count: "Count" }
};

type GeohashCounts = Record<string, number>;

/** Grid cell: total `count` plus the count from each source that was fetched */
type OccurrenceCell = { count: number; ibp?: number; gbif?: number };

export type OccurrenceTotals = OccurrenceCell;

/** Combines per-source {geohash: count} into {geohash: {count, ibp?, gbif?}} */
const toCells = (counts: Partial<Record<"ibp" | "gbif", GeohashCounts>>) => {
  const present = Object.keys(counts).filter((name) => counts[name]);
  const cells: Record<string, OccurrenceCell> = {};

  for (const name of present) {
    for (const [geohash, count] of Object.entries(counts[name] as GeohashCounts)) {
      cells[geohash] ??= {
        count: 0,
        ...Object.fromEntries(present.map((source) => [source, 0]))
      };
      cells[geohash].count += count;
      cells[geohash][name] += count;
    }
  }
  return cells;
};

const sumCells = (cells: Record<string, OccurrenceCell>, present: string[]) =>
  Object.values(cells).reduce<OccurrenceTotals>(
    (total, cell) => {
      total.count += cell.count;
      for (const source of present) total[source] += cell[source];
      return total;
    },
    { count: 0, ...Object.fromEntries(present.map((source) => [source, 0])) }
  );

/**
 * naksha grid layers for IBP observations and GBIF occurrences, one per source, plus the
 * selected source and the record totals of the last fetched view
 *
 * @param taxonId IBP taxon whose records are shown; all records when undefined
 * @param fetchIbpGridData fetcher for the IBP observation grid ({geohash: count})
 * @param options GBIF records of a user group, or none: see OccurrenceGridOptions
 */
export default function useOccurrenceGrid(
  taxonId,
  fetchIbpGridData,
  { gbifFilter, area, withGbif = true }: OccurrenceGridOptions = {}
) {
  const [pickedSource, setSource] = useState<OccurrenceSource>("all");
  const source = withGbif ? pickedSource : "ibp";
  const sources = useMemo(
    () =>
      withGbif ? OCCURRENCE_SOURCES : OCCURRENCE_SOURCES.filter(({ value }) => value === "ibp"),
    [withGbif]
  );
  const [totals, setTotals] = useState<Partial<Record<OccurrenceSource, OccurrenceTotals>>>({});

  // naksha keeps the layers it was first given, so they are built once per taxon and group
  const layers = useMemo(() => {
    const fetchGBIFGridData = async (geoProps) => {
      const { data } = gbifFilter
        ? await axGetGBIFFilteredGrid(gbifFilter, geoProps)
        : taxonId
        ? await axGetGBIFTaxonGrid(taxonId, geoProps)
        : await axGetGBIFGrid(geoProps);
      return data;
    };

    const fetchCells = async (layerSource: OccurrenceSource, geoProps) => {
      const [ibp, gbif] = await Promise.all([
        layerSource !== "gbif" ? fetchIbpGridData(geoProps) : undefined,
        layerSource !== "ibp" ? fetchGBIFGridData(geoProps) : undefined
      ]);
      const counts = {
        ...(layerSource !== "gbif" && { ibp: ibp || {} }),
        ...(layerSource !== "ibp" && { gbif: gbif || {} })
      };
      const cells = toCells(counts);
      setTotals((all) => ({ ...all, [layerSource]: sumCells(cells, Object.keys(counts)) }));
      return cells;
    };

    const sourceLayers = sources.map(({ value, label }) => ({
      id: getOccurrenceLayerId(value),
      title: `${label} Occurrences`,
      source: {
        type: "grid",
        fetcher: (geoProps) => fetchCells(value, geoProps),
        colors: DENSITY_PALETTE,
        breaks: DENSITY_BREAKS,
        outlineColor: DENSITY_CELL_OUTLINE,
        opacity: 0.85
      },
      onHover: ({ feature }) => <OccurrenceCellSummary properties={feature?.properties} />,
      onClick: ({ feature, bbox }) => (
        <OccurrenceCellSummary properties={feature?.properties} bbox={bbox} taxonId={taxonId} />
      ),
      data: LAYER_DATA
    }));
    return area ? [...sourceLayers, ...getAreaLayers(area)] : sourceLayers;
  }, [taxonId, gbifFilter, area, sources]);

  // naksha draws the first selected layer on top, so the border and the mask go over the grid;
  // they are not interactive, so the grid still has the popups
  const withArea = layers.some((layer) => layer.id === GROUP_AREA_LINE_LAYER_ID);
  return {
    source,
    setSource,
    /** the sources there are layers for, to pick from */
    sources,
    totals: totals[source],
    layers,
    selectedLayers: withArea
      ? [GROUP_AREA_LINE_LAYER_ID, GROUP_AREA_MASK_LAYER_ID, getOccurrenceLayerId(source)]
      : [getOccurrenceLayerId(source)],
    /** whether the map draws a user group's area and dims everything outside it */
    withArea
  };
}
