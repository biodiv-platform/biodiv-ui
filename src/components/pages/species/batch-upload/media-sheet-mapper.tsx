import { Box, SimpleGrid, Text } from "@chakra-ui/react";
import ExcelJS from "exceljs";

import { NativeSelectField, NativeSelectRoot } from "@/components/ui/native-select";

import { SheetColumn } from "./field-details-mapper";

/** What a column of the media sheet can hold */
export type MediaKey = "fileName" | "caption" | "license" | "contributor";
export type MediaMapping = Partial<Record<MediaKey, number>>;

/** One sheet of the Excel file, with the columns of its first row */
export type WorkbookSheet = { name: string; worksheet: ExcelJS.Worksheet; columns: SheetColumn[] };

/** One row of the media sheet; a file name cell can list several files */
export type MediaSheetRow = { rowNumber: number } & Record<MediaKey, string>;

// `headers`: column headings that pre-select the column, without spaces, _ and -
const MEDIA_KEYS: { key: MediaKey; label: string; headers: string[] }[] = [
  {
    key: "fileName",
    label: "File name",
    headers: ["filename", "filenames", "file", "files", "media", "image", "images"]
  },
  {
    key: "caption",
    label: "Caption",
    headers: ["caption", "mediacaption", "imagecaption", "description"]
  },
  { key: "license", label: "License", headers: ["medialicense", "license", "licence"] },
  {
    key: "contributor",
    label: "Contributor",
    headers: ["mediacontributor", "contributor", "photographer"]
  }
];

export const guessMediaMapping = (columns: SheetColumn[]): MediaMapping => {
  const mapping: MediaMapping = {};
  MEDIA_KEYS.forEach(({ key, headers }) => {
    const match = headers
      .map((h) => columns.find((c) => c.header.toLowerCase().replace(/[\s_-]/g, "") === h))
      .find(Boolean);
    if (match) mapping[key] = match.index;
  });
  return mapping;
};

/** What the media sheet still needs */
export const missingMediaColumns = (mapping: MediaMapping) =>
  mapping.fileName === undefined ? ["File name"] : [];

export const readMediaSheet = (
  worksheet: ExcelJS.Worksheet,
  mapping: MediaMapping
): MediaSheetRow[] => {
  const rows: MediaSheetRow[] = [];
  worksheet.eachRow((row, rowNumber) => {
    if (rowNumber === 1) return;
    const read = (key: MediaKey) => {
      const index = mapping[key];
      return index === undefined ? "" : (row.getCell(index + 1)?.text ?? "").toString().trim();
    };
    const media = {
      rowNumber,
      fileName: read("fileName"),
      caption: read("caption"),
      license: read("license"),
      contributor: read("contributor")
    };
    if (media.fileName) rows.push(media);
  });
  return rows;
};

/** Optional part of the column mapping: another sheet of the Excel file that describes the media */
export default function MediaSheetMapper({
  sheets,
  sheetName,
  onSheetChange,
  mapping,
  setMapping
}: {
  /** The sheets that can hold media: all but the species sheet */
  sheets: WorkbookSheet[];
  sheetName: string;
  onSheetChange: (name: string) => void;
  mapping: MediaMapping;
  setMapping: React.Dispatch<React.SetStateAction<MediaMapping>>;
}) {
  const sheet = sheets.find((s) => s.name === sheetName);

  return (
    <Box borderWidth="thin" borderRadius="md" p={3} mt={4} bg="gray.50">
      <SimpleGrid columns={2} gap={3} alignItems="center">
        <Box>
          <Text fontWeight="medium">Media sheet</Text>
          <Text fontSize="xs" color="gray.600">
            Optional: a sheet with the caption, license and contributor of each file
          </Text>
        </Box>
        <NativeSelectRoot size="sm">
          <NativeSelectField
            aria-label="Media sheet"
            bg="white"
            value={sheetName}
            onChange={(e) => onSheetChange(e.target.value)}
          >
            <option value="">None</option>
            {sheets.map(({ name }) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </NativeSelectField>
        </NativeSelectRoot>
      </SimpleGrid>

      {sheet && (
        <>
          <SimpleGrid
            columns={{ base: 1, sm: 2, md: 4 }}
            gap={3}
            mt={3}
            pt={3}
            borderTopWidth="thin"
          >
            {MEDIA_KEYS.map(({ key, label }) => {
              const invalid = key === "fileName" && mapping[key] === undefined;
              return (
                <Box key={key}>
                  <Text fontSize="xs" mb={1}>
                    {label}{" "}
                    {key === "fileName" && (
                      <Text as="span" color="red.500">
                        *
                      </Text>
                    )}
                  </Text>
                  <NativeSelectRoot size="sm">
                    <NativeSelectField
                      aria-label={`Media ${label}`}
                      bg="white"
                      borderColor={invalid ? "red.400" : undefined}
                      value={mapping[key] === undefined ? "" : String(mapping[key])}
                      onChange={(e) => {
                        const { value } = e.target;
                        setMapping((prev) => ({
                          ...prev,
                          [key]: value === "" ? undefined : parseInt(value, 10)
                        }));
                      }}
                    >
                      <option value="">{invalid ? "Select column" : "None"}</option>
                      {sheet.columns.map((c) => (
                        <option key={c.index} value={c.index}>
                          {c.header}
                        </option>
                      ))}
                    </NativeSelectField>
                  </NativeSelectRoot>
                </Box>
              );
            })}
          </SimpleGrid>
          <Text fontSize="xs" color="gray.600" mt={2}>
            Each row describes one file. It is added where the species sheet lists the same file
            name, in Media or in a species field’s Media column.
          </Text>
        </>
      )}
    </Box>
  );
}
