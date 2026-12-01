import { BasicTable } from "@components/@core/table";
import Loading from "@components/pages/common/loading";
import { Role } from "@interfaces/custom";
import { hasAccess } from "@utils/auth";
import { useEffect, useMemo, useState } from "react";
import InfiniteScroll from "react-infinite-scroll-component";

import useSpeciesList from "../../use-species-list";
import { speciesTableMetaData } from "./table-metadata";

export default function TableView() {
  const {
    speciesData,
    species: speciesGroups,
    getCheckboxProps,
    hasUgAccess,
    selectAll,
    nextPage
  } = useSpeciesList();
  const [canEdit, setCanEdit] = useState(false);

  const groupOptions = useMemo(
    () =>
      speciesGroups
        ?.filter((g) => g.name !== undefined && g.id !== undefined)
        .map((g) => ({ label: g.name as string, value: g.id as number })),
    [speciesGroups]
  );

  const [fieldData, setFieldData] = useState<any[]>(speciesData?.l);
  const [tableMeta, setTableMeta] = useState(
    speciesTableMetaData(speciesData?.l, groupOptions, canEdit)
  );

  useEffect(() => {
    setCanEdit(hasAccess([Role.Admin]) || hasUgAccess || false);
  }, [hasUgAccess]);

  useEffect(() => {
    setFieldData(speciesData?.l);
    setTableMeta(speciesTableMetaData(speciesData?.l, groupOptions, canEdit));
  }, [selectAll, speciesData.l.length, groupOptions, canEdit]);

  return (
    <InfiniteScroll
      dataLength={speciesData.l.length}
      next={nextPage}
      hasMore={speciesData.hasMore}
      loader={<Loading />}
      scrollableTarget="items-container"
    >
      {fieldData && (
        <BasicTable
          getCheckboxProps={getCheckboxProps}
          translateHeader
          data={fieldData || []}
          columns={tableMeta}
        />
      )}
    </InfiniteScroll>
  );
}
