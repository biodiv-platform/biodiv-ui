import { Box, useBreakpointValue } from "@chakra-ui/react";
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
import { Role } from "@interfaces/custom";
import { axGetObservationMapData } from "@services/observation.service";
import { ENDPOINT, mapStyles } from "@static/constants";
import { hasAccess } from "@utils/auth";
import { getMapCenter } from "@utils/location";
import dynamic from "next/dynamic";
import useTranslation from "next-translate/useTranslation";
import { useCallback, useMemo, useState } from "react";

const NakshaMaplibreLayers: any = dynamic(
  () => import("naksha-components-react").then((mod: any) => mod.NakshaMaplibreLayers),
  {
    ssr: false,
    loading: () => <p>Loading...</p>
  }
);

const onObservationGridHover = ({ feature }) => (
  <div>{feature?.properties?.count} Observations</div>
);

/** Layers shown at first: observations and geoserver layers from the site config */
const geoserverLayers: string[] = SITE_CONFIG.HOME.MAP || [];

const OBSERVATIONS_LAYER_ID = "global-observations";

/**
 * Starting zoom and furthest zoom-out of the homepage map. Phones (narrow maps) start further
 * out so all of India fits; both can zoom out only a little past their start
 */
const ZOOM = {
  base: { start: 2.5, min: 2.2 },
  md: { start: 3.3, min: 2.8 }
};

/**
 * Latitude the homepage map is centred on: the middle of the occurrence grid, which runs from
 * marine records south of the Nicobar Islands (about 4.2°N) to Ladakh (about 35.9°N), so all
 * of it fits at the desktop starting zoom
 */
const CENTER_LATITUDE = 20.9;

/**
 * @param showGbifOccurrences on a group's portal, whether GBIF occurrences are shown with its
 * observations (the group's homepage setting); the main portal always shows them
 */
export default function Map({ showGbifOccurrences = true }: { showGbifOccurrences?: boolean }) {
  /**
   * Do not remove `undefined` from `userGroupId`
   * so key will be automatically removed if `null`
   */
  const { currentGroup, isLoggedIn } = useGlobalState();
  const userGroupId = currentGroup?.id || undefined;
  const zoom = useBreakpointValue(ZOOM, { ssr: false }) ?? ZOOM.md;
  const mapCenter = useMemo(
    () => getMapCenter(zoom.start, { latitude: CENTER_LATITUDE }),
    [zoom.start]
  );
  const canManagePublishing = isLoggedIn && hasAccess([Role.Admin]);
  const { lang } = useTranslation();

  const fetchGridData = async (geoProps) => {
    const params = {
      ...geoProps,
      userGroupList: userGroupId,
      view: "map",
      geoField: "location"
    };

    const { data } = await axGetObservationMapData(params);
    return data;
  };

  // the observations layer becomes the occurrence grid, with GBIF records: all of them on the
  // main portal, and on a group's portal those in its taxonomic rules, with its area drawn, when
  // GBIF records can follow all its rules (see useGroupGBIFRules) and the group has not turned
  // them off; otherwise the grid has the group's observations only
  const groupGBIF = useGroupGBIFRules(showGbifOccurrences ? userGroupId : undefined);
  const homepage = groupGBIF.rules?.homepage;
  const gbifFilter = useMemo(
    () => (homepage?.taxa || homepage?.dates ? homepage : undefined),
    [homepage]
  );
  const withGbif = !userGroupId || (showGbifOccurrences && !!homepage);
  const withSources = geoserverLayers.includes(OBSERVATIONS_LAYER_ID);
  const occurrenceGrid = useOccurrenceGrid(undefined, fetchGridData, {
    gbifFilter,
    area: withGbif ? groupGBIF.rules?.area : undefined,
    withGbif
  });
  const occurrenceMapStyles = useOccurrenceMapStyles(withSources);

  // a group with an area starts on it, fitted to the map's size
  const [mapSize, setMapSize] = useState<{ width: number; height: number }>();
  const measureMap = useCallback((node: HTMLDivElement | null) => {
    if (node) setMapSize({ width: node.clientWidth, height: node.clientHeight });
  }, []);
  const areaBBox = useMemo(
    () => (occurrenceGrid.withArea ? getAreaBBox(groupGBIF.rules?.area) : undefined),
    [occurrenceGrid.withArea, groupGBIF.rules?.area]
  );
  const startView = useMemo(
    () => (areaBBox && mapSize ? fitViewState(areaBBox, mapSize.width, mapSize.height) : mapCenter),
    [areaBBox, mapSize, mapCenter]
  );

  // the observations layer is replaced by the layer of the source picked in the dropdown, as
  // on the species and observation maps, followed by the group's area
  // a new array on every render, so the memo is keyed on its ids
  const occurrenceLayerKey = occurrenceGrid.selectedLayers.join(",");
  const selectedLayers = useMemo(
    () =>
      withSources
        ? geoserverLayers.flatMap((id) =>
            id === OBSERVATIONS_LAYER_ID ? occurrenceLayerKey.split(",") : [id]
          )
        : geoserverLayers,
    [withSources, occurrenceLayerKey]
  );

  // naksha keeps the layers it was first given, so a group's map waits for its rules
  if (groupGBIF.loading) {
    return null;
  }

  if (withSources) {
    return (
      <Box position="relative" h="100%" ref={measureMap}>
        <OccurrenceSourceMenu
          value={occurrenceGrid.source}
          onChange={occurrenceGrid.setSource}
          sources={occurrenceGrid.sources}
        />
        <OccurrenceTotalsPanel totals={occurrenceGrid.totals} />
        <DensityLegend withArea={occurrenceGrid.withArea} />
        {/* naksha keeps the view it was first given, so a group's map waits for the map's size */}
        {occurrenceMapStyles && (!areaBBox || mapSize) && (
          <NakshaMaplibreLayers
            defaultViewState={startView}
            minZoom={zoom.min}
            loadToC={false}
            showToC={false}
            lang={lang}
            managePublishing={canManagePublishing}
            nakshaApiEndpoint={ENDPOINT.NAKSHA}
            geoserver={{
              endpoint: ENDPOINT.GEOSERVER,
              store: SITE_CONFIG.GEOSERVER.STORE,
              workspace: SITE_CONFIG.GEOSERVER.WORKSPACE
            }}
            showScaleControl={true}
            showResetControl={true}
            collapseAttribution={true}
            selectedLayers={selectedLayers}
            mapStyles={occurrenceMapStyles}
            layers={occurrenceGrid.layers}
          />
        )}
      </Box>
    );
  }

  return (
    <NakshaMaplibreLayers
      defaultViewState={mapCenter}
      minZoom={zoom.min}
      loadToC={true}
      lang={lang}
      managePublishing={canManagePublishing}
      nakshaApiEndpoint={ENDPOINT.NAKSHA}
      geoserver={{
        endpoint: ENDPOINT.GEOSERVER,
        store: SITE_CONFIG.GEOSERVER.STORE,
        workspace: SITE_CONFIG.GEOSERVER.WORKSPACE
      }}
      selectedLayers={geoserverLayers}
      mapStyles={mapStyles}
      layers={[
        {
          id: OBSERVATIONS_LAYER_ID,
          title: "Observations",
          description: "All observations from this portal",
          attribution: "Portal and Contributors",
          tags: ["Global", "Observations"],
          source: { type: "grid", fetcher: fetchGridData },
          onHover: onObservationGridHover,
          data: {
            index: "extended_observation",
            type: "extended_records",
            geoField: "location",
            summaryColumn: ["count"],
            propertyMap: { count: "Count" }
          },
          zoomToFit: userGroupId ? true : false
        }
      ]}
    />
  );
}
