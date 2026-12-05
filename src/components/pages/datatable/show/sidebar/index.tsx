import { Box } from "@chakra-ui/react";
import ClusterMap from "@components/pages/observation/show/sidebar/cluster-map";
import User from "@components/pages/observation/show/sidebar/user";
import { UserIbp } from "@interfaces/observation";
import dynamic from "next/dynamic";
import LazyLoad from "react-lazyload";
import wkt from "wkt";

import { mapStyles } from "@/static/constants";

const NakshaMaplibreView: any = dynamic(
  () => import("naksha-components-react").then((mod: any) => mod.NakshaMaplibreView),
  { ssr: false }
);

const defaultViewState = {
  latitude: 20.5937,
  longitude: 78.9629,
  zoom: 3.8
};

interface ISidebarProps {
  datatable;
  authorInfo?: UserIbp;
  taxon?: number;
}

export default function Sidebar({ datatable, authorInfo, taxon }: ISidebarProps) {
  return (
    <Box mb={2}>
      <User user={authorInfo} />
      {datatable.geographicalCoverageTopology ? (
        <Box position="relative" h="35rem" bg="gray.200" borderRadius="md" overflow="hidden" mb={4}>
          <LazyLoad height={560} once={true}>
            <NakshaMaplibreView
              defaultViewState={defaultViewState}
              data={wkt.parse(datatable.geographicalCoverageTopology)}
              mapStyles={mapStyles}
            />
          </LazyLoad>
        </Box>
      ) : (
        <ClusterMap
          filter={taxon && { taxon }}
          latitude={datatable?.geographicalCoverageLatitude}
          longitude={datatable?.geographicalCoverageLongitude}
        />
      )}
    </Box>
  );
}
