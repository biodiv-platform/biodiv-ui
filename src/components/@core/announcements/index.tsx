import { Box, Button, CloseButton, Flex, Link } from "@chakra-ui/react";
import SITE_CONFIG from "@configs/site-config";
import { ENDPOINT } from "@static/constants";
import Trans from "next-translate/Trans";
import useTranslation from "next-translate/useTranslation";
import { useEffect, useMemo, useRef, useState } from "react";
import { LuBell, LuChevronLeft, LuChevronRight, LuDownload } from "react-icons/lu";

import useGlobalState from "@/hooks/use-global-state";
import { AnnouncementType } from "@/interfaces/utility";
import { getMatchedFileName } from "@/utils/name-matching";
import { getInjectableHTML } from "@/utils/text";

const NAME_MATCHING_ID = -1;

type AnnouncementItem = AnnouncementType & { fileName?: string; fileUrl?: string };

// The name-matching item always has the same id, so it is tracked by its file: closing one
// file's notification must not hide the next file's.
const getDismissKey = (item: AnnouncementItem) => item.fileUrl ?? item.id;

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
  const { t } = useTranslation();
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [dismissedKeys, setDismissedKeys] = useState<Array<string | number>>([]);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);

  const CYCLE_SPEED = 5000;

  const allAnnouncements = useMemo<AnnouncementItem[]>(() => {
    const nameMatchingItem = buildNameMatchingItem(nameMatchingFile);
    const announcements = Array.isArray(announcement) ? announcement : [];
    return nameMatchingItem ? [nameMatchingItem, ...announcements] : announcements;
  }, [announcement, nameMatchingFile]);

  const [prevAllAnnouncements, setPrevAllAnnouncements] = useState(allAnnouncements);
  if (prevAllAnnouncements !== allAnnouncements) {
    setPrevAllAnnouncements(allAnnouncements);
    setCurrentIndex(0);
  }

  // Reopened from "My notifications": show everything again. When a new name-matching file
  // reopens the banner there is something left to show, so earlier ones stay closed.
  const [prevOpen, setPrevOpen] = useState(open);
  if (prevOpen !== open) {
    setPrevOpen(open);
    if (open && allAnnouncements.every((item) => dismissedKeys.includes(getDismissKey(item)))) {
      setDismissedKeys([]);
    }
  }

  const filteredAnnouncements = useMemo(
    () => allAnnouncements.filter((item) => !dismissedKeys.includes(getDismissKey(item))),
    [allAnnouncements, dismissedKeys]
  );

  useEffect(() => {
    if (open && filteredAnnouncements.length > 1 && !isPaused) {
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
    const remainingCount = filteredAnnouncements.length - 1;
    const dismissKey = getDismissKey(filteredAnnouncements[currentIndex]);
    setDismissedKeys((prev) => [...prev, dismissKey]);
    // If this is the last announcement, close the entire banner
    if (remainingCount === 0) setOpen(false);
    // Adjust current index if needed
    if (currentIndex >= remainingCount) {
      setCurrentIndex(Math.max(remainingCount - 1, 0));
    }
  };

  const handleMouseEnter = () => setIsPaused(true);
  const handleMouseLeave = () => setIsPaused(false);

  if (!open || filteredAnnouncements.length === 0) {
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
              minW={0}
              overflowWrap="anywhere"
            >
              <span>
                <Trans
                  i18nKey="common:announcement.name_matching_ready"
                  components={{ b: <b /> }}
                  values={{ fileName: currentAnnouncement.fileName }}
                />
              </span>
              <Link
                href={currentAnnouncement.fileUrl}
                color={currentAnnouncement.color}
                textDecoration="underline"
                fontWeight="bold"
                download={getMatchedFileName(currentAnnouncement.fileName)}
              >
                <LuDownload /> {t("common:announcement.download")}
              </Link>
            </Flex>
          ) : (
            <Box
              fontSize="sm"
              fontWeight="medium"
              color={currentAnnouncement.color}
              minW={0}
              overflowWrap="anywhere"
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
