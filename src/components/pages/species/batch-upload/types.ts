/** One row as returned by POST /v1/species/batch/preview */
export type PreviewRow = {
  rowNumber: number;
  scientificName: string;
  speciesId: number | null;
  contributors: { email: string; userId: number; name: string }[];
  attributions: string;
  licenseId: number | null;
  licenseName: string | null;
  languageId: number | null;
  languageName: string | null;
  status: string;
  references: { title: string; url: string | null }[];
  media: { url: string; type: string }[];
  fields: { fieldId: number; label: string; value: string }[];
  fieldPayloads: any[];
  errors: string[];
  warnings: string[];
};

export type RowCheck = "ready" | "warning" | "error";

export type SaveState = {
  state: "saving" | "saved" | "partial" | "failed" | "skipped";
  message?: string;
  /** Indexes into fieldPayloads that still need saving (for retry) */
  pending?: number[];
};

export type FieldOption = { id: number; label: string };

export const rowCheck = (row: PreviewRow): RowCheck =>
  row.errors.length ? "error" : row.warnings.length ? "warning" : "ready";
