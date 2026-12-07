import { MeetingRecord } from '../types/models';

const WEEKDAYS_ZH = ['日', '一', '二', '三', '四', '五', '六'];

export function generateId(prefix: string): string {
  const random = Math.random().toString(36).slice(2, 7).toUpperCase();
  const stamp = Date.now().toString(36).slice(-4).toUpperCase();
  return `${prefix}-${stamp}${random}`;
}

/**
 * 判斷該會議年度是否採用 2026 年起的新制四分區人數結構
 */
export function isExpandedAttendanceYear(year: number): boolean {
  return year >= 2026;
}

/**
 * 計算單場會議的總參與人數（依年度結構自動切換計算公式）
 */
export function getMeetingTotalCount(m: MeetingRecord): number {
  if (isExpandedAttendanceYear(m.year)) {
    return (
      (m.in_teacher_cnt || 0) +
      (m.in_assistant_cnt || 0) +
      (m.in_student_cnt || 0) +
      (m.other_teacher_cnt || 0) +
      (m.other_assistant_cnt || 0) +
      (m.other_student_cnt || 0) +
      (m.local_residents_cnt || 0) +
      (m.center_gov_cnt || 0) +
      (m.local_gov_cnt || 0) +
      (m.ngo_cnt || 0)
    );
  }
  return (
    (m.in_teacher_cnt || 0) +
    (m.assistant_cnt || 0) +
    (m.student_cnt || 0) +
    (m.consultant_cnt || 0) +
    (m.other_teacher_cnt || 0)
  );
}

/**
 * 取得 2026+ 分區小計
 */
export function getMeetingGroupSubtotals(m: MeetingRecord) {
  return {
    internal: (m.in_teacher_cnt || 0) + (m.in_assistant_cnt || 0) + (m.in_student_cnt || 0),
    crossSchool:
      (m.other_teacher_cnt || 0) + (m.other_assistant_cnt || 0) + (m.other_student_cnt || 0),
    field: m.local_residents_cnt || 0,
    others: (m.center_gov_cnt || 0) + (m.local_gov_cnt || 0) + (m.ngo_cnt || 0),
  };
}

/**
 * 將 YYYY-MM-DD 格式化為友善的繁體中文日期（例：2026 年 05 月 14 日（四））
 */
export function formatDisplayDate(dateStr: string): string {
  if (!dateStr) return '請點選日期';
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return dateStr;
  const [y, m, d] = parts;
  const dt = new Date(y, m - 1, d);
  const weekday = WEEKDAYS_ZH[dt.getDay()] ?? '';
  const mm = String(m).padStart(2, '0');
  const dd = String(d).padStart(2, '0');
  return `${y} 年 ${mm} 月 ${dd} 日（${weekday}）`;
}

/**
 * 將 HH:mm 格式化為含上午/下午提示的繁體中文時間（例：下午 14:30）
 */
export function formatDisplayTime(timeStr: string): string {
  if (!timeStr) return '請點選時間';
  const [hStr, mStr] = timeStr.split(':');
  const h = Number(hStr);
  if (Number.isNaN(h) || !mStr) return timeStr;
  const period = h < 12 ? '上午' : h < 18 ? '下午' : '晚間';
  return `${period} ${String(h).padStart(2, '0')}:${mStr.padStart(2, '0')}`;
}

/**
 * 格式化年度 / 學年度顯示
 */
export function formatRecordYear(value: string, mode: 'academic' | 'calendar'): string {
  if (!value) return mode === 'academic' ? '請點選學年度' : '請點選年度或日期';
  if (value.includes('-')) {
    return formatDisplayDate(value);
  }
  if (mode === 'academic') {
    return value.includes('學年度') ? value : `${value} 學年度`;
  }
  return value.includes('年') ? value : `${value} 年`;
}

/**
 * 取得今日 YYYY-MM-DD
 */
export function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * 匯出 Excel 相容 UTF-8 BOM CSV 檔案
 */
export function exportToCsv(filename: string, headers: string[], rows: (string | number)[][]) {
  const escapeCell = (val: string | number) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const lines = [headers.map(escapeCell).join(','), ...rows.map((r) => r.map(escapeCell).join(','))];
  const bom = '\uFEFF';
  const blob = new Blob([bom + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename.endsWith('.csv') ? filename : `${filename}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
