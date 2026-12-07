import { authorizedPageSSP } from "@/components/auth/auth-redirect";
import SpeciesBatchUploadComponent from "@/components/pages/species/batch-upload";
import { Role } from "@/interfaces/custom";
import { axGetAllFieldsMeta } from "@/services/species.service";
import { getLanguageId } from "@/utils/i18n";

// License, language and contributor matching happens in POST /v1/species/batch/preview
const SpeciesBatchUpload = ({ fieldsMeta }) => (
  <SpeciesBatchUploadComponent fieldsMeta={fieldsMeta} />
);

export const getServerSideProps = async (ctx) => {
  const redirect = authorizedPageSSP([Role.Admin], ctx);
  if (redirect) return redirect;

  const langId = getLanguageId(ctx.locale)?.ID;
  const fieldsMeta = await axGetAllFieldsMeta({ langId });

  return { props: { fieldsMeta: fieldsMeta.data } };
};

export default SpeciesBatchUpload;
