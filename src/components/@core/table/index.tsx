import { Box, chakra, Table } from "@chakra-ui/react";
import useTranslation from "next-translate/useTranslation";
import * as React from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import { LuMoveDown, LuMoveUp } from "react-icons/lu";
import { useRowSelect, useSortBy, useTable } from "react-table";

interface BasicTableColumn {
  Header: string;
  accessor: string;
  isNumeric?: boolean;
  Cell?;
}

interface BasicTableProps {
  columns: BasicTableColumn[];
  data: any[];
  size?;
  translateHeader?: boolean;
  tableStyle?: React.CSSProperties;
  getCheckboxProps?: any;
  isSelectable?;
  onSelectionChange?;
  defaultSelectAll?: boolean;
}

const IndeterminateCheckbox = React.forwardRef(({ indeterminate, ...rest }: any, ref) => {
  const defaultRef = React.useRef();
  const resolvedRef: any = ref || defaultRef;

  React.useEffect(() => {
    resolvedRef.current.indeterminate = indeterminate;
  }, [resolvedRef, indeterminate]);

  return (
    <input type="checkbox" ref={resolvedRef} {...rest} style={{ width: "16px", height: "16px" }} />
  );
});

export function BasicTable({
  columns,
  data,
  tableStyle,
  size,
  translateHeader,
  isSelectable,
  onSelectionChange,
  getCheckboxProps,
  defaultSelectAll
}: BasicTableProps) {
  const { t } = useTranslation();

  const selectAllMode = useRef<boolean>(!!defaultSelectAll);

  const dataLength = data?.length || 0;

  const [dataSnapshot, setDataSnapshot] = useState({ data, prevLength: 0 });
  if (dataSnapshot.data !== data) {
    setDataSnapshot({ data, prevLength: dataSnapshot.data?.length || 0 });
  }
  const isAppend = dataSnapshot.prevLength > 0 && dataLength >= dataSnapshot.prevLength;

  const tableProps = useMemo(
    () => [
      useRowSelect,
      (hooks) => {
        if (!isSelectable) return;
        hooks.visibleColumns.push((columns) => [
          {
            id: "selection",
            disableSortBy: true,
            Header: (props) => {
              const toggleProps = props.getToggleAllRowsSelectedProps();
              return (
                <IndeterminateCheckbox
                  {...toggleProps}
                  {...props.getCheckboxProps?.("header")}
                  onChange={(e) => {
                    selectAllMode.current = e.target.checked;
                    toggleProps.onChange(e);
                  }}
                />
              );
            },
            Cell: ({ row }) => <IndeterminateCheckbox {...row.getToggleRowSelectedProps()} />,
            style: { width: "16px" }
          },
          ...columns
        ]);
      }
    ],
    [isSelectable]
  );

  const {
    getTableProps,
    getTableBodyProps,
    headerGroups,
    rows,
    prepareRow,
    state,
    toggleAllRowsSelected,
    toggleRowSelected
  }: any = useTable(
    { columns, data, getCheckboxProps, autoResetSelectedRows: !isAppend },
    useSortBy,
    ...tableProps
  );

  const latest = useRef({
    data,
    isSelectable,
    onSelectionChange,
    toggleRowSelected,
    toggleAllRowsSelected
  });
  useEffect(() => {
    latest.current = {
      data,
      isSelectable,
      onSelectionChange,
      toggleRowSelected,
      toggleAllRowsSelected
    };
  });

  const lastSyncedLength = useRef(0);

  useEffect(() => {
    const current = latest.current;
    const prev = lastSyncedLength.current;
    lastSyncedLength.current = dataLength;

    // The list was replaced (e.g. a filter changed) rather than extended by the next page,
    // so "select all" from the previous list must not carry over to the new one.
    if (dataLength < prev) selectAllMode.current = !!defaultSelectAll;

    if (!current.isSelectable || !selectAllMode.current || !dataLength) return;

    if (prev > 0 && dataLength > prev) {
      for (let i = prev; i < dataLength; i++) current.toggleRowSelected(String(i), true);
    } else if (!(prev > 0 && dataLength >= prev)) {
      current.toggleAllRowsSelected(true);
    }
  }, [dataLength, defaultSelectAll]);

  useEffect(() => {
    const current = latest.current;
    if (!current.isSelectable) return;
    const selectedRowIds = state.selectedRowIds;
    const selectedRows = Object.keys(selectedRowIds)
      .map((index) => current.data[index])
      .filter(Boolean);
    const selectAll = selectAllMode.current;
    const excludedRows = selectAll ? current.data.filter((_, i) => !selectedRowIds[i]) : [];
    current.onSelectionChange?.(selectedRows, { selectAll, excludedRows });
  }, [state.selectedRowIds]);

  return data?.length ? (
    <Table.Root striped style={tableStyle} size={size} {...getTableProps()}>
      <Table.Header>
        {headerGroups.map((headerGroup) => (
          <Table.Row {...headerGroup.getHeaderGroupProps()}>
            {headerGroup.headers.map((column) => (
              <Table.ColumnHeader
                fontWeight="bold"
                {...column.getHeaderProps(column.getSortByToggleProps())}
                isNumeric={column.isNumeric}
              >
                {translateHeader && typeof column.Header === "string"
                  ? t(column.Header)
                  : column.render("Header")}
                <chakra.span pl="2">
                  {column.isSorted ? (
                    column.isSortedDesc ? (
                      <LuMoveDown aria-label="sorted descending" />
                    ) : (
                      <LuMoveUp aria-label="sorted ascending" />
                    )
                  ) : null}
                </chakra.span>
              </Table.ColumnHeader>
            ))}
          </Table.Row>
        ))}
      </Table.Header>
      <Table.Body {...getTableBodyProps()}>
        {rows.map((row) => {
          prepareRow(row);
          return (
            <Table.Row {...row.getRowProps()}>
              {row.cells.map((cell) => (
                <Table.Cell
                  {...cell.getCellProps({
                    style: { whiteSpace: "nowrap", wordBreak: "keep-all", ...cell.column.style }
                  })}
                  isNumeric={cell.column.isNumeric}
                >
                  {cell.render("Cell")}
                </Table.Cell>
              ))}
            </Table.Row>
          );
        })}
      </Table.Body>
    </Table.Root>
  ) : (
    <Box p={4}>{t("common:no_results")}</Box>
  );
}

export const ResponsiveContainer = ({ children, noBorder, ...props }: any) => (
  <Box
    bg="white"
    border={noBorder ? 0 : "1px solid"}
    borderColor="gray.300"
    borderRadius="md"
    overflowX="auto"
    {...props}
  >
    {children}
  </Box>
);
