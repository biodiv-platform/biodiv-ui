import { SPECIES_NO_MEDIA } from "@static/species";
import { covertToSentenceCase } from "@utils/text";
import useTranslation from "next-translate/useTranslation";

import useSpeciesList from "../../use-species-list";
import CheckboxFilterPanel from "../shared/checkbox";

export default function MediaFilter() {
  const { t } = useTranslation();
  const {
    speciesData: { ag }
  } = useSpeciesList();

  const OPTIONS = Object.keys(ag?.groupMediaType || [])?.map((val) => ({
    label: val === SPECIES_NO_MEDIA ? t("filters:media.no_media") : covertToSentenceCase(val),
    value: val,
    stat: ag?.groupMediaType[val]
  }));

  return (
    <CheckboxFilterPanel
      translateKey="filters:media."
      filterKey="mediaFilter"
      options={OPTIONS}
      statKey="groupMediaType"
      skipOptionsTranslation={true}
      exclusiveValue={SPECIES_NO_MEDIA}
    />
  );
}
