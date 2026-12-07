import { Button } from "@chakra-ui/react";
import { axGetTaxonRanks } from "@services/taxonomy.service";
import useTranslation from "next-translate/useTranslation";
import { useEffect, useState } from "react";

import { Alert } from "@/components/ui/alert";
import {
  DialogBody,
  DialogCloseTrigger,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogRoot
} from "@/components/ui/dialog";

import useTaxonFilter, { TaxonFilterContext, useModalTaxonLoader } from "../../use-taxon";
import { TaxonModalTabs } from "./tabs";

interface TaxonShowModalProps {
  taxonId?: any;
  onClose?: () => void;
}

export default function TaxonShowModal({
  taxonId: propTaxonId,
  onClose: propOnClose
}: TaxonShowModalProps = {}) {
  const { t } = useTranslation();
  const context = useTaxonFilter();

  const isStandalone = propTaxonId !== undefined || propOnClose !== undefined;

  const [taxonRanks, setTaxonRanks] = useState<any[]>([]);

  // the list page's provider loads the taxon itself, so only load here when standalone
  const standaloneTaxon = useModalTaxonLoader(isStandalone ? propTaxonId : undefined);
  const modalTaxonStatus = isStandalone ? standaloneTaxon.status : context.modalTaxonStatus;
  const reloadModalTaxon = isStandalone ? standaloneTaxon.reload : context.reloadModalTaxon;

  useEffect(() => {
    if (isStandalone && propTaxonId != null) {
      axGetTaxonRanks().then(({ success, data }) => {
        if (success && Array.isArray(data)) {
          setTaxonRanks(data.map((r) => ({ ...r, value: r.name, label: r.name })));
        }
      });
    }
  }, [isStandalone, propTaxonId]);

  const setModalTaxon = async (taxon) => {
    const data = {
      ...taxon,
      ...taxon?.taxonomyDefinition,
      taxonomyDefinition: undefined
    };
    if (data) {
      standaloneTaxon.setModalTaxon(data);
      standaloneTaxon.setStatus("ready");
    }
  };

  const showTaxon = isStandalone ? propTaxonId : context.showTaxon;

  const handleOnClose = () => {
    if (isStandalone) {
      propOnClose?.();
    } else {
      context.setShowTaxon?.(undefined);
    }
  };

  const content = (
    <DialogRoot
      open={showTaxon != null && showTaxon !== false && showTaxon !== ""}
      onOpenChange={(e) => {
        if (!e.open) handleOnClose();
      }}
      size="xl"
      scrollBehavior="inside"
    >
      <DialogContent
        maxH={{ base: "calc(100dvh - 2rem)", md: "calc(100% - 7.5rem)" }}
        m={{ base: 2, sm: "auto" }}
      >
        <DialogHeader
          fontSize={{ base: "xl", md: "2xl" }}
          fontWeight={"bold"}
          px={{ base: 4, md: 6 }}
          pt={{ base: 4, md: 6 }}
        >
          {t("taxon:modal.title")}
        </DialogHeader>
        <DialogCloseTrigger top={{ base: 3, md: 2 }} insetEnd={{ base: 3, md: 2 }} />
        <DialogBody px={{ base: 4, md: 6 }} pb={{ base: 4, md: 6 }} overflowX="hidden">
          {modalTaxonStatus === "error" && (
            <Alert
              status="error"
              mb={4}
              title="Couldn't load this taxon"
              endElement={
                <Button size="sm" variant="outline" onClick={reloadModalTaxon}>
                  Retry
                </Button>
              }
            >
              Its details, synonyms and activity can't be shown. Check your connection and retry.
            </Alert>
          )}
          <TaxonModalTabs />
        </DialogBody>
        <DialogFooter px={{ base: 4, md: 6 }} pb={{ base: 4, md: 6 }}>
          <Button colorPalette="blue" onClick={handleOnClose}>
            {t("common:close")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </DialogRoot>
  );

  if (isStandalone) {
    return (
      <TaxonFilterContext.Provider
        value={{
          showTaxon: propTaxonId,
          setShowTaxon: (val) => {
            if (!val) handleOnClose();
          },
          modalTaxon: standaloneTaxon.modalTaxon,
          setModalTaxon,
          modalTaxonStatus: standaloneTaxon.status,
          reloadModalTaxon: standaloneTaxon.reload,
          taxonRanks
        }}
      >
        {content}
      </TaxonFilterContext.Provider>
    );
  }

  return content;
}
