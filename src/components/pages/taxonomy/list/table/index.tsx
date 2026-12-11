import { Box, Button, Flex, Link, Text } from "@chakra-ui/react";
import { BasicTable } from "@components/@core/table";
import { format } from "indian-number-format";
import useTranslation from "next-translate/useTranslation";
import { useEffect, useState } from "react";
import { LuExternalLink } from "react-icons/lu";
import InfiniteScroll from "react-infinite-scroll-component";

import Loading from "@/components/pages/common/loading";
import useGlobalState from "@/hooks/use-global-state";
import DownloadIcon from "@/icons/download";
import { Role } from "@/interfaces/custom";
import { axTaxonomyListDownload } from "@/services/taxonomy.service";
import { hasAccess } from "@/utils/auth";
import notification, { NotificationType } from "@/utils/notification";

import useTaxonFilter from "../use-taxon";
import { taxonTableMetaData } from "./table-metadata";

export default function TaxonListTable() {
  const { taxonListData, onSelectionChange, nextPage, filter } = useTaxonFilter();
  const { user } = useGlobalState();
  const { t } = useTranslation();
  const [isDownloading, setIsDownloading] = useState(false);
  const [fieldData, setFieldData] = useState<any[]>(taxonListData?.l);

  const [tableMeta, setTableMeta] = useState(taxonTableMetaData(taxonListData?.l));

  const canEdit = hasAccess([Role.Admin]);

  useEffect(() => {
    setFieldData(taxonListData?.l);
    setTableMeta(taxonTableMetaData(taxonListData?.l));
  }, [taxonListData.l.length]);

  // same flow as the species list download: the file is built on the server and mailed
  const onListDownload = async () => {
    const { offsetPath, offsetId, showTaxon, limit, view, ...listFilter } = filter || {};
    setIsDownloading(true);
    const { success } = await axTaxonomyListDownload({ authorId: user?.id, ...listFilter });
    setIsDownloading(false);

    if (success) {
      notification(
        <>
          {"Your file is being generated. When it is ready, you will be notified by email and a download link will appear in"}{" "}
          <Link href="/user/download-logs">
            {t("header:menu_secondary.more.download_logs")} <LuExternalLink />
          </Link>
        </>,
        NotificationType.Success
      );
    } else {
      notification(t("observation:download.error"));
    }
  };

  return (
    <InfiniteScroll
      dataLength={taxonListData.l.length}
      next={nextPage}
      hasMore={taxonListData.hasMore}
      loader={<Loading />}
      scrollableTarget="items-container"
    >
      {fieldData && (
        <>
        <Flex justify="space-between" alignItems="center" gap={4} my={2}>
          <Box>
            {taxonListData.count != -1 && (
              <Text color="gray.600">
                {format(taxonListData.count)} {"Taxon Names Found"}
              </Text>
            )}
          </Box>
          {canEdit && (
            <Button
              variant="outline"
              colorPalette="blue"
              size="sm"
              onClick={onListDownload}
              loading={isDownloading}
            >
              <DownloadIcon />
              {"Download"}
            </Button>
          )}
        </Flex>
        <BasicTable
          data={fieldData || []}
          columns={tableMeta}
          translateHeader
          size="sm"
          {...(canEdit && {
            isSelectable: true,
            onSelectionChange
          })}
        />
        </>
      )}
    </InfiniteScroll>
  );
}