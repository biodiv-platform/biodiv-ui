import { authorizedPageSSR } from "@components/auth/auth-redirect";
import NameMatchingComponent from "@components/pages/taxonomy/name-matching";
import { Role } from "@interfaces/custom";

import { axGetTaxonRanks } from "@/services/taxonomy.service";
import { hasAccess } from "@/utils/auth";

export default function NameMatching({ taxonRanksMeta }) {
  return <NameMatchingComponent ranks={taxonRanksMeta} />;
}

NameMatching.getInitialProps = async (ctx) => {
  authorizedPageSSR([Role.Any], ctx, false);

  // authorizedPageSSR has already sent the redirect to the login page
  if (!hasAccess([Role.Any], ctx)) return { taxonRanksMeta: [] };

  const { data } = await axGetTaxonRanks();

  return { taxonRanksMeta: data };
};
