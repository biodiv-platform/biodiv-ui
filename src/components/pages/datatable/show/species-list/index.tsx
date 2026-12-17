import { Box, Text } from "@chakra-ui/react";
import BlueLink from "@components/@core/blue-link";
import ScientificName from "@components/@core/scientific-name";
import { BasicTable } from "@components/@core/table";
import Loading from "@components/pages/common/loading";
import { axGetSpeciesByDatatableId } from "@services/species.service";
import useTranslation from "next-translate/useTranslation";
import { useCallback, useEffect, useState } from "react";
import InfiniteScroll from "react-infinite-scroll-component";

const PAGE_SIZE = 20;

const columns = [
  {
    Header: "datatable:table.species_id",
    accessor: "id",
    Cell: ({ value }) => <BlueLink href={`/species/show/${value}`}>{value}</BlueLink>
  },
  {
    Header: "datatable:table.scientific_name",
    accessor: "title",
    Cell: ({ value }) => (
      <Text>
        <ScientificName value={value} />
      </Text>
    )
  }
];

/**
 * Species linked to a species datatable (species.data_table_id), loaded page by page
 */
export default function SpeciesList({ datatableId }) {
  const { t } = useTranslation();
  const [species, setSpecies] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [isLoading, setIsLoading] = useState(true);

  const fetchPage = useCallback(
    async (offset) => {
      const { success, data } = await axGetSpeciesByDatatableId(datatableId, offset, PAGE_SIZE);
      if (success) {
        setSpecies((prev) => (offset === 0 ? data.list : [...prev, ...data.list]));
        setTotal(data.total);
      }
      setIsLoading(false);
    },
    [datatableId]
  );

  useEffect(() => {
    setIsLoading(true);
    fetchPage(0);
  }, [fetchPage]);

  if (isLoading) return <Loading />;

  if (!species.length) {
    return (
      <Box className="white-box" p={4} mb={4}>
        {t("datatable:no_species")}
      </Box>
    );
  }

  return (
    <Box className="white-box" id="scrollableSpeciesDiv" maxH={350} overflow="auto" mb={4}>
      <InfiniteScroll
        dataLength={species.length}
        next={() => fetchPage(species.length)}
        style={{ overflow: "unset" }}
        hasMore={species.length < total}
        loader={<Loading />}
        scrollableTarget="scrollableSpeciesDiv"
      >
        <BasicTable translateHeader data={species} columns={columns} />
      </InfiniteScroll>
    </Box>
  );
}
