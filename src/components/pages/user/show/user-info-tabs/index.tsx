import { Box, Skeleton, Tabs } from "@chakra-ui/react";
import dynamic from "next/dynamic";
import useTranslation from "next-translate/useTranslation";

const UserAbout = dynamic(() => import("./about/user-about"), { ssr: false });
const UserLocationMap = dynamic(() => import("./about/user-location-map"), {
  ssr: false,
  loading: () => <Skeleton h="22rem" borderRadius="md" mb={4} />
});
const ObservationTab = dynamic(() => import("./observation"), { ssr: false });
const UserGroupListTab = dynamic(() => import("./usergroup"), { ssr: false });

export default function UserInfoTabs({ user }) {
  const { t } = useTranslation();

  return (
    <Box gridColumn={{ md: "2/5" }} mb={8}>
      <Tabs.Root defaultValue="about" lazyMount>
        <Tabs.List>
          <Tabs.Trigger value="about">👤 {t("user:about")}</Tabs.Trigger>
          <Tabs.Trigger value="observation">🐾 {t("user:observations.title")}</Tabs.Trigger>
          <Tabs.Trigger value="usergroups">👥 {t("common:usergroups")}</Tabs.Trigger>
        </Tabs.List>
        <Tabs.Content value="about" px={0}>
          <UserLocationMap coordinates={[user.longitude, user.latitude]} />
          <UserAbout user={user} />
        </Tabs.Content>
        <Tabs.Content value="observation" px={0}>
          <ObservationTab userId={user.id} />
        </Tabs.Content>
        <Tabs.Content value="usergroups" px={0}>
          <UserGroupListTab />
        </Tabs.Content>
      </Tabs.Root>
    </Box>
  );
}
