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

/**
 * GBIF occurrences in any of the taxa (matched on GBIF's own classification), counted per
 * geohash cell inside the map bounds
 *
 * @returns {geohash: count} for a naksha grid layer
 */
export const axGetGBIFClassificationGrid = async (
  taxa: GBIFTaxon[],
  { top, left, bottom, right, geoAggegationPrecision }
) => {
  try {
    const { data } = await plainHttp.post(`${ENDPOINT.EXTERNAL_OCCURRENCES}/v1/gbif/grid`, taxa, {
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
