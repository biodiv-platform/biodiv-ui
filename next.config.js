const nextTranslate = require("next-translate-plugin");
const { SITE } = require("./src/configs/site-config");

const siteUrl = new URL(SITE.SSR_URL);
const mainDomain = siteUrl.hostname;

module.exports = nextTranslate({
  compress: true,
  compiler: {
    removeConsole: process.env.NODE_ENV === "production" ? { exclude: ["error", "warn"] } : false
  },
  experimental: {
    optimizePackageImports: [
      "@chakra-ui/react",
      "react-icons",
      "lodash",
      "date-fns",
      "d3-scale",
      "d3-array",
      "d3-shape",
      "d3-selection",
      "d3-axis",
      "d3-scale-chromatic"
    ],
    nextScriptWorkers: false
  },
  images: {
    dangerouslyAllowLocalIP: true,
    remotePatterns: [
      { protocol: siteUrl.protocol.replace(":", ""), hostname: mainDomain, pathname: "/**" },
      { protocol: "https", hostname: `*.${mainDomain}`, pathname: "/**" }
    ]
  }
}, { turbopack: true });
