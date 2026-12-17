import { Box, Flex, Stack, Text } from "@chakra-ui/react";
import { PageHeading } from "@components/@core/layout";
import { DATATABLE_LIST_TITLE, DATATABLE_TYPE, sortByOptions } from "@static/datatable";
import { format } from "indian-number-format";
import useTranslation from "next-translate/useTranslation";

import { NativeSelectField, NativeSelectRoot } from "@/components/ui/native-select";

import useDataTableList from "../../common/use-datatable-filter";

export default function Header() {
  const { filter, setFilter, dataTableData } = useDataTableList();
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
      <PageHeading>
        📚 {t(DATATABLE_LIST_TITLE[filter?.type || DATATABLE_TYPE.OBSERVATIONS])}
      </PageHeading>
      <Flex
        mt={4}
        direction={{ base: "column", md: "row" }}
        alignItems="center"
        justify="space-between"
      >
        {dataTableData && (
          <Text color="gray.600" mb={2}>
            {format(dataTableData.n)} {t("datatable:found")}
          </Text>
        )}
        {dataTableData.n > 0 && (
          <Stack direction={"row"} gap={4} mb={4}>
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
        )}
      </Flex>
    </>
  );
}
