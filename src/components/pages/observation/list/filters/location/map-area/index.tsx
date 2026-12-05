import { Box } from "@chakra-ui/react";
import dynamic from "next/dynamic";
import useTranslation from "next-translate/useTranslation";

import {
  AccordionItem,
  AccordionItemContent,
  AccordionItemTrigger
} from "@/components/ui/accordion";

const MapDrawContainer = dynamic(() => import("./map-draw-container"), { ssr: false });

/**
 * `isExpand` is used here so we can prevent unnecessary map render
 * resulting smaller bundle, faster first paint and reduced billing
 *
 */
export default function MapAreaFilter() {
  const { t } = useTranslation();

  return (
    <AccordionItem value="map" pl={4}>
      <AccordionItemTrigger pr={4}>
        <Box flex={1} textAlign="left">
          {t("filters:location.map.title")}
        </Box>
      </AccordionItemTrigger>
      <AccordionItemContent>{<MapDrawContainer />}</AccordionItemContent>
    </AccordionItem>
  );
}
