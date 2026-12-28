import {
  Badge,
  Box,
  Collapsible,
  Flex,
  GridItem,
  HStack,
  Icon,
  SimpleGrid,
  Text
} from "@chakra-ui/react";
import { SelectAsyncInputField } from "@components/form/select-async";
import { SelectMultipleInputField } from "@components/form/select-multiple";
import { TextBoxField } from "@components/form/text";
import { TextAreaField } from "@components/form/textarea";
import { axGetSpeciesGroupList } from "@services/taxonomy.service";
import { axUserFilterSearch } from "@services/user.service";
import useTranslation from "next-translate/useTranslation";
import { useEffect, useState } from "react";
import { FormProvider, UseFormReturn } from "react-hook-form";
import { LuTable } from "react-icons/lu";
import * as Yup from "yup";

import { Switch } from "@/components/ui/switch";

// Optional "save this upload as a datatable" details, collected on the review step
export type DatatableDetails = {
  title: string;
  summary: string;
  partyContributorId: number;
  taxonomicCoverageGroupIds: number[];
};

export const SUMMARY_MAX_LENGTH = 255;

export const datatableSchema = Yup.object().shape({
  title: Yup.string().trim().required("Title is required"),
  summary: Yup.string()
    .trim()
    .required("Summary is required")
    .max(SUMMARY_MAX_LENGTH, `Summary can be at most ${SUMMARY_MAX_LENGTH} characters`),
  partyContributorId: Yup.number()
    .typeError("Select a contributor")
    .required("Select a contributor"),
  taxonomicCoverageGroupIds: Yup.array()
    .of(Yup.number())
    .min(1, "Select at least one species group")
    .required("Select at least one species group")
});

export const datatableDefaultValues = (user) => ({
  title: "",
  summary: "",
  // Object until the async select mounts; it then stores just the id
  partyContributorId: user?.id ? ({ label: user.name, value: user.id } as any) : undefined,
  taxonomicCoverageGroupIds: []
});

// `dataTable` in the body of POST /v1/species/batch/upload. Sent only when the user opts in.
export const toDatatablePayload = (values: DatatableDetails): DatatableDetails => ({
  title: values.title.trim(),
  summary: values.summary.trim(),
  partyContributorId: values.partyContributorId,
  taxonomicCoverageGroupIds: values.taxonomicCoverageGroupIds || []
});

export const DATATABLE_SECTION_ID = "species-batch-upload-datatable";

export const scrollToDatatable = () =>
  document
    .getElementById(DATATABLE_SECTION_ID)
    ?.scrollIntoView({ behavior: "smooth", block: "start" });

export default function DatatableForm({
  enabled,
  onEnabledChange,
  form
}: {
  enabled: boolean;
  onEnabledChange: (enabled: boolean) => void;
  form: UseFormReturn<any>;
}) {
  const { t } = useTranslation();
  const [speciesGroups, setSpeciesGroups] = useState<{ label: string; value: number }[]>([]);

  // Load species groups the first time the form is opened
  useEffect(() => {
    if (!enabled || speciesGroups.length) return;
    axGetSpeciesGroupList().then(({ success, data }) => {
      if (success && Array.isArray(data)) {
        setSpeciesGroups(
          [...data]
            .sort((a, b) => (a.groupOrder ?? 0) - (b.groupOrder ?? 0))
            .map((g) => ({ label: g.name, value: g.id }))
        );
      }
    });
  }, [enabled, speciesGroups.length]);

  return (
    <Box
      id={DATATABLE_SECTION_ID}
      borderWidth="1px"
      borderRadius="lg"
      borderColor={enabled ? "blue.400" : "blue.200"}
      bg={enabled ? "white" : "blue.50"}
      boxShadow={enabled ? "md" : "none"}
      overflow="hidden"
      mb={4}
      scrollMarginTop="80px"
      transition="all 0.15s"
    >
      {/* Header: the whole row toggles the form */}
      <Flex
        role="button"
        tabIndex={-1}
        onClick={() => onEnabledChange(!enabled)}
        align="center"
        gap={3}
        px={4}
        py={3}
        cursor="pointer"
        bg={enabled ? "blue.50" : undefined}
        borderBottomWidth={enabled ? "1px" : 0}
        borderColor="blue.100"
      >
        <Flex
          align="center"
          justify="center"
          boxSize={10}
          borderRadius="full"
          bg={enabled ? "blue.500" : "blue.100"}
          color={enabled ? "white" : "blue.600"}
          flexShrink={0}
        >
          <Icon as={LuTable} boxSize={5} />
        </Flex>
        <Box flex="1" minW={0}>
          <HStack gap={2} wrap="wrap">
            <Text fontWeight="semibold" fontSize="md">
              {t("species:batch_upload.datatable_toggle", {}, { default: "Save as a datatable" })}
            </Text>
            <Badge colorPalette={enabled ? "blue" : "gray"} variant="subtle" size="sm">
              {enabled
                ? t("species:batch_upload.datatable_on", {}, { default: "On" })
                : t("species:batch_upload.datatable_optional", {}, { default: "Optional" })}
            </Badge>
          </HStack>
          <Text fontSize="sm" color="gray.600">
            {t(
              "species:batch_upload.datatable_description",
              {},
              {
                default:
                  "Keep a record of this upload as a datatable that lists every species page it fills."
              }
            )}
          </Text>
        </Box>
        {/* Stop the click reaching the header, which would toggle twice */}
        <Box onClick={(e) => e.stopPropagation()} flexShrink={0}>
          <Switch
            colorPalette="blue"
            size="lg"
            checked={enabled}
            onCheckedChange={(e) => onEnabledChange(!!e.checked)}
            aria-label="Save as a datatable"
          />
        </Box>
      </Flex>

      {/* Stays mounted once opened: the contributor select can't restore its name from the id
          kept in the form, so unmounting would clear it */}
      <Collapsible.Root open={enabled} lazyMount>
        <Collapsible.Content>
          <Box px={4} pt={4} pb={1}>
            <FormProvider {...form}>
              <SimpleGrid columns={{ base: 1, md: 2 }} columnGap={4}>
                <TextBoxField
                  name="title"
                  label={t("species:batch_upload.datatable_title", {}, { default: "Title" })}
                  placeholder="e.g. Odonata species accounts of Western Ghats, 2026"
                  isRequired={true}
                />
                <SelectAsyncInputField
                  name="partyContributorId"
                  label={t(
                    "species:batch_upload.datatable_contributor",
                    {},
                    { default: "Contributor" }
                  )}
                  placeholder="Search users"
                  onQuery={axUserFilterSearch}
                  isCreatable={false}
                  isRaw={true}
                  isClearable={false}
                  resetOnSubmit={false}
                  isRequired={true}
                />
                <GridItem colSpan={{ base: 1, md: 2 }}>
                  <TextAreaField
                    name="summary"
                    label={t("species:batch_upload.datatable_summary", {}, { default: "Summary" })}
                    placeholder="What these species pages cover and where the content comes from"
                    maxLength={SUMMARY_MAX_LENGTH}
                    isRequired={true}
                  />
                </GridItem>
                <GridItem colSpan={{ base: 1, md: 2 }}>
                  <SelectMultipleInputField
                    name="taxonomicCoverageGroupIds"
                    label={t(
                      "species:batch_upload.datatable_taxonomic_coverage",
                      {},
                      { default: "Taxonomic coverage" }
                    )}
                    options={speciesGroups}
                    isRequired={true}
                    shouldPortal={true}
                    // Remount once options load so the current selection shows
                    key={speciesGroups.length}
                  />
                </GridItem>
              </SimpleGrid>
            </FormProvider>
          </Box>
        </Collapsible.Content>
      </Collapsible.Root>
    </Box>
  );
}
