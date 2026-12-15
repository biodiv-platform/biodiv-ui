import {
  axGetGBIFFilteredGrid,
  axGetGBIFGrid,
  axGetGBIFTaxonGrid,
  GBIFGridFilter
} from "@services/external-occurrences.service";
import { useMemo, useState } from "react";

import OccurrenceCellSummary from "./cell-summary";
import {
  DENSITY_BREAKS,
  DENSITY_CELL_OUTLINE,
  DENSITY_PALETTE,
  getOccurrenceLayerId,
  OCCURRENCE_SOURCES,
  OccurrenceSource,
  OUTSIDE_AREA_LAYER_ID,
  OUTSIDE_AREA_PALETTE
} from "./constants";

interface OccurrenceGridOptions {
  /** without a taxonId, only the GBIF records that match it (a user group's rules) */
  gbifFilter?: GBIFGridFilter;
  /**
   * a user group's area: the GBIF records inside it are shown as usual, the ones outside it in
   * a grey layer underneath
   */
  greyOutsideArea?: object;
}

const OUTSIDE_AREA_NOTE = "Outside the group's area";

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
 * @param options GBIF records of a user group: see OccurrenceGridOptions
 */
export default function useOccurrenceGrid(
  taxonId,
  fetchIbpGridData,
  { gbifFilter, greyOutsideArea }: OccurrenceGridOptions = {}
) {
  const [source, setSource] = useState<OccurrenceSource>("all");
  const [totals, setTotals] = useState<Partial<Record<OccurrenceSource, OccurrenceTotals>>>({});

  // naksha keeps the layers it was first given, so they are built once per taxon and group
  const layers = useMemo(() => {
    const insideFilter: GBIFGridFilter | undefined = greyOutsideArea
      ? { ...(taxonId && { taxonId: Number(taxonId) }), area: greyOutsideArea }
      : gbifFilter;

    const fetchGBIFGridData = async (geoProps) => {
      const { data } = insideFilter
        ? await axGetGBIFFilteredGrid(insideFilter, geoProps)
        : taxonId
        ? await axGetGBIFTaxonGrid(taxonId, geoProps)
        : await axGetGBIFGrid(geoProps);
      return data;
    };

    const getFetcher = (layerSource: OccurrenceSource) => async (geoProps) => {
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

    const sourceLayers = OCCURRENCE_SOURCES.map(({ value, label }) => ({
      id: getOccurrenceLayerId(value),
      title: `${label} Occurrences`,
      source: {
        type: "grid",
        fetcher: getFetcher(value),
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
    if (!insideFilter || !greyOutsideArea) return sourceLayers;

    // GBIF records outside the group's area, in grey; a cell on the boundary can have records
    // on both sides, so it is in both layers
    const outsideAreaLayer = {
      id: OUTSIDE_AREA_LAYER_ID,
      title: "GBIF Occurrences outside the group's area",
      source: {
        type: "grid",
        fetcher: async (geoProps) => {
          const { data } = await axGetGBIFFilteredGrid(
            { ...insideFilter, outsideArea: true },
            geoProps
          );
          return toCells({ gbif: data || {} });
        },
        colors: OUTSIDE_AREA_PALETTE,
        breaks: DENSITY_BREAKS,
        outlineColor: DENSITY_CELL_OUTLINE,
        opacity: 0.75
      },
      onHover: ({ feature }) => (
        <OccurrenceCellSummary properties={feature?.properties} note={OUTSIDE_AREA_NOTE} />
      ),
      onClick: ({ feature }) => (
        <OccurrenceCellSummary properties={feature?.properties} note={OUTSIDE_AREA_NOTE} />
      ),
      data: LAYER_DATA
    };
    return [...sourceLayers, outsideAreaLayer];
  }, [taxonId, gbifFilter, greyOutsideArea]);

  // naksha draws the first selected layer on top, so the grey layer goes under the source's
  const withOutsideArea = !!greyOutsideArea && source !== "ibp";
  return {
    source,
    setSource,
    totals: totals[source],
    layers,
    selectedLayers: withOutsideArea
      ? [getOccurrenceLayerId(source), OUTSIDE_AREA_LAYER_ID]
      : [getOccurrenceLayerId(source)],
    /** whether the map shows GBIF records outside the group's area in grey */
    withOutsideArea
  };
}
