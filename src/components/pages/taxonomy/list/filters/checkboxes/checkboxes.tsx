import { Box, CheckboxGroup, Image, Stack } from "@chakra-ui/react";
import { getTraitIcon } from "@utils/media";
import { toHumanString } from "human-readable-numbers";
import useTranslation from "next-translate/useTranslation";

import { Checkbox } from "@/components/ui/checkbox";

import useTaxonFilter from "../../use-taxon";

export interface FilterCheckboxesProps {
  filterKey;
  label?;
  translateKey?;
  options;
  skipOptionsTranslation?: boolean;
  statKey?: string;
}

export function FilterCheckboxes({
  filterKey,
  translateKey,
  options,
  skipOptionsTranslation,
  statKey
}: FilterCheckboxesProps) {
  const { filter, addFilter, removeFilter, taxonListData } = useTaxonFilter();
  const stats = statKey ? taxonListData?.ag?.[statKey] : undefined;
  const defaultValue = filter?.[filterKey] ? filter?.[filterKey]?.split(",") : [];
  const { t } = useTranslation();

  const handleOnChange = (v) => {
    if (v.length > 0) {
      addFilter(filterKey, v.toString());
    } else {
      removeFilter(filterKey);
    }
  };

  return (
    <>
      <CheckboxGroup
        defaultValue={defaultValue}
        onValueChange={handleOnChange}
        colorPalette={"blue"}
      >
        <Stack>
          {options.map(({ label, value, valueIcon, color }) => (
            <Checkbox key={label} value={value} alignItems="baseline">
              {color && (
                <Box display="inline-flex" bg={color} h="1rem" w="1rem" mr={1} borderRadius="lg" />
              )}
              {valueIcon && (
                <Image
                  src={getTraitIcon(valueIcon, 20)}
                  alt=""
                  boxSize="1.25rem"
                  objectFit="contain"
                  display="inline"
                  verticalAlign="center"
                  mr={1}
                />
              )}
              {skipOptionsTranslation ? label || value : t(translateKey + label)}
              {stats && (
                <Box as="span" color="gray.500" title={stats[value] || 0}>
                  {` - ${toHumanString(stats[value] || 0)}`}
                </Box>
              )}
            </Checkbox>
          ))}
        </Stack>
      </CheckboxGroup>
    </>
  );
}
