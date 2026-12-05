import { Box } from "@chakra-ui/react";
import useOccurrenceMapStyles from "@components/pages/common/occurrence-map/basemap";
import {
  DensityLegend,
  OccurrenceSourceMenu,
  OccurrenceTotalsPanel
} from "@components/pages/common/occurrence-map/overlays";
import useOccurrenceGrid from "@components/pages/common/occurrence-map/use-occurrence-grid";
import SITE_CONFIG from "@configs/site-config";
import { axGetObservationMapData } from "@services/observation.service";
import { ENDPOINT } from "@static/constants";
import { getMapCenter } from "@utils/location";
import { toPng } from "html-to-image";
import dynamic from "next/dynamic";
import useTranslation from "next-translate/useTranslation";
import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from "react";
import LazyLoad from "react-lazyload";

import useSpecies from "../../../use-species";

const NakshaMaplibreLayers: any = dynamic(
  () => import("naksha-components-react").then((mod: any) => mod.NakshaMaplibreLayers),
  {
    ssr: false,
    loading: () => <p>Loading...</p>
  }
);

/**
 * MapLibre draws on a WebGL canvas whose drawing buffer is cleared after every frame, so the
 * toPng() snapshot for the species PDF read the canvas as blank. naksha creates the map without a
 * way to pass `preserveDrawingBuffer`, so turn it on here for canvases inside a
 * `[data-capture-map]` box only. MapLibre adds its canvas to the container before it asks for the
 * WebGL context, so `closest` finds the box.
 */
if (typeof window !== "undefined" && !(window as any).__preserveCaptureMapBuffer) {
  (window as any).__preserveCaptureMapBuffer = true;
  const getContext = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (
    this: HTMLCanvasElement,
    type: string,
    attributes?: any
  ) {
    if (type.startsWith("webgl") && this.closest?.("[data-capture-map]")) {
      attributes = { ...(attributes || {}), preserveDrawingBuffer: true };
    }
    return getContext.call(this, type, attributes);
  } as any;
}

interface OccuranceRecoardSpeciesFieldProps {
  valueCallback: (loaded: boolean) => void;
}

const OccuranceRecoardSpeciesField = forwardRef(
  ({ valueCallback }: OccuranceRecoardSpeciesFieldProps, ref) => {
    const { species } = useSpecies();
    const defaultViewState = useMemo(() => getMapCenter(3.1), []);
    const { lang } = useTranslation();
    const mapContainerRef = useRef<HTMLDivElement>(null);
    const [forceLoad, setForceLoad] = useState(false);

    const handleLoadMap = () => {
      setForceLoad(true);
    };

    useImperativeHandle(ref, () => ({
      captureMapAsBase64: async (): Promise<string | null> => {
        try {
          // Force load the map first
          if (!forceLoad) {
            handleLoadMap();
            await new Promise((resolve) => setTimeout(resolve, 4000));
          } else {
            await new Promise((resolve) => setTimeout(resolve, 2000));
          }

          if (!mapContainerRef.current) {
            console.error("Map container not found");
            return null;
          }

          try {
            const dataUrl = await toPng(mapContainerRef.current, {
              backgroundColor: "#FFFFFF",
              // leave the source dropdown out of the image
              filter: (node) => !(node instanceof HTMLElement && node.dataset.captureIgnore)
            });
            const parts = dataUrl.split(",");
            const pureBase64 = parts[1];
            const result = pureBase64;
            return result;
          } catch (error) {
            console.error("❌ Error in getBase64PNG:", error);
            return null;
          }
        } catch (error) {
          console.error("Error capturing map:", error);
          return null;
        }
      },
      getContainer: () => mapContainerRef.current,
      getMapData: () => ({
        speciesId: species.taxonomyDefinition.id,
        title: "Species Occurrence Map",
        type: "occurrence_map"
      })
    }));

    // report once, on mount, that this field has a value; the ref keeps a new callback
    // passed on a later render from re-running it
    const valueCallbackRef = useRef(valueCallback);
    useEffect(() => {
      valueCallbackRef.current(true);
    }, []);

    const fetchGridData = async (geoProps) => {
      const params = {
        ...geoProps,
        taxon: species.taxonomyDefinition.id,
        view: "map"
      };

      const { data } = await axGetObservationMapData(params);
      return data;
    };

    const occurrenceGrid = useOccurrenceGrid(species.taxonomyDefinition.id, fetchGridData);
    const occurrenceMapStyles = useOccurrenceMapStyles();

    const MapContent = (
      <Box
        ref={mapContainerRef}
        data-capture-map=""
        h="450px"
        overflow="hidden"
        position="relative"
        borderRadius="md"
        bg="gray.300"
      >
        <OccurrenceSourceMenu value={occurrenceGrid.source} onChange={occurrenceGrid.setSource} />
        <OccurrenceTotalsPanel totals={occurrenceGrid.totals} />
        <DensityLegend />
        {occurrenceMapStyles && (
          <NakshaMaplibreLayers
            defaultViewState={defaultViewState}
            loadToC={false}
            showToC={false}
            lang={lang}
            mapStyles={occurrenceMapStyles}
            nakshaApiEndpoint={ENDPOINT.NAKSHA}
            geoserver={{
              endpoint: ENDPOINT.GEOSERVER,
              store: SITE_CONFIG.GEOSERVER.STORE,
              workspace: SITE_CONFIG.GEOSERVER.WORKSPACE
            }}
            showScaleControl={true}
            showResetControl={true}
            collapseAttribution={true}
            selectedLayers={occurrenceGrid.selectedLayers}
            layers={occurrenceGrid.layers}
          />
        )}
      </Box>
    );

    return forceLoad ? (
      MapContent
    ) : (
      <LazyLoad once={true} height={450}>
        {MapContent}
      </LazyLoad>
    );
  }
);

OccuranceRecoardSpeciesField.displayName = "OccuranceRecoardSpeciesField";

export default OccuranceRecoardSpeciesField;
