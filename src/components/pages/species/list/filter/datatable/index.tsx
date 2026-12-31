import useSpeciesList from "@components/pages/species/list/use-species-list";
import { SPECIES_FILTER_KEY } from "@static/species";

import CheckboxFilterPanel from "../shared/multi-select-search";

export default function DatatableFilter() {
  return (
    <CheckboxFilterPanel
      filterKey={SPECIES_FILTER_KEY.dataTableName.filterKey}
      filterKeyList={SPECIES_FILTER_KEY}
      useIndexFilter={useSpeciesList}
      translateKey="filters:dataset_filter.datatable.title"
    />
  );
}
