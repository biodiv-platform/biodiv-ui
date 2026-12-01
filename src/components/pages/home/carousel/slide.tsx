import { Box, Flex, Image, Text } from "@chakra-ui/react";
import LocalLink from "@components/@core/local-link";
import { RESOURCE_SIZE } from "@static/constants";
import { getResourceThumbnail, getUserImage, RESOURCE_CTX } from "@utils/media";

import { Avatar } from "@/components/ui/avatar";

import Sidebar from "./sidebar";

export default function Slide({ resource, mini, isActive = true, priority = false }: any) {
  const resourceType = resource.authorId ? RESOURCE_CTX.OBSERVATION : RESOURCE_CTX.USERGROUPS;
  const SlideImage = () => (
    <Box position="relative" w="full">
      <Image
        src={getResourceThumbnail(resourceType, resource?.fileName, RESOURCE_SIZE.PREVIEW)}
        h={{ base: mini ? 160 : 240, md: mini ? 220 : 420, lg: mini ? 220 : 500 }}
        w="full"
        objectFit="cover"
        loading={priority ? "eager" : "lazy"}
        fetchPriority={priority ? "high" : undefined}
        alt={
          resource?.title ||
          resource?.name ||
          resource?.authorName ||
          String(resource?.id || "Biodiversity gallery image")
        }
      />
      {mini && (
        <Box
          backgroundImage="linear-gradient(to bottom, rgba(0,0,0,0), rgba(0,0,0,0.6))"
          bottom={0}
          left={0}
          right={0}
          p={6}
          position={"absolute"}
        >
          <Flex justifyContent="space-between" alignItems="flex-end">
            {resource?.authorId > 1 ? (
              <LocalLink
                key={resource.authorId}
                href={`/user/show/${resource.authorId}`}
                prefixGroup={true}
                tabIndex={isActive ? 0 : -1}
              >
                <Flex alignItems="center">
                  <Avatar
                    mr={2}
                    flexShrink={0}
                    size="sm"
                    name={resource.authorName}
                    src={getUserImage(resource.authorImage, resource.authorName)}
                  />
                  <Box className="credits-text">
                    <Text lineHeight="1em" fontSize="xs">
                      {"Observation By"}
                    </Text>
                    <div>{resource.authorName}</div>
                  </Box>
                </Flex>
              </LocalLink>
            ) : (
              <div />
            )}
          </Flex>
        </Box>
      )}
    </Box>
  );

  return (
    <Box
      className="keen-slider__slide"
      style={{ minWidth: "100%" }}
      color={resource.color ? resource.color : "white"}
      {...(mini && { bg: "gray.300" })}
    >
      {resource.observationId ? (
        <>
          <LocalLink href={`/observation/show/${resource.observationId}`} prefixGroup={true} tabIndex={isActive ? 0 : -1}>
            <SlideImage />
          </LocalLink>
          {mini && (
            <>
              <Sidebar resource={resource} mini={mini} isActive={isActive} />
            </>
          )}
        </>
      ) : (
        <>
          <SlideImage />
          {mini && <Sidebar resource={resource} mini={mini} isActive={isActive} />}
        </>
      )}
    </Box>
  );
}
