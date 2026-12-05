import { Box } from "@chakra-ui/react";
import useOnlineStatus from "@rehooks/online-status";
import dynamic from "next/dynamic";
import LazyLoad from "react-lazyload";

const Map = dynamic(() => import("./map"), { ssr: false });

export default function MapContainer() {
  const isOnline = useOnlineStatus();

  return (
    <Box mb={10}>
      <LazyLoad height="500" once={true}>
        <Box h="500px" bg="gray.100" borderRadius="lg" className="fade" overflow="hidden">
          {isOnline && <Map />}
        </Box>
      </LazyLoad>
    </Box>
  );
}
