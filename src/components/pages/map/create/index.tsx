import { Box } from "@chakra-ui/react";
import { useLocalRouter } from "@components/@core/local-link";
import { ENDPOINT } from "@static/constants";
import { getParsedUser } from "@utils/auth";
import useTranslation from "next-translate/useTranslation";

import { NakshaLayerUpload } from "./naksha-upload";

export default function MapCreatePageComponent() {
  const router = useLocalRouter();
  const { lang } = useTranslation();

  const handleOnLayerUpload = (status) => {
    if (status) {
      router.push("/map", true);
    }
  };

  return (
    <Box h="calc(100vh - var(--heading-height))" overflowX="auto" position="relative" p={4}>
      <NakshaLayerUpload
        lang={lang}
        nakshaEndpoint={`${ENDPOINT.NAKSHA}/layer/upload`}
        callback={handleOnLayerUpload}
        bearerToken={`Bearer ${getParsedUser().accessToken}`}
      />
    </Box>
  );
}
