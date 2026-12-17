import { DataTableFilterContextProvider } from "@components/pages/datatable/common/use-datatable-filter";
import { DEFAULT_PARAMS } from "@components/pages/datatable/common/use-datatableObservation-filter";
import DataTableListPageComponent from "@components/pages/datatable/list";
import SITE_CONFIG from "@configs/site-config";
import { axGroupList } from "@services/app.service";
import { axGetDataTableList } from "@services/datatable.service";
import { axGetspeciesGroups } from "@services/observation.service";
import { DATATABLE_TYPE } from "@static/datatable";
import { absoluteUrl } from "@utils/basic";
import { getLanguageId } from "@utils/i18n";

function DataTableListPage({ dataTableData, initialFilterParams, speciesGroups }) {
  return (
    <DataTableFilterContextProvider
      key={initialFilterParams?.type}
      filter={initialFilterParams}
      species={speciesGroups}
      dataTableData={dataTableData}
    >
      <DataTableListPageComponent />
    </DataTableFilterContextProvider>
  );
}

DataTableListPage.config = {
  footer: false
};

export const getServerSideProps = async (ctx) => {
  const aURL = absoluteUrl(ctx).href;
  const {
    currentGroup: { groupId }
  } = await axGroupList(aURL, getLanguageId(ctx.locale)?.ID ?? SITE_CONFIG.LANG.DEFAULT_ID);

  // Observations → Datatables and Species → Datatables each show only their own type
  const type =
    ctx.query.type === DATATABLE_TYPE.SPECIES
      ? DATATABLE_TYPE.SPECIES
      : DATATABLE_TYPE.OBSERVATIONS;
  const initialFilterParams = { ...DEFAULT_PARAMS, ...ctx.query, type, userGroupId: groupId };
  const { data } = await axGetDataTableList(initialFilterParams);
  const { data: speciesGroups } = await axGetspeciesGroups();

  return {
    props: {
      dataTableData: {
        l: data.list || [],
        n: data.count || 0,
        hasMore: true
      },
      speciesGroups,
      initialFilterParams
    }
  };
};

export default DataTableListPage;
