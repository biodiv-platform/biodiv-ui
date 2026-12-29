import { encodeArea } from "@components/pages/common/occurrence-map/area";
import {
  axGetGBIFTaxonAreaMonthYear,
  axGetGBIFTaxonMonthYear
} from "@services/external-occurrences.service";
import { useEffect, useState } from "react";

export interface GBIFMonthYearCount {
  year: number;
  /** 1 to 12 */
  month: number;
  count: number;
}

interface GBIFMonthYearResult {
  /** taxon and area the counts belong to */
  taxonId?: string | number;
  area?: object;
  /** earliest and latest year with records, undefined when the taxon has none */
  minYear?: number;
  maxYear?: number;
  counts: GBIFMonthYearCount[];
}

/**
 * GBIF record counts per year and month for an IBP taxon, all years in one request
 *
 * @param taxonId IBP taxon; nothing is fetched when undefined
 * @param area GeoJSON (a user group's area): only the records inside it are counted
 */
export default function useGBIFMonthYear(taxonId?: string | number, area?: object) {
  const [result, setResult] = useState<GBIFMonthYearResult>({ counts: [] });

  useEffect(() => {
    if (!taxonId) return;

    let cancelled = false;
    // sent as encoded polylines, a tenth of the GeoJSON's size
    const encodedArea = area && encodeArea(area);
    const request = encodedArea
      ? axGetGBIFTaxonAreaMonthYear(taxonId, encodedArea)
      : axGetGBIFTaxonMonthYear(taxonId);
    request.then(({ data }) => {
      if (cancelled) return;
      setResult({
        taxonId,
        area,
        minYear: data?.minYear ?? undefined,
        maxYear: data?.maxYear ?? undefined,
        counts: data?.counts || []
      });
    });

    return () => {
      cancelled = true;
    };
  }, [taxonId, area]);

  // loading until the counts for this taxon and area have arrived
  const isLoading = !!taxonId && (result.taxonId !== taxonId || result.area !== area);

  return { ...result, isLoading };
}
