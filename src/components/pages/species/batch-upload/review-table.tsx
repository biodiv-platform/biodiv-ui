import {
  Badge,
  Box,
  Button,
  Flex,
  HStack,
  Input,
  Link,
  SimpleGrid,
  Spinner,
  Table,
  Tabs,
  Text
} from "@chakra-ui/react";
import { Fragment, useMemo, useState } from "react";
import {
  LuChevronDown,
  LuChevronRight,
  LuCircleAlert,
  LuCircleCheck,
  LuSearch,
  LuTriangleAlert
} from "react-icons/lu";

import { InputGroup } from "@/components/ui/input-group";

import { PreviewRow, RowCheck, rowCheck, SaveState } from "./types";

const PAGE_SIZE = 50;

type Filter = "all" | RowCheck | "notSaved";

const CHECK_BADGE: Record<RowCheck, { label: string; color: string }> = {
  ready: { label: "Ready", color: "green" },
  warning: { label: "Warnings", color: "orange" },
  error: { label: "Errors", color: "red" }
};

const SAVE_BADGE: Record<SaveState["state"], { label: string; color: string }> = {
  saving: { label: "Saving…", color: "blue" },
  saved: { label: "Saved", color: "green" },
  partial: { label: "Partly saved", color: "orange" },
  failed: { label: "Failed", color: "red" },
  skipped: { label: "Skipped", color: "gray" }
};

function SummaryCard({ label, value, color, helper }) {
  return (
    <Box borderWidth="1px" borderRadius="md" p={3} bg="white">
      <Text fontSize="xs" textTransform="uppercase" color="gray.500" fontWeight="semibold">
        {label}
      </Text>
      <Text fontSize="2xl" fontWeight="bold" color={color}>
        {value}
      </Text>
      {helper && (
        <Text fontSize="xs" color="gray.500">
          {helper}
        </Text>
      )}
    </Box>
  );
}

function RowDetails({ row }: { row: PreviewRow }) {
  return (
    <Box p={4} bg="gray.50" borderTopWidth="1px">
      {(row.errors.length > 0 || row.warnings.length > 0) && (
        <Box mb={4}>
          {row.errors.map((e) => (
            <Flex key={e} gap={2} align="center" color="red.600" fontSize="sm">
              <LuCircleAlert /> {e}
            </Flex>
          ))}
          {row.warnings.map((w) => (
            <Flex key={w} gap={2} align="center" color="orange.600" fontSize="sm">
              <LuTriangleAlert /> {w}
            </Flex>
          ))}
        </Box>
      )}

      <SimpleGrid columns={{ base: 2, md: 4 }} gap={3} fontSize="sm" mb={4}>
        <Box>
          <Text fontWeight="semibold">Attribution</Text>
          <Text color="gray.700">{row.attributions || "—"}</Text>
        </Box>
        <Box>
          <Text fontWeight="semibold">Contributors</Text>
          <Text color="gray.700">
            {row.contributors.map((c) => `${c.name} (${c.email})`).join(", ") || "—"}
          </Text>
        </Box>
        <Box>
          <Text fontWeight="semibold">License · Language</Text>
          <Text color="gray.700">
            {row.licenseName || "—"} · {row.languageName || row.languageId || "—"}
          </Text>
        </Box>
        <Box>
          <Text fontWeight="semibold">Status</Text>
          <Text color="gray.700">{row.status}</Text>
        </Box>
      </SimpleGrid>

      {row.references.length > 0 && (
        <Box mb={4} fontSize="sm">
          <Text fontWeight="semibold" mb={1}>
            References
          </Text>
          {row.references.map((r, i) => (
            <Text key={i}>
              {i + 1}.{" "}
              {r.url ? (
                <Link href={r.url} target="_blank" color="blue.600">
                  {r.title}
                </Link>
              ) : (
                r.title
              )}
            </Text>
          ))}
        </Box>
      )}

      {row.media.length > 0 && (
        <Box mb={4} fontSize="sm">
          <Text fontWeight="semibold" mb={1}>
            Media
          </Text>
          {row.media.map((m, i) => (
            <Flex key={i} gap={2} align="center">
              <Badge size="sm">{m.type}</Badge>
              <Link href={m.url} target="_blank" color="blue.600" truncate maxW="lg">
                {m.url}
              </Link>
            </Flex>
          ))}
        </Box>
      )}

      {row.fields.length > 0 && (
        <Table.Root size="sm" variant="outline" bg="white">
          <Table.Header>
            <Table.Row>
              <Table.ColumnHeader w="35%">Species field</Table.ColumnHeader>
              <Table.ColumnHeader>Content</Table.ColumnHeader>
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {row.fields.map((f, i) => (
              <Table.Row key={`${f.fieldId}-${i}`}>
                <Table.Cell verticalAlign="top" color="gray.700">
                  {f.label}
                </Table.Cell>
                <Table.Cell>
                  <Text lineClamp={4} whiteSpace="pre-wrap">
                    {f.value}
                  </Text>
                </Table.Cell>
              </Table.Row>
            ))}
          </Table.Body>
        </Table.Root>
      )}
    </Box>
  );
}

export default function ReviewTable({
  rows,
  saveStates
}: {
  rows: PreviewRow[];
  saveStates: Record<number, SaveState>;
}) {
  const [filter, setFilter] = useState<Filter>("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [expanded, setExpanded] = useState<number[]>([]);

  const hasSaveResults = Object.keys(saveStates).length > 0;

  const counts = useMemo(() => {
    const c = { ready: 0, warning: 0, error: 0, fields: 0, notSaved: 0 };
    rows.forEach((r) => {
      c[rowCheck(r)]++;
      if (!r.errors.length) c.fields += r.fieldPayloads.length;
      const s = saveStates[r.rowNumber]?.state;
      if (s && s !== "saved" && s !== "saving") c.notSaved++;
    });
    return c;
  }, [rows, saveStates]);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rows.filter((r) => {
      if (filter === "notSaved") {
        const s = saveStates[r.rowNumber]?.state;
        if (!s || s === "saved" || s === "saving") return false;
      } else if (filter !== "all" && rowCheck(r) !== filter) {
        return false;
      }
      if (!q) return true;
      return (
        r.scientificName?.toLowerCase().includes(q) ||
        String(r.speciesId ?? "").includes(q) ||
        String(r.rowNumber) === q
      );
    });
  }, [rows, filter, search, saveStates]);

  const pageCount = Math.max(1, Math.ceil(visible.length / PAGE_SIZE));
  const pageRows = visible.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);

  const toggle = (rowNumber: number) =>
    setExpanded((prev) =>
      prev.includes(rowNumber) ? prev.filter((n) => n !== rowNumber) : [...prev, rowNumber]
    );

  return (
    <Box>
      <SimpleGrid columns={{ base: 2, md: 5 }} gap={3} mb={4}>
        <SummaryCard label="Rows" value={rows.length} color="gray.800" helper="in the sheet" />
        <SummaryCard label="Ready" value={counts.ready} color="green.600" helper="no issues" />
        <SummaryCard
          label="Warnings"
          value={counts.warning}
          color="orange.500"
          helper="will still be saved"
        />
        <SummaryCard label="Errors" value={counts.error} color="red.600" helper="will be skipped" />
        <SummaryCard
          label="Field entries"
          value={counts.fields}
          color="blue.600"
          helper="to be added"
        />
      </SimpleGrid>

      <Flex gap={3} mb={3} wrap="wrap" align="center" justify="space-between">
        <Tabs.Root
          value={filter}
          onValueChange={(e) => {
            setFilter(e.value as Filter);
            setPage(0);
          }}
          variant="enclosed"
          size="sm"
        >
          <Tabs.List>
            <Tabs.Trigger value="all">All ({rows.length})</Tabs.Trigger>
            <Tabs.Trigger value="ready">Ready ({counts.ready})</Tabs.Trigger>
            <Tabs.Trigger value="warning">Warnings ({counts.warning})</Tabs.Trigger>
            <Tabs.Trigger value="error">Errors ({counts.error})</Tabs.Trigger>
            {hasSaveResults && (
              <Tabs.Trigger value="notSaved">Not saved ({counts.notSaved})</Tabs.Trigger>
            )}
          </Tabs.List>
        </Tabs.Root>
        <InputGroup startElement={<LuSearch />} maxW="xs" w="full">
          <Input
            size="sm"
            placeholder="Search name, species id or row"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(0);
            }}
          />
        </InputGroup>
      </Flex>

      <Box borderWidth="1px" borderRadius="md" overflowX="auto" bg="white">
        <Table.Root size="sm" interactive>
          <Table.Header>
            <Table.Row bg="gray.50">
              <Table.ColumnHeader w="8" />
              <Table.ColumnHeader w="16">Row</Table.ColumnHeader>
              <Table.ColumnHeader>Species</Table.ColumnHeader>
              <Table.ColumnHeader>Page</Table.ColumnHeader>
              <Table.ColumnHeader>Contributors</Table.ColumnHeader>
              <Table.ColumnHeader>Language</Table.ColumnHeader>
              <Table.ColumnHeader textAlign="center">Fields</Table.ColumnHeader>
              <Table.ColumnHeader>Check</Table.ColumnHeader>
              {hasSaveResults && <Table.ColumnHeader>Result</Table.ColumnHeader>}
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {pageRows.length === 0 && (
              <Table.Row>
                <Table.Cell colSpan={hasSaveResults ? 9 : 8}>
                  <Text textAlign="center" color="gray.500" py={6}>
                    No rows match
                  </Text>
                </Table.Cell>
              </Table.Row>
            )}
            {pageRows.map((row) => {
              const check = rowCheck(row);
              const save = saveStates[row.rowNumber];
              const isOpen = expanded.includes(row.rowNumber);
              const issues = row.errors.length || row.warnings.length;
              return (
                <Fragment key={row.rowNumber}>
                  <Table.Row cursor="pointer" onClick={() => toggle(row.rowNumber)}>
                    <Table.Cell color="gray.500">
                      {isOpen ? <LuChevronDown /> : <LuChevronRight />}
                    </Table.Cell>
                    <Table.Cell color="gray.500">{row.rowNumber}</Table.Cell>
                    <Table.Cell fontStyle="italic" fontWeight="medium">
                      {row.scientificName || "—"}
                    </Table.Cell>
                    <Table.Cell onClick={(e) => e.stopPropagation()}>
                      {row.speciesId ? (
                        <Link
                          href={`/species/show/${row.speciesId}`}
                          target="_blank"
                          color="blue.600"
                        >
                          {row.speciesId}
                        </Link>
                      ) : (
                        "—"
                      )}
                    </Table.Cell>
                    <Table.Cell maxW="xs" truncate>
                      {row.contributors.map((c) => c.name).join(", ") || "—"}
                    </Table.Cell>
                    <Table.Cell>{row.languageName || row.languageId || "—"}</Table.Cell>
                    <Table.Cell textAlign="center">{row.fields.length}</Table.Cell>
                    <Table.Cell>
                      <HStack gap={1}>
                        {check === "ready" ? (
                          <Box color="green.600">
                            <LuCircleCheck />
                          </Box>
                        ) : check === "error" ? (
                          <Box color="red.600">
                            <LuCircleAlert />
                          </Box>
                        ) : (
                          <Box color="orange.500">
                            <LuTriangleAlert />
                          </Box>
                        )}
                        <Badge
                          colorPalette={CHECK_BADGE[check].color}
                          variant="subtle"
                          borderRadius="full"
                          px={2.5}
                        >
                          {CHECK_BADGE[check].label}
                          {issues ? ` (${row.errors.length || row.warnings.length})` : ""}
                        </Badge>
                      </HStack>
                    </Table.Cell>
                    {hasSaveResults && (
                      <Table.Cell>
                        {save ? (
                          <HStack gap={1}>
                            {save.state === "saving" && <Spinner size="xs" />}
                            <Badge colorPalette={SAVE_BADGE[save.state].color}>
                              {SAVE_BADGE[save.state].label}
                            </Badge>
                          </HStack>
                        ) : (
                          <Text color="gray.400" fontSize="xs">
                            Waiting
                          </Text>
                        )}
                      </Table.Cell>
                    )}
                  </Table.Row>
                  {isOpen && (
                    <Table.Row>
                      <Table.Cell colSpan={hasSaveResults ? 9 : 8} p={0}>
                        {save?.message && save.state !== "saved" && (
                          <Box px={4} pt={3} color="red.600" fontSize="sm">
                            <b>Not saved:</b> {save.message}
                          </Box>
                        )}
                        <RowDetails row={row} />
                      </Table.Cell>
                    </Table.Row>
                  )}
                </Fragment>
              );
            })}
          </Table.Body>
        </Table.Root>
      </Box>

      {pageCount > 1 && (
        <Flex justify="space-between" align="center" mt={3} fontSize="sm" color="gray.600">
          <Text>
            Showing {page * PAGE_SIZE + 1}–{Math.min((page + 1) * PAGE_SIZE, visible.length)} of{" "}
            {visible.length}
          </Text>
          <HStack>
            <Button
              size="xs"
              variant="outline"
              disabled={page === 0}
              onClick={() => setPage(page - 1)}
            >
              Previous
            </Button>
            <Text>
              Page {page + 1} of {pageCount}
            </Text>
            <Button
              size="xs"
              variant="outline"
              disabled={page >= pageCount - 1}
              onClick={() => setPage(page + 1)}
            >
              Next
            </Button>
          </HStack>
        </Flex>
      )}
    </Box>
  );
}
