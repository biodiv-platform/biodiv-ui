import type { Workbook, Worksheet } from "exceljs";

// Hidden sheets that name matching adds to the processed file for itself
const INTERNAL_SHEETS = ["name_matching_meta", "name_matching_details"];

const copySheet = (from: Worksheet, to: Worksheet) => {
  from.columns?.forEach(({ width }, i) => {
    if (width) to.getColumn(i + 1).width = width;
  });
  from.eachRow((row, rowNumber) => {
    const newRow = to.getRow(rowNumber);
    if (row.height) newRow.height = row.height;
    row.eachCell((cell, colNumber) => {
      const newCell = newRow.getCell(colNumber);
      // A formula may point to a sheet that isn't in the new file, so keep its result
      newCell.value = cell.formula ? cell.result ?? null : cell.value;
      newCell.style = cell.style;
    });
  });
  from.model.merges?.forEach((range) => to.mergeCells(range));
};

/**
 * Adds the user's own sheets (e.g. Media) at the end of the workbook, in their order. The
 * first sheet holds the matched names. A sheet with the name of one already in the workbook
 * is left out, e.g. Synonyms of an earlier download.
 */
export const copyExtraSheets = (from: Workbook, to: Workbook) => {
  const taken = new Set([
    ...INTERNAL_SHEETS,
    ...to.worksheets.map((sheet) => sheet.name.toLowerCase())
  ]);
  from.worksheets
    .slice(1)
    .filter((sheet) => !taken.has(sheet.name.toLowerCase()))
    .forEach((sheet) => copySheet(sheet, to.addWorksheet(sheet.name, { state: sheet.state })));
};
