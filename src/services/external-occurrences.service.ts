import { ENDPOINT } from "@static/constants";
import { plainHttp } from "@utils/http";

/**
 * GBIF occurrences matched to an IBP taxon, counted per geohash cell inside the map bounds
 *
 * @returns {geohash: count} for a naksha grid layer
 */
export const axGetGBIFTaxonGrid = async (
  taxonId,
  { top, left, bottom, right, geoAggegationPrecision }
) => {
  try {
    const { data } = await plainHttp.get(
      `${ENDPOINT.EXTERNAL_OCCURRENCES}/v1/gbif/taxon/${taxonId}/grid`,
      { params: { top, left, bottom, right, precision: geoAggegationPrecision } }
    );
    return { success: true, data };
  } catch (e) {
    console.error(e);
    return { success: false, data: {} };
  }
};

/**
 * All GBIF occurrences, counted per geohash cell inside the map bounds
 *
 * @returns {geohash: count} for a naksha grid layer
 */
export const axGetGBIFGrid = async ({ top, left, bottom, right, geoAggegationPrecision }) => {
  try {
    const { data } = await plainHttp.get(`${ENDPOINT.EXTERNAL_OCCURRENCES}/v1/gbif/grid`, {
      params: { top, left, bottom, right, precision: geoAggegationPrecision }
    });
    return { success: true, data };
  } catch (e) {
    console.error(e);
    return { success: false, data: {} };
  }
};

/** A taxon named by GBIF's classification columns, e.g. {rank: "family", name: "Hesperiidae"} */
export interface GBIFTaxon {
  /** kingdom, phylum, class, order, family, genus or species */
  rank: string;
  name: string;
  /** also has to match; for genus and species names used in more than one kingdom */
  kingdom?: string;
}

/** Which GBIF occurrences to count; all the given parts have to match */
/** Days an occurrence's event date can fall in (yyyy-MM-dd, both included); a missing end is open */
export interface GBIFDateRange {
  from?: string;
  to?: string;
}

export interface GBIFGridFilter {
  /** IBP taxon the occurrences are matched to */
  taxonId?: number;
  /** taxa by GBIF's own classification, any of which matches */
  taxa?: GBIFTaxon[];
  /** any GeoJSON; a record on the boundary is in it */
  area?: object;
  /** the occurrences outside `area` instead of inside */
  outsideArea?: boolean;
  /** date ranges, any of which matches; occurrences without a full date never do */
  dates?: GBIFDateRange[];
}

/**
 * GBIF occurrences that match a filter, counted per geohash cell inside the map bounds
 *
 * @returns {geohash: count} for a naksha grid layer
 */
export const axGetGBIFFilteredGrid = async (
  filter: GBIFGridFilter,
  { top, left, bottom, right, geoAggegationPrecision }
) => {
  try {
    const { data } = await plainHttp.post(`${ENDPOINT.EXTERNAL_OCCURRENCES}/v1/gbif/grid`, filter, {
      params: { top, left, bottom, right, precision: geoAggegationPrecision }
    });
    return { success: true, data };
  } catch (e) {
    console.error(e);
    return { success: false, data: {} };
  }
};

/**
 * GBIF occurrences matched to an IBP taxon, counted per year and month (records with both)
 *
 * @returns {minYear, maxYear, counts: [{year, month (1-12), count}]}; all years when none given
 */
export const axGetGBIFTaxonMonthYear = async (taxonId, params: { minYear?; maxYear? } = {}) => {
  try {
    const { data } = await plainHttp.get(
      `${ENDPOINT.EXTERNAL_OCCURRENCES}/v1/gbif/taxon/${taxonId}/month-year`,
      { params }
    );
    return { success: true, data };
  } catch (e) {
    console.error(e);
    return { success: false, data: { counts: [] } };
  }
};

/**
 * GBIF occurrences matched to an IBP taxon inside an area (a user group's), counted per year and
 * month (records with both)
 *
 * @param encodedArea the area's polygons as encoded polylines (see encodeArea)
 * @returns the same as axGetGBIFTaxonMonthYear, with the earliest and latest year inside the area
 */
export const axGetGBIFTaxonAreaMonthYear = async (
  taxonId,
  encodedArea: string[][],
  params: { minYear?; maxYear? } = {}
) => {
  try {
    const { data } = await plainHttp.post(
      `${ENDPOINT.EXTERNAL_OCCURRENCES}/v1/gbif/taxon/${taxonId}/month-year`,
      { encodedArea },
      { params }
    );
    return { success: true, data };
  } catch (e) {
    console.error(e);
    return { success: false, data: { counts: [] } };
  }
};
