import ExcelJS from 'exceljs';

const XLSX_MIME =
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

export async function buildXlsxBlob(model) {
  const workbook = new ExcelJS.Workbook();

  for (const sheetModel of model.sheets) {
    const sheet = workbook.addWorksheet(sheetModel.name);
    sheet.columns = sheetModel.headers.map((header, index) => ({
      header: String(header),
      key: `col-${index}`,
      width: sheetModel.widths?.[index] ?? 16,
    }));

    sheetModel.rows.forEach((row) => {
      sheet.addRow(sheetModel.headers.map((header) => row[header] ?? ''));
    });

    const headerRow = sheet.getRow(1);
    headerRow.font = { bold: true };
    headerRow.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFF3EAD9' },
    };
    headerRow.commit?.();
    sheet.views = [{ state: 'frozen', ySplit: 1 }];
  }

  const buffer = await workbook.xlsx.writeBuffer();
  return new Blob([buffer], { type: XLSX_MIME });
}
