/**
 * Name for a downloaded name-matching file: the uploaded file's own name plus "_matchedNames".
 *
 * Processed files are stored as `<userId>_<name>_matched_<yyyyMMdd_HHmmss_SSS>.xlsx`, so the user id
 * and the timestamp are removed: `13_plants_matched_20261216_101530_123.xlsx` ->
 * `plants_matchedNames.xlsx`
 */
export const getMatchedFileName = (fileName?: string | null): string => {
  const base = (fileName ?? "")
    .replace(/\.[^.]+$/, "")
    // added by browsers when the same file is downloaded again
    .replace(/ ?\(\d+\)$/, "")
    .replace(/^(?:\d+_)?(.+)_matched_\d{8}_\d{6}_\d{3}$/, "$1")
    .replace(/_matched(?:Names)?$/, "");

  return `${base || "file"}_matchedNames.xlsx`;
};
