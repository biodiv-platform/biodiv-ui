import {
  ActionBar,
  Badge,
  Box,
  Button,
  ButtonGroup,
  CloseButton,
  Collapsible,
  Flex,
  Heading,
  HStack,
  Portal,
  Tabs,
  TabsContent,
  Text,
  useBreakpointValue,
  useDisclosure,
  VStack
} from "@chakra-ui/react";
import { SubmitButton } from "@components/form/submit-button";
import { yupResolver } from "@hookform/resolvers/yup";
import useTranslation from "next-translate/useTranslation";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { FormProvider, useForm } from "react-hook-form";
import { LuExternalLink } from "react-icons/lu";
import * as Yup from "yup";

import { SelectInputField } from "@/components/form/select";
import { SelectAsyncInputField } from "@/components/form/select-async";
import Loading from "@/components/pages/common/loading";
import {
  onScientificNameQuery,
  ScientificNameOption
} from "@/components/pages/observation/create/form/recodata/scientific-name";
import { Tooltip } from "@/components/ui/tooltip";
import CheckIcon from "@/icons/check";
import { axCheckSpecies } from "@/services/species.service";
import { axTaxonomyBulkAction } from "@/services/taxonomy.service";
import { TAXON_BADGE_COLORS } from "@/static/constants";
import { bulkActionTabs, TAXON_POSITION } from "@/static/taxon";
import notification, { NotificationType } from "@/utils/notification";

import useTaxonFilter from "../use-taxon";

export default function BulkMapperModal() {
  const isSmall = useBreakpointValue({ base: true, md: false });
  const { t } = useTranslation();
  const {
    onClose,
    isOpen,
    onOpen,
    selectedTaxons,
    setSelectedTaxons,
    selectAll,
    excludedTaxons,
    selectedCount = 0,
    taxonListData,
    filter
  } = useTaxonFilter();
  const [tabIndex, setTabIndex] = useState<string | null>("taxon:position.title");
  const selectedRanks = useMemo(
    () => [...new Set(selectedTaxons.map((item) => item.rank))],
    [selectedTaxons]
  );
  const accepted = useMemo(() => {
    const distinctStatus = [...new Set(selectedTaxons.map((item) => item.status))];
    return !(distinctStatus.length > 1 || distinctStatus[0] == "SYNONYM");
  }, [selectedTaxons]);
  // With "select all", `selectedTaxons` only holds the rows loaded so far. Rank and status of the
  // rest are unknown, and the API can't take a merge target together with `selectAll`, so merging
  // is only offered once every selected taxon is loaded.
  const isPartiallyLoaded =
    !!selectAll &&
    (!!taxonListData?.hasMore || (taxonListData?.count ?? 0) > (taxonListData?.l?.length ?? 0));
  const canMerge = !isPartiallyLoaded && selectedRanks.length < 2 && accepted;
  const [speciesMap, setSpeciesMap] = useState<Map<number, number | null>>(new Map());
  const [selectedTaxon, setSelectedTaxon] = useState<any>(null);
  const [dropVersion, setDropVersion] = useState(0);
  const ensureSpeciesId = async (taxonId: number) => {
    if (speciesMap.has(taxonId)) return;
    const { success, data } = await axCheckSpecies(taxonId);
    setSpeciesMap((prev) => new Map(prev).set(taxonId, success ? data : null));
  };
  const { open: isContentVisible, onToggle: toggleContentVisibility } = useDisclosure({
    defaultOpen: false
  });
  const latest = useRef({ isOpen, onOpen, onClose, speciesMap, ensureSpeciesId });
  useEffect(() => {
    latest.current = { isOpen, onOpen, onClose, speciesMap, ensureSpeciesId };
  });

  useEffect(() => {
    const { isOpen, onOpen, onClose, speciesMap, ensureSpeciesId } = latest.current;
    const hasSelection = selectAll || selectedCount > 0;
    if (hasSelection && !isOpen) {
      onOpen();
    }
    if (!hasSelection && isOpen) {
      onClose();
    }
    selectedTaxons.forEach((t) => {
      if (!speciesMap.has(t.id)) {
        ensureSpeciesId(t.id);
      }
    });
  }, [selectedTaxons, selectedCount, selectAll]);

  const hForm = useForm<any>({
    mode: "onChange",
    resolver: yupResolver(
      Yup.object().shape({
        position: Yup.string(),
        newTaxonId: Yup.number()
          .transform((_, val) => {
            // val comes in as an array of option objects from SelectAsync
            if (Array.isArray(val)) return Number(val[0]?.value);
            if (typeof val === "object") return Number(val?.value);
            return Number(val);
          })
          .typeError("Please select a taxon")
      })
    ),
    defaultValues: {
      position: "RAW"
    }
  });
  const langRef: any = useRef(null);

  const draggedTaxon = useRef<string | null>(null);

  const handleOnSubmit = async (values) => {
    const { offsetPath, offsetId, ...listFilter } = filter || {};
    const params = selectAll
      ? {
          ...listFilter,
          bulkPosition: values.position,
          bulkAction: "position",
          bulkTaxonIds: "",
          selectAll: true,
          excludeIds: (excludedTaxons || []).map((item) => item.id).join(",")
        }
      : {
          bulkPosition: values.position,
          bulkAction: "position",
          bulkTaxonIds: selectedTaxons.map((item) => item.id).join(","),
          selectAll: false
        };

    const { success } = await axTaxonomyBulkAction(params);

    if (success) {
      notification(t("taxon:bulk_action.success"), NotificationType.Success);
    } else {
      notification(t("taxon:bulk_action.failure"), NotificationType.Error);
    }
    onClose();
  };

  const mergeSubmit = hForm.handleSubmit(async (values) => {
    if (!canMerge) return;

    const newTaxonId = values.newTaxonId;

    if (!newTaxonId) {
      notification(t("taxon:bulk_action.select_taxon"), NotificationType.Error);
      return;
    }

    const selectedIds = selectedTaxons.map((item) => item.id);
    const mergedIds = [newTaxonId, ...selectedIds].join(",");

    const params = {
      bulkAction: "merge",
      bulkTaxonIds: mergedIds,
      selectAll: false
    };

    const { success } = await axTaxonomyBulkAction(params);

    if (success) {
      notification(t("taxon:bulk_action.success"), NotificationType.Success);
    } else {
      notification(t("taxon:bulk_action.failure"), NotificationType.Error);
    }
    onClose();
  });

  const [isDragOver, setIsDragOver] = useState(false);

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOver(false);
    if (!draggedTaxon.current) return;
    const [name, id] = draggedTaxon.current.split("|");
    const results = await onScientificNameQuery(name, "id", true);
    if (!results || results.length === 0) return;

    const match = results.find((r) => r.taxonId === Number(id)) || results[0];
    hForm.setValue("newTaxonId", match, { shouldValidate: true, shouldDirty: true });
    setDropVersion((v) => v + 1);
    setSelectedTaxon(match);
    setSelectedTaxons(selectedTaxons.filter((t) => t.id !== Number(id)));
    draggedTaxon.current = null;
  };

  return (
    <ActionBar.Root open={isOpen} closeOnInteractOutside={false} onOpenChange={onClose}>
      <Portal>
        <ActionBar.Positioner
          css={{
            position: "fixed",
            bottom: "0",
            left: "0",
            right: "0",
            zIndex: 1000
          }}
        >
          <ActionBar.Content
            display={"flex"}
            flexDirection={"column"}
            alignItems={"flex-start"}
            width="full"
            background={"#F0FDFA"}
            boxShadow={
              "0 -20px 60px rgba(0, 0, 0, 0.25), 0 -8px 20px rgba(0, 0, 0, 0.2), inset 0 3px 0 rgba(0, 0, 0, 0.2)"
            }
          >
            <Collapsible.Root width={"full"}>
              <Box
                display="flex"
                flexDirection="row"
                alignItems="center"
                justifyContent="flex-start"
                width={"full"}
              >
                <Text fontWeight={"bold"} fontSize={"2xl"}>
                  {t("taxon:bulk_actions")}
                </Text>
                <Box alignItems="end" ml="auto" justifyContent={"flex-end"}>
                  <ActionBar.SelectionTrigger m={2}>
                    {selectedCount} {t("taxon:bulk_actions_selected")}
                  </ActionBar.SelectionTrigger>
                  <ButtonGroup size="sm" variant="outline">
                    {!isSmall && (
                      <>
                        <Collapsible.Trigger>
                          <Button
                            onClick={toggleContentVisibility}
                            variant={"solid"}
                            colorPalette={"green"}
                          >
                            {isContentVisible ? "Hide actions" : "Show actions"}
                          </Button>
                        </Collapsible.Trigger>
                      </>
                    )}
                    <ActionBar.CloseTrigger asChild mr={4}>
                      <CloseButton size="sm" onClick={toggleContentVisibility} />
                    </ActionBar.CloseTrigger>
                  </ButtonGroup>
                </Box>
              </Box>
              <Box justifyContent="flex-start" width={"full"}>
                {isSmall && (
                  <ButtonGroup size="sm" variant="outline" mb={4}>
                    <Collapsible.Trigger>
                      <Button
                        onClick={toggleContentVisibility}
                        variant={"solid"}
                        colorPalette={"green"}
                      >
                        {isContentVisible ? "Hide actions" : "Show actions"}
                      </Button>
                    </Collapsible.Trigger>
                  </ButtonGroup>
                )}
                <Tabs.Root
                  lazyMount={true}
                  h={{ md: "100%" }}
                  className="tabs"
                  defaultValue={tabIndex}
                  onValueChange={(e) => setTabIndex(e.value)}
                >
                  <Tabs.List minWidth={"600px"}>
                    {bulkActionTabs.map(({ name, icon }) => (
                      <Tabs.Trigger key={name} value={name}>
                        <Tooltip content={t(name)}>
                          <div>
                            {icon} <span>{t(name)}</span>
                          </div>
                        </Tooltip>
                      </Tabs.Trigger>
                    ))}
                    <Box borderLeft="1px" borderColor="gray.300" flexGrow={1} />
                  </Tabs.List>
                  <Box position="relative">
                    <Collapsible.Content>
                      <TabsContent value="taxon:position.title" height={"14.5rem"}>
                        <Box p={4}>
                          <FormProvider {...hForm}>
                            <form onSubmit={hForm.handleSubmit(handleOnSubmit)}>
                              <Box onMouseEnter={() => langRef.current.focus()}>
                                <SelectInputField
                                  name="position"
                                  label={t("taxon:modal.attributes.position.title")}
                                  options={TAXON_POSITION}
                                  selectRef={langRef}
                                  shouldPortal={true}
                                />
                              </Box>
                              <HStack m={2} justifyContent="flex-end">
                                <SubmitButton leftIcon={<CheckIcon />}>
                                  {t("common:save")}
                                </SubmitButton>
                              </HStack>
                            </form>
                          </FormProvider>
                        </Box>
                      </TabsContent>
                      <TabsContent value="Merge" height={"19.5rem"}>
                        {
                          <Box p={4} height={"15rem"} overflowY={"auto"}>
                            {isPartiallyLoaded && (
                              <Box>
                                {
                                  "Cannot merge while only part of the selected taxa is loaded. Scroll down to load the whole list, narrow the filters, or select the taxa one by one."
                                }
                              </Box>
                            )}
                            {!isPartiallyLoaded && selectedRanks.length >= 2 && (
                              <Box>{"Cannot merge taxa of different ranks"}</Box>
                            )}
                            {!isPartiallyLoaded && !accepted && <Box>{"Cannot merge synonyms"}</Box>}
                            {canMerge && (
                              <Box display="grid" gridTemplateColumns="1fr auto 1fr" gap={0}>
                                <Box>
                                  <Heading as="h3" size="md" mb={4}>
                                    Selected Taxa
                                  </Heading>
                                  <VStack gap={1.5} align="stretch">
                                    {selectedTaxons.map((t) => (
                                      <Box
                                        key={t.id}
                                        display="flex"
                                        alignItems="center"
                                        px={3}
                                        py={1.5}
                                        bg="gray.50"
                                        borderWidth="0.5px"
                                        borderColor="gray.200"
                                        borderRadius="md"
                                        draggable
                                        cursor="grab"
                                        _active={{ cursor: "grabbing" }}
                                        onDragStart={() => {
                                          draggedTaxon.current = t.name + "|" + t.id;
                                        }}
                                      >
                                        <Box
                                          flex={1}
                                          display="flex"
                                          alignItems="center"
                                          gap={2}
                                          flexWrap="wrap"
                                        >
                                          {t.name + " (" + t.id + ")"}
                                          {t.rank && <Badge>{t.rank}</Badge>}
                                          {t.status && (
                                            <Badge colorPalette={TAXON_BADGE_COLORS[t.status]}>
                                              {t.status}
                                            </Badge>
                                          )}
                                          {t.position && (
                                            <Badge colorPalette={TAXON_BADGE_COLORS[t.position]}>
                                              {t.position}
                                            </Badge>
                                          )}
                                        </Box>
                                        <Box ml="auto" flexShrink={0}>
                                          {speciesMap.has(t.id) ? (
                                            speciesMap.get(t.id) ? (
                                              <Badge
                                                colorPalette="green"
                                                cursor="pointer"
                                                onClick={() =>
                                                  window.open(
                                                    `/species/${speciesMap.get(t.id)}`,
                                                    "_blank"
                                                  )
                                                }
                                              >
                                                <LuExternalLink />
                                              </Badge>
                                            ) : null
                                          ) : (
                                            <Loading />
                                          )}
                                        </Box>
                                      </Box>
                                    ))}
                                  </VStack>
                                </Box>

                                <Flex direction="column" align="center" justify="center" px={3}>
                                  <Box
                                    w="1px"
                                    flex={1}
                                    bgGradient="to-b"
                                    gradientFrom="transparent"
                                    gradientTo="teal.400"
                                  />
                                  <Box
                                    w={7}
                                    h={7}
                                    borderRadius="full"
                                    bg="teal.50"
                                    border="1.5px solid"
                                    borderColor="teal.400"
                                    display="flex"
                                    alignItems="center"
                                    justifyContent="center"
                                    flexShrink={0}
                                    my={1}
                                  >
                                    <Text fontSize="14px" color="teal.600">
                                      →
                                    </Text>
                                  </Box>
                                  <Box
                                    w="1px"
                                    flex={1}
                                    bgGradient="to-b"
                                    gradientFrom="teal.400"
                                    gradientTo="transparent"
                                  />
                                </Flex>

                                <Box>
                                  <Heading as="h3" size="md" mb={4}>
                                    Merge To
                                  </Heading>
                                  <Box position="relative">
                                    <Box
                                      borderRadius="md"
                                      borderWidth="2px"
                                      borderStyle="dashed"
                                      borderColor={isDragOver ? "teal.400" : "transparent"}
                                      bg={isDragOver ? "teal.50" : "transparent"}
                                      transition="all 0.15s"
                                      onDragOver={(e) => {
                                        e.preventDefault();
                                        setIsDragOver(true);
                                      }}
                                      onDragEnter={() => setIsDragOver(true)}
                                      onDragLeave={(e) => {
                                        if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                                          setIsDragOver(false);
                                        }
                                      }}
                                      onDrop={handleDrop}
                                    >
                                      <FormProvider {...hForm}>
                                        <form onSubmit={hForm.handleSubmit(handleOnSubmit)}>
                                          <SelectAsyncInputField
                                            key={dropVersion}
                                            name="newTaxonId"
                                            label={t("form:accepted_name")}
                                            resetOnSubmit={false}
                                            multiple={false}
                                            onQuery={(q) => onScientificNameQuery(q, "id", true)}
                                            optionComponent={ScientificNameOption}
                                            placeholder={t("form:min_three_chars")}
                                            isRaw={true}
                                            portalled={false}
                                            onChange={(option) => setSelectedTaxon(option)}
                                          />
                                        </form>
                                      </FormProvider>
                                    </Box>
                                  </Box>
                                </Box>
                              </Box>
                            )}
                          </Box>
                        }
                        {canMerge && (
                          <HStack m={2} justifyContent="flex-end">
                            <Button
                              onClick={async () => {
                                let mergeLabel: string | null = null;
                                let mergeId = null;
                                const taxonId =
                                  hForm.getValues("newTaxonId")?.value || selectedTaxon?.value;

                                if (!speciesMap.has(taxonId)) {
                                  const { success, data } = await axCheckSpecies(taxonId);
                                  setSpeciesMap((prev) =>
                                    new Map(prev).set(taxonId, success ? data : null)
                                  );
                                  if (data) {
                                    mergeLabel =
                                      hForm.getValues("newTaxonId")?.label || selectedTaxon?.label;
                                    mergeId = taxonId;
                                  }
                                } else {
                                  if (speciesMap.get(taxonId)) {
                                    mergeLabel =
                                      hForm.getValues("newTaxonId")?.label || selectedTaxon?.label;
                                    mergeId = taxonId;
                                  }
                                }

                                if (mergeId == null) {
                                  for (const taxon of selectedTaxons) {
                                    if (speciesMap.get(taxon.id)) {
                                      mergeLabel = taxon.name + "(" + taxon.id + ")";
                                      mergeId = taxon.id;
                                      break;
                                    }
                                  }
                                }

                                const confirmed = confirm(
                                  mergeLabel
                                    ? `This action will merge all selected taxa species page data, synonyms, common name and children into ${mergeLabel}. Are you sure you want to proceed?`
                                    : `This action will merge all selected taxa synonyms, common names and children into ${
                                        hForm.getValues("newTaxonId")?.label || selectedTaxon?.label
                                      }. Are you sure you want to proceed?`
                                );
                                if (confirmed) {
                                  mergeSubmit();
                                }
                              }}
                            >
                              {t("common:save")}
                            </Button>
                          </HStack>
                        )}
                      </TabsContent>
                    </Collapsible.Content>
                  </Box>
                </Tabs.Root>
              </Box>
            </Collapsible.Root>
          </ActionBar.Content>
        </ActionBar.Positioner>
      </Portal>
    </ActionBar.Root>
  );
}
