import { Box, Button, Flex, HStack, Link, Stack, Tabs, Text } from "@chakra-ui/react";
import GridIcon from "@icons/grid";
import ListIcon from "@icons/list";
import { sortByOptions } from "@static/species";
import { format } from "indian-number-format";
import useTranslation from "next-translate/useTranslation";
import { LuExternalLink } from "react-icons/lu";

import { NativeSelectField, NativeSelectRoot } from "@/components/ui/native-select";
import { Switch } from "@/components/ui/switch";
import useGlobalState from "@/hooks/use-global-state";
import DownloadIcon from "@/icons/download";
import { Role } from "@/interfaces/custom";
import { axGetSpeciesList } from "@/services/species.service";
import { hasAccess } from "@/utils/auth";
import notification, { NotificationType } from "@/utils/notification";

import useSpeciesList, { deconstructSpeciesFieldFilter } from "./use-species-list";

export const viewTabs = [
  {
    name: "common:list.view_type.grid",
    icon: <GridIcon size={"sm"} />,
    key: "grid"
  },
  {
    name: "common:list.view_type.list",
    icon: <ListIcon size={"sm"} />,
    key: "list"
  }
];

export default function ListHeader() {
  const { user } = useGlobalState();
  const isAdmin = hasAccess([Role.Admin]);

  const { speciesData, filter, setFilter, allMedia, addMediaToggle } = useSpeciesList();
  const { t } = useTranslation();

  const handleOnSort = (e) => {
    const v = e?.target?.value;
    setFilter((_draft) => {
      _draft.f.offset = 0;
      _draft.f.sort = `${v}`;
    });
  };

  const onListDownload = async () => {
    const { view, description, ...rest } = filter.f;
    const params = {
      authorId: user?.id,
      ...rest,
      ...deconstructSpeciesFieldFilter(description),
      view: "csv_download"
    };

    const { success } = await axGetSpeciesList(params, true);

    if (success) {
      notification(
        <>
          {t("observation:download.success")}{" "}
          <Link href="/user/download-logs">
            {t("header:menu_secondary.more.download_logs")} <LuExternalLink />
          </Link>
        </>,
        NotificationType.Success
      );
    } else {
      notification(t("observation:download.error"));
    }
  };

  const handleOnViewChange = (value) => {
    setFilter((_draft) => {
      _draft.f.offset = 0;
      _draft.f.view = value;
    });
  };

  return (
    <>
      <Flex
        mt={4}
        direction={{ base: "column", md: "row" }}
        alignItems="center"
        justify="space-between"
      >
        <Tabs.Root
          display="inline-block"
          className="icon-tabs"
          onValueChange={(e) => handleOnViewChange(e.value)}
          activationMode="manual"
          defaultValue={viewTabs[0].key}
          mb={4}
          lazyMount
        >
          <Tabs.List aria-orientation="vertical">
            {viewTabs.map(({ name, icon, key }) => (
              <Tabs.Trigger
                value={key}
                key={key}
                aria-label={t(name)}
              >
                {icon} {t(name)}
              </Tabs.Trigger>
            ))}
          </Tabs.List>
          {viewTabs.map(({ key }) => (
            <Tabs.Content key={key} value={key} display="none" />
          ))}
        </Tabs.Root>

        <Stack direction={"row"} alignItems="baseline" gap={4} mb={4}>
          <Box>
            <NativeSelectRoot
              maxW="10rem"
              defaultValue={filter?.sort}
              onChange={handleOnSort}
            >
              <NativeSelectField aria-label={t("common:list.sort_by") || "Sort by"}>
                {sortByOptions.map(({ name, key }) => (
                  <option key={key} value={key}>
                    {t(name)}
                  </option>
                ))}
              </NativeSelectField>
            </NativeSelectRoot>
          </Box>
          {isAdmin && (
            <Button variant="outline" colorPalette="blue" onClick={onListDownload}>
              <DownloadIcon />
              {t("observation:download.title")}
            </Button>
          )}
        </Stack>
      </Flex>

      <Flex mb={4} justifyContent="space-between" minH="32px" alignItems="center">
        <HStack gap={4}>
          <HStack gap={1}>
            <Text color="gray.600">
              {format(speciesData?.n || 0)} {t("species:list.title")}
            </Text>
            <Text
              color={allMedia ? "gray.600" : "gray.900"}
              fontWeight={allMedia ? "normal" : "semibold"}
            >
              {t("observation:media_toggle.with_media")}
            </Text>
          </HStack>
          <Switch
            checked={allMedia}
            id="media-toggle"
            aria-label={t("observation:media_toggle.with_media") || "Media toggle"}
            onChange={addMediaToggle}
            colorPalette="blue"
            border="1px solid"
            borderColor="gray.500"
            borderRadius="50px"
          />
          <Text
            color={allMedia ? "gray.900" : "gray.600"}
            fontWeight={allMedia ? "semibold" : "normal"}
          >
            {t("observation:media_toggle.all")}
          </Text>
        </HStack>
      </Flex>
    </>
  );
}
