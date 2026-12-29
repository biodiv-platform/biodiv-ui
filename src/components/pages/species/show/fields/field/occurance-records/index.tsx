import { Box } from "@chakra-ui/react";
import { fitViewState, getAreaBBox } from "@components/pages/common/occurrence-map/area";
import useOccurrenceMapStyles from "@components/pages/common/occurrence-map/basemap";
import {
  DensityLegend,
  OccurrenceSourceMenu,
  OccurrenceTotalsPanel
} from "@components/pages/common/occurrence-map/overlays";
import useGroupGBIFRules from "@components/pages/common/occurrence-map/use-group-gbif-rules";
import useOccurrenceGrid from "@components/pages/common/occurrence-map/use-occurrence-grid";
import SITE_CONFIG from "@configs/site-config";
import useGlobalState from "@hooks/use-global-state";
import { axGetObservationMapData } from "@services/observation.service";
import { ENDPOINT } from "@static/constants";
import { getMapCenter } from "@utils/location";
import { toPng } from "html-to-image";
import dynamic from "next/dynamic";
import useTranslation from "next-translate/useTranslation";
import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState
} from "react";
import LazyLoad from "react-lazyload";

import useSpecies from "../../../use-species";

const NakshaMaplibreLayers: any = dynamic(
  () => import("naksha-components-react").then((mod: any) => mod.NakshaMaplibreLayers),
  {
    ssr: false,
    loading: () => <p>Loading...</p>
  }
);

interface OccuranceRecoardSpeciesFieldProps {
  valueCallback: (loaded: boolean) => void;
}

const OccuranceRecoardSpeciesField = forwardRef(
  ({ valueCallback }: OccuranceRecoardSpeciesFieldProps, ref) => {
    const { species } = useSpecies();
    const defaultViewState = useMemo(() => getMapCenter(3.1), []);
    const { lang } = useTranslation();
    const mapContainerRef = useRef<HTMLDivElement | null>(null);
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

    // inside a group with a spatial rule, its area is drawn on the map
    const { currentGroup } = useGlobalState();
    const groupGBIF = useGroupGBIFRules(currentGroup?.id || undefined);
    const occurrenceGrid = useOccurrenceGrid(species.taxonomyDefinition.id, fetchGridData, {
      area: groupGBIF.rules?.area
    });
    const occurrenceMapStyles = useOccurrenceMapStyles();

    // in a group with an area, the map starts on the area, fitted to the map's size, as on the
    // group's homepage; the size is read when the map box appears (it is lazy-loaded)
    const [mapSize, setMapSize] = useState<{ width: number; height: number }>();
    const measureMap = useCallback((node: HTMLDivElement | null) => {
      mapContainerRef.current = node;
      if (node) setMapSize({ width: node.clientWidth, height: node.clientHeight });
    }, []);
    const areaBBox = useMemo(
      () => (occurrenceGrid.withArea ? getAreaBBox(groupGBIF.rules?.area) : undefined),
      [occurrenceGrid.withArea, groupGBIF.rules?.area]
    );
    const startView = useMemo(
      () =>
        areaBBox && mapSize
          ? fitViewState(areaBBox, mapSize.width, mapSize.height)
          : defaultViewState,
      [areaBBox, mapSize, defaultViewState]
    );

    const MapContent = (
      <Box
        ref={measureMap}
        h="450px"
        overflow="hidden"
        position="relative"
        borderRadius="md"
        bg="gray.300"
      >
        <OccurrenceSourceMenu value={occurrenceGrid.source} onChange={occurrenceGrid.setSource} />
        <OccurrenceTotalsPanel totals={occurrenceGrid.totals} />
        <DensityLegend withArea={occurrenceGrid.withArea} />
        {/* naksha keeps the layers and the view it was first given, so the map waits for the
            group's rules and, with an area, for the map's size */}
        {occurrenceMapStyles && !groupGBIF.loading && (!areaBBox || mapSize) && (
          <NakshaMaplibreLayers
            defaultViewState={startView}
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
