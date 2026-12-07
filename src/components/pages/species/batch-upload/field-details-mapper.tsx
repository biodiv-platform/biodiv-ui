import { Box, Button, Table, Text } from "@chakra-ui/react";

import {
  DialogBackdrop,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogRoot
} from "@/components/ui/dialog";
import { NativeSelectField, NativeSelectRoot } from "@/components/ui/native-select";

// Per species field: which sheet column holds its contributor, attribution and license
export type FieldDetailKey = "contributor" | "attribution" | "license" | "references";
export type FieldDetailColumns = Partial<Record<FieldDetailKey, number>>;
export type FieldDetailsMapping = Record<number, FieldDetailColumns>;

// `optional` columns may be left empty (References); the others must be picked
export const FIELD_DETAIL_KEYS: {
  key: FieldDetailKey;
  label: string;
  keywords: string[];
  optional?: boolean;
}[] = [
  { key: "contributor", label: "Contributor", keywords: ["contributor"] },
  { key: "attribution", label: "Attribution", keywords: ["attribution"] },
  { key: "license", label: "License", keywords: ["license", "licence"] },
  { key: "references", label: "References", keywords: ["reference"], optional: true }
];

type MappedField = { fieldId: number; label: string };
type SheetColumn = { index: number; header: string };

const leafName = (label: string) => label.split(" › ").pop() || label;

/**
 * Pre-selects columns from their headers:
 * - "<Field name> Contributor", "Contributor - <Field name>" etc. → that field only
 * - a header that is just "Contributor" (old one-for-all sheets) → every field without a match
 */
export const guessFieldDetails = (
  fields: MappedField[],
  columns: SheetColumn[]
): FieldDetailsMapping => {
  const norm = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();
  const mapping: FieldDetailsMapping = {};

  fields.forEach(({ fieldId, label }) => {
    const name = norm(leafName(label));
    mapping[fieldId] = {};
    FIELD_DETAIL_KEYS.forEach(({ key, keywords }) => {
      const specific = columns.find(
        (c) => norm(c.header).includes(name) && keywords.some((k) => norm(c.header).includes(k))
      );
      const generic = columns.find((c) =>
        keywords.some((k) => norm(c.header) === k || norm(c.header) === `${k}s`)
      );
      const match = specific || generic;
      if (match) mapping[fieldId][key] = match.index;
    });
  });
  return mapping;
};

/** Field details still missing, as "Field name: Contributor, License" lines */
export const missingFieldDetails = (fields: MappedField[], mapping: FieldDetailsMapping) =>
  fields
    .map(({ fieldId, label }) => {
      const missing = FIELD_DETAIL_KEYS.filter(
        ({ key, optional }) => !optional && mapping[fieldId]?.[key] === undefined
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
  onChange
}: {
  value?: number;
  columns: SheetColumn[];
  placeholder: string;
  invalid?: boolean;
  onChange: (index?: number) => void;
}) => (
  <NativeSelectRoot size="sm">
    <NativeSelectField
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
 * Second mapping step of the species batch upload: every mapped species field gets its
 * own Contributor, Attribution and License column, so different fields in one row can
 * credit different people and use different licenses.
 */
export default function FieldDetailsMapper({
  isOpen,
  onClose,
  onBack,
  onSubmit,
  fields,
  columns,
  mapping,
  setMapping
}: {
  isOpen: boolean;
  onClose: () => void;
  onBack: () => void;
  onSubmit: () => void;
  fields: MappedField[];
  columns: SheetColumn[];
  mapping: FieldDetailsMapping;
  setMapping: React.Dispatch<React.SetStateAction<FieldDetailsMapping>>;
}) {
  const setOne = (fieldId: number, key: FieldDetailKey, index?: number) =>
    setMapping((prev) => ({ ...prev, [fieldId]: { ...prev[fieldId], [key]: index } }));

  const missing = missingFieldDetails(fields, mapping);

  return (
    <DialogRoot open={isOpen} onOpenChange={onClose} size="xl">
      <DialogBackdrop />
      <DialogContent>
        <DialogHeader>Contributor, attribution, license and references for each field</DialogHeader>
        <DialogBody>
          <Text mb={3} fontSize="sm" color="gray.700">
            Pick the sheet column that holds the contributor, attribution and license of each
            species field. Fields can use different columns, so each field can credit different
            people and have its own license. References here are optional and saved with that
            field only. References mapped in the previous step are common references, added
            to the species page itself. One per line as "Title | URL".
          </Text>

          {columns.length === 0 ? (
            <Text color="red.500" fontSize="sm">
              Every column in the sheet is already mapped. Add contributor, attribution and license
              columns to the sheet and upload it again.
            </Text>
          ) : (
            <Box overflowX="auto">
              <Table.Root size="sm" variant="outline">
                <Table.Header>
                  <Table.Row>
                    <Table.ColumnHeader minW="180px">Species field</Table.ColumnHeader>
                    {FIELD_DETAIL_KEYS.map(({ key, label, optional }) => (
                      <Table.ColumnHeader key={key} minW="170px">
                        {label}{" "}
                        {!optional && (
                          <Text as="span" color="red.500">
                            *
                          </Text>
                        )}
                      </Table.ColumnHeader>
                    ))}
                  </Table.Row>
                </Table.Header>
                <Table.Body>
                  {fields.map(({ fieldId, label }) => (
                    <Table.Row key={fieldId}>
                      <Table.Cell>
                        <Text fontWeight="medium">{leafName(label)}</Text>
                        {label !== leafName(label) && (
                          <Text fontSize="xs" color="gray.500">
                            {label}
                          </Text>
                        )}
                      </Table.Cell>
                      {FIELD_DETAIL_KEYS.map(({ key, optional }) => (
                        <Table.Cell key={key}>
                          <ColumnSelect
                            value={mapping[fieldId]?.[key]}
                            columns={columns}
                            placeholder={optional ? "None" : "Select column"}
                            invalid={!optional && mapping[fieldId]?.[key] === undefined}
                            onChange={(index) => setOne(fieldId, key, index)}
                          />
                        </Table.Cell>
                      ))}
                    </Table.Row>
                  ))}
                </Table.Body>
              </Table.Root>
            </Box>
          )}

          {missing.length > 0 && columns.length > 0 && (
            <Text mt={3} fontSize="sm" color="red.500">
              Still to pick — {missing.join(" · ")}
            </Text>
          )}
        </DialogBody>
        <DialogFooter>
          <Button variant="outline" mr={3} onClick={onBack}>
            Back
          </Button>
          <Button colorPalette="blue" disabled={missing.length > 0} onClick={onSubmit}>
            Continue
          </Button>
        </DialogFooter>
      </DialogContent>
    </DialogRoot>
  );
}
