import { Box } from "@chakra-ui/react";
import useOnlineStatus from "@rehooks/online-status";
import dynamic from "next/dynamic";
import LazyLoad from "react-lazyload";

const Map = dynamic(() => import("./map"), { ssr: false });

/** @param showGbifOccurrences see the map's prop */
export default function MapContainer({ showGbifOccurrences }: { showGbifOccurrences?: boolean }) {
  const isOnline = useOnlineStatus();

  return (
    <Box mb={10}>
      <LazyLoad height="500" once={true}>
        <Box h="500px" bg="gray.100" borderRadius="lg" className="fade" overflow="hidden">
          {isOnline && <Map showGbifOccurrences={showGbifOccurrences} />}
        </Box>
      </LazyLoad>
    </Box>
  );
}
