import { UserGroupIbpExtended } from "@interfaces/custom";
import { axCheckUserGroupMember } from "@services/app.service";
import { axGetTree } from "@services/app.service";
import { AUTHWALL } from "@static/events";
import { getParsedUser } from "@utils/auth";
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore
} from "react";
import { useListener } from "react-gbus";
import { useDeepCompareMemo } from "use-deep-compare";

import { axGetSiteInfo } from "@/services/utility.service";

interface GlobalStateContextProps {
  user?;
  setUser;
  isLoggedIn: boolean;

  groups?: UserGroupIbpExtended[];

  currentGroup: UserGroupIbpExtended;
  isCurrentGroupMember?: boolean;
  setIsCurrentGroupMember;
  languageId?;

  open?;
  setOpen?;

  announcement?;
  setAnnouncement?;

  nameMatchingFile?;
  setNameMatchingFile?;

  pages?;
  setPages?;
  getPageTree?;

  siteInfo?;
  setSiteInfo?;
}

interface GlobalStateProviderProps {
  initialState;
  children;
}

const fetchPageTree = async (userGroupId, languageId) => {
  const { data } = await axGetTree({ userGroupId, languageId });
  return data;
};

const subscribeToCookie = () => () => {};
const getCookieSnapshot = () => document.cookie;
const getServerCookieSnapshot = () => null;

const GlobalStateContext = createContext<GlobalStateContextProps>({} as GlobalStateContextProps);

export const GlobalStateProvider = ({ initialState, children }: GlobalStateProviderProps) => {
  const [user, setUser] = useState<any>(initialState.user || {});
  const [pages, setPages] = useState<any[]>([]);
  const [isCurrentGroupMember, setIsCurrentGroupMember] = useState<boolean>();
  const [open, setOpen] = useState(true);
  const [announcement, setAnnouncement] = useState(initialState.announcement || {});
  const [nameMatchingFile, setNameMatchingFile] = useState(initialState.nameMatchingFile || null);
  const [siteInfo, setSiteInfo] = useState(initialState.siteInfo || {});

  const isLoggedIn = useMemo(() => !!user.id, [user]);

  const languageId = initialState.languageId;
  const currentGroupId = initialState.currentGroup?.id;
  const currentGroupGroupId = initialState.currentGroup?.groupId;
  const userId = user?.id;

  const incomingNameMatchingFile = initialState.nameMatchingFile;
  const [syncedNameMatchingFileName, setSyncedNameMatchingFileName] = useState(
    incomingNameMatchingFile?.fileName
  );
  if (syncedNameMatchingFileName !== incomingNameMatchingFile?.fileName) {
    setSyncedNameMatchingFileName(incomingNameMatchingFile?.fileName);
    setNameMatchingFile(incomingNameMatchingFile || null);
    // show the notification of a new file even if the user closed the earlier ones
    if (incomingNameMatchingFile) setOpen(true);
  }

  useEffect(() => {
    if (!isLoggedIn) return;
    let ignore = false;
    axCheckUserGroupMember(currentGroupId).then((isMember) => {
      if (!ignore) setIsCurrentGroupMember(isMember);
    });
    return () => {
      ignore = true;
    };
  }, [currentGroupId, isLoggedIn, userId]);

  const getPageTree = async () => {
    try {
      setPages(await fetchPageTree(currentGroupGroupId, languageId));
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    let ignore = false;
    fetchPageTree(currentGroupGroupId, languageId)
      .then((data) => {
        if (!ignore) setPages(data);
      })
      .catch((e) => console.error(e));
    return () => {
      ignore = true;
    };
  }, [currentGroupGroupId, languageId]);

  useEffect(() => {
    let ignore = false;
    axGetSiteInfo(languageId)
      .then((response) => {
        if (!ignore) setSiteInfo(response.data);
      })
      .catch((e) => console.error("Error fetching home info:", e));
    return () => {
      ignore = true;
    };
  }, [languageId]);

  const initialUserId = initialState.user?.id;
  const cookie = useSyncExternalStore(
    subscribeToCookie,
    getCookieSnapshot,
    getServerCookieSnapshot
  );
  const [cookieSyncedFor, setCookieSyncedFor] = useState<{ initialUserId } | null>(null);
  if (cookie !== null && (!cookieSyncedFor || cookieSyncedFor.initialUserId !== initialUserId)) {
    setCookieSyncedFor({ initialUserId });
    const cookieUser = getParsedUser();
    if (cookieUser.id !== user.id) {
      setUser(cookieUser);
    }
  }

  useListener(() => {
    setUser(getParsedUser());
  }, [AUTHWALL.SUCCESS]);

  const valueMemo = useDeepCompareMemo(
    () => ({
      groups: initialState.groups,
      currentGroup: initialState.currentGroup,
      isCurrentGroupMember,
      setIsCurrentGroupMember,

      pages,
      setPages,
      getPageTree,

      user,
      setUser,
      isLoggedIn,

      languageId: initialState.languageId,

      open,
      setOpen,

      announcement,
      setAnnouncement,

      nameMatchingFile,
      setNameMatchingFile,

      siteInfo,
      setSiteInfo
    }),
    [
      initialState.groups,
      initialState.currentGroup,
      initialState.languageId,
      pages,
      user,
      isLoggedIn,
      isCurrentGroupMember,
      open,
      announcement,
      nameMatchingFile,
      siteInfo
    ]
  );

  return <GlobalStateContext.Provider value={valueMemo}>{children}</GlobalStateContext.Provider>;
};

export default function useGlobalState() {
  return useContext(GlobalStateContext);
}
