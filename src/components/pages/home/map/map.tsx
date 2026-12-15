import { Box, useBreakpointValue } from "@chakra-ui/react";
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
import { useMemo } from "react";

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

export default function Map() {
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

  // GBIF records take the place of the observations layer: all of them on the main portal,
  // and on a group's portal those its taxonomic and spatial rules take, when GBIF records can
  // follow all its rules (see useGroupGBIFRules)
  const groupGBIF = useGroupGBIFRules(userGroupId);
  const gbifFilter = groupGBIF.rules?.homepageFilter ?? undefined;
  const withSources =
    geoserverLayers.includes(OBSERVATIONS_LAYER_ID) && (!userGroupId || !!gbifFilter);
  const occurrenceGrid = useOccurrenceGrid(undefined, fetchGridData, { gbifFilter });
  const occurrenceMapStyles = useOccurrenceMapStyles(withSources);

  // the observations layer is replaced by the layer of the source picked in the dropdown, as
  // on the species and observation maps
  const occurrenceLayerId = occurrenceGrid.selectedLayers[0];
  const selectedLayers = useMemo(
    () =>
      withSources
        ? geoserverLayers.map((id) => (id === OBSERVATIONS_LAYER_ID ? occurrenceLayerId : id))
        : geoserverLayers,
    [withSources, occurrenceLayerId]
  );

  // naksha keeps the layers it was first given, so a group's map waits for its rules
  if (groupGBIF.loading) {
    return null;
  }

  if (withSources) {
    return (
      <Box position="relative" h="100%">
        <OccurrenceSourceMenu value={occurrenceGrid.source} onChange={occurrenceGrid.setSource} />
        <OccurrenceTotalsPanel totals={occurrenceGrid.totals} />
        <DensityLegend />
        {occurrenceMapStyles && (
          <NakshaMaplibreLayers
            defaultViewState={mapCenter}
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
