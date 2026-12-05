import { filterXSS } from "xss";

import { preProcessContent } from "./pages";

/**
 * Detacts Links in text and automatically links them
 *
 * @param {*} text
 * @returns
 */
const URLify = (text) => {
  const urlRegex =
    /(^|[\s\n]|<[A-Za-z]*\/?>)((?:https?|ftp):\/\/[\-A-Z0-9+\u0026\u2019@#\/%?=()~_|!:,.;]*[\-A-Z0-9+\u0026@#\/%=~()_|])/gi;
  return text?.replace(urlRegex, '$1<a rel="noreferrer noopener" target="_blank" href="$2">$2</a>');
};

/**
 * Takes raw HTML from back-end and returns URLified sanitized HTML
 *
 * @param {*} nHtml
 * @returns
 */
export const getInjectableHTML = (nHtml): string => {
  try {
    if (nHtml) {
      let cleaned = filterXSS(URLify(nHtml), {
        whiteList: {
          a: ["href", "title", "class", "rel", "target", "aria-label"],
          b: [],
          br: [],
          caption: [],
          div: ["class"],
          em: [],
          h1: [],
          h2: [],
          h3: [],
          h4: [],
          h5: [],
          h6: [],
          i: [],
          img: ["src", "alt", "width", "height", "loading", "class", "style"],
          li: [],
          p: ["class"],
          strong: [],
          table: [],
          thead: [],
          tbody: [],
          td: ["colspan", "rowspan", "style"],
          tr: ["style"],
          th: ["style"],
          ul: []
        },
        stripIgnoreTag: true
      });

      // Ensure every img tag has an alt attribute for accessibility & SEO
      cleaned = cleaned.replace(/<img(?![^>]*\balt=)([^>]*?)>/gi, '<img alt="Biodiversity portal image"$1>');

      // Ensure social/chat links with empty text have an accessible label
      cleaned = cleaned.replace(
        /<a\s+([^>]*href="[^"]*whatsapp[^"]*"[^>]*)>/gi,
        (match) => (match.includes("aria-label") ? match : match.replace("<a ", '<a aria-label="Join our WhatsApp channel" '))
      );

      return cleaned;
    }
  } catch (e) {
    console.error(e);
  }
  return "";
};

export const stripTags = (html: string | null | undefined): string =>
  html ? html.replace(/<[^>]*>?/gm, "") : "";

export const covertToSentenceCase = (text): string => {
  const result = text.replace(/[^a-zA-Z ]/g, " ").toLowerCase();
  return `${result[0].toUpperCase()}${result.slice(1)}`;
};

export const stripSpecialCharacters = (text): string => {
  return text.replace(/(\B[A-Z])/g, " $1").replace(/^./, text[0].toUpperCase());
};

/**
 * sanitizes scientific name
 *
 * @param {*} nHtml
 * @returns
 */
export const getInjectableScientificName = (nHtml) => {
  try {
    return {
      __html: filterXSS(URLify(preProcessContent(nHtml)), {
        whiteList: { i: [] },
        stripIgnoreTag: true
      })
    };
  } catch (e) {
    console.error(e);
  }
  return { __html: "" };
};
