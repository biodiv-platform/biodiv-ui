import { Box, useBreakpointValue } from "@chakra-ui/react";
import useOccurrenceMapStyles from "@components/pages/common/occurrence-map/basemap";
import {
  getOccurrenceLayerId,
  OccurrenceSource
} from "@components/pages/common/occurrence-map/constants";
import {
  DensityLegend,
  OccurrenceTotalsPanel
} from "@components/pages/common/occurrence-map/overlays";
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
import { useMemo, useState } from "react";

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
 * Sources shown as their own layers, both turned on at first; they are turned on and off in the
 * layers panel, so the homepage has no source dropdown
 */
const HOME_SOURCES: OccurrenceSource[] = ["ibp", "gbif"];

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

/** Totals panel offsets that clear naksha's 40px info button, 16px from the corner */
const OVERLAY_TOP = "20px";
const OVERLAY_SIDE = "64px";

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

  // GBIF records can't be filtered by user group, so only the main portal adds them, in place
  // of its observations layer
  const withSources = !userGroupId && geoserverLayers.includes(OBSERVATIONS_LAYER_ID);
  const occurrenceGrid = useOccurrenceGrid(undefined, fetchGridData, HOME_SOURCES);
  const occurrenceMapStyles = useOccurrenceMapStyles(withSources);

  // the observations layer is replaced by one layer per source. naksha resets its layer
  // selection whenever this array changes, which would drop layers turned on in the layers
  // panel, so it is made once
  const selectedLayers = useMemo(
    () =>
      withSources
        ? geoserverLayers.flatMap((id) =>
            id === OBSERVATIONS_LAYER_ID ? HOME_SOURCES.map(getOccurrenceLayerId) : [id]
          )
        : geoserverLayers,
    [withSources]
  );

  // layers turned on in the layers panel; naksha reports changes, not the starting selection
  const [activeLayerIds, setActiveLayerIds] = useState<string[]>(selectedLayers);

  // records in view of the sources whose layers are turned on
  const isActive = (source: OccurrenceSource) =>
    activeLayerIds.includes(getOccurrenceLayerId(source));
  const ibp = isActive("ibp") ? occurrenceGrid.totalsBySource.ibp : undefined;
  const gbif = isActive("gbif") ? occurrenceGrid.totalsBySource.gbif : undefined;
  const totals =
    ibp && gbif ? { count: ibp.count + gbif.count, ibp: ibp.count, gbif: gbif.count } : ibp || gbif;

  if (withSources) {
    return (
      <Box position="relative" h="100%">
        <OccurrenceTotalsPanel totals={totals} top={OVERLAY_TOP} right={OVERLAY_SIDE} />
        <DensityLegend />
        {occurrenceMapStyles && (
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
            showScaleControl={true}
            showResetControl={true}
            collapseAttribution={true}
            selectedLayers={selectedLayers}
            onSelectedLayersChange={setActiveLayerIds}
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
