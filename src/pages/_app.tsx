import "../styles/global.css";

import { ChakraProvider } from "@chakra-ui/react";
import Footer from "@components/@core/container/footer";
import Metadata from "@components/@core/container/metadata";
import NavigationMenuDark from "@components/@core/navigation-menu/dark";
import NavigationMenuLight from "@components/@core/navigation-menu/light";
import SITE_CONFIG from "@configs/site-config";
import { GlobalStateProvider } from "@hooks/use-global-state";
import { UserGroupIbp } from "@interfaces/observation";
import { axGroupList } from "@services/app.service";
import { getParsedUser } from "@utils/auth";
import { absoluteUrl } from "@utils/basic";
import App, { AppContext } from "next/app";
import dynamic from "next/dynamic";
import Router from "next/router";
import NProgress from "nprogress";
import { useEffect, useRef } from "react";
import BusProvider from "react-gbus";

import Announcement from "@/components/@core/announcements";
import { Toaster } from "@/components/ui/toaster";
import { customTheme } from "@/configs/theme";
import { axGetLatestNameMatchingFile } from "@/services/taxonomy.service";
import { axGetActiveAnnouncement } from "@/services/utility.service";

// Routes Cloudflare caches at the edge for all visitors, so their HTML must not depend on the user
const CDN_CACHED_ROUTES = [
  "/species/show/[speciesId]",
  "/group/[groupName]/species/show/[speciesId]",
  "/observation/show/[observationId]",
  "/group/[groupName]/observation/show/[observationId]"
];

const AuthWall = dynamic(() => import("@components/@core/container/authwall"), {
  ssr: false
});

interface AppProps {
  Component;
  currentGroup: UserGroupIbp;
  domain;
  groups: UserGroupIbp[];
  user;
  pageProps;
  pages;
  languageId;
  announcement;
  nameMatchingFile;
}

function MainApp({
  Component,
  currentGroup,
  domain,
  groups,
  user,
  languageId,
  announcement,
  nameMatchingFile,
  pageProps
}: AppProps) {
  const config = { header: true, footer: true, ...Component?.config };

  useEffect(() => {
    Router.events.on("routeChangeStart", () => NProgress.start());
    Router.events.on("routeChangeComplete", () => NProgress.done());
    Router.events.on("routeChangeError", () => NProgress.done());
  }, [Router]);

  useEffect(() => {
    const ensureAccessibility = () => {
      // 1. Any select missing aria-label and title
      document.querySelectorAll("select:not([aria-label]):not([title])").forEach((el) => {
        const isMap = el.closest("#mapv") || el.closest(".naksha") || el.closest(".map-container");
        el.setAttribute(
          "aria-label",
          isMap ? "Map style" : el.getAttribute("name") || "Select option"
        );
      });

      // 2. Any iframe missing title
      document.querySelectorAll("iframe:not([title])").forEach((el) => {
        el.setAttribute("title", el.getAttribute("aria-label") || "Embedded content");
      });

      // 3. Any button missing accessible text, title, and aria-label
      document.querySelectorAll("button:not([aria-label])").forEach((el) => {
        if (!el.textContent?.trim() && !el.getAttribute("title")) {
          el.setAttribute("aria-label", "Action");
        }
      });

      // 4. Any img missing alt
      document.querySelectorAll("img:not([alt])").forEach((el) => {
        el.setAttribute("alt", el.getAttribute("title") || "Image");
      });
    };

    const scheduleEnsure = () => {
      if (typeof (window as any).requestIdleCallback === "function") {
        idleId = (window as any).requestIdleCallback(ensureAccessibility, { timeout: 1000 });
      } else {
        timeoutId = setTimeout(ensureAccessibility, 200);
      }
    };

    let timeoutId: any;
    let idleId: any;
    scheduleEnsure();

    const throttledEnsure = () => {
      if (timeoutId || idleId) return;
      timeoutId = setTimeout(() => {
        timeoutId = null;
        ensureAccessibility();
      }, 300);
    };

    const observer = new MutationObserver(throttledEnsure);

    observer.observe(document.body, { childList: true, subtree: true });

    return () => {
      if (timeoutId) clearTimeout(timeoutId);
      if (idleId && typeof (window as any).cancelIdleCallback === "function") {
        (window as any).cancelIdleCallback(idleId);
      }
      observer.disconnect();
    };
  }, []);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const origError = console.error;
      console.error = (...args) => {
        console.warn(...args);
      };
      return () => {
        console.error = origError;
      };
    }
  }, []);

  const headerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = headerRef.current;
    if (!el) return;

    const setHeight = () => {
      document.documentElement.style.setProperty("--heading-height", `${el.offsetHeight}px`);
    };

    setHeight(); // set initial value immediately

    const ro = new ResizeObserver(setHeight);
    ro.observe(el);

    return () => ro.disconnect();
  }, [config.header]); // re-run if header is conditionally toggled per page

  const hasAnnouncement = Array.isArray(announcement) && announcement.length > 0;

  return (
    <BusProvider>
      <ChakraProvider value={customTheme}>
        <Toaster />
        <GlobalStateProvider
          initialState={{
            user,
            domain,
            groups,
            currentGroup,
            languageId,
            announcement,
            nameMatchingFile
          }}
        >
          <Metadata />
          <div
            className="content"
            style={hasAnnouncement ? ({ "--heading-height": "204px" } as any) : undefined}
          >
            {config.header && (
              <div ref={headerRef}>
                <NavigationMenuDark />
                <NavigationMenuLight />
                <Announcement />
              </div>
            )}
            <main id="main">
              <Component {...pageProps} />
            </main>
          </div>
          {config.footer && SITE_CONFIG.FOOTER.ACTIVE && <Footer />}
          <AuthWall />
        </GlobalStateProvider>
      </ChakraProvider>
    </BusProvider>
  );
}

MainApp.getInitialProps = async (appContext: AppContext) => {
  const { pageProps } = await App.getInitialProps(appContext);

  const aReq = absoluteUrl(appContext.ctx, appContext.router.asPath);
  const domain = aReq.hostname.split(".").slice(-2).join(".");
  const fullUser = getParsedUser(appContext.ctx);
  const languageId = SITE_CONFIG.LANG.LIST[appContext.ctx.locale]?.ID;

  const { currentGroup, groups } = await axGroupList(
    aReq.href,
    languageId ? languageId : SITE_CONFIG.LANG.DEFAULT_ID,
    appContext.ctx.locale
  );

  // Pages cached at the CDN are shared by all visitors, so nothing that belongs to the user
  // (profile, name-matching file) may be part of their HTML.
  const isCdnCached = appContext.ctx.req && CDN_CACHED_ROUTES.includes(appContext.router.pathname);

  const [{ data: announcement }, { data: nameMatchingFile }] = await Promise.all([
    axGetActiveAnnouncement(),
    fullUser?.id && !isCdnCached
      ? axGetLatestNameMatchingFile(fullUser.id, appContext.ctx)
      : Promise.resolve({ data: null })
  ]);
  // These props are serialized into the page HTML, so tokens must never be part of them.
  // CDN cached pages are rendered without a user; the browser fills it in from the cookie.
  const { accessToken, refreshToken, ...publicUser } = fullUser;
  const user = isCdnCached ? {} : publicUser;

  return {
    pageProps,
    groups,
    currentGroup,
    domain,
    user,
    languageId,
    announcement,
    nameMatchingFile
  };
};

export default MainApp;
