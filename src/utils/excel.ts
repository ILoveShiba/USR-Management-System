import ExcelJS from 'exceljs';
import * as XLSX from 'xlsx';

export type CellAlign = 'center' | 'left';

/**
 * 計算字串顯示寬度（全形字元計為 2，半形計為 1）
 */
function getDisplayWidth(val: unknown): number {
  const s = String(val ?? '');
  let w = 0;
  for (let i = 0; i < s.length; i++) {
    w += s.charCodeAt(i) > 255 ? 2 : 1;
  }
  return w;
}

/**
 * 參照 sample/2026年會議紀錄報表_sample.xlsx 格式匯出標準 .xlsx 檔案：
 * - 字型：Microsoft JhengHei UI，11pt
 * - 標題列：#FFC000 琥珀黃底色、水平/垂直置中、凍結首列並啟用自動篩選
 * - 資料列：依欄位屬性設定水平置中或靠左，統一垂直置中
 */
export async function exportToXlsx(
  filename: string,
  sheetName: string,
  headers: string[],
  rows: (string | number)[][],
  colAligns?: CellAlign[]
): Promise<void> {
  const wb = new ExcelJS.Workbook();
  const safeSheetName = sheetName.slice(0, 31) || '資料表';
  const ws = wb.addWorksheet(safeSheetName, {
    views: [{ state: 'frozen', ySplit: 1, activeCell: 'A2' }],
  });

  // 寫入標題列
  const headerRow = ws.addRow(headers);
  headerRow.height = 24;
  headerRow.eachCell((cell) => {
    cell.font = {
      name: 'Microsoft JhengHei UI',
      size: 11,
      bold: false,
      color: { argb: 'FF000000' },
    };
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFFFC000' },
    };
    cell.alignment = {
      horizontal: 'center',
      vertical: 'middle',
    };
  });

  // 寫入資料列
  for (const r of rows) {
    const dataRow = ws.addRow(r);
    dataRow.eachCell({ includeEmpty: true }, (cell, colNumber) => {
      const idx = colNumber - 1;
      const val = r[idx];
      const defaultAlign: CellAlign = typeof val === 'number' ? 'center' : 'left';
      const horizontal: CellAlign = colAligns?.[idx] ?? defaultAlign;

      cell.font = {
        name: 'Microsoft JhengHei UI',
        size: 11,
        bold: false,
        color: { argb: 'FF000000' },
      };
      cell.alignment = {
        horizontal,
        vertical: 'middle',
      };
    });
  }

  // 自動計算每欄寬度
  ws.columns = headers.map((h, colIdx) => {
    let maxW = getDisplayWidth(h);
    for (const r of rows) {
      const cellW = getDisplayWidth(r[colIdx]);
      if (cellW > maxW) maxW = cellW;
    }
    return {
      width: Math.min(48, Math.max(11, maxW + 3)),
    };
  });

  // 啟用第一列自動篩選
  ws.autoFilter = {
    from: { row: 1, column: 1 },
    to: { row: Math.max(1, rows.length + 1), column: headers.length },
  };

  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename.endsWith('.xlsx') ? filename : `${filename}.xlsx`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * 解析使用者上傳之 .xlsx 檔案第一張工作表，驗證必要欄位並回傳列物件陣列
 */
export async function parseXlsxRows(
  file: File,
  requiredHeaders: string[]
): Promise<Record<string, unknown>[]> {
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: 'array', cellDates: false });
  const firstSheetName = wb.SheetNames[0];
  if (!firstSheetName) {
    throw new Error('Excel 檔案中找不到任何工作表');
  }
  const ws = wb.Sheets[firstSheetName];
  const aoa = XLSX.utils.sheet_to_json<unknown[]>(ws, {
    header: 1,
    defval: '',
    raw: true,
  });

  if (aoa.length === 0) {
    throw new Error('Excel 工作表為空白，沒有可匯入的資料');
  }

  const rawHeaders = (aoa[0] || []).map((h) => String(h ?? '').trim());
  const missing = requiredHeaders.filter((req) => !rawHeaders.includes(req));
  if (missing.length > 0) {
    throw new Error(
      `Excel 標題格式不符，缺少欄位：${missing.join('、')}。請先點選「匯出 Excel」取得標準標題格式。`
    );
  }

  const rows: Record<string, unknown>[] = [];
  for (let i = 1; i < aoa.length; i++) {
    const arr = aoa[i] || [];
    const hasValue = arr.some((v) => v !== null && v !== undefined && String(v).trim() !== '');
    if (!hasValue) continue;

    const obj: Record<string, unknown> = {};
    rawHeaders.forEach((h, colIdx) => {
      if (h) obj[h] = arr[colIdx];
    });
    rows.push(obj);
  }

  if (rows.length === 0) {
    throw new Error('Excel 檔案中沒有任何資料列');
  }

  return rows;
}

export function toSafeStr(val: unknown): string {
  if (val === null || val === undefined) return '';
  return String(val).trim();
}

export function toSafeInt(val: unknown): number {
  if (val === null || val === undefined || String(val).trim() === '') return 0;
  const n = Number(String(val).replace(/,/g, '').trim());
  return Number.isNaN(n) ? 0 : Math.max(0, Math.round(n));
}

/**
 * 將 Excel 日期序列值或日期字串正規化為 YYYY-MM-DD
 */
export function normalizeExcelDate(val: unknown): string {
  if (val === null || val === undefined || String(val).trim() === '') return '';
  if (typeof val === 'number' && !Number.isNaN(val)) {
    const utcDays = Math.floor(val - 25569);
    const dt = new Date(utcDays * 86400 * 1000);
    if (!Number.isNaN(dt.getTime())) {
      const y = dt.getUTCFullYear();
      const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
      const d = String(dt.getUTCDate()).padStart(2, '0');
      return `${y}-${m}-${d}`;
    }
  }
  const s = String(val).trim();
  const match = s.match(/(\d{4})[-/年](\d{1,2})[-/月](\d{1,2})/);
  if (match) {
    const [, y, m, d] = match;
    return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
  }
  return s;
}

/**
 * 將 Excel 時間小數值或時間字串正規化為 HH:mm
 */
export function normalizeExcelTime(val: unknown): string {
  if (val === null || val === undefined || String(val).trim() === '') return '09:00';
  if (typeof val === 'number' && !Number.isNaN(val)) {
    const frac = val % 1;
    const totalMins = Math.round(frac * 24 * 60);
    const h = Math.floor(totalMins / 60) % 24;
    const m = totalMins % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }
  const s = String(val).trim();
  const match = s.match(/(\d{1,2}):(\d{1,2})/);
  if (match) {
    const h = Math.min(23, Math.max(0, Number(match[1])));
    const m = Math.min(59, Math.max(0, Number(match[2])));
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }
  return '09:00';
}
