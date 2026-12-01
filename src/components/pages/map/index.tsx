import { Box } from "@chakra-ui/react";
import ExternalBlueLink from "@components/@core/blue-link/external";
import SITE_CONFIG from "@configs/site-config";
import useGlobalState from "@hooks/use-global-state";
import { Role } from "@interfaces/custom";
import { axGetObservationMapData } from "@services/observation.service";
import { ENDPOINT, isBrowser, mapStyles } from "@static/constants";
import { hasAccess } from "@utils/auth";
import { getMapCenter } from "@utils/location";
import dynamic from "next/dynamic";
import useTranslation from "next-translate/useTranslation";
import { stringify } from "querystring";
import { useEffect, useState } from "react";

import { toaster } from "@/components/ui/toaster";

const NakshaMaplibreLayers: any = dynamic(
  () => import("naksha-components-react").then((mod: any) => mod.NakshaMaplibreLayers),
  {
    ssr: false,
    loading: () => <p>Loading...</p>
  }
);

const defaultViewState = getMapCenter(3.5);

export default function MapPageComponent({ defaultLayers }) {
  const { t, lang } = useTranslation();
  const { user } = useGlobalState();
  const isAdmin = hasAccess([Role.Admin]);
  const [selectedLayers, setSelectedLayers] = useState(defaultLayers);

  const onObservationGridHover = ({ feature }) => (
    <div>{feature?.properties?.count} Observations</div>
  );

  const handleOnDownload = async (layerId) => {
    console.debug(`Layer download requested ${layerId}`);
    toaster.create({
      title: t("common:success"),
      description: (
        <div>
          {t("page:mail.sent")}{" "}
          <ExternalBlueLink href="/user/download-logs">
            {t("page:mail.download_logs")}
          </ExternalBlueLink>
        </div>
      ),
      type: "success",
      duration: 9000,
      closable: true
    });
  };

  const fetchGridData = async (geoProps) => {
    const params = {
      ...geoProps,
      view: "map",
      geoField: "location"
    };

    const { data } = await axGetObservationMapData(params);
    return data;
  };

  useEffect(() => {
    if (isBrowser) {
      window.history.pushState("", "", `?${stringify({ layers: selectedLayers.toString() })}`);
    }
  }, [selectedLayers]);

  useEffect(() => {
    if (!isBrowser) return;

    const fixAccessibility = () => {
      document.querySelectorAll("img:not([alt])").forEach((img) => {
        img.setAttribute("alt", "Map layer thumbnail");
      });
      document
        .querySelectorAll("input[type='checkbox']:not([aria-label])")
        .forEach((input) => {
          const name = input.getAttribute("name") || "Map layer";
          input.setAttribute("aria-label", name);
        });
    };

    let timeoutId: any;
    const throttledFix = () => {
      if (timeoutId) return;
      timeoutId = setTimeout(() => {
        timeoutId = null;
        fixAccessibility();
      }, 250);
    };

    const observer = new MutationObserver(throttledFix);
    observer.observe(document.body, { childList: true, subtree: true });
    return () => {
      if (timeoutId) clearTimeout(timeoutId);
      observer.disconnect();
    };
  }, []);

  return (
    <Box height="calc(100vh - var(--heading-height))" overflow="hidden" position="relative">
      <NakshaMaplibreLayers
        lang={lang}
        defaultViewState={defaultViewState}
        loadToC={true}
        showToC={true}
        selectedLayers={defaultLayers}
        onSelectedLayersChange={setSelectedLayers}
        nakshaEndpointToken={`Bearer ${user.accessToken}`}
        mapStyles={mapStyles}
        nakshaApiEndpoint={ENDPOINT.NAKSHA}
        onLayerDownload={handleOnDownload}
        canLayerShare={true}
        geoserver={{
          endpoint: ENDPOINT.GEOSERVER,
          store: SITE_CONFIG.GEOSERVER.STORE,
          workspace: SITE_CONFIG.GEOSERVER.WORKSPACE
        }}
        managePublishing={isAdmin}
        layers={
          SITE_CONFIG.MAP.DEFAULT_LAYERS
            ? [
                {
                  id: "global-observations",
                  title: "Observations",
                  description: "All observations from this portal",
                  attribution: "Portal and Contributors",
                  tags: ["Global", "Observations"],
                  isAdded: false,
                  source: { type: "grid", fetcher: fetchGridData },
                  onHover: onObservationGridHover,
                  data: {
                    index: "extended_observation",
                    type: "extended_records",
                    geoField: "location",
                    summaryColumn: ["count"],
                    propertyMap: { count: "Count" }
                  }
                }
              ]
            : []
        }
      />
    </Box>
  );
}
