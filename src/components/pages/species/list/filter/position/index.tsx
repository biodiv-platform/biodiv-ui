import { TAXON_POSITION } from "@static/taxon";

import CheckboxFilterPanel from "../shared/checkbox";

export default function PositionFilter() {
  return (
    <CheckboxFilterPanel
      translateKey="taxon:position."
      filterKey="position"
      options={TAXON_POSITION}
      statKey="groupPosition"
      skipOptionsTranslation={true}
    />
  );
}
