import { GBIFTaxon } from "@services/external-occurrences.service";
import { axGetTaxonDetails, axGetTaxonTree } from "@services/taxonomy.service";
import { axGetUserGroupRules } from "@services/usergroup.service";
import { useEffect, useState } from "react";

/** IBP ranks that have a GBIF classification column of the same name */
const GBIF_RANKS = ["kingdom", "phylum", "class", "order", "family", "genus", "species"];

/** Ranks whose names can repeat across kingdoms (e.g. the genus Oenanthe), so the kingdom is sent too */
const KINGDOM_RANKS = ["genus", "species"];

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

/**
 * GBIF taxa for a user group's taxonomic rules, or null when GBIF records can't follow the
 * group's rules: GBIF records only carry a taxon, so a group with a spatial, user, date or
 * trait rule, or a taxonomic rule at a rank GBIF has no column for (e.g. subfamily), keeps
 * its IBP-only map rather than showing GBIF records it doesn't take
 */
const getGroupGBIFTaxa = async (userGroupId): Promise<GBIFTaxon[] | null> => {
  const { success, data: rules } = await axGetUserGroupRules(userGroupId);
  if (!success || !rules?.hasTaxonomicRule) return null;
  if (
    rules.hasSpatialRule ||
    rules.hasUserRule ||
    rules.hasCreatedOnDateRule ||
    rules.hasObservedOnDateRule ||
    rules.hasTraitRule
  ) {
    return null;
  }

  // the rules list also holds disabled rules
  const taxonomyIds = (rules.taxonomicRuleList || [])
    .filter((rule) => rule.isEnabled !== false)
    .map((rule) => rule.taxonomyId);
  if (!taxonomyIds.length) return null;

  const taxa = await Promise.all(taxonomyIds.map(toGBIFTaxon));
  return taxa.every(Boolean) ? (taxa as GBIFTaxon[]) : null;
};

/**
 * GBIF taxa a user group's homepage map shows, from its taxonomic rules
 *
 * @param userGroupId group whose rules are read; nothing is fetched when undefined
 * @returns loading while the rules are read, then taxa: the GBIF taxa, or null when the group
 *   gets no GBIF records
 */
export default function useGroupGBIFTaxa(userGroupId?) {
  // the taxa of the group they were read for, so a change of group reads as loading again
  const [result, setResult] = useState<{ userGroupId?; taxa: GBIFTaxon[] | null }>({ taxa: null });

  useEffect(() => {
    if (!userGroupId) return;

    let cancelled = false;
    getGroupGBIFTaxa(userGroupId)
      .catch((e) => {
        console.error(e);
        return null;
      })
      .then((taxa) => {
        if (!cancelled) setResult({ userGroupId, taxa });
      });
    return () => {
      cancelled = true;
    };
  }, [userGroupId]);

  const loaded = result.userGroupId === userGroupId;
  return {
    loading: !!userGroupId && !loaded,
    taxa: userGroupId && loaded ? result.taxa : null
  };
}
