import { selectStyles } from "@components/form/configs";
import { ClearIndicator } from "@components/form/configs";
import { axSearchFilterByName } from "@services/esmodule.service";
import { MENU_PORTAL_TARGET } from "@static/constants";
import debounce from "debounce-promise";
import useTranslation from "next-translate/useTranslation";
import { useMemo, useState } from "react";
import Select, { components } from "react-select";
import AsyncSelect from "react-select/async";

export interface FilterMultiSelectProps {
  label?: string;
  filterKeyList;
  useIndexFilter;
  translateKey?: string;
  filterKey: string;
  searchQuery?: (q: any) => Promise<any[] | undefined>;
  optionsComponent?: ({ children, ...props }: any) => JSX.Element;
  isMulti?: boolean;
  options?;
}

// Height of a full menu (react-select's default) with its margin
const MENU_HEIGHT = 320;

const DefaultOptionComponent = (p: any) => <components.Option {...p} />;

const arrayToOptions = (options) => options && options.map((value) => ({ value, label: value }));

export default function FilterMultiSelectInput({
  label,
  filterKeyList,
  useIndexFilter,
  filterKey,
  isMulti,
  searchQuery,
  optionsComponent,
  options
}: FilterMultiSelectProps) {
  const { t } = useTranslation();

  const { filter, addFilter, removeFilter } = useIndexFilter();

  const S: any = options?.length ? Select : AsyncSelect;

  const searchKey = filterKeyList[filterKey].searchKey || filterKey;

  const onQuery = debounce(
    (q) => axSearchFilterByName(q, searchKey, filterKeyList.index, true),
    200
  );

  const defaultValue = useMemo(
    () => (filter?.f?.[filterKey] ? arrayToOptions([filter.f[filterKey].toString()]) : []),
    []
  );

  const [menuPlacement, setMenuPlacement] = useState<"top" | "bottom">("bottom");

  // Opens upwards when a full menu doesn't fit below. react-select's "auto" decides this
  // before the search results arrive, when the menu is still small.
  const handleOnMenuOpen = () => {
    const box = document.getElementById(filterKey)?.getBoundingClientRect();
    const opensUp = !!box && window.innerHeight - box.bottom < MENU_HEIGHT && box.top > MENU_HEIGHT;
    setMenuPlacement(opensUp ? "top" : "bottom");
  };

  const handleOnChange = (values) => {
    if (values?.label) {
      addFilter(filterKey, values.label);
    } else {
      removeFilter(filterKey);
    }
  };

  return (
    <S
      name={filterKey}
      inputId={filterKey}
      noOptionsMessage={() => null}
      defaultValue={defaultValue}
      isClearable={true}
      isMulti={isMulti}
      isSearchable={true}
      loadOptions={searchQuery || onQuery}
      menuPortalTarget={MENU_PORTAL_TARGET}
      // Fixed to the window, so an open menu never adds a scrollbar to the page
      menuPosition="fixed"
      menuPlacement={menuPlacement}
      onMenuOpen={handleOnMenuOpen}
      onChange={handleOnChange}
      components={{
        Option: optionsComponent || DefaultOptionComponent,
        ClearIndicator,
        DropdownIndicator: () => null,
        IndicatorSeparator: () => null
      }}
      options={arrayToOptions(options)}
      placeholder={label || t("form:min_three_chars")}
      styles={selectStyles}
    />
  );
}

FilterMultiSelectInput.whyDidYouRender = true;
