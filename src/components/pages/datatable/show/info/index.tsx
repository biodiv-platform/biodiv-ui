import { Box, SimpleGrid, Stack, Text } from "@chakra-ui/react";
import Tooltip from "@components/@core/tooltip";
import { ResponsiveInfo } from "@components/pages/observation/show/info/responsive-info";
import SpeciesGroupBox from "@components/pages/observation/show/info/species-group";
import CheckIcon from "@icons/check";
import CrossIcon from "@icons/cross";
import { SpeciesGroup } from "@interfaces/observation";
import { DATE_ACCURACY } from "@static/constants";
import { DATATABLE_TYPE, DATATABLE_TYPE_LABEL } from "@static/datatable";
import { formatDateReadableFromUTC } from "@utils/date";
import { covertToSentenceCase, getInjectableHTML } from "@utils/text";
import useTranslation from "next-translate/useTranslation";

import { Prose } from "@/components/ui/prose";

interface IInfoProps {
  dataTable;
  speciesGroups: SpeciesGroup[];
}

export default function Info({ dataTable: dt, speciesGroups }: IInfoProps) {
  const { t } = useTranslation();
  const isSpecies = dt?.dataTableType === DATATABLE_TYPE.SPECIES;

  return (
    <Box p={4} mb={4} className="white-box">
      <SimpleGrid columns={[1, 1, 5, 5]} gap={2}>
        <ResponsiveInfo title="form:name">
          <i>{dt?.title || t("common:unknown")}</i>
        </ResponsiveInfo>

        <ResponsiveInfo title="form:species_groups">
          <SpeciesGroupBox
            id={parseInt(dt?.taxonomicCoverageGroupIds)}
            canEdit={false}
            speciesGroups={speciesGroups
              ?.filter((g) => g.name !== undefined && g.id !== undefined)
              .map((g) => ({ label: g.name as string, value: g.id as number }))}
            observationId={dt?.id}
          />
        </ResponsiveInfo>

        <ResponsiveInfo title="form:place">{dt?.geographicalCoveragePlaceName}</ResponsiveInfo>

        {!isSpecies && (
          <ResponsiveInfo title="common:observed_on">
            <Stack direction={"row"}>
              <Text mr={1}>
                {dt?.temporalCoverageDateAccuracy === DATE_ACCURACY.UNKNOWN
                  ? t("common:unknown")
                  : formatDateReadableFromUTC(dt?.temporalCoverageFromDate)}
              </Text>
              {dt?.temporalCoverageDateAccuracy === DATE_ACCURACY.ACCURATE && (
                <Tooltip
                  title={t("form:date_accuracy_options.accurate")}
                  // shouldWrapChildren={true}
                  showArrow={true}
                >
                  <CheckIcon color="green.500" size={"sm"} />
                </Tooltip>
              )}
            </Stack>
          </ResponsiveInfo>
        )}

        <ResponsiveInfo title="form:created_on">
          <Stack direction={"row"}>
            <Text mr={1}>{formatDateReadableFromUTC(dt?.createdOn)}</Text>
          </Stack>
        </ResponsiveInfo>
        {dt?.description && (
          <ResponsiveInfo title="form:description.title">
            <Prose>
              <Box
                gridColumn="2/5"
                dangerouslySetInnerHTML={{
                  __html: getInjectableHTML(dt?.description)
                }}
              />
            </Prose>
          </ResponsiveInfo>
        )}
        {dt?.summary && (
          <ResponsiveInfo title="datatable:summary">
            <Prose>
              <Box
                gridColumn="2/5"
                dangerouslySetInnerHTML={{
                  __html: getInjectableHTML(dt?.summary)
                }}
              />
            </Prose>
          </ResponsiveInfo>
        )}

        {dt?.geographicalCoverageLocationScale && (
          <ResponsiveInfo title="datatable:location_scale">
            <Box gridColumn="2/5">
              {covertToSentenceCase(dt?.geographicalCoverageLocationScale)}
            </Box>
          </ResponsiveInfo>
        )}
        {dt?.methods && (
          <ResponsiveInfo title="datatable:methods">
            <Prose>
              <Box
                gridColumn="2/5"
                dangerouslySetInnerHTML={{
                  __html: getInjectableHTML(dt?.methods)
                }}
              />
            </Prose>
          </ResponsiveInfo>
        )}
        {dt?.partyAttributions && (
          <ResponsiveInfo title="datatable:attribution">
            <Prose>
              <Box
                gridColumn="2/5"
                dangerouslySetInnerHTML={{
                  __html: getInjectableHTML(dt?.partyAttributions)
                }}
              />
            </Prose>
          </ResponsiveInfo>
        )}
        {dt?.project && (
          <ResponsiveInfo title="datatable:project">
            <Box gridColumn="2/5">{covertToSentenceCase(dt?.project)}</Box>
          </ResponsiveInfo>
        )}

        {dt?.basisOfData && (
          <ResponsiveInfo title="datatable:basis_of_data">
            <Box gridColumn="2/5">{covertToSentenceCase(dt?.basisOfData)}</Box>
          </ResponsiveInfo>
        )}
        {dt?.basisOfRecord && (
          <ResponsiveInfo title="datatable:basis_of_record">
            <Box gridColumn="2/5">{covertToSentenceCase(dt?.basisOfRecord)}</Box>
          </ResponsiveInfo>
        )}
        {dt?.dataTableType && (
          <ResponsiveInfo title="datatable:type">
            <Box gridColumn="2/5">
              {DATATABLE_TYPE_LABEL[dt.dataTableType]
                ? t(DATATABLE_TYPE_LABEL[dt.dataTableType])
                : covertToSentenceCase(dt?.dataTableType)}
            </Box>
          </ResponsiveInfo>
        )}

        {!isSpecies && (
          <ResponsiveInfo title="datatable:is_verified">
            <Stack direction={"row"}>
              {dt?.isVerified ? (
                <CheckIcon color="green.500" size={"sm"} />
              ) : (
                <CrossIcon color="red.500" size={"sm"} />
              )}
            </Stack>
          </ResponsiveInfo>
        )}
      </SimpleGrid>
    </Box>
  );
}
