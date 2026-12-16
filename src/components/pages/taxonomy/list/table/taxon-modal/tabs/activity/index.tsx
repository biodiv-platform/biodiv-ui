import { Box, Flex, Spinner } from "@chakra-ui/react";
import Activity from "@components/pages/observation/show/activity";
import useTaxonFilter from "@components/pages/taxonomy/list/use-taxon";
import { axAddTaxonomyComment } from "@services/taxonomy.service";
import { RESOURCE_TYPE } from "@static/constants";
import { useEffect, useRef } from "react";
import { forceCheck } from "react-lazyload";

export function TaxonActivityTab() {
  const { modalTaxon, modalTaxonStatus } = useTaxonFilter();
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!modalTaxon?.id) return;

    // LazyLoad can wrongly treat the activity as off-screen inside the modal and stay blank
    const timer = setTimeout(() => {
      if (boxRef.current?.querySelector(".lazyload-placeholder")) forceCheck();
    }, 1000);

    return () => clearTimeout(timer);
  }, [modalTaxon?.id]);

  return (
    <Box pt={4} ref={boxRef}>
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
