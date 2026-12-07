import { Box, Flex, Spinner } from "@chakra-ui/react";
import Activity from "@components/pages/observation/show/activity";
import useTaxonFilter from "@components/pages/taxonomy/list/use-taxon";
import { axAddTaxonomyComment } from "@services/taxonomy.service";
import { RESOURCE_TYPE } from "@static/constants";

export function TaxonActivityTab() {
  const { modalTaxon, modalTaxonStatus } = useTaxonFilter();

  // a failed load is reported above the tabs with a Retry button
  return (
    <Box pt={4}>
      {modalTaxonStatus === "loading" && (
        <Flex justify="center" py={8}>
          <Spinner />
        </Flex>
      )}
      {modalTaxon?.id && (
        <Activity
          resourceId={modalTaxon.id}
          resourceType={RESOURCE_TYPE.TAXONOMY}
          commentFunc={axAddTaxonomyComment}
        />
      )}
    </Box>
  );
}
