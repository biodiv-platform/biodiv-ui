import { Box, Flex, Stack, Tabs, Text } from "@chakra-ui/react";
import { sortByOptions, viewTabs } from "@static/documnet-list";
import { format } from "indian-number-format";
import useTranslation from "next-translate/useTranslation";

import { NativeSelectField, NativeSelectRoot } from "@/components/ui/native-select";

import useDocumentFilter from "../../common/use-document-filter";

export default function ListHeader() {
  const { filter, setFilter, documentData } = useDocumentFilter();
  const { t } = useTranslation();

  const handleOnSort = (e) => {
    const v = e?.target?.value;
    setFilter((_draft) => {
      _draft.f.offset = 0;
      _draft.f.sort = `${v}`;
    });
  };

  return (
    <>
      <Flex mt={4} direction={{ base: "column", md: "row" }} justify="space-between">
        <Tabs.Root
          display="inline-block"
          className="icon-tabs"
          activationMode="manual"
          defaultValue={viewTabs[0].name}
          mb={4}
          lazyMount={true}
          variant={"plain"}
          colorPalette={"blue"}
        >
          <Tabs.List aria-orientation="vertical">
            {viewTabs.map(({ name, icon, key }) => (
              <Tabs.Trigger
                value={name}
                key={key}
                aria-label={t(name)}
              >
                {icon}
                {t(name)}
              </Tabs.Trigger>
            ))}
            <Tabs.Indicator rounded="full" bg="blue.100" width={"full"} />
          </Tabs.List>
          {viewTabs.map(({ name, key }) => (
            <Tabs.Content key={key || name} value={name} display="none" />
          ))}
        </Tabs.Root>
        <Stack direction="row" gap={4} mb={4}>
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
        </Stack>
      </Flex>

      {documentData && documentData.n > -1 && (
        <Text color="gray.600" mb={4}>
          {format(documentData.n)} {t("document:documents_found")}
        </Text>
      )}
    </>
  );
}
