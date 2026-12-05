import { GridItem } from "@chakra-ui/react";
import useGlobalState from "@hooks/use-global-state";
import dynamic from "next/dynamic";
import LazyLoad from "react-lazyload";

import useSpecies from "../use-species";
import SpeciesRelatedObservations from "./related-observations";
import TaxonTable from "./taxon-table";

const TraitsPerMonth = dynamic(
  () => import("@components/pages/observation/list/views/stats/traits-per-month"),
  { ssr: false }
);

export default function SpeciesSidebar({ traitsPerMonthRef }) {
  const { currentGroup } = useGlobalState();
  const { species } = useSpecies();
  return (
    <GridItem colSpan={2}>
      <TaxonTable />
      <LazyLoad height={450} once={true}>
        <TraitsPerMonth
          handleRef={traitsPerMonthRef}
          filter={{
            view: "stats",
            max: 8,
            offset: 0,
            userGroupList: currentGroup?.id || undefined,
            taxon: String(species.species.taxonConceptId),
            showData: "true"
          }}
        />
      </LazyLoad>
      <SpeciesRelatedObservations />
    </GridItem>
  );
}
