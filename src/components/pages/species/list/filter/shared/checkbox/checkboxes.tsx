import { CheckboxGroup, Image, Input, Stack } from "@chakra-ui/react";
import { getTraitIcon } from "@utils/media";
import useTranslation from "next-translate/useTranslation";
import { useState } from "react";
import { LuSearch } from "react-icons/lu";

import { Checkbox } from "@/components/ui/checkbox";
import { InputGroup } from "@/components/ui/input-group";

import useSpeciesList from "../../../use-species-list";
import FilterStat from "../stat";

export interface FilterCheckboxesProps {
  filterKey;
  label?;
  translateKey?;
  statKey?;
  options;
  skipTitleTranslation?: boolean;
  skipOptionsTranslation?: boolean;
  showStat?: boolean;
  showSearch?: boolean;
  /** Option that can't be combined with the others: picking it clears them, and vice versa */
  exclusiveValue?: string;
}

export default function FilterCheckboxes({
  filterKey,
  translateKey,
  statKey,
  options,
  showStat = true,
  skipOptionsTranslation,
  showSearch,
  exclusiveValue
}: FilterCheckboxesProps) {
  const { filter, addFilter, removeFilter } = useSpeciesList();
  const selected: string[] = filter?.f?.[filterKey]
    ? filter.f[filterKey].toString().split(",")
    : [];
  const { t } = useTranslation();
  const [filteredOptions, setFilteredOptions] = useState(options);

  const handleOnChange = (values) => {
    let v = values;
    if (exclusiveValue && v.length > 1 && v.includes(exclusiveValue)) {
      v = selected.includes(exclusiveValue)
        ? v.filter((o) => o !== exclusiveValue)
        : [exclusiveValue];
    }
    if (v.length > 0) {
      addFilter(filterKey, v.toString());
    } else {
      removeFilter(filterKey);
    }
  };

  const handleOnSearch = (e) => {
    const searchQuery = e?.target?.value.toLowerCase();
    setFilteredOptions(options.filter(({ label }) => label.toLowerCase().includes(searchQuery)));
  };

  return (
    <>
      {showSearch && (
        <InputGroup width={"full"} pr={4} mb={2} startElement={<LuSearch color="gray.300" />}>
          <Input type="text" placeholder={t("common:search")} onChange={handleOnSearch} />
        </InputGroup>
      )}
      <CheckboxGroup value={selected} onValueChange={handleOnChange} colorPalette={"blue"}>
        <Stack>
          {filteredOptions.map(({ label, value, valueIcon }) => (
            <Checkbox mr={4} key={label} value={value} alignItems="baseline">
              {valueIcon && (
                <Image
                  src={getTraitIcon(valueIcon, 20)}
                  boxSize="1.25rem"
                  objectFit="contain"
                  display="inline"
                  verticalAlign="center"
                  mr={1}
                />
              )}
              {skipOptionsTranslation ? label || value : t(translateKey + label)}
              {showStat && <FilterStat statKey={statKey} subStatKey={value || label} />}
            </Checkbox>
          ))}
        </Stack>
      </CheckboxGroup>
    </>
  );
}
