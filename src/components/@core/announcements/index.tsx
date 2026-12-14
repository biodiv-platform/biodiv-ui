import { Box, Button, CloseButton, Flex, Link } from "@chakra-ui/react";
import SITE_CONFIG from "@configs/site-config";
import { ENDPOINT } from "@static/constants";
import { useEffect, useMemo, useRef, useState } from "react";
import { LuBell, LuChevronLeft, LuChevronRight, LuDownload } from "react-icons/lu";

import useGlobalState from "@/hooks/use-global-state";
import { AnnouncementType } from "@/interfaces/utility";
import { getInjectableHTML } from "@/utils/text";

const NAME_MATCHING_ID = -1;

type AnnouncementItem = AnnouncementType & { fileName?: string; fileUrl?: string };

const buildNameMatchingItem = (nameMatchingFile): AnnouncementItem | null => {
  if (!nameMatchingFile?.filePath) return null;

  return {
    id: NAME_MATCHING_ID,
    bgColor: "#C6F6D5",
    color: "#22543D",
    translations: {},
    fileName: nameMatchingFile.fileName,
    fileUrl: `${ENDPOINT.RAW}${nameMatchingFile.filePath}`
  };
};

export default function Announcement() {
  const { open, setOpen, announcement, nameMatchingFile, languageId } = useGlobalState();
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [dismissedIds, setDismissedIds] = useState<Array<AnnouncementItem["id"]>>([]);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);

  const CYCLE_SPEED = 5000;

  const allAnnouncements = useMemo<AnnouncementItem[]>(() => {
    if (!open) return [];
    const nameMatchingItem = buildNameMatchingItem(nameMatchingFile);
    const announcements = Array.isArray(announcement) ? announcement : [];
    return nameMatchingItem ? [nameMatchingItem, ...announcements] : announcements;
  }, [announcement, nameMatchingFile, open]);

  const [prevAllAnnouncements, setPrevAllAnnouncements] = useState(allAnnouncements);
  if (prevAllAnnouncements !== allAnnouncements) {
    setPrevAllAnnouncements(allAnnouncements);
    setDismissedIds([]);
    setCurrentIndex(0);
  }

  const filteredAnnouncements = useMemo(
    () => allAnnouncements.filter((item) => !dismissedIds.includes(item.id)),
    [allAnnouncements, dismissedIds]
  );

  useEffect(() => {
    if (open && filteredAnnouncements && filteredAnnouncements.length > 1 && !isPaused) {
      intervalRef.current = setInterval(() => {
        setCurrentIndex((prev) => (prev + 1) % filteredAnnouncements.length);
      }, CYCLE_SPEED);
    }

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, [open, filteredAnnouncements, isPaused]);

  const nextAnnouncement = () => {
    setCurrentIndex((prev) => (prev + 1) % filteredAnnouncements.length);
  };

  const prevAnnouncement = () => {
    setCurrentIndex(
      (prev) => (prev - 1 + filteredAnnouncements.length) % filteredAnnouncements.length
    );
  };

  const handleCloseCurrent = () => {
    if (filteredAnnouncements.length === 1) {
      // If this is the last announcement, close the entire banner
      setOpen(false);
    } else {
      // Remove current announcement from the filtered list
      const remainingCount = filteredAnnouncements.length - 1;
      setDismissedIds((prev) => [...prev, filteredAnnouncements[currentIndex].id]);
      // Adjust current index if needed
      if (currentIndex >= remainingCount) {
        setCurrentIndex(remainingCount - 1);
      }
    }
  };

  const handleMouseEnter = () => setIsPaused(true);
  const handleMouseLeave = () => setIsPaused(false);

  if (!open || !filteredAnnouncements || filteredAnnouncements.length === 0) {
    return null;
  }

  const currentAnnouncement = filteredAnnouncements[currentIndex];

  return (
    <Box
      borderLeft="4px solid"
      bg={currentAnnouncement.bgColor}
      p={3}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      <Flex justify="space-between" align="center" gap={2} minW={0}>
        {filteredAnnouncements.length > 1 && (
          <Box width="40px" flexShrink={0}>
            {currentIndex !== 0 && (
              <Button
                aria-label="Previous announcement"
                size="sm"
                color={currentAnnouncement.color}
                onClick={prevAnnouncement}
                bgColor={currentAnnouncement.bgColor}
                _hover={{ bg: "rgba(255,255,255,0.2)" }}
              >
                <LuChevronLeft />
              </Button>
            )}
          </Box>
        )}

        <Flex align="center" flex="1" gap={3} minW={0}>
          <Box flexShrink={0}>
            <LuBell color={currentAnnouncement.color} size={18} />
          </Box>
          {currentAnnouncement.id === NAME_MATCHING_ID ? (
            <Flex
              fontSize="sm"
              fontWeight="medium"
              color={currentAnnouncement.color}
              align="center"
              gap={2}
              wrap="wrap"
            >
              <span>
                Your name matching file <b>{currentAnnouncement.fileName}</b> is ready.
              </span>
              <Link
                href={currentAnnouncement.fileUrl}
                color={currentAnnouncement.color}
                textDecoration="underline"
                fontWeight="bold"
                download
              >
                <LuDownload /> Download
              </Link>
            </Flex>
          ) : (
            <Box
              fontSize="sm"
              fontWeight="medium"
              color={currentAnnouncement.color}
              dangerouslySetInnerHTML={{
                __html: getInjectableHTML(
                  currentAnnouncement.translations[languageId] ||
                    currentAnnouncement.translations[SITE_CONFIG.LANG.DEFAULT_ID]
                )
              }}
            />
          )}
        </Flex>

        {filteredAnnouncements.length > 1 && (
          <Box width="40px" flexShrink={0}>
            {currentIndex !== filteredAnnouncements.length - 1 && (
              <Button
                aria-label="Next announcement"
                size="sm"
                color={currentAnnouncement.color}
                onClick={nextAnnouncement}
                bgColor={currentAnnouncement.bgColor}
                _hover={{ bg: "rgba(255,255,255,0.2)" }}
              >
                <LuChevronRight />
              </Button>
            )}
          </Box>
        )}

        <CloseButton
          size="sm"
          flexShrink={0}
          onClick={handleCloseCurrent}
          color={currentAnnouncement.color}
          _hover={{ bg: "rgba(255,255,255,0.2)" }}
          aria-label={`Close this announcement (${currentIndex + 1} of ${
            filteredAnnouncements.length
          })`}
        />
      </Flex>
    </Box>
  );
}
