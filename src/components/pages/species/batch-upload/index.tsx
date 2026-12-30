import {
  Badge,
  Box,
  Button,
  FileUpload,
  Flex,
  Heading,
  Link,
  List,
  SimpleGrid,
  Spinner,
  Table,
  Tabs,
  Text,
  useDisclosure
} from "@chakra-ui/react";
import BlueLink from "@components/@core/blue-link";
import ExternalBlueLink from "@components/@core/blue-link/external";
import LocalLink from "@components/@core/local-link";
import MyUploads from "@components/pages/observation/create/form/uploader/my-uploads";
import { getImageThumb } from "@components/pages/observation/create/form/uploader/observation-resources/resource-card";
import useObservationCreate, {
  ObservationCreateProvider
} from "@components/pages/observation/create/form/uploader/use-observation-resources";
import UploadIcon from "@components/pages/observation/create-next/media-picker/upload-icon";
import SITE_CONFIG from "@configs/site-config";
import { yupResolver } from "@hookform/resolvers/yup";
import useGlobalState from "@hooks/use-global-state";
import { AssetStatus } from "@interfaces/custom";
import { axPreviewSpeciesBatch, axUploadSpeciesBatch } from "@services/species.service";
import { getFallbackByMIME } from "@utils/media";
import notification, { NotificationType } from "@utils/notification";
import ExcelJS from "exceljs";
import useTranslation from "next-translate/useTranslation";
import { useCallback, useMemo, useState } from "react";
import { useForm } from "react-hook-form";

import { ImageWithFallback } from "@/components/@core/image-with-fallback";
import { Alert } from "@/components/ui/alert";
import { Checkbox } from "@/components/ui/checkbox";

import DatatableForm, {
  datatableDefaultValues,
  datatableSchema,
  scrollToDatatable,
  toDatatablePayload
} from "./datatable-form";
import SpeciesColumnMapper, {
  combineCells,
  FIELD_PREFIX,
  FieldContent,
  FieldDetailsMapping,
  MappedField,
  resolveFieldDetails,
  SheetColumn
} from "./field-details-mapper";
import LicenseList from "./license-list";
import MediaSheetMapper, {
  guessMediaMapping,
  MediaMapping,
  MediaSheetRow,
  missingMediaColumns,
  readMediaSheet,
  WorkbookSheet
} from "./media-sheet-mapper";

const ACCEPT_STRING =
  "application/vnd.ms-excel, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

// Fixed (non species-field) columns the sheet can be mapped to. The cells are sent as
// typed to POST /v1/species/batch/preview, which parses and validates them.
// Language applies to every species field value in that row. References here are common
// references: they are added to the species page itself (like "add reference" on the page),
// not to each field. Contributor, Attribution and License are not here: each species field
// has its own columns for them (fieldDetails), and can also have its own References.
const OPTIONS = [
  "ScientificName",
  "TaxonConceptId", // taxon of the species page; required
  "SpeciesId", // optional: blank uses the taxon's page, or creates one on upload
  "Language", // language name (English, Hindi…); required
  "References", // optional; one per line or ; separated, each "Title | URL", "Title" or "URL"
  // Media, like the observation datatable's Filename column: names of files in My Uploads
  // (the Media uploader tab), , ; or new line separated. Added to the species page gallery.
  "Media",
  "MediaLicense", // optional: license name or id of the row's media; blank uses the default
  "MediaContributor" // optional: contributor of the row's media; blank uses your name
];

// Other headers that pre-select a fixed option
const OPTION_ALIASES: Record<string, string> = {
  filename: "Media",
  filenames: "Media",
  file: "Media",
  files: "Media",
  image: "Media",
  images: "Media"
};

/** File names of one Media cell; a name with folders is matched by its last part */
const splitMediaNames = (cell: string) =>
  cell
    .split(/[,;\n]+/)
    .map((name) => name.trim())
    .filter(Boolean);

const baseName = (name: string) => (name.split(/[\\/]/).pop() || name).trim().toLowerCase();

// TaxonConceptId is required. SpeciesId is optional: when blank, the taxon's species page
// is filled, or a new species page is created for the taxon on upload.
const REQUIRED = ["ScientificName", "TaxonConceptId", "Language"];

// Rows per preview request: the endpoint's maximum, so a sheet is normally checked in one go
// and repeats across rows (same page, language and field) are all caught
const PREVIEW_CHUNK = 2000;

/** Shown on the first step once an upload has started */
type StartedUpload = {
  rows: number;
  at: Date;
  datatableId: number | null;
  /** Rows with errors, never sent */
  skipped: string[];
};

/** One row as returned by POST /v1/species/batch/preview */
type PreviewRow = {
  rowNumber: number;
  scientificName: string;
  speciesId: number | null;
  taxonConceptId: number | null;
  contributors: { email: string; userId: number; name: string }[];
  attributions: string;
  licenseId: number | null;
  licenseName: string | null;
  languageId: number | null;
  languageName: string | null;
  status: string;
  references: { title: string; url: string | null }[];
  fields: PreviewField[];
  fieldPayloads: any[];
  /** Files from My Uploads added to the species page gallery */
  media?: PreviewMedia[];
  errors: string[];
  warnings: string[];
};

/**
 * One species field value of a row. Contributor, attribution and license now belong to
 * each field; the row-level ones above are only used as a fallback for responses from
 * a backend that doesn't send them per field yet.
 */
type PreviewField = {
  fieldId: number;
  label: string;
  value: string;
  contributors?: { email: string; userId: number; name: string }[];
  attributions?: string;
  licenseId?: number | null;
  licenseName?: string | null;
  references?: { title: string; url: string | null }[];
  /** Images shown with this field on the species page */
  media?: PreviewMedia[];
};

/** One media file of a row, as resolved by the preview */
type PreviewMedia = {
  name: string;
  path: string;
  type: string;
  licenseId: number | null;
  licenseName: string | null;
  contributor: string | null;
  caption: string | null;
};

type FieldOption = { id: number; label: string };

/**
 * Flattens the /fields/render tree into { category -> leaf fields }.
 * The tree uses both `childField` and `childFields`, and the deepest level can be
 * either `{ parentField, childField }` or the bare field object.
 */
const groupFieldsByCategory = (fieldsMeta): Record<string, FieldOption[]> => {
  const grouped: Record<string, FieldOption[]> = {};
  const childrenOf = (node) => node?.childField || node?.childFields || [];
  const fieldOf = (node) => node?.parentField || node;

  const walk = (node, category: string, path: string[]) => {
    const field = fieldOf(node);
    const children = childrenOf(node);
    const header = field?.header || field?.label || "";
    if (children.length === 0) {
      if (field?.id) {
        grouped[category] = grouped[category] || [];
        grouped[category].push({ id: field.id, label: [...path, header].join(" › ") });
      }
      return;
    }
    children.forEach((child) => walk(child, category, [...path, header]));
  };

  (fieldsMeta || []).forEach((top) => {
    const category = fieldOf(top)?.header || "Fields";
    childrenOf(top).forEach((child) => walk(child, category, []));
  });
  return grouped;
};

/** One label / value row, the same layout as the info table on a species page */
const InfoRow = ({ title, children }) => (
  <Table.Row>
    <Table.Cell verticalAlign="baseline" fontWeight="bold" whiteSpace="nowrap" pr={4} py={1}>
      {title}
    </Table.Cell>
    <Table.Cell py={1}>{children}</Table.Cell>
  </Table.Row>
);

/** Media files with their caption, license and contributor */
const MediaGrid = ({
  media,
  thumbOf
}: {
  media: PreviewMedia[];
  thumbOf: (media: PreviewMedia) => string | undefined;
}) => (
  <SimpleGrid columns={[2, 3, 4, 6]} gap={3}>
    {media.map((m, i) => (
      <Box
        key={`${m.path}-${i}`}
        borderWidth="1px"
        borderColor="gray.200"
        borderRadius="md"
        overflow="hidden"
        bg="white"
      >
        <Box
          asChild
          display="block"
          aspectRatio={1}
          bg="gray.100"
          title={`${m.name} (open full size)`}
        >
          <a href={thumbOf(m)} target="_blank" rel="noreferrer">
            <ImageWithFallback
              boxSize="full"
              objectFit="cover"
              src={thumbOf(m)}
              fallbackSrc={getFallbackByMIME(m.type)}
              alt={m.name}
            />
          </a>
        </Box>
        <Box p={2} fontSize="xs" color="gray.600">
          <Text fontWeight="semibold" color="gray.800" truncate title={m.name}>
            {m.name}
          </Text>
          {m.caption && (
            <Text truncate title={m.caption}>
              Caption: {m.caption}
            </Text>
          )}
          <Text truncate>License: {m.licenseName || "—"}</Text>
          <Text truncate>Contributor: {m.contributor || "—"}</Text>
        </Box>
      </Box>
    ))}
  </SimpleGrid>
);

/** Everything one sheet row will add: messages, species fields, contribution, references */
const RowDetails = ({
  item,
  nested = false,
  thumbOf
}: {
  item: PreviewRow;
  nested?: boolean;
  /** Thumbnail URL of a media file, from its My Uploads entry */
  thumbOf: (media: PreviewMedia) => string | undefined;
}) => (
  <Box ml={nested ? 0 : 8}>
    {item.errors.length > 0 && (
      <Alert bg="red.500" color="white" mt={3}>
        <Text>{item.errors.join(" · ")}</Text>
      </Alert>
    )}
    {item.warnings.length > 0 && (
      <Alert status="warning" mt={3}>
        <Text>{item.warnings.join(" · ")}</Text>
      </Alert>
    )}

    <Heading fontSize="medium" m={2}>
      📚 Species fields
    </Heading>
    <Box ml={8}>
      <table className="table table-bordered">
        <tbody>
          {item.fields.length === 0 && (
            <tr>
              <td style={{ padding: "8px 12px" }}>
                <Text color="gray.500">No species field values</Text>
              </td>
            </tr>
          )}
          {item.fields.map((field, i) => {
            const contributors = field.contributors ?? item.contributors ?? [];
            const attributions = field.attributions ?? item.attributions;
            const licenseName = field.licenseName ?? item.licenseName;
            return (
              <tr key={`${field.fieldId}-${i}`}>
                <td
                  style={{
                    verticalAlign: "top",
                    width: "30%",
                    padding: "8px 12px"
                  }}
                >
                  <Text fontWeight="semibold">{field.label}</Text>
                </td>
                <td style={{ padding: "8px 12px" }}>
                  <FieldContent value={field.value} />
                  {/* This field's own contributor, attribution and license */}
                  <Table.Root size="sm" unstyled mt={2} fontSize="sm" color="gray.600">
                    <Table.Body>
                      <InfoRow title="Contributors">
                        {contributors.length === 0
                          ? "—"
                          : contributors.map((c, ci) => (
                              <span key={c.userId}>
                                {ci > 0 && ", "}
                                <BlueLink asChild>
                                  <LocalLink href={`/user/show/${c.userId}`} prefixGroup={true}>
                                    {c.name}
                                  </LocalLink>
                                </BlueLink>
                              </span>
                            ))}
                      </InfoRow>
                      <InfoRow title="Attribution">{attributions || "—"}</InfoRow>
                      <InfoRow title="License">{licenseName || "—"}</InfoRow>
                      {field.references && field.references.length > 0 && (
                        <InfoRow title="References">
                          {field.references.map((r, ri) => (
                            <div key={ri}>
                              {r.url ? (
                                <ExternalBlueLink href={r.url}>{r.title}</ExternalBlueLink>
                              ) : (
                                r.title
                              )}
                            </div>
                          ))}
                        </InfoRow>
                      )}
                    </Table.Body>
                  </Table.Root>
                  {(field.media?.length ?? 0) > 0 && (
                    <Box mt={2}>
                      <MediaGrid media={field.media ?? []} thumbOf={thumbOf} />
                    </Box>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </Box>

    {(item.media?.length ?? 0) > 0 && (
      <>
        <Heading fontSize="medium" m={2}>
          🖼️ Media (added to the gallery)
        </Heading>
        <Box ml={8} mr={2}>
          <MediaGrid media={item.media ?? []} thumbOf={thumbOf} />
        </Box>
      </>
    )}

    <Heading fontSize="medium" m={2}>
      👤 Status and language
    </Heading>
    <Box ml={8}>
      <Table.Root size="sm" unstyled>
        <Table.Body>
          <InfoRow title="Status">{item.status}</InfoRow>
          <InfoRow title="Language">{item.languageName || item.languageId}</InfoRow>
        </Table.Body>
      </Table.Root>
    </Box>

    {/* Common references: added to the species page, not to a field */}
    {(item.references?.length ?? 0) > 0 && (
      <>
        <Heading fontSize="medium" m={2}>
          📚 Common references
        </Heading>
        <Box ml={8}>
          <List.Root as="ol" ps={5}>
            {item.references.map((r, i) => (
              <List.Item key={i} _marker={{ color: "inherit" }} py={0.5}>
                {r.url ? <ExternalBlueLink href={r.url}>{r.title}</ExternalBlueLink> : r.title}
              </List.Item>
            ))}
          </List.Root>
        </Box>
      </>
    )}
  </Box>
);

/** Every media file of a row: its gallery's and its species fields' */
const rowMedia = (row: { media?: any[]; fields: { media?: any[] }[] }): any[] => [
  ...(row.media ?? []),
  ...row.fields.flatMap((f) => f.media ?? [])
];

const cellText = (cell: ExcelJS.Cell | undefined) => (cell?.text ?? "").toString().trim();

const sheetColumnsOf = (sheet: ExcelJS.Worksheet) => {
  const columns: SheetColumn[] = [];
  sheet.getRow(1).eachCell((cell, colNumber) => {
    const header = cellText(cell);
    if (header) columns.push({ index: colNumber - 1, header });
  });
  return columns;
};

// Same My Uploads store as the observation datatable's media uploader
export default function SpeciesBatchUpload({ fieldsMeta }) {
  return (
    <ObservationCreateProvider>
      <SpeciesBatchUploadForm fieldsMeta={fieldsMeta} />
    </ObservationCreateProvider>
  );
}

function SpeciesBatchUploadForm({ fieldsMeta }) {
  const { t } = useTranslation();
  const { user } = useGlobalState();
  const { assets } = useObservationCreate();
  const [tab, setTab] = useState("sheet");
  // My Uploads paths saved to a page by this session: they have moved out of My Uploads
  const [usedPaths, setUsedPaths] = useState<Set<string>>(new Set());

  // Thumbnails for the preview: the My Uploads entry of each previewed file
  const thumbOf = useCallback(
    (media: PreviewMedia) => {
      const asset = (assets ?? []).find((a) => a.path === media.path);
      return asset ? getImageThumb(asset, user?.id) : undefined;
    },
    [assets, user?.id]
  );

  // My Uploads by file name (newest first, as the list is sorted), for the Media column
  const assetsByName = useMemo(() => {
    const byName = new Map<string, any>();
    (assets ?? []).forEach((asset) => {
      if (asset.path && usedPaths.has(asset.path)) return;
      const key = baseName(asset.fileName || asset.path || "");
      if (key && !byName.has(key)) byName.set(key, asset);
    });
    return byName;
  }, [assets, usedPaths]);

  const fieldsByCategory = useMemo(() => groupFieldsByCategory(fieldsMeta), [fieldsMeta]);
  const manyOptions = useMemo(
    () =>
      Object.entries(fieldsByCategory).map(
        ([category, fields]) =>
          [category, fields.map((f) => `${FIELD_PREFIX}|${f.label}|${f.id}`)] as [string, string[]]
      ),
    [fieldsByCategory]
  );

  // Full name of each field, with its category: "Overview › Brief"
  const fieldPaths = useMemo(
    () =>
      new Map(
        Object.entries(fieldsByCategory).flatMap(([category, fields]) =>
          fields.map((f) => [f.id, `${category} › ${f.label}`] as [number, string])
        )
      ),
    [fieldsByCategory]
  );

  const [worksheet, setWorksheet] = useState<ExcelJS.Worksheet | null>(null);
  const [columnMapping, setColumnMapping] = useState<[number, string][]>([]);
  const [sheetColumns, setSheetColumns] = useState<SheetColumn[]>([]);
  const { open: isMapperOpen, onOpen: openMapper, onClose: closeMapper } = useDisclosure();
  // Contributor / attribution / license / references columns picked by hand, by content column
  const [pickedDetails, setPickedDetails] = useState<FieldDetailsMapping>({});
  // Species fields (ids) that combine columns without showing the column names
  const [noHeadings, setNoHeadings] = useState<number[]>([]);

  // Optional sheet of the same file that describes the media, and its column mapping
  const [otherSheets, setOtherSheets] = useState<WorkbookSheet[]>([]);
  const [mediaSheetName, setMediaSheetName] = useState("");
  const [mediaMapping, setMediaMapping] = useState<MediaMapping>({});
  // Media sheet files that no species row lists: not uploaded
  const [unmatchedMedia, setUnmatchedMedia] = useState<string[]>([]);

  const pickMediaSheet = (name: string) => {
    setMediaSheetName(name);
    setMediaMapping(guessMediaMapping(otherSheets.find((s) => s.name === name)?.columns ?? []));
  };

  const [currentStep, setCurrentStep] = useState(1);
  const [isPreviewing, setIsPreviewing] = useState(false);
  const [rows, setRows] = useState<PreviewRow[]>([]);
  const [expandedRows, setExpandedRows] = useState<string[]>([]);
  const [termsAccepted, setTermsAccepted] = useState(true);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [startedUpload, setStartedUpload] = useState<StartedUpload | null>(null);

  // Optional "Save as a datatable" details, filled on the review step
  const [saveAsDatatable, setSaveAsDatatable] = useState(false);
  const datatableForm = useForm<any>({
    resolver: yupResolver(datatableSchema),
    defaultValues: datatableDefaultValues(user)
  });
  // Remounts the form for each new sheet, so its selects follow the reset values
  const [datatableFormKey, setDatatableFormKey] = useState(0);

  const handleFileChange = useCallback(
    async (details: { acceptedFiles: File[]; rejectedFiles: any[] }) => {
      if (details.rejectedFiles?.length > 0) {
        notification(t("traits:trait_matching.excel_file_error"));
        return;
      }
      const targetFile = details.acceptedFiles[0];
      if (!targetFile) {
        notification(t("traits:trait_matching.no_file_error"));
        return;
      }

      try {
        const workbook = new ExcelJS.Workbook();
        await workbook.xlsx.load(await targetFile.arrayBuffer());
        const sheet = workbook.worksheets[0];

        const columns = sheetColumnsOf(sheet);
        const autoMapping: [number, string][] = [];
        const allFieldOptions = manyOptions.flatMap(([, opts]) => opts);

        columns.forEach(({ index, header }) => {
          // Pre-select columns whose header matches a fixed option or a field name
          const fixed =
            OPTIONS.find((o) => o.toLowerCase() === header.toLowerCase()) ||
            OPTION_ALIASES[header.toLowerCase().replace(/[\s_-]/g, "")];
          const field = allFieldOptions.find(
            (o) => o.split("|")[1].split(" › ").pop()?.toLowerCase() === header.toLowerCase()
          );
          const target = fixed || field;
          if (target && !autoMapping.some(([, v]) => v === target)) {
            autoMapping.push([index, target]);
          }
        });

        setWorksheet(sheet);
        setSheetColumns(columns);
        setColumnMapping(autoMapping);
        setPickedDetails({});
        setNoHeadings([]);

        // Pre-select the first other sheet that has file names
        const others = workbook.worksheets
          .slice(1)
          .map((s) => ({ name: s.name, worksheet: s, columns: sheetColumnsOf(s) }))
          .filter((s) => s.columns.length > 0);
        const mediaSheet = others.find(
          (s) => missingMediaColumns(guessMediaMapping(s.columns)).length === 0
        );
        setOtherSheets(others);
        setMediaSheetName(mediaSheet?.name ?? "");
        setMediaMapping(mediaSheet ? guessMediaMapping(mediaSheet.columns) : {});
        openMapper();
      } catch (error) {
        console.error(error);
        notification(t("traits:trait_matching.excel_file_error"));
      }
    },
    [manyOptions, openMapper, t]
  );

  // Species fields picked in the column mapping, in sheet order. Several columns can be
  // mapped to one field: it is listed once, with all of them.
  const mappedFields = useMemo(() => {
    const byField = new Map<number, MappedField>();
    columnMapping
      .filter(([, v]) => v.split("|")[0] === FIELD_PREFIX)
      .sort(([a], [b]) => a - b)
      .forEach(([index, v]) => {
        const fieldId = parseInt(v.split("|")[2], 10);
        const field = byField.get(fieldId);
        if (field) field.indexes.push(index);
        else byField.set(fieldId, { indexes: [index], fieldId, label: v.split("|")[1] });
      });
    return Array.from(byField.values());
  }, [columnMapping]);

  // Sheet columns not used in the column mapping: the ones that can hold
  // a field's contributor, attribution or license
  const detailColumns = useMemo(
    () => sheetColumns.filter(({ index }) => !columnMapping.some(([i]) => i === index)),
    [sheetColumns, columnMapping]
  );

  const fieldDetails = useMemo(
    () => resolveFieldDetails(mappedFields, detailColumns, sheetColumns, pickedDetails),
    [mappedFields, detailColumns, sheetColumns, pickedDetails]
  );

  // First filled cell of each column, shown in the mapping
  const samples = useMemo(() => {
    const byColumn: Record<number, string> = {};
    for (let i = 2; worksheet && i <= Math.min(worksheet.rowCount, 20); i++) {
      const row = worksheet.getRow(i);
      sheetColumns.forEach(({ index }) => {
        if (!byColumn[index]) byColumn[index] = cellText(row.getCell(index + 1)).slice(0, 200);
      });
    }
    return byColumn;
  }, [worksheet, sheetColumns]);

  const hasFieldMedia = mappedFields.some(({ indexes }) =>
    indexes.some((index) => fieldDetails[index]?.media !== undefined)
  );

  // Mapping → preview: read the sheet and send it to the backend to check. The mapper only
  // lets a complete mapping through.
  const mappingSubmit = async () => {
    if (!worksheet) return;

    const colOf = (option: string) => columnMapping.find(([, v]) => v === option)?.[0];

    const read = (row: ExcelJS.Row, index?: number) =>
      index === undefined ? "" : cellText(row.getCell(index + 1));

    // Media sheet: caption, license and contributor by file name (its first row counts)
    const mediaSheet = otherSheets.find((s) => s.name === mediaSheetName);
    const mediaDetails = new Map<string, MediaSheetRow & { name: string }>();
    if (mediaSheet) {
      readMediaSheet(mediaSheet.worksheet, mediaMapping).forEach((media) =>
        splitMediaNames(media.fileName).forEach((name) => {
          const key = baseName(name);
          if (!mediaDetails.has(key)) mediaDetails.set(key, { ...media, name });
        })
      );
    }

    // Each file name matched to My Uploads; the preview reports names it can't use
    const mediaOf = (cell: string) =>
      splitMediaNames(cell).map((name) => {
        const { caption, license, contributor } = mediaDetails.get(baseName(name)) ?? {};
        const details = { name, caption, license, contributor };
        const asset = assetsByName.get(baseName(name));
        if (!asset) return { ...details, path: null, type: null };
        const uploaded = asset.status === AssetStatus.Uploaded;
        return {
          ...details,
          path: uploaded ? asset.path : null,
          type: asset.type,
          uploading: !uploaded
        };
      });

    // Raw cell text per row; the backend parses, resolves and validates it
    const rawRows: any[] = [];
    // Last row with a species: a row that leaves ScientificName, SpeciesId and TaxonConceptId
    // all blank continues that species (for example, the same page in another language)
    let previous: { speciesId: string; scientificName: string; taxonConceptId: string } | null =
      null;
    worksheet.eachRow((row, rowNumber) => {
      if (rowNumber === 1) return;
      const raw = {
        rowNumber,
        scientificName: read(row, colOf("ScientificName")),
        speciesId: read(row, colOf("SpeciesId")),
        taxonConceptId: read(row, colOf("TaxonConceptId")),
        language: read(row, colOf("Language")),
        // Row references: for every species field in the row
        references: read(row, colOf("References")),
        media: mediaOf(read(row, colOf("Media"))),
        mediaLicense: read(row, colOf("MediaLicense")),
        mediaContributor: read(row, colOf("MediaContributor")) || user?.name || "",
        // Each field carries its own contributor (emails), attribution and license
        fields: mappedFields
          .map(({ indexes, fieldId }) => {
            // Content with its contributor, attribution, license, references and media (saved
            // with this field only, on top of the row references)
            const { media, ...content } = combineCells(
              indexes.map((index) => ({
                header: sheetColumns.find((c) => c.index === index)?.header ?? "",
                value: read(row, index),
                contributor: read(row, fieldDetails[index]?.contributor),
                attribution: read(row, fieldDetails[index]?.attribution),
                license: read(row, fieldDetails[index]?.license),
                references: read(row, fieldDetails[index]?.references),
                media: read(row, fieldDetails[index]?.media)
              })),
              !noHeadings.includes(fieldId)
            );
            return {
              fieldId,
              // Shown back in the preview and used in the page's activity
              label: fieldPaths.get(fieldId),
              ...content,
              media: mediaOf(media)
            };
          })
          // Media without text is reported by the preview
          .filter((f) => f.value || f.media.length > 0)
      };
      // Skip fully blank lines at the end of sheets
      if (
        !raw.scientificName &&
        !raw.speciesId &&
        !raw.taxonConceptId &&
        raw.fields.length === 0 &&
        raw.media.length === 0
      )
        return;
      if (!raw.speciesId && !raw.scientificName && !raw.taxonConceptId && previous) {
        raw.speciesId = previous.speciesId;
        raw.scientificName = previous.scientificName;
        raw.taxonConceptId = previous.taxonConceptId;
      }
      if (raw.speciesId || raw.taxonConceptId) {
        previous = {
          speciesId: raw.speciesId,
          scientificName: raw.scientificName,
          taxonConceptId: raw.taxonConceptId
        };
      }
      rawRows.push(raw);
    });

    if (rawRows.length === 0) {
      notification("The sheet has no rows to upload");
      return;
    }

    closeMapper();
    setIsPreviewing(true);
    setCurrentStep(2);
    setStartedUpload(null);
    setRows([]);
    const listed = new Set(rawRows.flatMap((r) => rowMedia(r).map((m) => baseName(m.name))));
    setUnmatchedMedia(
      [...mediaDetails]
        .filter(([key]) => !listed.has(key))
        .map(([, m]) => `${mediaSheetName}, row ${m.rowNumber}: ${m.name}`)
    );

    const previewed: PreviewRow[] = [];
    for (let i = 0; i < rawRows.length; i += PREVIEW_CHUNK) {
      const { success, data, message } = await axPreviewSpeciesBatch({
        rows: rawRows.slice(i, i + PREVIEW_CHUNK),
        // Used, with a warning, for a field or media license that is blank or isn't found
        defaultLicenseId: SITE_CONFIG.LICENSE.DEFAULT
      });
      if (!success) {
        notification(`Couldn't check the sheet${message ? `: ${message}` : ""}`);
        setIsPreviewing(false);
        setCurrentStep(1);
        return;
      }
      previewed.push(...data);
    }

    setRows(previewed);
    setIsPreviewing(false);
    setExpandedRows([]);
    setSaveAsDatatable(false);
    datatableForm.reset(datatableDefaultValues(user));
    setDatatableFormKey((prev) => prev + 1);
  };

  // Rows with errors are never sent
  const errorRows = rows.filter((r) => r.errors.length > 0);
  const readyCount = rows.length - errorRows.length;

  // Rows for the same species page (e.g. one per language) are shown together
  const groups = useMemo(() => {
    const byPage = new Map<string, PreviewRow[]>();
    rows.forEach((r) => {
      // By taxon: rows of one page can differ in whether they give its SpeciesId
      const key = r.taxonConceptId ? `taxon-${r.taxonConceptId}` : `row-${r.rowNumber}`;
      byPage.set(key, [...(byPage.get(key) || []), r]);
    });
    return Array.from(byPage, ([key, items]) => ({ key, items }));
  }, [rows]);

  const handleSubmit = async () => {
    if (saveAsDatatable && !(await datatableForm.trigger())) {
      notification(
        t(
          "species:batch_upload.datatable_incomplete",
          {},
          { default: 'Fill in the datatable details, or switch off "Save as a datatable"' }
        )
      );
      scrollToDatatable();
      return;
    }
    const newDatatable = saveAsDatatable ? toDatatablePayload(datatableForm.getValues()) : null;
    // POST /v1/species/batch/upload starts saving the preview's checked payloads in the
    // background and answers at once
    const toSave = rows
      .filter((r) => r.errors.length === 0)
      .map(
        ({
          rowNumber,
          scientificName,
          speciesId,
          taxonConceptId,
          fields,
          fieldPayloads,
          references,
          media
        }) => ({
          rowNumber,
          scientificName,
          // Empty speciesId: the backend uses the taxon's page or creates one
          speciesId,
          taxonConceptId,
          fields,
          fieldPayloads,
          // Common references, added to the species page itself
          references,
          // Files from My Uploads, added to the species page gallery
          media: media ?? []
        })
      );

    setIsSubmitting(true);
    const { success, data, message, status } = await axUploadSpeciesBatch({
      rows: toSave,
      ...(newDatatable && { dataTable: newDatatable })
    });

    if (!success) {
      // Stay on the review step, with the datatable details kept
      const reason = (typeof message === "string" && message) || "the server refused the request";
      notification(
        !status || status > 500
          ? `No answer from the server (${reason}). The upload may have started, so check a species page before trying again.`
          : `The upload didn't start: ${reason}`
      );
      setIsSubmitting(false);
      return;
    }

    // These files move out of My Uploads as the rows are saved: don't match them again
    const sent = toSave.flatMap((r) => rowMedia(r).map((m) => m.path)).filter(Boolean);
    if (sent.length) setUsedPaths((prev) => new Set([...prev, ...sent]));

    notification(
      `Batch upload of ${toSave.length} rows started. It runs in the background; changes will show up as it finishes.`,
      NotificationType.Info
    );
    setStartedUpload({
      rows: toSave.length,
      at: new Date(),
      datatableId: data?.dataTableId ?? null,
      skipped: [
        ...errorRows.map(
          (r) => `Row ${r.rowNumber} ${r.scientificName || ""}: ${r.errors.join(", ")}`
        ),
        ...unmatchedMedia.map((m) => `${m}: not listed in the species sheet`)
      ]
    });
    setIsSubmitting(false);
    setCurrentStep(1);
    setRows([]);
  };

  return (
    <Box p={4}>
      <Alert status="info" borderRadius="md" mb={4} alignItems="top">
        {t(
          "species:batch_upload.description",
          {},
          {
            default:
              "Upload an Excel file with one species per row. Map the columns to ScientificName, TaxonConceptId, Language and the species fields you want to fill. SpeciesId is optional. References are optional; the ones mapped here are common references, added to the species page itself. Each species field has its own Contributor, Attribution and License columns, plus optional References for that field only, which you pick under the field in the column mapping, so different fields can credit different people and use different licenses. Language applies to every species field in the row. Species fields are added with status UNDER_CREATION. Each row fills the species page given by its SpeciesId. If SpeciesId is blank, the taxon's species page is filled, or a new species page is created for the taxon when you upload. Leave ScientificName, SpeciesId and TaxonConceptId blank to use the row above (for example, the same species in another language). To add images, videos or audio to the species gallery, upload them in the Media uploader tab (a .zip works too) and list their file names in a Media column; MediaLicense and MediaContributor are optional and default to the site license and you."
          }
        )}
      </Alert>

      <LicenseList />

      {currentStep === 1 && startedUpload && (
        <Alert status="success" borderRadius="md" mb={4} alignItems="top">
          <Text>
            Upload of {startedUpload.rows} rows started at {startedUpload.at.toLocaleTimeString()}.
            It runs in the background, so you can leave this page; species pages change as it goes.
          </Text>
          {startedUpload.datatableId && (
            <BlueLink asChild>
              <LocalLink href={`/datatable/show/${startedUpload.datatableId}`} prefixGroup={true}>
                {t("species:batch_upload.datatable_view", {}, { default: "View datatable" })}
              </LocalLink>
            </BlueLink>
          )}
          {startedUpload.skipped.length > 0 && (
            <Box mt={2} maxH="200px" overflow="auto">
              <Text fontWeight="semibold">Not uploaded ({startedUpload.skipped.length}):</Text>
              {startedUpload.skipped.map((row, index) => (
                <Text key={index} fontSize="sm">
                  - {row}
                </Text>
              ))}
            </Box>
          )}
        </Alert>
      )}

      {currentStep === 1 && (
        <Tabs.Root value={tab} onValueChange={(e) => setTab(e.value)}>
          <Tabs.List mb={2}>
            <Tabs.Trigger value="sheet">📝 {"Spreadsheet Uploader"}</Tabs.Trigger>
            <Tabs.Trigger value="media">
              ☁️ {"Media Uploader"}
              {(assets ?? []).length > 0 && (
                <Badge variant="solid" colorPalette="red" borderRadius="full">
                  {(assets ?? []).length}
                </Badge>
              )}
            </Tabs.Trigger>
          </Tabs.List>
          <Tabs.Content value="media">
            <MyUploads onDone={() => setTab("sheet")} hasTabs={false} />
          </Tabs.Content>
          <Tabs.Content value="sheet">
            <FileUpload.Root
              accept={ACCEPT_STRING}
              onFileChange={handleFileChange}
              maxFiles={1}
              width="full"
            >
              <FileUpload.HiddenInput />
              <FileUpload.Context>
                {(fileUpload) => (
                  <FileUpload.Dropzone
                    asChild
                    border="none"
                    p={0}
                    minH="calc(100vh - var(--heading-height))"
                    id="dropzone"
                    cursor="inherit"
                    width="full"
                  >
                    <Box
                      bg={fileUpload.dragging ? "blue.100" : undefined}
                      width="full"
                      height="full"
                    >
                      <Flex
                        minH="calc(100vh - var(--heading-height))"
                        alignItems="center"
                        justifyContent="center"
                      >
                        <Flex flexDir="column" alignItems="center" p={4}>
                          <UploadIcon size={100} />
                          <Heading size="lg" fontWeight="normal" color="gray.400" mt={8}>
                            {"Drag and Drop excel files"}
                          </Heading>
                          <Button
                            colorPalette="blue"
                            onClick={() => fileUpload.openFilePicker()}
                            mb={8}
                          >
                            {"Browse"}
                          </Button>
                        </Flex>
                      </Flex>
                    </Box>
                  </FileUpload.Dropzone>
                )}
              </FileUpload.Context>
            </FileUpload.Root>
          </Tabs.Content>
        </Tabs.Root>
      )}

      <SpeciesColumnMapper
        isOpen={isMapperOpen}
        onClose={closeMapper}
        onSubmit={mappingSubmit}
        description={t(
          "species:batch_upload.column_mapping_description",
          {},
          {
            default:
              "Choose where each column of your sheet goes. ScientificName, TaxonConceptId and Language are required, plus at least one species field or Media. Under each species field, pick the columns with its contributor, attribution and license. To combine columns, map them to the same species field. Leave SpeciesId out to use the taxon’s species page, or to create one. Write references one per line as “Title | URL”."
          }
        )}
        columns={sheetColumns}
        samples={samples}
        options={OPTIONS}
        requiredOptions={REQUIRED}
        fieldOptions={manyOptions}
        columnMapping={columnMapping}
        setColumnMapping={setColumnMapping}
        fields={mappedFields}
        detailColumns={detailColumns}
        fieldDetails={fieldDetails}
        setPickedDetails={setPickedDetails}
        noHeadings={noHeadings}
        setNoHeadings={setNoHeadings}
        extraMissing={
          mediaSheetName
            ? [
                ...missingMediaColumns(mediaMapping).map((m) => `${mediaSheetName}: ${m}`),
                // The species sheet says which species each file belongs to
                ...(columnMapping.some(([, v]) => v === "Media") || hasFieldMedia
                  ? []
                  : ["Media, for the gallery or under a species field"])
              ]
            : []
        }
      >
        {otherSheets.length > 0 && (
          <MediaSheetMapper
            sheets={otherSheets}
            sheetName={mediaSheetName}
            onSheetChange={pickMediaSheet}
            mapping={mediaMapping}
            setMapping={setMediaMapping}
          />
        )}
      </SpeciesColumnMapper>

      {currentStep !== 1 && isPreviewing && (
        <Flex direction="column" align="center" justify="center" minH="40vh" gap={4}>
          <Spinner size="xl" />
          <Text color="gray.600">Checking rows…</Text>
        </Flex>
      )}

      {currentStep !== 1 && !isPreviewing && (
        <>
          <DatatableForm
            key={datatableFormKey}
            enabled={saveAsDatatable}
            onEnabledChange={setSaveAsDatatable}
            form={datatableForm}
          />

          {unmatchedMedia.length > 0 && (
            <Alert status="warning" borderRadius="md" mb={4} alignItems="top">
              <Text>
                {unmatchedMedia.length} files of the media sheet won&apos;t be uploaded, because no
                Media cell in the species sheet lists them:
              </Text>
              <Box maxH="150px" overflow="auto">
                {unmatchedMedia.map((m) => (
                  <Text key={m} fontSize="sm">
                    - {m}
                  </Text>
                ))}
              </Box>
            </Alert>
          )}

          <table style={{ borderWidth: "2px", width: "100%" }}>
            <tbody>
              {groups.map(({ key, items }) => {
                const first = items[0];
                const isOpen = expandedRows.includes(key);
                const hasError = items.some((r) => r.errors.length > 0);
                const warningCount = items.reduce((n, r) => n + r.warnings.length, 0);
                const mediaCount = items.reduce((n, r) => n + (r.media?.length ?? 0), 0);
                const languages = Array.from(
                  new Set(items.map((r) => r.languageName || r.languageId).filter(Boolean))
                );
                return (
                  <tr style={{ borderWidth: "2px" }} key={key}>
                    <td>
                      <Box m={4}>
                        <Button
                          onClick={() =>
                            setExpandedRows((prev) =>
                              prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
                            )
                          }
                          mr={4}
                          borderRadius="50%"
                          variant="outline"
                          colorPalette="teal"
                          size="xs"
                        >
                          {isOpen ? "-" : "+"}
                        </Button>
                        <span style={{ fontWeight: "bold", fontStyle: "italic" }}>
                          {first.speciesId ? (
                            <Link href={`/species/show/${first.speciesId}`} target="_blank">
                              {first.scientificName || `Row ${first.rowNumber}`}
                            </Link>
                          ) : (
                            first.scientificName || `Row ${first.rowNumber}`
                          )}
                        </span>
                        {items.length > 1 && (
                          <Badge ml={3} colorPalette="gray">
                            {languages.join(" · ")}
                          </Badge>
                        )}
                        {mediaCount > 0 && (
                          <Badge ml={3} colorPalette="purple">
                            🖼️ {mediaCount} media
                          </Badge>
                        )}
                        {hasError && (
                          <Badge ml={3} colorPalette="red">
                            Error
                          </Badge>
                        )}
                        {!hasError && warningCount > 0 && (
                          <Badge ml={3} colorPalette="orange">
                            {warningCount} warning{warningCount > 1 ? "s" : ""}
                          </Badge>
                        )}

                        {isOpen && items.length === 1 && (
                          <RowDetails item={first} thumbOf={thumbOf} />
                        )}
                        {isOpen &&
                          items.length > 1 &&
                          items.map((item) => (
                            <Box key={item.rowNumber} ml={8} mt={4}>
                              <Heading
                                fontSize="md"
                                pb={1}
                                borderBottomWidth="1px"
                                borderColor="gray.200"
                              >
                                🌐 {item.languageName || item.languageId || "Language not found"}
                              </Heading>
                              <RowDetails item={item} nested thumbOf={thumbOf} />
                            </Box>
                          ))}
                      </Box>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          <Box mt={4}>
            <Checkbox
              checked={termsAccepted}
              onCheckedChange={(e) => setTermsAccepted(!!e.checked)}
              colorPalette="blue"
            >
              {
                "By submitting this form, you confirm that the data you are uploading is your own work, or you have permission from the copyright holder to share it under the Creative Commons Attribution (CC-BY) license."
              }
            </Checkbox>
            {!termsAccepted && <Text color="red.500">{"* Terms need to be accepted"}</Text>}
          </Box>

          <Flex justifyContent="flex-end" alignItems="center" mt={4} gap={2}>
            <Text fontSize="sm" color="gray.600">
              {readyCount} of {rows.length} rows will be uploaded
              {errorRows.length > 0 && `; ${errorRows.length} with errors will be left out`}
            </Text>
            <Button variant="outline" onClick={() => setCurrentStep(1)} disabled={isSubmitting}>
              Upload another file
            </Button>
            <Button
              colorPalette="blue"
              onClick={handleSubmit}
              loading={isSubmitting}
              disabled={!termsAccepted || readyCount === 0}
            >
              {"Batch Upload"}
            </Button>
          </Flex>
        </>
      )}
    </Box>
  );
}
