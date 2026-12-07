import React, { useMemo, useState } from 'react';
import {
  CheckSquare,
  Download,
  Edit3,
  Link2,
  Plus,
  Square,
  Target,
  Trash2,
} from 'lucide-react';
import { useData } from '../../context/DataContext';
import { KpiItem, MeetingType } from '../../types/models';
import { generateId } from '../../utils/formatters';
import { CellAlign, exportToXlsx, parseXlsxRows, toSafeInt, toSafeStr } from '../../utils/excel';
import { Modal } from '../common/Modal';
import { NumberStepper } from '../common/NumberStepper';
import { ColumnDef, ViewControls, useViewPreferences } from '../common/ViewControls';
import { ExcelImportButton } from '../common/ExcelImportButton';
import { canCreateData, canModifyRecord } from '../../utils/permissions';
import { KpiMatchedMeetingsModal } from './KpiMatchedMeetingsModal';

const KPI_COLUMNS: ColumnDef[] = [
  { key: 'project_name', label: '專案計畫名稱', defaultVisible: true },
  { key: 'plan_name', label: '計劃策略', defaultVisible: true },
  { key: 'kpi_desc', label: 'KPI 項目描述', required: true },
  { key: 'progress', label: '達成進度與目標', defaultVisible: true },
  { key: 'kpi_note', label: '備註', defaultVisible: false },
  { key: 'matched_meetings', label: '已計入會議', defaultVisible: false },
];

const TYPE_COLUMNS: ColumnDef[] = [
  { key: 'type_name', label: '會議性質名稱', required: true },
  { key: 'kpi_count', label: '關聯 KPI 數量', defaultVisible: true },
  { key: 'kpi_list', label: '對應 KPI 明細', defaultVisible: true },
];

export const KpiManagementView: React.FC = () => {
  const {
    db,
    selectedYear,
    mode,
    currentProfile,
    currentUser,
    upsertKpi,
    deleteKpi,
    upsertMeetingType,
    deleteMeetingType,
    showToast,
  } = useData();

  const role = mode === 'demo' ? 'level3' : currentProfile?.role;
  const actorEmail = currentProfile?.email || currentUser?.email || '';
  const canCreate = canCreateData(role);

  const [subTab, setSubTab] = useState<'kpi' | 'types'>('kpi');

  const kpiPref = useViewPreferences('kpi_items', KPI_COLUMNS);
  const typePref = useViewPreferences('kpi_types', TYPE_COLUMNS);

  // KPI 表單狀態
  const [kpiModalOpen, setKpiModalOpen] = useState(false);
  const [kpiForm, setKpiForm] = useState<KpiItem | null>(null);

  // 會議性質表單狀態
  const [typeModalOpen, setTypeModalOpen] = useState(false);
  const [typeForm, setTypeForm] = useState<MeetingType | null>(null);

  // 達成進度關聯會議明細開窗狀態
  const [detailKpi, setDetailKpi] = useState<KpiItem | null>(null);

  const yearKpis = useMemo(
    () => db.kpis.filter((k) => k.year === selectedYear),
    [db.kpis, selectedYear]
  );

  const yearTypes = useMemo(
    () => db.meeting_types.filter((t) => t.year === selectedYear),
    [db.meeting_types, selectedYear]
  );

  const yearMeetings = useMemo(
    () => db.meetings.filter((m) => m.year === selectedYear),
    [db.meetings, selectedYear]
  );

  const typeMap = useMemo(() => new Map(yearTypes.map((t) => [t.type_id, t])), [yearTypes]);
  const kpiMap = useMemo(() => new Map(yearKpis.map((k) => [k.kpi_id, k])), [yearKpis]);

  const kpiAchievedMap = useMemo(() => {
    const map = new Map<string, typeof yearMeetings>();
    for (const m of yearMeetings) {
      const mType = typeMap.get(m.mt_type);
      if (!mType) continue;
      for (const kId of mType.kpi_ids) {
        const list = map.get(kId) || [];
        list.push(m);
        map.set(kId, list);
      }
    }
    return map;
  }, [yearMeetings, typeMap]);

  const openCreateKpi = () => {
    setKpiForm({
      kpi_id: generateId(`KPI-${selectedYear}`),
      year: selectedYear,
      project_name: '',
      plan_name: '',
      kpi_desc: '',
      target_qty: 4,
      kpi_note: '',
    });
    setKpiModalOpen(true);
  };

  const openEditKpi = (item: KpiItem) => {
    setKpiForm({ ...item });
    setKpiModalOpen(true);
  };

  const handleSaveKpi = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!kpiForm) return;
    if (!kpiForm.project_name.trim() || !kpiForm.kpi_desc.trim()) {
      showToast('請填寫專案計畫名稱與 KPI 項目描述', 'error');
      return;
    }
    await upsertKpi(kpiForm);
    setKpiModalOpen(false);
  };

  const openCreateType = () => {
    setTypeForm({
      type_id: generateId(`TYPE-${selectedYear}`),
      year: selectedYear,
      type_name: '',
      kpi_ids: [],
    });
    setTypeModalOpen(true);
  };

  const openEditType = (item: MeetingType) => {
    setTypeForm({ ...item, kpi_ids: [...item.kpi_ids] });
    setTypeModalOpen(true);
  };

  const toggleTypeKpi = (kpiId: string) => {
    if (!typeForm) return;
    const exists = typeForm.kpi_ids.includes(kpiId);
    if (exists) {
      setTypeForm({
        ...typeForm,
        kpi_ids: typeForm.kpi_ids.filter((id) => id !== kpiId),
      });
    } else {
      if (typeForm.kpi_ids.length >= 10) {
        showToast('單一會議性質最多可關聯 10 項 KPI', 'info');
        return;
      }
      setTypeForm({
        ...typeForm,
        kpi_ids: [...typeForm.kpi_ids, kpiId],
      });
    }
  };

  const handleSaveType = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!typeForm) return;
    if (!typeForm.type_name.trim()) {
      showToast('請填寫會議性質名稱', 'error');
      return;
    }
    await upsertMeetingType(typeForm);
    setTypeModalOpen(false);
  };

  const handleExportExcel = async () => {
    if (subTab === 'kpi') {
      const headers = [
        '年度',
        '專案計畫名稱',
        '計劃策略',
        'KPI項目描述',
        '已達成場次',
        '量化目標值',
        '達成率',
        '備註',
      ];
      const aligns: CellAlign[] = [
        'center',
        'left',
        'left',
        'left',
        'center',
        'center',
        'center',
        'left',
      ];
      const rows = yearKpis.map((k) => {
        const achieved = (kpiAchievedMap.get(k.kpi_id) || []).length;
        const pct = k.target_qty > 0 ? `${Math.round((achieved / k.target_qty) * 100)}%` : '0%';
        return [
          k.year,
          k.project_name,
          k.plan_name,
          k.kpi_desc,
          achieved,
          k.target_qty,
          pct,
          k.kpi_note,
        ];
      });
      await exportToXlsx(
        `${selectedYear}年KPI達成進度報表`,
        `${selectedYear}年KPI指標`,
        headers,
        rows,
        aligns
      );
    } else {
      const headers = [
        '年度',
        '會議性質名稱',
        '關聯KPI項目1',
        '關聯KPI項目2',
        '關聯KPI項目3',
        '關聯KPI項目4',
        '關聯KPI項目5',
        '關聯KPI項目6',
        '關聯KPI項目7',
        '關聯KPI項目8',
        '關聯KPI項目9',
        '關聯KPI項目10',
      ];
      const aligns: CellAlign[] = ['center', ...Array<CellAlign>(11).fill('left')];
      const rows = yearTypes.map((t) => {
        const slots = Array.from({ length: 10 }, (_, idx) => {
          const kid = t.kpi_ids[idx];
          if (!kid) return '';
          return kpiMap.get(kid)?.kpi_desc || kid;
        });
        return [t.year, t.type_name, ...slots];
      });
      await exportToXlsx(
        `${selectedYear}年會議性質與KPI關聯表`,
        `${selectedYear}年會議性質`,
        headers,
        rows,
        aligns
      );
    }
  };

  const handleImportExcel = async (file: File) => {
    let successCount = 0;
    let skipCount = 0;

    if (subTab === 'kpi') {
      const rows = await parseXlsxRows(file, ['專案計畫名稱', 'KPI項目描述']);
      for (const row of rows) {
        const projectName = toSafeStr(row['專案計畫名稱']);
        const kpiDesc = toSafeStr(row['KPI項目描述']);
        if (!projectName || !kpiDesc) {
          skipCount++;
          continue;
        }
        const rowYear = toSafeInt(row['年度']) || selectedYear;
        const rawId = toSafeStr(row['KPI編號']);
        const existing =
          (rawId ? db.kpis.find((k) => k.kpi_id === rawId) : undefined) ||
          db.kpis.find(
            (k) =>
              k.year === rowYear && k.project_name === projectName && k.kpi_desc === kpiDesc
          );
        if (existing && !canModifyRecord(role, existing.created_by, actorEmail)) {
          skipCount++;
          continue;
        }
        await upsertKpi({
          kpi_id: existing?.kpi_id || rawId || generateId(`KPI-${rowYear}`),
          year: rowYear,
          project_name: projectName,
          plan_name: toSafeStr(row['計劃策略']),
          kpi_desc: kpiDesc,
          target_qty: Math.max(1, toSafeInt(row['量化目標值']) || 1),
          kpi_note: toSafeStr(row['備註']),
        });
        successCount++;
      }
      showToast(
        skipCount > 0
          ? `已匯入 ${successCount} 筆 KPI 指標（略過 ${skipCount} 筆）`
          : `已成功匯入 ${successCount} 筆 KPI 指標`
      );
    } else {
      const rows = await parseXlsxRows(file, ['會議性質名稱']);
      for (const row of rows) {
        const typeName = toSafeStr(row['會議性質名稱']);
        if (!typeName) {
          skipCount++;
          continue;
        }
        const rowYear = toSafeInt(row['年度']) || selectedYear;
        const rawId = toSafeStr(row['會議性質編號']);
        const existing =
          (rawId ? db.meeting_types.find((t) => t.type_id === rawId) : undefined) ||
          db.meeting_types.find((t) => t.year === rowYear && t.type_name === typeName);
        if (existing && !canModifyRecord(role, existing.created_by, actorEmail)) {
          skipCount++;
          continue;
        }
        const kpiIds: string[] = [];
        for (let i = 1; i <= 10; i++) {
          const val = toSafeStr(row[`關聯KPI項目${i}`]);
          if (!val) continue;
          const byId = db.kpis.find((k) => k.kpi_id === val);
          const byDesc = db.kpis.find((k) => k.year === rowYear && k.kpi_desc === val);
          const resolvedId = byId?.kpi_id || byDesc?.kpi_id || val;
          if (!kpiIds.includes(resolvedId)) kpiIds.push(resolvedId);
        }
        await upsertMeetingType({
          type_id: existing?.type_id || rawId || generateId(`TYPE-${rowYear}`),
          year: rowYear,
          type_name: typeName,
          kpi_ids: kpiIds.slice(0, 10),
        });
        successCount++;
      }
      showToast(
        skipCount > 0
          ? `已匯入 ${successCount} 筆會議性質（略過 ${skipCount} 筆）`
          : `已成功匯入 ${successCount} 筆會議性質`
      );
    }
  };

  const activePref = subTab === 'kpi' ? kpiPref : typePref;
  const activeCols = subTab === 'kpi' ? KPI_COLUMNS : TYPE_COLUMNS;

  return (
    <div className="space-y-5">
      {/* 頂部標題與切換 */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-stone-800">{selectedYear} 年度 KPI 與會議性質設定</h1>
          <p className="text-sm text-stone-500 mt-0.5">
            先設定計畫 KPI 與「會議性質」對應關係，日後新增會議時系統將自動累計達成進度
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          {canCreate && (
            <ExcelImportButton
              onImportFile={handleImportExcel}
              onError={(msg) => showToast(msg, 'error')}
            />
          )}
          <button
            type="button"
            onClick={() => void handleExportExcel()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-2xl bg-white border border-linen-300 hover:bg-linen-100 text-stone-700 text-xs sm:text-sm font-semibold"
          >
            <Download className="w-4 h-4" />
            匯出 Excel
          </button>
          {canCreate && (
            <button
              type="button"
              onClick={subTab === 'kpi' ? openCreateKpi : openCreateType}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-2xl bg-rosewood-500 hover:bg-rosewood-600 text-white text-xs sm:text-sm font-semibold shadow-sm"
            >
              <Plus className="w-4 h-4" />
              {subTab === 'kpi' ? '新增 KPI 指標' : '新增會議性質'}
            </button>
          )}
        </div>
      </div>

      {/* 子頁籤 + 檢視控制列 */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="inline-flex p-1.5 rounded-2xl bg-linen-200/80 border border-linen-300 self-start">
          <button
            type="button"
            onClick={() => setSubTab('kpi')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all ${
              subTab === 'kpi'
                ? 'bg-white text-rosewood-700 shadow-sm'
                : 'text-stone-600 hover:text-stone-800'
            }`}
          >
            <Target className="w-4 h-4" />
            KPI 目標與達成值（{yearKpis.length}）
          </button>
          <button
            type="button"
            onClick={() => setSubTab('types')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all ${
              subTab === 'types'
                ? 'bg-white text-rosewood-700 shadow-sm'
                : 'text-stone-600 hover:text-stone-800'
            }`}
          >
            <Link2 className="w-4 h-4" />
            會議性質與 KPI 關聯（{yearTypes.length}）
          </button>
        </div>

        <ViewControls
          viewMode={activePref.viewMode}
          onViewModeChange={activePref.setViewMode}
          columns={activeCols}
          visibleCols={activePref.visibleCols}
          onToggleCol={activePref.toggleColumn}
          onSelectAllCols={activePref.selectAllColumns}
          onResetCols={activePref.resetDefaultColumns}
        />
      </div>

      {/* 分頁一：KPI 目標與達成值 */}
      {subTab === 'kpi' &&
        (yearKpis.length === 0 ? (
          <div className="bg-white rounded-3xl p-12 border border-dashed border-linen-300 text-center text-stone-500">
            尚未建立 {selectedYear} 年度 KPI 項目，請點擊右上角「新增 KPI 指標」。
          </div>
        ) : kpiPref.viewMode === 'list' ? (
          <div className="bg-white rounded-3xl border border-linen-300 shadow-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-linen-50 border-b border-linen-200 text-xs font-bold text-stone-600">
                    {kpiPref.isColVisible('project_name') && (
                      <th className="py-3.5 px-4 whitespace-nowrap">專案計畫名稱</th>
                    )}
                    {kpiPref.isColVisible('plan_name') && (
                      <th className="py-3.5 px-4 min-w-[160px]">計劃策略</th>
                    )}
                    {kpiPref.isColVisible('kpi_desc') && (
                      <th className="py-3.5 px-4 min-w-[220px]">KPI 項目描述</th>
                    )}
                    {kpiPref.isColVisible('progress') && (
                      <th className="py-3.5 px-4 min-w-[170px]">達成進度</th>
                    )}
                    {kpiPref.isColVisible('kpi_note') && (
                      <th className="py-3.5 px-4 min-w-[160px]">備註</th>
                    )}
                    {kpiPref.isColVisible('matched_meetings') && (
                      <th className="py-3.5 px-4 min-w-[200px]">已計入會議</th>
                    )}
                    <th className="py-3.5 px-4 text-right whitespace-nowrap">操作</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-linen-200 text-sm">
                  {yearKpis.map((kpi) => {
                    const matchedMeetings = kpiAchievedMap.get(kpi.kpi_id) || [];
                    const achieved = matchedMeetings.length;
                    const pct =
                      kpi.target_qty > 0
                        ? Math.min(100, Math.round((achieved / kpi.target_qty) * 100))
                        : 0;
                    return (
                      <tr key={kpi.kpi_id} className="hover:bg-linen-50/70 align-top">
                        {kpiPref.isColVisible('project_name') && (
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <span className="px-2.5 py-1 rounded-lg bg-rosewood-50 text-rosewood-700 text-xs font-bold">
                              {kpi.project_name}
                            </span>
                          </td>
                        )}
                        {kpiPref.isColVisible('plan_name') && (
                          <td className="py-3.5 px-4 text-xs text-stone-600">{kpi.plan_name || '—'}</td>
                        )}
                        {kpiPref.isColVisible('kpi_desc') && (
                          <td className="py-3.5 px-4 font-semibold text-stone-800">{kpi.kpi_desc}</td>
                        )}
                        {kpiPref.isColVisible('progress') && (
                          <td className="py-3.5 px-4">
                            <button
                              type="button"
                              onClick={() => setDetailKpi(kpi)}
                              title="點擊查看關聯會議明細"
                              className="w-full text-left p-2 -m-2 rounded-xl hover:bg-rosewood-50/70 hover:ring-1 hover:ring-rosewood-200 transition-all group cursor-pointer space-y-1.5"
                            >
                              <div className="flex items-center justify-between text-xs">
                                <span className="text-stone-700 font-semibold group-hover:text-rosewood-700">
                                  {achieved} / {kpi.target_qty} 場
                                </span>
                                <span
                                  className={`font-bold ${
                                    pct >= 100
                                      ? 'text-sage-600'
                                      : pct >= 50
                                        ? 'text-honey-600'
                                        : 'text-rosewood-600'
                                  }`}
                                >
                                  {pct}%
                                </span>
                              </div>
                              <div className="h-2 bg-linen-200 rounded-full overflow-hidden">
                                <div
                                  className={`h-full rounded-full ${
                                    pct >= 100
                                      ? 'bg-sage-500'
                                      : pct >= 50
                                        ? 'bg-honey-500'
                                        : 'bg-rosewood-500'
                                  }`}
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                            </button>
                          </td>
                        )}
                        {kpiPref.isColVisible('kpi_note') && (
                          <td className="py-3.5 px-4 text-xs text-stone-500">{kpi.kpi_note || '—'}</td>
                        )}
                        {kpiPref.isColVisible('matched_meetings') && (
                          <td className="py-3.5 px-4 text-xs">
                            {matchedMeetings.length > 0 ? (
                              <div className="flex flex-wrap gap-1">
                                {matchedMeetings.map((m) => (
                                  <span
                                    key={m.mt_id}
                                    className="px-2 py-0.5 rounded bg-sage-50 text-sage-700"
                                  >
                                    {m.mt_date} {m.mt_name}
                                  </span>
                                ))}
                              </div>
                            ) : (
                              <span className="text-stone-400">尚無會議</span>
                            )}
                          </td>
                        )}
                        <td className="py-3.5 px-4 whitespace-nowrap text-right">
                          {canModifyRecord(role, kpi.created_by, actorEmail) ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => openEditKpi(kpi)}
                                className="p-1.5 rounded-xl text-stone-500 hover:bg-linen-200 hover:text-stone-800"
                                title="編輯"
                              >
                                <Edit3 className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  if (window.confirm(`確定要刪除 KPI「${kpi.kpi_desc}」嗎？`)) {
                                    void deleteKpi(kpi.kpi_id);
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
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {yearKpis.map((kpi) => {
              const matchedMeetings = kpiAchievedMap.get(kpi.kpi_id) || [];
              const achieved = matchedMeetings.length;
              const pct =
                kpi.target_qty > 0
                  ? Math.min(100, Math.round((achieved / kpi.target_qty) * 100))
                  : 0;

              return (
                <div
                  key={kpi.kpi_id}
                  className="bg-white rounded-3xl p-6 border border-linen-300 shadow-card flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="space-y-1">
                        {(kpiPref.isColVisible('project_name') || kpiPref.isColVisible('plan_name')) && (
                          <div className="flex flex-wrap items-center gap-2">
                            {kpiPref.isColVisible('project_name') && (
                              <span className="px-2.5 py-0.5 rounded-lg bg-rosewood-50 text-rosewood-700 text-xs font-bold">
                                {kpi.project_name}
                              </span>
                            )}
                            {kpiPref.isColVisible('plan_name') && kpi.plan_name && (
                              <span className="text-xs font-medium text-stone-500">
                                {kpi.plan_name}
                              </span>
                            )}
                          </div>
                        )}
                        {kpiPref.isColVisible('kpi_desc') && (
                          <h3 className="text-base font-bold text-stone-800">{kpi.kpi_desc}</h3>
                        )}
                      </div>

                      {canModifyRecord(role, kpi.created_by, actorEmail) && (
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => openEditKpi(kpi)}
                            className="p-2 rounded-xl text-stone-500 hover:bg-linen-100 hover:text-stone-800"
                            title="編輯"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (window.confirm(`確定要刪除 KPI「${kpi.kpi_desc}」嗎？`)) {
                                void deleteKpi(kpi.kpi_id);
                              }
                            }}
                            className="p-2 rounded-xl text-rosewood-500 hover:bg-rosewood-50"
                            title="刪除"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      )}
                    </div>

                    {kpiPref.isColVisible('progress') && (
                      <button
                        type="button"
                        onClick={() => setDetailKpi(kpi)}
                        title="點擊查看關聯會議明細"
                        className="w-full text-left p-3.5 rounded-2xl bg-linen-50 border border-linen-200 hover:border-rosewood-300 hover:bg-rosewood-50/40 transition-all space-y-2 cursor-pointer"
                      >
                        <div className="flex items-center justify-between text-sm">
                          <span className="font-medium text-stone-600">
                            目前達成 <strong className="text-stone-800">{achieved}</strong> / 目標{' '}
                            <strong className="text-stone-800">{kpi.target_qty}</strong> 場
                            <span className="ml-2 text-xs text-rosewood-600 font-semibold">
                              （點擊查看明細）
                            </span>
                          </span>
                          <span
                            className={`font-bold ${
                              pct >= 100
                                ? 'text-sage-600'
                                : pct >= 50
                                  ? 'text-honey-600'
                                  : 'text-rosewood-600'
                            }`}
                          >
                            {pct}%
                          </span>
                        </div>
                        <div className="h-2.5 bg-linen-200 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-500 ${
                              pct >= 100
                                ? 'bg-sage-500'
                                : pct >= 50
                                  ? 'bg-honey-500'
                                  : 'bg-rosewood-500'
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </button>
                    )}

                    {kpiPref.isColVisible('kpi_note') && kpi.kpi_note && (
                      <p className="text-xs text-stone-500 leading-relaxed">備註：{kpi.kpi_note}</p>
                    )}
                  </div>

                  {kpiPref.isColVisible('matched_meetings') && matchedMeetings.length > 0 && (
                    <div className="pt-3 border-t border-linen-200">
                      <p className="text-xs font-semibold text-stone-500 mb-1.5">已計入之會議：</p>
                      <div className="flex flex-wrap gap-1.5">
                        {matchedMeetings.map((m) => (
                          <span
                            key={m.mt_id}
                            className="px-2.5 py-1 rounded-lg bg-sage-50 text-sage-700 text-xs font-medium"
                          >
                            {m.mt_date}・{m.mt_name}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ))}

      {/* 分頁二：會議性質與 KPI 關聯 */}
      {subTab === 'types' &&
        (yearTypes.length === 0 ? (
          <div className="bg-white rounded-3xl p-12 border border-dashed border-linen-300 text-center text-stone-500">
            尚未建立 {selectedYear} 年度會議性質，請點擊右上角「新增會議性質」。
          </div>
        ) : typePref.viewMode === 'list' ? (
          <div className="bg-white rounded-3xl border border-linen-300 shadow-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-linen-50 border-b border-linen-200 text-xs font-bold text-stone-600">
                    {typePref.isColVisible('type_name') && (
                      <th className="py-3.5 px-4 whitespace-nowrap">會議性質名稱</th>
                    )}
                    {typePref.isColVisible('kpi_count') && (
                      <th className="py-3.5 px-4 whitespace-nowrap">關聯 KPI 數</th>
                    )}
                    {typePref.isColVisible('kpi_list') && (
                      <th className="py-3.5 px-4 min-w-[300px]">對應 KPI 明細</th>
                    )}
                    <th className="py-3.5 px-4 text-right whitespace-nowrap">操作</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-linen-200 text-sm">
                  {yearTypes.map((item) => (
                    <tr key={item.type_id} className="hover:bg-linen-50/70 align-top">
                      {typePref.isColVisible('type_name') && (
                        <td className="py-3.5 px-4 font-bold text-stone-800 whitespace-nowrap">
                          {item.type_name}
                        </td>
                      )}
                      {typePref.isColVisible('kpi_count') && (
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span className="px-2.5 py-1 rounded-full bg-sage-50 text-sage-700 text-xs font-bold">
                            {item.kpi_ids.length} / 10
                          </span>
                        </td>
                      )}
                      {typePref.isColVisible('kpi_list') && (
                        <td className="py-3.5 px-4 text-xs">
                          {item.kpi_ids.length === 0 ? (
                            <span className="text-stone-400">尚未勾選對應 KPI</span>
                          ) : (
                            <div className="flex flex-wrap gap-1.5">
                              {item.kpi_ids.map((kid, idx) => {
                                const kObj = kpiMap.get(kid);
                                return (
                                  <span
                                    key={kid}
                                    className="px-2.5 py-1 rounded-lg bg-sage-50/80 border border-sage-100 text-stone-700"
                                  >
                                    <strong className="text-sage-700 mr-1">KPI {idx + 1}:</strong>
                                    {kObj ? `${kObj.project_name}・${kObj.kpi_desc}` : kid}
                                  </span>
                                );
                              })}
                            </div>
                          )}
                        </td>
                      )}
                      <td className="py-3.5 px-4 whitespace-nowrap text-right">
                        {canModifyRecord(role, item.created_by, actorEmail) ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEditType(item)}
                              className="p-1.5 rounded-xl text-stone-500 hover:bg-linen-200 hover:text-stone-800"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                if (window.confirm(`確定要刪除會議性質「${item.type_name}」嗎？`)) {
                                  void deleteMeetingType(item.type_id);
                                }
                              }}
                              className="p-1.5 rounded-xl text-rosewood-500 hover:bg-rosewood-50"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        ) : (
                          <span className="text-[11px] text-stone-400">唯讀</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {yearTypes.map((item) => (
              <div
                key={item.type_id}
                className="bg-white rounded-3xl p-6 border border-linen-300 shadow-card space-y-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    {typePref.isColVisible('kpi_count') && (
                      <span className="text-xs font-semibold text-stone-400">
                        已關聯 {item.kpi_ids.length} / 10 項 KPI
                      </span>
                    )}
                    {typePref.isColVisible('type_name') && (
                      <h3 className="text-lg font-bold text-stone-800 mt-0.5">{item.type_name}</h3>
                    )}
                  </div>

                  {canModifyRecord(role, item.created_by, actorEmail) && (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditType(item)}
                        className="p-2 rounded-xl text-stone-500 hover:bg-linen-100 hover:text-stone-800"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm(`確定要刪除會議性質「${item.type_name}」嗎？`)) {
                            void deleteMeetingType(item.type_id);
                          }
                        }}
                        className="p-2 rounded-xl text-rosewood-500 hover:bg-rosewood-50"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>

                {typePref.isColVisible('kpi_list') &&
                  (item.kpi_ids.length === 0 ? (
                    <p className="text-xs text-stone-400 bg-linen-50 rounded-2xl p-3">
                      尚未勾選任何對應 KPI（點選右上角編輯按鈕即可勾選）
                    </p>
                  ) : (
                    <div className="space-y-1.5">
                      {item.kpi_ids.map((kid, idx) => {
                        const kObj = kpiMap.get(kid);
                        return (
                          <div
                            key={kid}
                            className="flex items-start gap-2 px-3 py-2 rounded-xl bg-sage-50/70 border border-sage-100 text-xs text-stone-700"
                          >
                            <span className="px-1.5 py-0.5 rounded bg-sage-500 text-white font-bold shrink-0">
                              KPI {idx + 1}
                            </span>
                            <span className="font-medium leading-relaxed">
                              {kObj ? `${kObj.project_name}：${kObj.kpi_desc}` : kid}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  ))}
              </div>
            ))}
          </div>
        ))}

      {/* KPI 新增 / 編輯視窗 */}
      <Modal
        open={kpiModalOpen}
        onClose={() => setKpiModalOpen(false)}
        title="編輯 KPI 指標項目"
        subtitle={`適用年度：${kpiForm?.year ?? selectedYear} 年`}
        maxWidthClass="max-w-xl"
        footer={
          <>
            <button
              type="button"
              onClick={() => setKpiModalOpen(false)}
              className="px-4 py-2.5 rounded-2xl text-sm font-medium text-stone-600 hover:bg-linen-200"
            >
              取消
            </button>
            <button
              type="submit"
              form="kpi-form"
              className="px-6 py-2.5 rounded-2xl bg-rosewood-500 hover:bg-rosewood-600 text-white text-sm font-semibold"
            >
              儲存指標
            </button>
          </>
        }
      >
        {kpiForm && (
          <form id="kpi-form" onSubmit={handleSaveKpi} className="space-y-4">
            <div>
              <label className="block text-sm font-semibold text-stone-700 mb-1.5">
                專案計畫名稱 <span className="text-rosewood-500">*</span>
              </label>
              <input
                type="text"
                value={kpiForm.project_name}
                onChange={(e) => setKpiForm({ ...kpiForm, project_name: e.target.value })}
                placeholder="例如：在地永續深耕計畫"
                className="w-full px-4 py-3 rounded-2xl border border-linen-300 text-sm outline-none focus:border-rosewood-500"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-stone-700 mb-1.5">計劃策略</label>
              <input
                type="text"
                value={kpiForm.plan_name}
                onChange={(e) => setKpiForm({ ...kpiForm, plan_name: e.target.value })}
                placeholder="例如：策略一：場域共創與治理"
                className="w-full px-4 py-3 rounded-2xl border border-linen-300 text-sm outline-none focus:border-rosewood-500"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-stone-700 mb-1.5">
                KPI 項目描述 <span className="text-rosewood-500">*</span>
              </label>
              <textarea
                rows={2}
                value={kpiForm.kpi_desc}
                onChange={(e) => setKpiForm({ ...kpiForm, kpi_desc: e.target.value })}
                placeholder="例如：辦理場域夥伴共識與跨界交流會議場次"
                className="w-full px-4 py-3 rounded-2xl border border-linen-300 text-sm outline-none focus:border-rosewood-500"
              />
            </div>

            <NumberStepper
              label="量化目標值（場次 / 數量）"
              value={kpiForm.target_qty}
              onChange={(v) => setKpiForm({ ...kpiForm, target_qty: v })}
              min={1}
              accent="sage"
            />

            <div>
              <label className="block text-sm font-semibold text-stone-700 mb-1.5">備註</label>
              <textarea
                rows={2}
                value={kpiForm.kpi_note}
                onChange={(e) => setKpiForm({ ...kpiForm, kpi_note: e.target.value })}
                placeholder="補充管考說明或佐證文件提醒..."
                className="w-full px-4 py-3 rounded-2xl border border-linen-300 text-sm outline-none focus:border-rosewood-500"
              />
            </div>
          </form>
        )}
      </Modal>

      {/* 會議性質與 KPI 關聯視窗 */}
      <Modal
        open={typeModalOpen}
        onClose={() => setTypeModalOpen(false)}
        title="編輯會議性質與對應 KPI"
        subtitle={`最多可勾選 10 項 ${typeForm?.year ?? selectedYear} 年度 KPI（目前已選 ${typeForm?.kpi_ids.length ?? 0} 項）`}
        maxWidthClass="max-w-2xl"
        footer={
          <>
            <button
              type="button"
              onClick={() => setTypeModalOpen(false)}
              className="px-4 py-2.5 rounded-2xl text-sm font-medium text-stone-600 hover:bg-linen-200"
            >
              取消
            </button>
            <button
              type="submit"
              form="meeting-type-form"
              className="px-6 py-2.5 rounded-2xl bg-rosewood-500 hover:bg-rosewood-600 text-white text-sm font-semibold"
            >
              儲存會議性質
            </button>
          </>
        }
      >
        {typeForm && (
          <form id="meeting-type-form" onSubmit={handleSaveType} className="space-y-5">
            <div>
              <label className="block text-sm font-semibold text-stone-700 mb-1.5">
                會議性質名稱 <span className="text-rosewood-500">*</span>
              </label>
              <input
                type="text"
                value={typeForm.type_name}
                onChange={(e) => setTypeForm({ ...typeForm, type_name: e.target.value })}
                placeholder="例如：場域夥伴共識會議"
                className="w-full px-4 py-3 rounded-2xl border border-linen-300 text-sm outline-none focus:border-rosewood-500"
              />
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <label className="text-sm font-semibold text-stone-700">
                  勾選對應的 KPI 項目（上限 10 項）
                </label>
                <span className="text-xs font-bold text-rosewood-600">
                  已選 {typeForm.kpi_ids.length} / 10
                </span>
              </div>

              {yearKpis.length === 0 ? (
                <div className="p-4 rounded-2xl bg-linen-50 text-xs text-stone-500">
                  請先於「KPI 目標與達成值」頁籤新增指標，即可於此處勾選關聯。
                </div>
              ) : (
                <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                  {yearKpis.map((k) => {
                    const checked = typeForm.kpi_ids.includes(k.kpi_id);
                    return (
                      <button
                        key={k.kpi_id}
                        type="button"
                        onClick={() => toggleTypeKpi(k.kpi_id)}
                        className={`w-full text-left p-3.5 rounded-2xl border flex items-start gap-3 transition-all ${
                          checked
                            ? 'bg-sage-50 border-sage-400 shadow-sm'
                            : 'bg-white border-linen-300 hover:bg-linen-50'
                        }`}
                      >
                        {checked ? (
                          <CheckSquare className="w-5 h-5 text-sage-600 shrink-0 mt-0.5" />
                        ) : (
                          <Square className="w-5 h-5 text-stone-400 shrink-0 mt-0.5" />
                        )}
                        <div>
                          <div className="text-xs font-semibold text-stone-500">
                            {k.project_name} ・ {k.plan_name}
                          </div>
                          <div className="text-sm font-semibold text-stone-800 mt-0.5">
                            {k.kpi_desc}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </form>
        )}
      </Modal>
      {/* KPI 關聯會議明細開窗 */}
      <KpiMatchedMeetingsModal
        open={detailKpi !== null}
        onClose={() => setDetailKpi(null)}
        kpi={detailKpi}
        meetings={detailKpi ? kpiAchievedMap.get(detailKpi.kpi_id) || [] : []}
        typeMap={typeMap}
      />
    </div>
  );
};
