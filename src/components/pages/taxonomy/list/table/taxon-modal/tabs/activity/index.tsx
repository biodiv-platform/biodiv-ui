import { Box, Flex, Spinner } from "@chakra-ui/react";
import Activity from "@components/pages/observation/show/activity";
import useTaxonFilter from "@components/pages/taxonomy/list/use-taxon";
import { axAddTaxonomyComment } from "@services/taxonomy.service";
import { RESOURCE_TYPE } from "@static/constants";
import { useEffect, useRef } from "react";
import { forceCheck } from "react-lazyload";

const LOG_PREFIX = "[taxon-activity]";

export function TaxonActivityTab() {
  const { modalTaxon, modalTaxonStatus } = useTaxonFilter();
  const boxRef = useRef<HTMLDivElement>(null);

  // Says in the console why the tab is blank, when it is: either the taxon details didn't load
  // (no `modalTaxon.id`, so Activity isn't rendered) or LazyLoad still thinks its content is
  // off-screen and shows only its empty placeholder.
  useEffect(() => {
    if (modalTaxonStatus === "error") {
      console.warn(
        `${LOG_PREFIX} blank: the taxon details request (taxonomy/show) failed, so there is no taxon id to load activity for`
      );
    }
  }, [modalTaxonStatus]);

  useEffect(() => {
    if (!modalTaxon?.id) return;

    const timer = setTimeout(() => {
      const box = boxRef.current;
      if (!box?.querySelector(".lazyload-placeholder")) return;

      console.warn(
        `${LOG_PREFIX} blank: LazyLoad has not rendered the activity for taxon ${modalTaxon.id}; it thinks it is off-screen. Forcing a visibility check.`
      );
      // ask LazyLoad to look again, then report whether that brought the activity back
      forceCheck();
      setTimeout(() => {
        console.warn(
          box.querySelector(".lazyload-placeholder")
            ? `${LOG_PREFIX} LazyLoad is still showing its placeholder after the forced check`
            : `${LOG_PREFIX} LazyLoad rendered the activity after the forced check`
        );
      }, 100);
    }, 1000);

    return () => clearTimeout(timer);
  }, [modalTaxon?.id]);

  // a failed load is reported above the tabs with a Retry button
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
