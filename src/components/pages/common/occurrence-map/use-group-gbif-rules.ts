import { GBIFTaxon } from "@services/external-occurrences.service";
import { axGetTaxonDetails, axGetTaxonTree } from "@services/taxonomy.service";
import { axGetUserGroupRules } from "@services/usergroup.service";
import { useEffect, useState } from "react";
import wkt from "wkt";

/** IBP ranks that have a GBIF classification column of the same name */
const GBIF_RANKS = ["kingdom", "phylum", "class", "order", "family", "genus", "species"];

/** Ranks whose names can repeat across kingdoms (e.g. the genus Oenanthe), so the kingdom is sent too */
const KINGDOM_RANKS = ["genus", "species"];

/** A user group's rules, for GBIF records */
export interface GroupGBIFRules {
  /** the group's area: its enabled spatial rules as one GeoJSON, drawn on its maps; undefined when it has none */
  area?: object;
  /**
   * GBIF records the group's homepage map shows: those in its taxonomic rules (taxa), or all of
   * them when it has only a spatial rule, whose area is drawn on the map rather than filtering
   * the records. null when GBIF records can't follow its rules: a group with a user, date or
   * trait rule, a taxonomic rule at a rank GBIF has no column for (e.g. subfamily) or no rule at
   * all keeps its IBP-only map rather than showing GBIF records it doesn't take
   */
  homepage: { taxa?: GBIFTaxon[] } | null;
}

/** A taxonomic rule's taxon in GBIF's classification, or null when GBIF has no column for its rank */
const toGBIFTaxon = async (taxonomyId): Promise<GBIFTaxon | null> => {
  const { success, data } = await axGetTaxonDetails(taxonomyId);
  const rank = data?.taxonomyDefinition?.rank?.toLowerCase();
  // canonicalForm is the name without author, as in GBIF's columns
  const name = data?.taxonomyDefinition?.canonicalForm;
  if (!success || !name || !GBIF_RANKS.includes(rank)) return null;
  if (!KINGDOM_RANKS.includes(rank)) return { rank, name };

  const { data: breadcrumbs } = await axGetTaxonTree(taxonomyId);
  const kingdom = breadcrumbs?.find((crumb) => crumb.rankName?.toLowerCase() === "kingdom")?.name;
  return kingdom ? { rank, name, kingdom } : { rank, name };
};

/** The enabled spatial rules' WKT as one GeoJSON geometry collection, or undefined when none parses */
const toArea = (spatialRules: { spatialData?: string; isEnabled?: boolean }[] = []) => {
  const geometries = spatialRules
    .filter((rule) => rule.isEnabled !== false && rule.spatialData)
    .map((rule) => wkt.parse(rule.spatialData))
    .filter(Boolean);
  return geometries.length ? { type: "GeometryCollection", geometries } : undefined;
};

/** The GBIF records of a group's homepage map, or null (see GroupGBIFRules.homepage) */
const toHomepage = async (rules, area?: object): Promise<{ taxa?: GBIFTaxon[] } | null> => {
  if (!rules.hasTaxonomicRule && !rules.hasSpatialRule) return null;
  if (
    rules.hasUserRule ||
    rules.hasCreatedOnDateRule ||
    rules.hasObservedOnDateRule ||
    rules.hasTraitRule
  ) {
    return null;
  }
  // without an area to draw (its polygons are all disabled or don't parse), GBIF records
  // all over the country would look like the group's own
  if (rules.hasSpatialRule && !area) return null;

  let taxa: GBIFTaxon[] | undefined;
  if (rules.hasTaxonomicRule) {
    // the rules list also holds disabled rules
    const taxonomyIds = (rules.taxonomicRuleList || [])
      .filter((rule) => rule.isEnabled !== false)
      .map((rule) => rule.taxonomyId);
    if (!taxonomyIds.length) return null;

    const found = await Promise.all(taxonomyIds.map(toGBIFTaxon));
    if (!found.every(Boolean)) return null;
    taxa = found as GBIFTaxon[];
  }
  return taxa ? { taxa } : {};
};

/** Rules read so far, per group, so the homepage and every map on a page read them once */
const groupRules = new Map<string | number, Promise<GroupGBIFRules>>();

const getGroupGBIFRules = (userGroupId): Promise<GroupGBIFRules> => {
  if (!groupRules.has(userGroupId)) {
    const read = (async () => {
      const { success, data: rules } = await axGetUserGroupRules(userGroupId);
      if (!success || !rules) throw new Error(`Could not read the rules of group ${userGroupId}`);
      const area = rules.hasSpatialRule ? toArea(rules.spartialRuleList) : undefined;
      return { area, homepage: await toHomepage(rules, area) };
    })().catch((e) => {
      console.error(e);
      // not kept, so the next map tries again
      groupRules.delete(userGroupId);
      return { homepage: null };
    });
    groupRules.set(userGroupId, read);
  }
  return groupRules.get(userGroupId) as Promise<GroupGBIFRules>;
};

/**
 * A user group's rules for GBIF records: its area, and what its homepage map shows
 *
 * @param userGroupId group whose rules are read; nothing is read when undefined
 * @returns loading while the rules are read, then rules (null without a group)
 */
export default function useGroupGBIFRules(userGroupId?) {
  // the rules of the group they were read for, so a change of group reads as loading again
  const [result, setResult] = useState<{ userGroupId?; rules: GroupGBIFRules | null }>({
    rules: null
  });

  useEffect(() => {
    if (!userGroupId) return;

    let cancelled = false;
    getGroupGBIFRules(userGroupId).then((rules) => {
      if (!cancelled) setResult({ userGroupId, rules });
    });
    return () => {
      cancelled = true;
    };
  }, [userGroupId]);

  const loaded = result.userGroupId === userGroupId;
  return {
    loading: !!userGroupId && !loaded,
    rules: userGroupId && loaded ? result.rules : null
  };
}
