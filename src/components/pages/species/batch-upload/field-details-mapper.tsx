import { Box, Button, SimpleGrid, Text } from "@chakra-ui/react";

import { Checkbox } from "@/components/ui/checkbox";
import {
  DialogBackdrop,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogRoot
} from "@/components/ui/dialog";
import { NativeSelectField, NativeSelectRoot } from "@/components/ui/native-select";

// Per sheet column mapped to a species field (by column index): which other columns hold its
// contributor, attribution, license, references and media file names
export type FieldDetailKey = "contributor" | "attribution" | "license" | "references" | "media";
export type FieldDetailColumns = Partial<Record<FieldDetailKey, number>>;
export type FieldDetailsMapping = Record<number, FieldDetailColumns>;

/** Species field options are "Field|<label>|<fieldId>"; the others are fixed option names */
export const FIELD_PREFIX = "Field";

// `optional` columns may be left empty (References, Media); the others must be picked
export const FIELD_DETAIL_KEYS: {
  key: FieldDetailKey;
  label: string;
  keywords: string[];
  optional?: boolean;
}[] = [
  { key: "contributor", label: "Contributor", keywords: ["contributor"] },
  { key: "attribution", label: "Attribution", keywords: ["attribution"] },
  { key: "license", label: "License", keywords: ["license", "licence"] },
  { key: "references", label: "References", keywords: ["reference"], optional: true },
  { key: "media", label: "Media", keywords: ["media", "images", "files"], optional: true }
];

/** `indexes`: the sheet columns with its content, in sheet order; usually one */
export type MappedField = { indexes: number[]; fieldId: number; label: string };
export type SheetColumn = { index: number; header: string };

const leafName = (label: string) => label.split(" › ").pop() || label;

/**
 * Pre-selects the detail columns of each content column from their headers, best match first:
 * - "<Column heading> Contributor", "Contributor - <Column heading>" etc.
 * - the same with the species field's name
 * - a header that is just "Contributor" (one for all)
 */
const guessFieldDetails = (
  fields: MappedField[],
  columns: SheetColumn[],
  sheetColumns: SheetColumn[]
): FieldDetailsMapping => {
  const norm = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();
  const mapping: FieldDetailsMapping = {};

  fields.forEach(({ indexes, label }) =>
    indexes.forEach((index) => {
      const heading = norm(sheetColumns.find((c) => c.index === index)?.header ?? "");
      mapping[index] = {};
      FIELD_DETAIL_KEYS.forEach(({ key, keywords }) => {
        const named = (name: string) =>
          name
            ? columns.find(
                (c) =>
                  norm(c.header).includes(name) && keywords.some((k) => norm(c.header).includes(k))
              )
            : undefined;
        // A file belongs to one field, so a column that is just "Media" isn't shared by all
        const generic =
          key === "media"
            ? undefined
            : columns.find((c) =>
                keywords.some((k) => norm(c.header) === k || norm(c.header) === `${k}s`)
              );
        const match = named(heading) || named(norm(leafName(label))) || generic;
        if (match) mapping[index][key] = match.index;
      });
    })
  );
  return mapping;
};

const escapeHtml = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/**
 * Content of a species field in one row. A field with one column has just that cell. With
 * several, the filled cells follow each other, each under its column heading unless headings
 * are switched off. Species pages show the content as HTML, so the headings and line breaks
 * are tags.
 */
const combineColumns = (cells: { header: string; value: string }[], withHeadings: boolean) =>
  cells.length === 1
    ? cells[0].value
    : cells
        .filter(({ value }) => value)
        .map(({ header, value }) =>
          withHeadings ? `<strong>${escapeHtml(header)}</strong><br>${value}` : value
        )
        .join("<br><br>");

/** One sheet column of a species field in one row, with the text of its detail cells */
export type ContentCell = { header: string; value: string } & Record<FieldDetailKey, string>;

const uniqueItems = (cells: string[], separator: RegExp, joiner: string) => {
  const items = new Map<string, string>();
  cells
    .flatMap((cell) => cell.split(separator))
    .map((item) => item.trim())
    .filter(Boolean)
    .forEach((item) => {
      const key = item
        .toLowerCase()
        .replace(/\s*\|\s*/g, "|")
        .replace(/\s+/g, " ");
      if (!items.has(key)) items.set(key, item);
    });
  return Array.from(items.values()).join(joiner);
};

/**
 * Content and details of a species field in one row. With several columns, only the ones with
 * content in this row count: attribution and license are the first ones given, contributors
 * and references are those of every column, without repeats. Media is taken from all of them.
 */
export const combineCells = (cells: ContentCell[], withHeadings = true) => {
  const value = combineColumns(cells, withHeadings);
  if (cells.length === 1) {
    const { contributor, attribution, license, references, media } = cells[0];
    return { value, contributor, attribution, license, references, media };
  }
  const filled = cells.filter((c) => c.value);
  // The first column's details are the only required ones, so fall back to them
  const first = (key: FieldDetailKey) => [...filled, ...cells].find((c) => c[key])?.[key] ?? "";
  // Same separators as the backend
  return {
    value,
    contributor:
      uniqueItems(
        filled.map((c) => c.contributor),
        /[\n;,]+/,
        ", "
      ) || first("contributor"),
    attribution: first("attribution"),
    license: first("license"),
    references: uniqueItems(
      filled.map((c) => c.references),
      /[\n;]+/,
      "\n"
    ),
    media: uniqueItems(
      cells.map((c) => c.media),
      /[\n;,]+/,
      ", "
    )
  };
};

const unescapeHtml = (text: string) =>
  text.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");

/** Content as the preview shows it: combined columns with their headings in bold */
export const FieldContent = ({ value }: { value: string }) => {
  // Odd parts are the headings; content with one column has none
  const parts = value.split(/(?:<br><br>)?<strong>(.*?)<\/strong><br>/);
  if (parts.length === 1 || parts[0] !== "") {
    // Columns combined without headings, also shown in full
    if (value.includes("<br><br>")) {
      return <Text whiteSpace="pre-wrap">{value.replace(/<br><br>/g, "\n\n")}</Text>;
    }
    return (
      <Text lineClamp={4} whiteSpace="pre-wrap">
        {value}
      </Text>
    );
  }
  // Shown in full, so no column is hidden
  return (
    <Box whiteSpace="pre-wrap">
      {parts.slice(1).map((part, i) =>
        i % 2 === 0 ? (
          <Text key={i} fontWeight="bold" mt={i ? 3 : 0}>
            {unescapeHtml(part)}
          </Text>
        ) : (
          <Text key={i}>{part}</Text>
        )
      )}
    </Box>
  );
};

/**
 * Column of every field detail: the one picked by hand, else the one guessed from the
 * headers. A pick is dropped once its column is mapped to something else.
 */
export const resolveFieldDetails = (
  fields: MappedField[],
  columns: SheetColumn[],
  sheetColumns: SheetColumn[],
  picked: FieldDetailsMapping
): FieldDetailsMapping => {
  const mapping = guessFieldDetails(fields, columns, sheetColumns);
  fields
    .flatMap(({ indexes }) => indexes)
    .forEach((index) => {
      FIELD_DETAIL_KEYS.forEach(({ key }) => {
        const picks = picked[index];
        if (!picks || !(key in picks)) return;
        const column = picks[key];
        // undefined: emptied by hand, so don't guess it again
        if (column === undefined || columns.some((c) => c.index === column)) {
          mapping[index][key] = column;
        }
      });
    });
  return mapping;
};

/**
 * Field details still missing, as "Field name: Contributor, License" lines. Of a field's
 * columns only the first must have them.
 */
export const missingFieldDetails = (fields: MappedField[], mapping: FieldDetailsMapping) =>
  fields
    .map(({ indexes, label }) => {
      const missing = FIELD_DETAIL_KEYS.filter(
        ({ key, optional }) => !optional && mapping[indexes[0]]?.[key] === undefined
      );
      return missing.length
        ? `${leafName(label)}: ${missing.map((m) => m.label).join(", ")}`
        : null;
    })
    .filter(Boolean) as string[];

const ColumnSelect = ({
  value,
  columns,
  placeholder,
  invalid,
  label,
  onChange
}: {
  value?: number;
  columns: SheetColumn[];
  placeholder: string;
  invalid?: boolean;
  label: string;
  onChange: (index?: number) => void;
}) => (
  <NativeSelectRoot size="sm">
    <NativeSelectField
      aria-label={label}
      value={value === undefined ? "" : String(value)}
      borderColor={invalid ? "red.400" : undefined}
      onChange={(e) => onChange(e.target.value === "" ? undefined : parseInt(e.target.value, 10))}
    >
      <option value="">{placeholder}</option>
      {columns.map((c) => (
        <option key={c.index} value={c.index}>
          {c.header}
        </option>
      ))}
    </NativeSelectField>
  </NativeSelectRoot>
);

/**
 * Column mapping of the species batch upload. Each sheet column is matched to a fixed
 * option or a species field; a species field then asks, in the same place, for the columns
 * with its own Contributor, Attribution, License and (optional) References and Media, so different
 * fields in one row can credit different people and use different licenses. Several columns
 * can go to one species field: they are combined (see combineCells).
 */
export default function SpeciesColumnMapper({
  isOpen,
  onClose,
  onSubmit,
  description,
  columns,
  samples,
  options,
  requiredOptions,
  fieldOptions,
  columnMapping,
  setColumnMapping,
  fields,
  detailColumns,
  fieldDetails,
  setPickedDetails,
  noHeadings,
  setNoHeadings,
  extraMissing,
  children
}: {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: () => void;
  description: string;
  /** Every column of the sheet */
  columns: SheetColumn[];
  /** First filled cell of each column, by column index */
  samples: Record<number, string>;
  options: string[];
  requiredOptions: string[];
  /** [category, options] */
  fieldOptions: [string, string[]][];
  columnMapping: [number, string][];
  setColumnMapping: React.Dispatch<React.SetStateAction<[number, string][]>>;
  /** Species fields in columnMapping */
  fields: MappedField[];
  /** Columns not in columnMapping: the ones that can hold a field's details */
  detailColumns: SheetColumn[];
  fieldDetails: FieldDetailsMapping;
  setPickedDetails: React.Dispatch<React.SetStateAction<FieldDetailsMapping>>;
  /** Fields (ids) whose combined columns are added without their headings */
  noHeadings: number[];
  setNoHeadings: React.Dispatch<React.SetStateAction<number[]>>;
  /** What the parts in `children` still need */
  extraMissing: string[];
  /** Shown after the columns */
  children?: React.ReactNode;
}) {
  const isTaken = (option: string) => columnMapping.some(([, v]) => v === option);

  const headerOf = (index: number) => columns.find((c) => c.index === index)?.header ?? "";

  const mapColumn = (index: number, value: string) =>
    setColumnMapping((prev) => [
      ...prev.filter(([i]) => i !== index),
      ...(value ? [[index, value] as [number, string]] : [])
    ]);

  const pickDetail = (index: number, key: FieldDetailKey, column?: number) =>
    setPickedDetails((prev) => ({ ...prev, [index]: { ...prev[index], [key]: column } }));

  // Every column mapped to a species field, named by its heading where a field has several
  const contentColumns = fields.flatMap(({ indexes, label }) =>
    indexes.map((index) => ({
      index,
      name: indexes.length > 1 ? headerOf(index) : leafName(label)
    }))
  );

  // "Contributor (all fields)", "License (Brief, Threats)": what an unmapped column is used for
  const usedAs = (index: number) =>
    FIELD_DETAIL_KEYS.map(({ key, label }) => {
      const users = contentColumns.filter((c) => fieldDetails[c.index]?.[key] === index);
      if (!users.length) return null;
      const names =
        users.length > 1 && users.length === contentColumns.length
          ? "all fields"
          : users.map((c) => c.name).join(", ");
      return `${label} (${names})`;
    })
      .filter(Boolean)
      .join(" · ");

  const missing = [
    ...requiredOptions.filter((option) => !isTaken(option)),
    ...(fields.length === 0 && !isTaken("Media") ? ["a species field or Media"] : []),
    ...missingFieldDetails(fields, fieldDetails),
    ...extraMissing
  ];

  return (
    <DialogRoot open={isOpen} onOpenChange={onClose} size="xl" scrollBehavior="inside">
      <DialogBackdrop />
      <DialogContent>
        <DialogHeader>Column Mapping</DialogHeader>
        <DialogBody>
          <Text mb={3} fontSize="sm" color="gray.700">
            {description}
          </Text>

          {columns.map(({ index, header }) => {
            const field = fields.find((f) => f.indexes.includes(index));
            // Of a field's columns, only the first must have a contributor, attribution and license
            const isFirst = field?.indexes[0] === index;
            const value = columnMapping.find(([i]) => i === index)?.[1] || "";
            const usage = value ? "" : usedAs(index);
            const isUnused = !value && !usage;
            return (
              <Box
                key={index}
                borderWidth="thin"
                borderRadius="md"
                p={3}
                mb={2}
                bg={isUnused ? "yellow.50" : undefined}
              >
                <SimpleGrid columns={2} gap={3} alignItems="center">
                  <Box minW={0}>
                    <Text fontWeight="medium">{header}</Text>
                    {samples[index] && (
                      <Text fontSize="xs" color="gray.600" truncate title={samples[index]}>
                        e.g. {samples[index]}
                      </Text>
                    )}
                    {isUnused && (
                      <Text fontSize="xs" color="orange.700">
                        Not mapped, so it won&apos;t be uploaded
                      </Text>
                    )}
                  </Box>
                  <NativeSelectRoot size="sm">
                    <NativeSelectField
                      aria-label={`${header} column`}
                      bg="white"
                      value={value}
                      onChange={(e) => mapColumn(index, e.target.value)}
                    >
                      <option value="">{usage ? `Used as ${usage}` : "Not mapped"}</option>
                      {options.map((option) => (
                        <option
                          key={option}
                          value={option}
                          disabled={option !== value && isTaken(option)}
                        >
                          {option}
                          {requiredOptions.includes(option) ? " *" : ""}
                        </option>
                      ))}
                      {fieldOptions.map(([category, categoryOptions]) => (
                        <optgroup key={category} label={`Species fields (${category})`}>
                          {categoryOptions.map((option) => (
                            // Not disabled when taken: a field can combine several columns
                            <option key={option} value={option}>
                              {option.split("|")[1]}
                            </option>
                          ))}
                        </optgroup>
                      ))}
                    </NativeSelectField>
                  </NativeSelectRoot>
                </SimpleGrid>

                {field && field.indexes.length > 1 && (
                  <Text fontSize="xs" color="blue.600" mt={2}>
                    {isFirst
                      ? `${leafName(field.label)} combines ${
                          field.indexes.length
                        } columns: ${field.indexes
                          .map(headerOf)
                          .join(
                            ", "
                          )}. Attribution and license are the first ones given; contributors, references and media are combined without repeats.`
                      : `Added to ${leafName(field.label)} after ${headerOf(
                          field.indexes[field.indexes.indexOf(index) - 1]
                        )}`}
                  </Text>
                )}

                {field && isFirst && field.indexes.length > 1 && (
                  <Checkbox
                    mt={2}
                    size="sm"
                    checked={!noHeadings.includes(field.fieldId)}
                    onCheckedChange={(e) =>
                      setNoHeadings((prev) => [
                        ...prev.filter((id) => id !== field.fieldId),
                        ...(e.checked ? [] : [field.fieldId])
                      ])
                    }
                  >
                    Show column names as headings
                  </Checkbox>
                )}

                {field && (
                  <SimpleGrid
                    columns={{ base: 1, sm: 2, md: 5 }}
                    gap={3}
                    mt={3}
                    pt={3}
                    borderTopWidth="thin"
                  >
                    {FIELD_DETAIL_KEYS.map(({ key, label, optional }) => {
                      const column = fieldDetails[index]?.[key];
                      const isRequired = isFirst && !optional;
                      return (
                        <Box key={key}>
                          <Text fontSize="xs" mb={1}>
                            {label}{" "}
                            {isRequired && (
                              <Text as="span" color="red.500">
                                *
                              </Text>
                            )}
                          </Text>
                          <ColumnSelect
                            label={`${
                              contentColumns.find((c) => c.index === index)?.name
                            } ${label}`}
                            value={column}
                            columns={detailColumns}
                            placeholder={isRequired ? "Select column" : "None"}
                            invalid={isRequired && column === undefined}
                            onChange={(picked) => pickDetail(index, key, picked)}
                          />
                        </Box>
                      );
                    })}
                  </SimpleGrid>
                )}
              </Box>
            );
          })}
          {children}
        </DialogBody>
        <DialogFooter>
          {missing.length > 0 && (
            <Text flex={1} fontSize="sm" color="red.500">
              Still to map: {missing.join(" · ")}
              {fields.length > 0 &&
                detailColumns.length === 0 &&
                ". Every column is already mapped, so the sheet needs more columns for these."}
            </Text>
          )}
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button colorPalette="blue" disabled={missing.length > 0} onClick={onSubmit}>
            Continue
          </Button>
        </DialogFooter>
      </DialogContent>
    </DialogRoot>
  );
}
