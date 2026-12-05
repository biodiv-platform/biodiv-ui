import { Box } from "@chakra-ui/react";
import dynamic from "next/dynamic";
import useTranslation from "next-translate/useTranslation";

import {
  AccordionItem,
  AccordionItemContent,
  AccordionItemTrigger,
  AccordionRoot
} from "@/components/ui/accordion";

const MapDrawContainer = dynamic(() => import("./map-draw-container"), { ssr: false });

export default function MapAreaFilter() {
  const { t } = useTranslation();

  return (
    <AccordionRoot multiple={true} lazyMount>
      <AccordionItem value={"map"} pl={8}>
        <AccordionItemTrigger pr={4}>
          <Box flex={1} textAlign="left">
            {t("filters:location.map.title")}
          </Box>
        </AccordionItemTrigger>
        <AccordionItemContent>{<MapDrawContainer />}</AccordionItemContent>
      </AccordionItem>
    </AccordionRoot>
  );
}
