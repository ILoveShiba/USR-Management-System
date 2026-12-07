import React, { useMemo, useState } from 'react';
import {
  Calendar,
  Clock,
  Download,
  Edit3,
  Filter,
  Plus,
  Search,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { useData } from '../../context/DataContext';
import { MeetingParticipant, MeetingRecord } from '../../types/models';
import {
  formatDisplayDate,
  formatDisplayTime,
  generateId,
  getMeetingGroupSubtotals,
  getMeetingTotalCount,
  isExpandedAttendanceYear,
} from '../../utils/formatters';
import {
  CellAlign,
  exportToXlsx,
  normalizeExcelDate,
  normalizeExcelTime,
  parseXlsxRows,
  toSafeInt,
  toSafeStr,
} from '../../utils/excel';
import { DatePickerModal } from '../pickers/DatePickerModal';
import { ColumnDef, ViewControls, useViewPreferences } from '../common/ViewControls';
import { ExcelImportButton } from '../common/ExcelImportButton';
import { canCreateData, canModifyRecord } from '../../utils/permissions';
import { MeetingDetailModal } from './MeetingDetailModal';

interface MeetingsViewProps {
  onOpenCreate: () => void;
  onOpenEdit: (meeting: MeetingRecord) => void;
}

const MEETING_COLUMNS: ColumnDef[] = [
  { key: 'mt_date', label: '會議日期', defaultVisible: true },
  { key: 'mt_time', label: '會議時間', defaultVisible: true },
  { key: 'mt_type', label: '會議性質', defaultVisible: true },
  { key: 'mt_name', label: '會議名稱', required: true },
  { key: 'total_cnt', label: '總參與人數', defaultVisible: true },
  { key: 'breakdown', label: '人數分類明細', defaultVisible: true },
  { key: 'participants', label: '參與人員名單', defaultVisible: false },
  { key: 'mt_note', label: '會議備註', defaultVisible: false },
];

export const MeetingsView: React.FC<MeetingsViewProps> = ({ onOpenCreate, onOpenEdit }) => {
  const {
    db,
    selectedYear,
    deleteMeeting,
    saveMeetingWithParticipants,
    showToast,
    mode,
    currentProfile,
    currentUser,
  } = useData();
  const role = mode === 'demo' ? 'level3' : currentProfile?.role;
  const actorEmail = currentProfile?.email || currentUser?.email || '';
  const canCreate = canCreateData(role);

  const [keyword, setKeyword] = useState('');
  const [filterType, setFilterType] = useState('');
  const [filterDateStart, setFilterDateStart] = useState('');
  const [filterDateEnd, setFilterDateEnd] = useState('');
  const [dateModalTarget, setDateModalTarget] = useState<'start' | 'end' | null>(null);
  const [detailMeeting, setDetailMeeting] = useState<MeetingRecord | null>(null);

  const {
    viewMode,
    setViewMode,
    visibleCols,
    toggleColumn,
    selectAllColumns,
    resetDefaultColumns,
    isColVisible,
  } = useViewPreferences('meetings', MEETING_COLUMNS);

  const yearTypes = useMemo(
    () => db.meeting_types.filter((t) => t.year === selectedYear),
    [db.meeting_types, selectedYear]
  );
  const typeMap = useMemo(() => new Map(yearTypes.map((t) => [t.type_id, t])), [yearTypes]);

  const participantsByMeeting = useMemo(() => {
    const map = new Map<string, typeof db.meeting_participants>();
    for (const p of db.meeting_participants) {
      const list = map.get(p.mt_id_from) || [];
      list.push(p);
      map.set(p.mt_id_from, list);
    }
    return map;
  }, [db.meeting_participants]);

  const filteredMeetings = useMemo(() => {
    const kw = keyword.trim().toLowerCase();
    return db.meetings
      .filter((m) => m.year === selectedYear)
      .filter((m) => {
        if (filterType && m.mt_type !== filterType) return false;
        if (filterDateStart && m.mt_date < filterDateStart) return false;
        if (filterDateEnd && m.mt_date > filterDateEnd) return false;
        if (kw) {
          const typeName = typeMap.get(m.mt_type)?.type_name || '';
          const parts = (participantsByMeeting.get(m.mt_id) || [])
            .map((p) => p.person_name)
            .join(' ');
          const haystack = `${m.mt_name} ${m.mt_note} ${typeName} ${parts}`.toLowerCase();
          if (!haystack.includes(kw)) return false;
        }
        return true;
      })
      .sort((a, b) => `${b.mt_date} ${b.mt_time}`.localeCompare(`${a.mt_date} ${a.mt_time}`));
  }, [
    db.meetings,
    selectedYear,
    filterType,
    filterDateStart,
    filterDateEnd,
    keyword,
    typeMap,
    participantsByMeeting,
  ]);

  const handleExport = async () => {
    const expanded = isExpandedAttendanceYear(selectedYear);
    if (expanded) {
      const headers = [
        '會議日期',
        '會議時間',
        '會議性質',
        '會議名稱',
        '校內教師',
        '校內助理',
        '校內學生',
        '跨校教師',
        '跨校助理',
        '跨校學生',
        '場域夥伴',
        '中央政府',
        '地方政府',
        'NPO/NGO',
        '總人數',
        '參與人員明細',
        '備註',
      ];
      const aligns: CellAlign[] = [
        'center',
        'center',
        'left',
        'left',
        'center',
        'center',
        'center',
        'center',
        'center',
        'center',
        'center',
        'center',
        'center',
        'center',
        'center',
        'left',
        'left',
      ];
      const rows = filteredMeetings.map((m) => {
        const parts = (participantsByMeeting.get(m.mt_id) || [])
          .map((p) => `${p.role}:${p.person_name}`)
          .join('、');
        return [
          m.mt_date,
          m.mt_time,
          typeMap.get(m.mt_type)?.type_name || '',
          m.mt_name,
          m.in_teacher_cnt,
          m.in_assistant_cnt,
          m.in_student_cnt,
          m.other_teacher_cnt,
          m.other_assistant_cnt,
          m.other_student_cnt,
          m.local_residents_cnt,
          m.center_gov_cnt,
          m.local_gov_cnt,
          m.ngo_cnt,
          getMeetingTotalCount(m),
          parts,
          m.mt_note,
        ];
      });
      await exportToXlsx(
        `${selectedYear}年會議紀錄報表`,
        `${selectedYear}年會議紀錄`,
        headers,
        rows,
        aligns
      );
    } else {
      const headers = [
        '會議日期',
        '會議時間',
        '會議性質',
        '會議名稱',
        '本校教師',
        '助理人數',
        '學生人數',
        '校外專家',
        '他校教師',
        '總人數',
        '參與人員明細',
        '備註',
      ];
      const aligns: CellAlign[] = [
        'center',
        'center',
        'left',
        'left',
        'center',
        'center',
        'center',
        'center',
        'center',
        'center',
        'left',
        'left',
      ];
      const rows = filteredMeetings.map((m) => {
        const parts = (participantsByMeeting.get(m.mt_id) || [])
          .map((p) => `${p.role}:${p.person_name}`)
          .join('、');
        return [
          m.mt_date,
          m.mt_time,
          typeMap.get(m.mt_type)?.type_name || '',
          m.mt_name,
          m.in_teacher_cnt,
          m.assistant_cnt,
          m.student_cnt,
          m.consultant_cnt,
          m.other_teacher_cnt,
          getMeetingTotalCount(m),
          parts,
          m.mt_note,
        ];
      });
      await exportToXlsx(
        `${selectedYear}年會議紀錄報表`,
        `${selectedYear}年會議紀錄`,
        headers,
        rows,
        aligns
      );
    }
  };

  const handleImportExcel = async (file: File) => {
    const rows = await parseXlsxRows(file, ['會議日期', '會議名稱']);
    let successCount = 0;
    let skipCount = 0;

    for (const row of rows) {
      const mtName = toSafeStr(row['會議名稱']);
      const mtDate = normalizeExcelDate(row['會議日期']);
      if (!mtName || !mtDate) {
        skipCount++;
        continue;
      }

      const mtTime = normalizeExcelTime(row['會議時間']);
      const isExpandedRow = '校內教師' in row || isExpandedAttendanceYear(selectedYear);
      const parsedYear = Number(mtDate.slice(0, 4));
      const rowYear =
        '校內教師' in row
          ? !Number.isNaN(parsedYear) && parsedYear >= 2026
            ? parsedYear
            : Math.max(2026, selectedYear)
          : !Number.isNaN(parsedYear) && parsedYear >= 2020
            ? parsedYear
            : selectedYear;

      const rawId = toSafeStr(row['會議編號']);
      const existing =
        (rawId ? db.meetings.find((m) => m.mt_id === rawId) : undefined) ||
        db.meetings.find(
          (m) => m.mt_date === mtDate && m.mt_time === mtTime && m.mt_name === mtName
        );
      if (existing && !canModifyRecord(role, existing.created_by, actorEmail)) {
        skipCount++;
        continue;
      }

      const mtId = existing?.mt_id || rawId || generateId(`MT-${rowYear}`);
      const typeName = toSafeStr(row['會議性質']);
      const matchedType =
        db.meeting_types.find((t) => t.year === rowYear && t.type_name === typeName) ||
        db.meeting_types.find((t) => t.type_name === typeName);

      const record: MeetingRecord = {
        mt_id: mtId,
        year: rowYear,
        mt_date: mtDate,
        mt_time: mtTime,
        mt_type: matchedType?.type_id || existing?.mt_type || '',
        mt_name: mtName,
        in_teacher_cnt: isExpandedRow ? toSafeInt(row['校內教師']) : toSafeInt(row['本校教師']),
        assistant_cnt: isExpandedRow ? 0 : toSafeInt(row['助理人數']),
        student_cnt: isExpandedRow ? 0 : toSafeInt(row['學生人數']),
        consultant_cnt: isExpandedRow ? 0 : toSafeInt(row['校外專家']),
        in_assistant_cnt: isExpandedRow ? toSafeInt(row['校內助理']) : 0,
        in_student_cnt: isExpandedRow ? toSafeInt(row['校內學生']) : 0,
        other_teacher_cnt: isExpandedRow ? toSafeInt(row['跨校教師']) : toSafeInt(row['他校教師']),
        other_assistant_cnt: isExpandedRow ? toSafeInt(row['跨校助理']) : 0,
        other_student_cnt: isExpandedRow ? toSafeInt(row['跨校學生']) : 0,
        local_residents_cnt: isExpandedRow ? toSafeInt(row['場域夥伴']) : 0,
        center_gov_cnt: isExpandedRow ? toSafeInt(row['中央政府']) : 0,
        local_gov_cnt: isExpandedRow ? toSafeInt(row['地方政府']) : 0,
        ngo_cnt: isExpandedRow ? toSafeInt(row['NPO/NGO']) : 0,
        mt_note: toSafeStr(row['備註']),
      };

      const rawParts = toSafeStr(row['參與人員明細']);
      const participants: MeetingParticipant[] = [];
      if (rawParts) {
        const items = rawParts.split(/[、,，;；]/).map((s) => s.trim()).filter(Boolean);
        for (const item of items) {
          const [rolePart, namePart] = item.includes(':')
            ? item.split(':', 2)
            : item.includes('：')
              ? item.split('：', 2)
              : ['出席人員', item];
          const pName = (namePart || '').trim();
          const pRole = (rolePart || '出席人員').trim();
          if (!pName) continue;
          const staffObj = db.staff.find((s) => s.person_name === pName);
          participants.push({
            row_id: generateId('MP'),
            year: rowYear,
            mt_id_from: mtId,
            role: pRole,
            person_id: staffObj?.person_id || '',
            person_name: pName,
          });
        }
      } else if (existing) {
        participants.push(...(participantsByMeeting.get(existing.mt_id) || []));
      }

      await saveMeetingWithParticipants(record, participants);
      successCount++;
    }

    showToast(
      skipCount > 0
        ? `已匯入 ${successCount} 筆會議紀錄（略過 ${skipCount} 筆無效或無權限資料）`
        : `已成功匯入 ${successCount} 筆會議紀錄`
    );
  };

  const hasFilters = Boolean(keyword || filterType || filterDateStart || filterDateEnd);

  return (
    <div className="space-y-5">
      {/* 標題與操作列 */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-stone-800">{selectedYear} 年度會議紀錄</h1>
          <p className="text-sm text-stone-500 mt-0.5">
            共 {filteredMeetings.length} 場會議・可切換清單或卡片檢視，並自定義顯示欄位
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <ViewControls
            viewMode={viewMode}
            onViewModeChange={setViewMode}
            columns={MEETING_COLUMNS}
            visibleCols={visibleCols}
            onToggleCol={toggleColumn}
            onSelectAllCols={selectAllColumns}
            onResetCols={resetDefaultColumns}
          />
          {canCreate && (
            <ExcelImportButton
              onImportFile={handleImportExcel}
              onError={(msg) => showToast(msg, 'error')}
            />
          )}
          <button
            type="button"
            onClick={() => void handleExport()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-2xl bg-white border border-linen-300 hover:bg-linen-100 text-stone-700 text-xs sm:text-sm font-semibold transition-colors"
          >
            <Download className="w-4 h-4" />
            匯出 Excel
          </button>
          {canCreate && (
            <button
              type="button"
              onClick={onOpenCreate}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-2xl bg-rosewood-500 hover:bg-rosewood-600 text-white text-xs sm:text-sm font-semibold shadow-sm transition-colors"
            >
              <Plus className="w-4 h-4" />
              新增會議
            </button>
          )}
        </div>
      </div>

      {/* 篩選列 */}
      <div className="bg-white rounded-3xl p-4 border border-linen-300 shadow-card grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
        <div className="md:col-span-4 relative">
          <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            placeholder="搜尋會議名稱、人員姓名或備註..."
            className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-linen-50 border border-linen-300 text-sm outline-none focus:border-rosewood-500 focus:bg-white"
          />
        </div>

        <div className="md:col-span-3 flex items-center gap-2">
          <Filter className="w-4 h-4 text-stone-400 shrink-0 hidden md:block" />
          <select
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-2xl bg-linen-50 border border-linen-300 text-sm outline-none focus:border-rosewood-500 focus:bg-white"
          >
            <option value="">全部會議性質</option>
            {yearTypes.map((t) => (
              <option key={t.type_id} value={t.type_id}>
                {t.type_name}
              </option>
            ))}
          </select>
        </div>

        {/* 開窗日期區間篩選 */}
        <div className="md:col-span-5 flex items-center gap-2">
          <button
            type="button"
            onClick={() => setDateModalTarget('start')}
            className="flex-1 flex items-center justify-between px-3 py-2.5 rounded-2xl bg-linen-50 border border-linen-300 hover:border-rosewood-400 text-xs sm:text-sm text-left"
          >
            <span className={filterDateStart ? 'text-stone-800 font-medium' : 'text-stone-400'}>
              {filterDateStart || '起始日期'}
            </span>
            <Calendar className="w-4 h-4 text-rosewood-500 shrink-0" />
          </button>
          <span className="text-stone-400 text-xs">至</span>
          <button
            type="button"
            onClick={() => setDateModalTarget('end')}
            className="flex-1 flex items-center justify-between px-3 py-2.5 rounded-2xl bg-linen-50 border border-linen-300 hover:border-rosewood-400 text-xs sm:text-sm text-left"
          >
            <span className={filterDateEnd ? 'text-stone-800 font-medium' : 'text-stone-400'}>
              {filterDateEnd || '結束日期'}
            </span>
            <Calendar className="w-4 h-4 text-rosewood-500 shrink-0" />
          </button>

          {hasFilters && (
            <button
              type="button"
              onClick={() => {
                setKeyword('');
                setFilterType('');
                setFilterDateStart('');
                setFilterDateEnd('');
              }}
              title="清除篩選條件"
              className="p-2.5 rounded-xl bg-linen-200 hover:bg-linen-300 text-stone-600"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* 無資料狀態 */}
      {filteredMeetings.length === 0 ? (
        <div className="bg-white rounded-3xl p-12 border border-dashed border-linen-300 text-center space-y-3">
          <p className="text-stone-500 font-medium">
            {hasFilters ? '查無符合篩選條件的會議紀錄' : `目前尚未建立 ${selectedYear} 年度會議紀錄`}
          </p>
          {canCreate && (
            <button
              type="button"
              onClick={onOpenCreate}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-rosewood-500 hover:bg-rosewood-600 text-white text-sm font-semibold"
            >
              <Plus className="w-4 h-4" />
              立即新增第一筆會議
            </button>
          )}
        </div>
      ) : viewMode === 'list' ? (
        /* 清單（Table）檢視模式 */
        <div className="bg-white rounded-3xl border border-linen-300 shadow-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-linen-50 border-b border-linen-200 text-xs font-bold text-stone-600">
                  {isColVisible('mt_date') && <th className="py-3.5 px-4 whitespace-nowrap">會議日期</th>}
                  {isColVisible('mt_time') && <th className="py-3.5 px-4 whitespace-nowrap">時間</th>}
                  {isColVisible('mt_type') && <th className="py-3.5 px-4 whitespace-nowrap">會議性質</th>}
                  {isColVisible('mt_name') && <th className="py-3.5 px-4 min-w-[200px]">會議名稱</th>}
                  {isColVisible('total_cnt') && <th className="py-3.5 px-4 whitespace-nowrap text-right">總人數</th>}
                  {isColVisible('breakdown') && <th className="py-3.5 px-4 min-w-[240px]">人數分類明細</th>}
                  {isColVisible('participants') && <th className="py-3.5 px-4 min-w-[180px]">參與人員</th>}
                  {isColVisible('mt_note') && <th className="py-3.5 px-4 min-w-[220px]">備註</th>}
                  <th className="py-3.5 px-4 text-right whitespace-nowrap">操作</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-linen-200 text-sm">
                {filteredMeetings.map((m) => {
                  const typeName = typeMap.get(m.mt_type)?.type_name || '未分類';
                  const total = getMeetingTotalCount(m);
                  const parts = participantsByMeeting.get(m.mt_id) || [];
                  const expanded = isExpandedAttendanceYear(m.year);
                  const sub = getMeetingGroupSubtotals(m);

                  return (
                    <tr key={m.mt_id} className="hover:bg-linen-50/70 transition-colors align-top">
                      {isColVisible('mt_date') && (
                        <td className="py-3.5 px-4 whitespace-nowrap text-xs font-medium text-stone-700">
                          {formatDisplayDate(m.mt_date)}
                        </td>
                      )}
                      {isColVisible('mt_time') && (
                        <td className="py-3.5 px-4 whitespace-nowrap text-xs text-stone-600">
                          {formatDisplayTime(m.mt_time)}
                        </td>
                      )}
                      {isColVisible('mt_type') && (
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span className="px-2.5 py-1 rounded-full bg-rosewood-50 text-rosewood-700 text-xs font-semibold">
                            {typeName}
                          </span>
                        </td>
                      )}
                      {isColVisible('mt_name') && (
                        <td className="py-3.5 px-4 font-bold text-stone-800">
                          <button
                            type="button"
                            onClick={() => setDetailMeeting(m)}
                            title="點擊檢視會議明細"
                            className="text-left hover:text-rosewood-600 hover:underline underline-offset-4 transition-colors cursor-pointer"
                          >
                            {m.mt_name}
                          </button>
                        </td>
                      )}
                      {isColVisible('total_cnt') && (
                        <td className="py-3.5 px-4 whitespace-nowrap text-right font-bold text-stone-800">
                          {total} 人
                        </td>
                      )}
                      {isColVisible('breakdown') && (
                        <td className="py-3.5 px-4 text-xs text-stone-600">
                          {expanded ? (
                            <div className="flex flex-wrap gap-1">
                              <span className="px-2 py-0.5 rounded bg-rosewood-50 text-rosewood-700">
                                校內 {sub.internal}
                              </span>
                              <span className="px-2 py-0.5 rounded bg-sage-50 text-sage-700">
                                跨校 {sub.crossSchool}
                              </span>
                              <span className="px-2 py-0.5 rounded bg-honey-50 text-honey-600">
                                場域 {sub.field}
                              </span>
                              <span className="px-2 py-0.5 rounded bg-plum-50 text-plum-600">
                                其他 {sub.others}
                              </span>
                            </div>
                          ) : (
                            <div className="flex flex-wrap gap-1">
                              <span className="px-2 py-0.5 rounded bg-rosewood-50 text-rosewood-700">
                                本校師 {m.in_teacher_cnt}
                              </span>
                              <span className="px-2 py-0.5 rounded bg-sage-50 text-sage-700">
                                助 {m.assistant_cnt} / 生 {m.student_cnt}
                              </span>
                              <span className="px-2 py-0.5 rounded bg-honey-50 text-honey-600">
                                專家 {m.consultant_cnt}
                              </span>
                              <span className="px-2 py-0.5 rounded bg-plum-50 text-plum-600">
                                他校師 {m.other_teacher_cnt}
                              </span>
                            </div>
                          )}
                        </td>
                      )}
                      {isColVisible('participants') && (
                        <td className="py-3.5 px-4 text-xs text-stone-600">
                          {parts.length > 0 ? (
                            <div className="flex flex-wrap gap-1">
                              {parts.map((p) => (
                                <span
                                  key={p.row_id}
                                  className="px-2 py-0.5 rounded bg-linen-100 text-stone-700"
                                >
                                  {p.role}・{p.person_name}
                                </span>
                              ))}
                            </div>
                          ) : (
                            <span className="text-stone-400">—</span>
                          )}
                        </td>
                      )}
                      {isColVisible('mt_note') && (
                        <td className="py-3.5 px-4 text-xs text-stone-600 max-w-xs">
                          <p className="line-clamp-2 whitespace-pre-line">{m.mt_note || '—'}</p>
                        </td>
                      )}
                      <td className="py-3.5 px-4 whitespace-nowrap text-right">
                        {canModifyRecord(role, m.created_by, actorEmail) ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => onOpenEdit(m)}
                              className="p-1.5 rounded-xl text-stone-500 hover:bg-linen-200 hover:text-stone-800"
                              title="編輯"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                if (window.confirm(`確定要刪除「${m.mt_name}」及相關參與人員明細嗎？`)) {
                                  void deleteMeeting(m.mt_id);
                                }
                              }}
                              className="p-1.5 rounded-xl text-rosewood-500 hover:bg-rosewood-50"
                              title="刪除"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        ) : (
                          <span className="text-[11px] text-stone-400">唯讀</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* 卡片檢視模式 */
        <div className="space-y-4">
          {filteredMeetings.map((m) => {
            const typeName = typeMap.get(m.mt_type)?.type_name || '未分類會議性質';
            const total = getMeetingTotalCount(m);
            const parts = participantsByMeeting.get(m.mt_id) || [];
            const expanded = isExpandedAttendanceYear(m.year);
            const sub = getMeetingGroupSubtotals(m);

            return (
              <div
                key={m.mt_id}
                className="bg-white rounded-3xl p-5 sm:p-6 border border-linen-300 shadow-card hover:border-rosewood-200 transition-all space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="space-y-1.5">
                    {(isColVisible('mt_type') || isColVisible('mt_date') || isColVisible('mt_time')) && (
                      <div className="flex flex-wrap items-center gap-2">
                        {isColVisible('mt_type') && (
                          <span className="px-3 py-1 rounded-full bg-rosewood-50 text-rosewood-700 text-xs font-bold">
                            {typeName}
                          </span>
                        )}
                        {isColVisible('mt_date') && (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-stone-500">
                            <Calendar className="w-3.5 h-3.5 text-rosewood-500" />
                            {formatDisplayDate(m.mt_date)}
                          </span>
                        )}
                        {isColVisible('mt_time') && (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-stone-500">
                            <Clock className="w-3.5 h-3.5 text-sage-600" />
                            {formatDisplayTime(m.mt_time)}
                          </span>
                        )}
                      </div>
                    )}
                    {isColVisible('mt_name') && (
                      <h3 className="text-lg font-bold text-stone-800">
                        <button
                          type="button"
                          onClick={() => setDetailMeeting(m)}
                          title="點擊檢視會議明細"
                          className="text-left hover:text-rosewood-600 hover:underline underline-offset-4 transition-colors cursor-pointer"
                        >
                          {m.mt_name}
                        </button>
                      </h3>
                    )}
                  </div>

                  {canModifyRecord(role, m.created_by, actorEmail) && (
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => onOpenEdit(m)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-linen-100 hover:bg-linen-200 text-stone-700 text-xs font-semibold transition-colors"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        編輯
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm(`確定要刪除「${m.mt_name}」及相關參與人員明細嗎？`)) {
                            void deleteMeeting(m.mt_id);
                          }
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-rosewood-600 hover:bg-rosewood-50 text-xs font-semibold transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        刪除
                      </button>
                    </div>
                  )}
                </div>

                {/* 人數分區摘要標籤 */}
                {(isColVisible('total_cnt') || isColVisible('breakdown')) && (
                  <div className="flex flex-wrap items-center gap-2">
                    {isColVisible('total_cnt') && (
                      <span className="px-3 py-1.5 rounded-xl bg-stone-800 text-white text-xs font-bold">
                        總參與 {total} 人
                      </span>
                    )}
                    {isColVisible('breakdown') &&
                      (expanded ? (
                        <>
                          <span className="px-3 py-1.5 rounded-xl bg-rosewood-50 text-rosewood-700 text-xs font-semibold">
                            校內 {sub.internal} 人（師 {m.in_teacher_cnt} / 助 {m.in_assistant_cnt} / 生 {m.in_student_cnt}）
                          </span>
                          <span className="px-3 py-1.5 rounded-xl bg-sage-50 text-sage-700 text-xs font-semibold">
                            跨校 {sub.crossSchool} 人（師 {m.other_teacher_cnt} / 助 {m.other_assistant_cnt} / 生 {m.other_student_cnt}）
                          </span>
                          <span className="px-3 py-1.5 rounded-xl bg-honey-50 text-honey-600 text-xs font-semibold">
                            場域夥伴 {sub.field} 人
                          </span>
                          <span className="px-3 py-1.5 rounded-xl bg-plum-50 text-plum-600 text-xs font-semibold">
                            政府與 NPO {sub.others} 人
                          </span>
                        </>
                      ) : (
                        <>
                          <span className="px-3 py-1.5 rounded-xl bg-rosewood-50 text-rosewood-700 text-xs font-semibold">
                            本校教師 {m.in_teacher_cnt}
                          </span>
                          <span className="px-3 py-1.5 rounded-xl bg-sage-50 text-sage-700 text-xs font-semibold">
                            助理 {m.assistant_cnt} ・ 學生 {m.student_cnt}
                          </span>
                          <span className="px-3 py-1.5 rounded-xl bg-honey-50 text-honey-600 text-xs font-semibold">
                            校外專家 {m.consultant_cnt}
                          </span>
                          <span className="px-3 py-1.5 rounded-xl bg-plum-50 text-plum-600 text-xs font-semibold">
                            他校教師 {m.other_teacher_cnt}
                          </span>
                        </>
                      ))}
                  </div>
                )}

                {/* 參與人員名單與備註 */}
                {((isColVisible('participants') && parts.length > 0) ||
                  (isColVisible('mt_note') && m.mt_note)) && (
                  <div className="pt-3 border-t border-linen-200 space-y-2">
                    {isColVisible('participants') && parts.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-stone-500 mr-1">
                          <Users className="w-3.5 h-3.5" />
                          參與人員：
                        </span>
                        {parts.map((p) => (
                          <span
                            key={p.row_id}
                            className="px-2.5 py-0.5 rounded-lg bg-linen-100 text-stone-700 text-xs font-medium"
                          >
                            {p.role}・{p.person_name}
                          </span>
                        ))}
                      </div>
                    )}
                    {isColVisible('mt_note') && m.mt_note && (
                      <p className="text-sm text-stone-600 bg-linen-50 px-3.5 py-2.5 rounded-2xl leading-relaxed whitespace-pre-line">
                        {m.mt_note}
                      </p>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* 篩選用開窗日曆 */}
      <DatePickerModal
        open={dateModalTarget !== null}
        value={dateModalTarget === 'start' ? filterDateStart : filterDateEnd}
        onChange={(iso) => {
          if (dateModalTarget === 'start') setFilterDateStart(iso);
          else if (dateModalTarget === 'end') setFilterDateEnd(iso);
        }}
        onClose={() => setDateModalTarget(null)}
        title={dateModalTarget === 'start' ? '選擇篩選起始日期' : '選擇篩選結束日期'}
      />

      {/* 會議明細開窗 */}
      <MeetingDetailModal
        open={detailMeeting !== null}
        onClose={() => setDetailMeeting(null)}
        meeting={detailMeeting}
        participants={
          detailMeeting ? participantsByMeeting.get(detailMeeting.mt_id) || [] : []
        }
        typeName={
          detailMeeting
            ? typeMap.get(detailMeeting.mt_type)?.type_name || '未分類會議性質'
            : ''
        }
        canEdit={
          detailMeeting
            ? canModifyRecord(role, detailMeeting.created_by, actorEmail)
            : false
        }
        onEdit={onOpenEdit}
      />
    </div>
  );
};
