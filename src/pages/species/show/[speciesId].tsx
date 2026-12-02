import SpeciesShowPageComponent from "@components/pages/species/show";
import { axGroupList } from "@services/app.service";
import { axGetspeciesGroups } from "@services/observation.service";
import { axGetLicenseList } from "@services/resources.service";
import {
  axGetAllFieldsMeta,
  axGetAllTraitsMetaByTaxonId,
  axGetSpeciesById
} from "@services/species.service";
import { absoluteUrl } from "@utils/basic";
import { getLanguageId } from "@utils/i18n";
import { normalizeSpeciesPayload } from "@utils/species";

const SpeciesShowPage = ({ species, licensesList }) => (
  <SpeciesShowPageComponent species={species} licensesList={licensesList} />
);

// This page is cached at the CDN for all visitors, so nothing here may depend on the user;
// permissions are fetched in the browser by SpeciesShowPageComponent
export const getServerSideProps = async (ctx) => {
  const currentLocaleId = getLanguageId(ctx.locale)?.ID;

  // const langId = SITE_CONFIG.SPECIES.MULTILINGUAL_FIELDS
  //   ? currentLocaleId
  //   : SITE_CONFIG.LANG.DEFAULT_ID;

  const aURL = absoluteUrl(ctx).href;
  const { currentGroup } = await axGroupList(aURL, currentLocaleId);

  const [fieldsMeta, speciesData, speciesGroupsData, licensesList] = await Promise.all([
    axGetAllFieldsMeta({ langId: currentLocaleId, userGroupId: currentGroup.groupId }),
    axGetSpeciesById(ctx.query.speciesId, currentGroup.groupId),
    axGetspeciesGroups(),
    axGetLicenseList()
  ]);

  if (!speciesData.success) return { notFound: true };

  const traitsMeta = await axGetAllTraitsMetaByTaxonId(
    speciesData.data.species.taxonConceptId,
    getLanguageId(ctx.locale)?.ID
  );

  const species = normalizeSpeciesPayload(
    fieldsMeta.data,
    traitsMeta.data,
    speciesData.data,
    speciesGroupsData.data
  );

  return {
    props: {
      licensesList: licensesList.data,
      species
    }
  };
};

export default SpeciesShowPage;
