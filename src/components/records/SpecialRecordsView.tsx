import React, { useMemo, useState } from 'react';
import {
  Award,
  Download,
  Edit3,
  Plus,
  Search,
  Trash2,
  Trophy,
  UsersRound,
} from 'lucide-react';
import { useData } from '../../context/DataContext';
import {
  COMMUNITY_TYPES,
  COMPETITION_TYPES,
  CompetitionRecord,
  RecordSubTab,
  TeacherCommunityRecord,
  USR_IDENTITIES,
  UsrAwardRecord,
} from '../../types/models';
import { formatRecordYear, generateId } from '../../utils/formatters';
import {
  CellAlign,
  exportToXlsx,
  normalizeExcelDate,
  parseXlsxRows,
  toSafeInt,
  toSafeStr,
} from '../../utils/excel';
import { Modal } from '../common/Modal';
import { NumberStepper } from '../common/NumberStepper';
import { YearOrDateField } from '../pickers/YearPickerModal';
import { ColumnDef, ViewControls, useViewPreferences } from '../common/ViewControls';
import { ExcelImportButton } from '../common/ExcelImportButton';
import { canCreateData, canModifyRecord } from '../../utils/permissions';
import { CommunityDetailModal, CompetitionDetailModal } from './RecordDetailModal';

const USR_COLUMNS: ColumnDef[] = [
  { key: 'rec_year', label: '學年度', defaultVisible: true },
  { key: 'person_name', label: '人員名稱', required: true },
  { key: 'group', label: '所屬單位 / 系所', defaultVisible: true },
  { key: 'identity', label: '身份別', defaultVisible: true },
];

const COMP_COLUMNS: ColumnDef[] = [
  { key: 'rec_year', label: '年度 / 日期', defaultVisible: true },
  { key: 'rec_type', label: '類別', defaultVisible: true },
  { key: 'competition_name', label: '競賽名稱', required: true },
  { key: 'organizer', label: '主辦單位', defaultVisible: true },
  { key: 'award_name', label: '獎項名稱', defaultVisible: true },
  { key: 'award_group', label: '獲獎單位團體', defaultVisible: true },
  { key: 'funding', label: '補助參賽經費', defaultVisible: false },
];

const COMM_COLUMNS: ColumnDef[] = [
  { key: 'rec_year', label: '年度 / 日期', defaultVisible: true },
  { key: 'rec_type', label: '社群類別', defaultVisible: true },
  { key: 'group_name', label: '教師社群名稱', required: true },
  { key: 'organizer_name', label: '社群主持人', defaultVisible: true },
  { key: 'teams', label: '計畫團隊', defaultVisible: true },
  { key: 'person_number', label: '成員人數', defaultVisible: true },
  { key: 'group', label: '成員名單', defaultVisible: false },
];

export const SpecialRecordsView: React.FC = () => {
  const {
    db,
    mode,
    currentProfile,
    currentUser,
    upsertUsrAward,
    deleteUsrAward,
    upsertCompetition,
    deleteCompetition,
    upsertTeacherCommunity,
    deleteTeacherCommunity,
    showToast,
  } = useData();

  const role = mode === 'demo' ? 'level3' : currentProfile?.role;
  const actorEmail = currentProfile?.email || currentUser?.email || '';
  const canCreate = canCreateData(role);

  const [subTab, setSubTab] = useState<RecordSubTab>('usr_awards');
  const [keyword, setKeyword] = useState('');

  const usrPref = useViewPreferences('rec_usr', USR_COLUMNS);
  const compPref = useViewPreferences('rec_comp', COMP_COLUMNS);
  const commPref = useViewPreferences('rec_comm', COMM_COLUMNS);

  const [usrModalOpen, setUsrModalOpen] = useState(false);
  const [usrForm, setUsrForm] = useState<UsrAwardRecord | null>(null);

  const [compModalOpen, setCompModalOpen] = useState(false);
  const [compForm, setCompForm] = useState<CompetitionRecord | null>(null);

  const [commModalOpen, setCommModalOpen] = useState(false);
  const [commForm, setCommForm] = useState<TeacherCommunityRecord | null>(null);

  const [detailComp, setDetailComp] = useState<CompetitionRecord | null>(null);
  const [detailComm, setDetailComm] = useState<TeacherCommunityRecord | null>(null);

  const kw = keyword.trim().toLowerCase();

  const filteredUsr = useMemo(
    () =>
      db.usr_awards.filter((r) =>
        `${r.rec_year} ${r.group} ${r.person_name} ${r.identity}`.toLowerCase().includes(kw)
      ),
    [db.usr_awards, kw]
  );

  const filteredComp = useMemo(
    () =>
      db.competitions.filter((r) =>
        `${r.rec_year} ${r.rec_type} ${r.organizer} ${r.competition_name} ${r.award_name} ${r.award_group}`
          .toLowerCase()
          .includes(kw)
      ),
    [db.competitions, kw]
  );

  const filteredComm = useMemo(
    () =>
      db.teacher_communities.filter((r) =>
        `${r.rec_year} ${r.rec_type} ${r.group_name} ${r.organizer_name} ${r.teams} ${r.group}`
          .toLowerCase()
          .includes(kw)
      ),
    [db.teacher_communities, kw]
  );

  const handleOpenCreate = () => {
    if (subTab === 'usr_awards') {
      setUsrForm({
        rec_id: generateId('REC1'),
        rec_year: '114',
        group: '',
        person_name: '',
        identity: USR_IDENTITIES[0],
      });
      setUsrModalOpen(true);
    } else if (subTab === 'competitions') {
      setCompForm({
        rec_id: generateId('REC2'),
        rec_type: COMPETITION_TYPES[0],
        rec_year: '2026',
        organizer: '',
        competition_name: '',
        award_name: '',
        award_group: '',
        funding: '',
      });
      setCompModalOpen(true);
    } else {
      const firstStaff = db.staff[0];
      setCommForm({
        rec_id: generateId('REC3'),
        rec_year: '2026',
        rec_type: COMMUNITY_TYPES[0],
        group_name: '',
        organizer_id: firstStaff?.person_id || '',
        organizer_name: firstStaff?.person_name || '',
        teams: '',
        person_number: 5,
        group: '',
      });
      setCommModalOpen(true);
    }
  };

  const handleExport = async () => {
    if (subTab === 'usr_awards') {
      const aligns: CellAlign[] = ['center', 'left', 'left', 'center'];
      await exportToXlsx(
        'USR服務優良獎項紀錄表',
        'USR服務優良獎項',
        ['學年度', '所屬單位/系所', '人員名稱', '身份別'],
        filteredUsr.map((r) => [r.rec_year, r.group, r.person_name, r.identity]),
        aligns
      );
    } else if (subTab === 'competitions') {
      const aligns: CellAlign[] = ['center', 'center', 'left', 'left', 'left', 'left', 'center'];
      await exportToXlsx(
        '校外競賽獲獎紀錄表',
        '校外競賽獲獎',
        ['年度/日期', '類別', '主辦單位', '競賽名稱', '獎項名稱', '獲獎單位團體', '補助參賽經費'],
        filteredComp.map((r) => [
          r.rec_year,
          r.rec_type,
          r.organizer,
          r.competition_name,
          r.award_name,
          r.award_group,
          r.funding,
        ]),
        aligns
      );
    } else {
      const aligns: CellAlign[] = ['center', 'center', 'left', 'left', 'left', 'center', 'left'];
      await exportToXlsx(
        '教師社群紀錄表',
        '教師社群',
        ['年度/日期', '類別', '教師社群名稱', '社群主持人', '計畫團隊', '參與成員數', '名單'],
        filteredComm.map((r) => [
          r.rec_year,
          r.rec_type,
          r.group_name,
          r.organizer_name,
          r.teams,
          r.person_number,
          r.group,
        ]),
        aligns
      );
    }
  };

  const handleImportExcel = async (file: File) => {
    let successCount = 0;
    let skipCount = 0;

    if (subTab === 'usr_awards') {
      const rows = await parseXlsxRows(file, ['人員名稱']);
      for (const row of rows) {
        const personName = toSafeStr(row['人員名稱']);
        if (!personName) {
          skipCount++;
          continue;
        }
        const recYear = toSafeStr(row['學年度']) || '114';
        const recGroup = toSafeStr(row['所屬單位/系所']);
        const rawId = toSafeStr(row['紀錄編號']);
        const existing =
          (rawId ? db.usr_awards.find((r) => r.rec_id === rawId) : undefined) ||
          db.usr_awards.find(
            (r) => r.rec_year === recYear && r.person_name === personName && r.group === recGroup
          );
        if (existing && !canModifyRecord(role, existing.created_by, actorEmail)) {
          skipCount++;
          continue;
        }
        await upsertUsrAward({
          rec_id: existing?.rec_id || rawId || generateId('REC1'),
          rec_year: recYear,
          group: recGroup,
          person_name: personName,
          identity: toSafeStr(row['身份別']) || USR_IDENTITIES[0],
        });
        successCount++;
      }
      showToast(
        skipCount > 0
          ? `已匯入 ${successCount} 筆 USR 獎項紀錄（略過 ${skipCount} 筆）`
          : `已成功匯入 ${successCount} 筆 USR 獎項紀錄`
      );
    } else if (subTab === 'competitions') {
      const rows = await parseXlsxRows(file, ['競賽名稱']);
      for (const row of rows) {
        const compName = toSafeStr(row['競賽名稱']);
        if (!compName) {
          skipCount++;
          continue;
        }
        const rawYear = row['年度/日期'];
        const yearStr =
          typeof rawYear === 'number' && rawYear > 10000
            ? normalizeExcelDate(rawYear)
            : toSafeStr(rawYear) || '2026';
        const awardName = toSafeStr(row['獎項名稱']);
        const rawId = toSafeStr(row['紀錄編號']);
        const existing =
          (rawId ? db.competitions.find((r) => r.rec_id === rawId) : undefined) ||
          db.competitions.find(
            (r) =>
              r.rec_year === yearStr &&
              r.competition_name === compName &&
              r.award_name === awardName
          );
        if (existing && !canModifyRecord(role, existing.created_by, actorEmail)) {
          skipCount++;
          continue;
        }
        await upsertCompetition({
          rec_id: existing?.rec_id || rawId || generateId('REC2'),
          rec_year: yearStr,
          rec_type: toSafeStr(row['類別']) || COMPETITION_TYPES[0],
          organizer: toSafeStr(row['主辦單位']),
          competition_name: compName,
          award_name: awardName,
          award_group: toSafeStr(row['獲獎單位團體']),
          funding: toSafeStr(row['補助參賽經費']),
        });
        successCount++;
      }
      showToast(
        skipCount > 0
          ? `已匯入 ${successCount} 筆校外競賽紀錄（略過 ${skipCount} 筆）`
          : `已成功匯入 ${successCount} 筆校外競賽紀錄`
      );
    } else {
      const rows = await parseXlsxRows(file, ['教師社群名稱']);
      for (const row of rows) {
        const groupName = toSafeStr(row['教師社群名稱']);
        if (!groupName) {
          skipCount++;
          continue;
        }
        const rawYear = row['年度/日期'];
        const yearStr =
          typeof rawYear === 'number' && rawYear > 10000
            ? normalizeExcelDate(rawYear)
            : toSafeStr(rawYear) || '2026';
        const rawId = toSafeStr(row['紀錄編號']);
        const existing =
          (rawId ? db.teacher_communities.find((r) => r.rec_id === rawId) : undefined) ||
          db.teacher_communities.find(
            (r) => r.rec_year === yearStr && r.group_name === groupName
          );
        if (existing && !canModifyRecord(role, existing.created_by, actorEmail)) {
          skipCount++;
          continue;
        }
        const orgName = toSafeStr(row['社群主持人']);
        const staffObj = db.staff.find((s) => s.person_name === orgName);
        await upsertTeacherCommunity({
          rec_id: existing?.rec_id || rawId || generateId('REC3'),
          rec_year: yearStr,
          rec_type: toSafeStr(row['類別']) || COMMUNITY_TYPES[0],
          group_name: groupName,
          organizer_id: staffObj?.person_id || existing?.organizer_id || '',
          organizer_name: orgName,
          teams: toSafeStr(row['計畫團隊']),
          person_number: Math.max(1, toSafeInt(row['參與成員數']) || 1),
          group: toSafeStr(row['名單']),
        });
        successCount++;
      }
      showToast(
        skipCount > 0
          ? `已匯入 ${successCount} 筆教師社群紀錄（略過 ${skipCount} 筆）`
          : `已成功匯入 ${successCount} 筆教師社群紀錄`
      );
    }
  };

  const handleSaveUsr = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!usrForm) return;
    if (!usrForm.person_name.trim() || !usrForm.rec_year) {
      showToast('請選擇學年度並填寫人員名稱', 'error');
      return;
    }
    await upsertUsrAward(usrForm);
    setUsrModalOpen(false);
  };

  const handleSaveComp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!compForm) return;
    if (!compForm.competition_name.trim() || !compForm.rec_year) {
      showToast('請選擇年度或日期並填寫競賽名稱', 'error');
      return;
    }
    await upsertCompetition(compForm);
    setCompModalOpen(false);
  };

  const handleSaveComm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commForm) return;
    if (!commForm.group_name.trim() || !commForm.rec_year) {
      showToast('請選擇年度或日期並填寫教師社群名稱', 'error');
      return;
    }
    await upsertTeacherCommunity(commForm);
    setCommModalOpen(false);
  };

  const activePref =
    subTab === 'usr_awards' ? usrPref : subTab === 'competitions' ? compPref : commPref;
  const activeCols =
    subTab === 'usr_awards'
      ? USR_COLUMNS
      : subTab === 'competitions'
        ? COMP_COLUMNS
        : COMM_COLUMNS;

  return (
    <div className="space-y-5">
      {/* 標題與操作 */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-stone-800">獲獎與教師社群紀錄</h1>
          <p className="text-sm text-stone-500 mt-0.5">
            整合 USR 服務優良獎項、校外競賽獲獎與教師社群三項計畫佐證清冊
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <ViewControls
            viewMode={activePref.viewMode}
            onViewModeChange={activePref.setViewMode}
            columns={activeCols}
            visibleCols={activePref.visibleCols}
            onToggleCol={activePref.toggleColumn}
            onSelectAllCols={activePref.selectAllColumns}
            onResetCols={activePref.resetDefaultColumns}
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
            className="inline-flex items-center gap-2 px-4 py-2 rounded-2xl bg-white border border-linen-300 hover:bg-linen-100 text-stone-700 text-xs sm:text-sm font-semibold"
          >
            <Download className="w-4 h-4" />
            匯出 Excel
          </button>
          {canCreate && (
            <button
              type="button"
              onClick={handleOpenCreate}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-2xl bg-rosewood-500 hover:bg-rosewood-600 text-white text-xs sm:text-sm font-semibold shadow-sm"
            >
              <Plus className="w-4 h-4" />
              新增紀錄
            </button>
          )}
        </div>
      </div>

      {/* 子頁籤與搜尋列 */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="inline-flex flex-wrap p-1.5 rounded-2xl bg-linen-200/80 border border-linen-300 gap-1">
          <button
            type="button"
            onClick={() => setSubTab('usr_awards')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all ${
              subTab === 'usr_awards'
                ? 'bg-white text-rosewood-700 shadow-sm'
                : 'text-stone-600 hover:text-stone-800'
            }`}
          >
            <Award className="w-4 h-4" />
            USR 服務優良獎項（{db.usr_awards.length}）
          </button>
          <button
            type="button"
            onClick={() => setSubTab('competitions')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all ${
              subTab === 'competitions'
                ? 'bg-white text-rosewood-700 shadow-sm'
                : 'text-stone-600 hover:text-stone-800'
            }`}
          >
            <Trophy className="w-4 h-4" />
            校外競賽獲獎（{db.competitions.length}）
          </button>
          <button
            type="button"
            onClick={() => setSubTab('teacher_communities')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all ${
              subTab === 'teacher_communities'
                ? 'bg-white text-rosewood-700 shadow-sm'
                : 'text-stone-600 hover:text-stone-800'
            }`}
          >
            <UsersRound className="w-4 h-4" />
            教師社群（{db.teacher_communities.length}）
          </button>
        </div>

        <div className="relative lg:w-72">
          <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            placeholder="輸入關鍵字快速篩選..."
            className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-white border border-linen-300 text-sm outline-none focus:border-rosewood-500"
          />
        </div>
      </div>

      {/* 內容一：USR 服務優良獎項 */}
      {subTab === 'usr_awards' &&
        (filteredUsr.length === 0 ? (
          <div className="bg-white rounded-3xl p-12 border border-dashed border-linen-300 text-center text-stone-400">
            尚無 USR 服務優良獎項紀錄
          </div>
        ) : usrPref.viewMode === 'list' ? (
          <div className="bg-white rounded-3xl border border-linen-300 shadow-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-linen-50 border-b border-linen-200 text-xs font-bold text-stone-600">
                    {usrPref.isColVisible('rec_year') && <th className="py-3.5 px-4 whitespace-nowrap">學年度</th>}
                    {usrPref.isColVisible('person_name') && <th className="py-3.5 px-4 whitespace-nowrap">人員名稱</th>}
                    {usrPref.isColVisible('group') && <th className="py-3.5 px-4">所屬單位 / 系所</th>}
                    {usrPref.isColVisible('identity') && <th className="py-3.5 px-4 whitespace-nowrap">身份別</th>}
                    <th className="py-3.5 px-4 text-right whitespace-nowrap">操作</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-linen-200 text-sm">
                  {filteredUsr.map((r) => (
                    <tr key={r.rec_id} className="hover:bg-linen-50/70">
                      {usrPref.isColVisible('rec_year') && (
                        <td className="py-3 px-4 whitespace-nowrap">
                          <span className="px-2.5 py-0.5 rounded-full bg-plum-50 text-plum-600 text-xs font-bold">
                            {formatRecordYear(r.rec_year, 'academic')}
                          </span>
                        </td>
                      )}
                      {usrPref.isColVisible('person_name') && (
                        <td className="py-3 px-4 font-bold text-stone-800 whitespace-nowrap">
                          {r.person_name}
                        </td>
                      )}
                      {usrPref.isColVisible('group') && (
                        <td className="py-3 px-4 text-stone-600">{r.group || '—'}</td>
                      )}
                      {usrPref.isColVisible('identity') && (
                        <td className="py-3 px-4 whitespace-nowrap">
                          <span className="px-2.5 py-0.5 rounded-full bg-sage-50 text-sage-700 text-xs font-semibold">
                            {r.identity}
                          </span>
                        </td>
                      )}
                      <td className="py-3 px-4 whitespace-nowrap text-right">
                        {canModifyRecord(role, r.created_by, actorEmail) ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setUsrForm({ ...r });
                                setUsrModalOpen(true);
                              }}
                              className="p-1.5 rounded-xl text-stone-500 hover:bg-linen-200"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                if (window.confirm(`確定要刪除「${r.person_name}」的獲獎紀錄嗎？`)) {
                                  void deleteUsrAward(r.rec_id);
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
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filteredUsr.map((r) => (
              <div
                key={r.rec_id}
                className="bg-white rounded-3xl p-5 border border-linen-300 shadow-card space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {usrPref.isColVisible('rec_year') && (
                      <span className="px-2.5 py-0.5 rounded-full bg-plum-50 text-plum-600 text-xs font-bold">
                        {formatRecordYear(r.rec_year, 'academic')}
                      </span>
                    )}
                    {usrPref.isColVisible('identity') && (
                      <span className="px-2.5 py-0.5 rounded-full bg-sage-50 text-sage-700 text-xs font-semibold">
                        {r.identity}
                      </span>
                    )}
                  </div>
                  {canModifyRecord(role, r.created_by, actorEmail) && (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setUsrForm({ ...r });
                          setUsrModalOpen(true);
                        }}
                        className="p-1.5 rounded-xl text-stone-500 hover:bg-linen-100"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm(`確定要刪除「${r.person_name}」的獲獎紀錄嗎？`)) {
                            void deleteUsrAward(r.rec_id);
                          }
                        }}
                        className="p-1.5 rounded-xl text-rosewood-500 hover:bg-rosewood-50"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>
                <div>
                  {usrPref.isColVisible('person_name') && (
                    <h3 className="text-lg font-bold text-stone-800">{r.person_name}</h3>
                  )}
                  {usrPref.isColVisible('group') && (
                    <p className="text-sm text-stone-500 mt-0.5">{r.group || '未填寫系所單位'}</p>
                  )}
                </div>
              </div>
            ))}
          </div>
        ))}

      {/* 內容二：校外競賽獲獎 */}
      {subTab === 'competitions' &&
        (filteredComp.length === 0 ? (
          <div className="bg-white rounded-3xl p-12 border border-dashed border-linen-300 text-center text-stone-400">
            尚無校外競賽獲獎紀錄
          </div>
        ) : compPref.viewMode === 'list' ? (
          <div className="bg-white rounded-3xl border border-linen-300 shadow-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-linen-50 border-b border-linen-200 text-xs font-bold text-stone-600">
                    {compPref.isColVisible('rec_year') && <th className="py-3.5 px-4 whitespace-nowrap">年度 / 日期</th>}
                    {compPref.isColVisible('rec_type') && <th className="py-3.5 px-4 whitespace-nowrap">類別</th>}
                    {compPref.isColVisible('competition_name') && <th className="py-3.5 px-4 min-w-[200px]">競賽名稱</th>}
                    {compPref.isColVisible('organizer') && <th className="py-3.5 px-4 min-w-[140px]">主辦單位</th>}
                    {compPref.isColVisible('award_name') && <th className="py-3.5 px-4 min-w-[140px]">獎項名稱</th>}
                    {compPref.isColVisible('award_group') && <th className="py-3.5 px-4 min-w-[160px]">獲獎單位團體</th>}
                    {compPref.isColVisible('funding') && <th className="py-3.5 px-4 whitespace-nowrap">補助經費</th>}
                    <th className="py-3.5 px-4 text-right whitespace-nowrap">操作</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-linen-200 text-sm">
                  {filteredComp.map((r) => (
                    <tr key={r.rec_id} className="hover:bg-linen-50/70 align-top">
                      {compPref.isColVisible('rec_year') && (
                        <td className="py-3 px-4 whitespace-nowrap">
                          <span className="px-2.5 py-0.5 rounded-full bg-honey-50 text-honey-600 text-xs font-bold">
                            {formatRecordYear(r.rec_year, 'calendar')}
                          </span>
                        </td>
                      )}
                      {compPref.isColVisible('rec_type') && (
                        <td className="py-3 px-4 whitespace-nowrap">
                          <span className="px-2.5 py-0.5 rounded-full bg-rosewood-50 text-rosewood-700 text-xs font-semibold">
                            {r.rec_type}
                          </span>
                        </td>
                      )}
                      {compPref.isColVisible('competition_name') && (
                        <td className="py-3 px-4 font-bold text-stone-800">
                          <button
                            type="button"
                            onClick={() => setDetailComp(r)}
                            title="點擊檢視競賽明細"
                            className="text-left hover:text-rosewood-600 hover:underline underline-offset-4 transition-colors cursor-pointer"
                          >
                            {r.competition_name || '（未填寫競賽名稱）'}
                          </button>
                        </td>
                      )}
                      {compPref.isColVisible('organizer') && (
                        <td className="py-3 px-4 text-stone-600 text-xs">{r.organizer || '—'}</td>
                      )}
                      {compPref.isColVisible('award_name') && (
                        <td className="py-3 px-4 font-semibold text-rosewood-700">{r.award_name || '—'}</td>
                      )}
                      {compPref.isColVisible('award_group') && (
                        <td className="py-3 px-4 text-stone-700 text-xs">{r.award_group || '—'}</td>
                      )}
                      {compPref.isColVisible('funding') && (
                        <td className="py-3 px-4 whitespace-nowrap text-sage-700 font-semibold text-xs">
                          {r.funding || '0'}
                        </td>
                      )}
                      <td className="py-3 px-4 whitespace-nowrap text-right">
                        {canModifyRecord(role, r.created_by, actorEmail) ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setCompForm({ ...r });
                                setCompModalOpen(true);
                              }}
                              className="p-1.5 rounded-xl text-stone-500 hover:bg-linen-200"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                if (window.confirm(`確定要刪除「${r.competition_name}」紀錄嗎？`)) {
                                  void deleteCompetition(r.rec_id);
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
          <div className="space-y-4">
            {filteredComp.map((r) => (
              <div
                key={r.rec_id}
                className="bg-white rounded-3xl p-6 border border-linen-300 shadow-card space-y-3"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      {compPref.isColVisible('rec_year') && (
                        <span className="px-2.5 py-0.5 rounded-full bg-honey-50 text-honey-600 text-xs font-bold">
                          {formatRecordYear(r.rec_year, 'calendar')}
                        </span>
                      )}
                      {compPref.isColVisible('rec_type') && (
                        <span className="px-2.5 py-0.5 rounded-full bg-rosewood-50 text-rosewood-700 text-xs font-semibold">
                          {r.rec_type}
                        </span>
                      )}
                      {compPref.isColVisible('organizer') && (
                        <span className="text-xs text-stone-500">主辦：{r.organizer}</span>
                      )}
                    </div>
                    {compPref.isColVisible('competition_name') && (
                      <h3 className="text-lg font-bold text-stone-800">
                        <button
                          type="button"
                          onClick={() => setDetailComp(r)}
                          title="點擊檢視競賽明細"
                          className="text-left hover:text-rosewood-600 hover:underline underline-offset-4 transition-colors cursor-pointer"
                        >
                          {r.competition_name || '（未填寫競賽名稱）'}
                        </button>
                      </h3>
                    )}
                  </div>

                  {canModifyRecord(role, r.created_by, actorEmail) && (
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setCompForm({ ...r });
                          setCompModalOpen(true);
                        }}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-linen-100 hover:bg-linen-200 text-stone-700 text-xs font-semibold"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        編輯
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm(`確定要刪除「${r.competition_name}」紀錄嗎？`)) {
                            void deleteCompetition(r.rec_id);
                          }
                        }}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-rosewood-600 hover:bg-rosewood-50 text-xs font-semibold"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        刪除
                      </button>
                    </div>
                  )}
                </div>

                {(compPref.isColVisible('award_name') ||
                  compPref.isColVisible('award_group') ||
                  compPref.isColVisible('funding')) && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
                    {compPref.isColVisible('award_name') && (
                      <div className="p-3 rounded-2xl bg-linen-50">
                        <div className="text-xs text-stone-500">獎項名稱</div>
                        <div className="text-sm font-bold text-rosewood-700 mt-0.5">
                          {r.award_name || '—'}
                        </div>
                      </div>
                    )}
                    {compPref.isColVisible('award_group') && (
                      <div className="p-3 rounded-2xl bg-linen-50">
                        <div className="text-xs text-stone-500">獲獎單位 / 團體</div>
                        <div className="text-sm font-semibold text-stone-800 mt-0.5">
                          {r.award_group || '—'}
                        </div>
                      </div>
                    )}
                    {compPref.isColVisible('funding') && (
                      <div className="p-3 rounded-2xl bg-linen-50">
                        <div className="text-xs text-stone-500">補助參賽經費</div>
                        <div className="text-sm font-semibold text-sage-700 mt-0.5">
                          {r.funding || '無補助'}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        ))}

      {/* 內容三：教師社群 */}
      {subTab === 'teacher_communities' &&
        (filteredComm.length === 0 ? (
          <div className="bg-white rounded-3xl p-12 border border-dashed border-linen-300 text-center text-stone-400">
            尚無教師社群紀錄
          </div>
        ) : commPref.viewMode === 'list' ? (
          <div className="bg-white rounded-3xl border border-linen-300 shadow-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-linen-50 border-b border-linen-200 text-xs font-bold text-stone-600">
                    {commPref.isColVisible('rec_year') && <th className="py-3.5 px-4 whitespace-nowrap">年度</th>}
                    {commPref.isColVisible('rec_type') && <th className="py-3.5 px-4 whitespace-nowrap">類別</th>}
                    {commPref.isColVisible('group_name') && <th className="py-3.5 px-4 min-w-[200px]">教師社群名稱</th>}
                    {commPref.isColVisible('organizer_name') && <th className="py-3.5 px-4 whitespace-nowrap">主持人</th>}
                    {commPref.isColVisible('teams') && <th className="py-3.5 px-4 min-w-[160px]">計畫團隊</th>}
                    {commPref.isColVisible('person_number') && <th className="py-3.5 px-4 whitespace-nowrap text-right">成員數</th>}
                    {commPref.isColVisible('group') && <th className="py-3.5 px-4 min-w-[200px]">名單</th>}
                    <th className="py-3.5 px-4 text-right whitespace-nowrap">操作</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-linen-200 text-sm">
                  {filteredComm.map((r) => (
                    <tr key={r.rec_id} className="hover:bg-linen-50/70 align-top">
                      {commPref.isColVisible('rec_year') && (
                        <td className="py-3 px-4 whitespace-nowrap">
                          <span className="px-2.5 py-0.5 rounded-full bg-sage-50 text-sage-700 text-xs font-bold">
                            {formatRecordYear(r.rec_year, 'calendar')}
                          </span>
                        </td>
                      )}
                      {commPref.isColVisible('rec_type') && (
                        <td className="py-3 px-4 whitespace-nowrap">
                          <span className="px-2.5 py-0.5 rounded-full bg-plum-50 text-plum-600 text-xs font-semibold">
                            {r.rec_type}
                          </span>
                        </td>
                      )}
                      {commPref.isColVisible('group_name') && (
                        <td className="py-3 px-4 font-bold text-stone-800">
                          <button
                            type="button"
                            onClick={() => setDetailComm(r)}
                            title="點擊檢視教師社群明細"
                            className="text-left hover:text-rosewood-600 hover:underline underline-offset-4 transition-colors cursor-pointer"
                          >
                            {r.group_name || '（未填寫社群名稱）'}
                          </button>
                        </td>
                      )}
                      {commPref.isColVisible('organizer_name') && (
                        <td className="py-3 px-4 whitespace-nowrap font-medium text-stone-700">
                          {r.organizer_name}
                        </td>
                      )}
                      {commPref.isColVisible('teams') && (
                        <td className="py-3 px-4 text-xs text-stone-600">{r.teams || '—'}</td>
                      )}
                      {commPref.isColVisible('person_number') && (
                        <td className="py-3 px-4 whitespace-nowrap text-right font-bold text-stone-800">
                          {r.person_number} 位
                        </td>
                      )}
                      {commPref.isColVisible('group') && (
                        <td className="py-3 px-4 text-xs text-stone-600">{r.group || '—'}</td>
                      )}
                      <td className="py-3 px-4 whitespace-nowrap text-right">
                        {canModifyRecord(role, r.created_by, actorEmail) ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setCommForm({ ...r });
                                setCommModalOpen(true);
                              }}
                              className="p-1.5 rounded-xl text-stone-500 hover:bg-linen-200"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                if (window.confirm(`確定要刪除教師社群「${r.group_name}」紀錄嗎？`)) {
                                  void deleteTeacherCommunity(r.rec_id);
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
          <div className="space-y-4">
            {filteredComm.map((r) => (
              <div
                key={r.rec_id}
                className="bg-white rounded-3xl p-6 border border-linen-300 shadow-card space-y-3"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      {commPref.isColVisible('rec_year') && (
                        <span className="px-2.5 py-0.5 rounded-full bg-sage-50 text-sage-700 text-xs font-bold">
                          {formatRecordYear(r.rec_year, 'calendar')}
                        </span>
                      )}
                      {commPref.isColVisible('rec_type') && (
                        <span className="px-2.5 py-0.5 rounded-full bg-plum-50 text-plum-600 text-xs font-semibold">
                          {r.rec_type}
                        </span>
                      )}
                      {commPref.isColVisible('person_number') && (
                        <span className="px-2.5 py-0.5 rounded-full bg-linen-100 text-stone-700 text-xs font-semibold">
                          成員 {r.person_number} 位
                        </span>
                      )}
                    </div>
                    {commPref.isColVisible('group_name') && (
                      <h3 className="text-lg font-bold text-stone-800">
                        <button
                          type="button"
                          onClick={() => setDetailComm(r)}
                          title="點擊檢視教師社群明細"
                          className="text-left hover:text-rosewood-600 hover:underline underline-offset-4 transition-colors cursor-pointer"
                        >
                          {r.group_name || '（未填寫社群名稱）'}
                        </button>
                      </h3>
                    )}
                    {(commPref.isColVisible('organizer_name') || commPref.isColVisible('teams')) && (
                      <p className="text-sm text-stone-600">
                        {commPref.isColVisible('organizer_name') && (
                          <>
                            社群主持人：<strong className="text-stone-800">{r.organizer_name}</strong>
                          </>
                        )}
                        {commPref.isColVisible('organizer_name') &&
                          commPref.isColVisible('teams') &&
                          r.teams &&
                          ' ・ '}
                        {commPref.isColVisible('teams') && r.teams && `計畫團隊：${r.teams}`}
                      </p>
                    )}
                  </div>

                  {canModifyRecord(role, r.created_by, actorEmail) && (
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setCommForm({ ...r });
                          setCommModalOpen(true);
                        }}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-linen-100 hover:bg-linen-200 text-stone-700 text-xs font-semibold"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        編輯
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm(`確定要刪除教師社群「${r.group_name}」紀錄嗎？`)) {
                            void deleteTeacherCommunity(r.rec_id);
                          }
                        }}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-rosewood-600 hover:bg-rosewood-50 text-xs font-semibold"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        刪除
                      </button>
                    </div>
                  )}
                </div>

                {commPref.isColVisible('group') && r.group && (
                  <div className="p-3.5 rounded-2xl bg-linen-50 text-sm text-stone-600 leading-relaxed">
                    <span className="text-xs font-bold text-stone-500 mr-2">參與名單：</span>
                    {r.group}
                  </div>
                )}
              </div>
            ))}
          </div>
        ))}

      {/* Modal 1：USR 服務優良獎項 */}
      <Modal
        open={usrModalOpen}
        onClose={() => setUsrModalOpen(false)}
        title="編輯 USR 服務優良獎項紀錄"
        maxWidthClass="max-w-lg"
        footer={
          <>
            <button
              type="button"
              onClick={() => setUsrModalOpen(false)}
              className="px-4 py-2.5 rounded-2xl text-sm font-medium text-stone-600 hover:bg-linen-200"
            >
              取消
            </button>
            <button
              type="submit"
              form="usr-award-form"
              className="px-6 py-2.5 rounded-2xl bg-rosewood-500 hover:bg-rosewood-600 text-white text-sm font-semibold"
            >
              儲存紀錄
            </button>
          </>
        }
      >
        {usrForm && (
          <form id="usr-award-form" onSubmit={handleSaveUsr} className="space-y-4">
            <YearOrDateField
              label="學年度"
              mode="academic"
              value={usrForm.rec_year}
              onChange={(v) => setUsrForm({ ...usrForm, rec_year: v })}
              required
            />
            <div>
              <label className="block text-sm font-semibold text-stone-700 mb-1.5">
                所屬單位 / 系所
              </label>
              <input
                type="text"
                value={usrForm.group}
                onChange={(e) => setUsrForm({ ...usrForm, group: e.target.value })}
                placeholder="例如：觀光與休閒管理系"
                className="w-full px-4 py-3 rounded-2xl border border-linen-300 text-sm outline-none focus:border-rosewood-500"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-stone-700 mb-1.5">
                人員名稱 <span className="text-rosewood-500">*</span>
              </label>
              <input
                type="text"
                value={usrForm.person_name}
                onChange={(e) => setUsrForm({ ...usrForm, person_name: e.target.value })}
                placeholder="請輸入獲獎人姓名"
                className="w-full px-4 py-3 rounded-2xl border border-linen-300 text-sm outline-none focus:border-rosewood-500"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-stone-700 mb-1.5">身份別</label>
              <select
                value={usrForm.identity}
                onChange={(e) => setUsrForm({ ...usrForm, identity: e.target.value })}
                className="w-full px-4 py-3 rounded-2xl border border-linen-300 text-sm outline-none focus:border-rosewood-500 bg-white"
              >
                {USR_IDENTITIES.map((id) => (
                  <option key={id} value={id}>
                    {id}
                  </option>
                ))}
              </select>
            </div>
          </form>
        )}
      </Modal>

      {/* Modal 2：校外競賽獲獎 */}
      <Modal
        open={compModalOpen}
        onClose={() => setCompModalOpen(false)}
        title="編輯校外競賽獲獎紀錄"
        maxWidthClass="max-w-2xl"
        footer={
          <>
            <button
              type="button"
              onClick={() => setCompModalOpen(false)}
              className="px-4 py-2.5 rounded-2xl text-sm font-medium text-stone-600 hover:bg-linen-200"
            >
              取消
            </button>
            <button
              type="submit"
              form="comp-form"
              className="px-6 py-2.5 rounded-2xl bg-rosewood-500 hover:bg-rosewood-600 text-white text-sm font-semibold"
            >
              儲存紀錄
            </button>
          </>
        }
      >
        {compForm && (
          <form id="comp-form" onSubmit={handleSaveComp} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <YearOrDateField
                label="年度（西元）或獲獎日期"
                mode="calendar"
                value={compForm.rec_year}
                onChange={(v) => setCompForm({ ...compForm, rec_year: v })}
                required
              />
              <div>
                <label className="block text-sm font-semibold text-stone-700 mb-1.5">類別</label>
                <select
                  value={compForm.rec_type}
                  onChange={(e) => setCompForm({ ...compForm, rec_type: e.target.value })}
                  className="w-full px-4 py-3 rounded-2xl border border-linen-300 text-sm outline-none focus:border-rosewood-500 bg-white"
                >
                  {COMPETITION_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-semibold text-stone-700 mb-1.5">
                  競賽名稱 <span className="text-rosewood-500">*</span>
                </label>
                <input
                  type="text"
                  value={compForm.competition_name}
                  onChange={(e) => setCompForm({ ...compForm, competition_name: e.target.value })}
                  placeholder="例如：2026 遠見 USR 大學社會責任獎"
                  className="w-full px-4 py-3 rounded-2xl border border-linen-300 text-sm outline-none focus:border-rosewood-500"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-stone-700 mb-1.5">主辦單位</label>
                <input
                  type="text"
                  value={compForm.organizer}
                  onChange={(e) => setCompForm({ ...compForm, organizer: e.target.value })}
                  placeholder="例如：教育部青年發展署"
                  className="w-full px-4 py-3 rounded-2xl border border-linen-300 text-sm outline-none focus:border-rosewood-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-semibold text-stone-700 mb-1.5">獎項名稱</label>
                <input
                  type="text"
                  value={compForm.award_name}
                  onChange={(e) => setCompForm({ ...compForm, award_name: e.target.value })}
                  placeholder="例如：金獎、楷模獎"
                  className="w-full px-4 py-3 rounded-2xl border border-linen-300 text-sm outline-none focus:border-rosewood-500"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-stone-700 mb-1.5">獲獎單位團體</label>
                <input
                  type="text"
                  value={compForm.award_group}
                  onChange={(e) => setCompForm({ ...compForm, award_group: e.target.value })}
                  placeholder="例如：在地永續深耕計畫團隊"
                  className="w-full px-4 py-3 rounded-2xl border border-linen-300 text-sm outline-none focus:border-rosewood-500"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-stone-700 mb-1.5">補助參賽經費</label>
                <input
                  type="text"
                  value={compForm.funding}
                  onChange={(e) => setCompForm({ ...compForm, funding: e.target.value })}
                  placeholder="例如：NT$ 20,000"
                  className="w-full px-4 py-3 rounded-2xl border border-linen-300 text-sm outline-none focus:border-rosewood-500"
                />
              </div>
            </div>
          </form>
        )}
      </Modal>

      {/* Modal 3：教師社群 */}
      <Modal
        open={commModalOpen}
        onClose={() => setCommModalOpen(false)}
        title="編輯教師社群紀錄"
        maxWidthClass="max-w-2xl"
        footer={
          <>
            <button
              type="button"
              onClick={() => setCommModalOpen(false)}
              className="px-4 py-2.5 rounded-2xl text-sm font-medium text-stone-600 hover:bg-linen-200"
            >
              取消
            </button>
            <button
              type="submit"
              form="comm-form"
              className="px-6 py-2.5 rounded-2xl bg-rosewood-500 hover:bg-rosewood-600 text-white text-sm font-semibold"
            >
              儲存紀錄
            </button>
          </>
        }
      >
        {commForm && (
          <form id="comm-form" onSubmit={handleSaveComm} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <YearOrDateField
                label="年度（西元）或成立日期"
                mode="calendar"
                value={commForm.rec_year}
                onChange={(v) => setCommForm({ ...commForm, rec_year: v })}
                required
              />
              <div>
                <label className="block text-sm font-semibold text-stone-700 mb-1.5">社群類別</label>
                <select
                  value={commForm.rec_type}
                  onChange={(e) => setCommForm({ ...commForm, rec_type: e.target.value })}
                  className="w-full px-4 py-3 rounded-2xl border border-linen-300 text-sm outline-none focus:border-rosewood-500 bg-white"
                >
                  {COMMUNITY_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold text-stone-700 mb-1.5">
                教師社群名稱 <span className="text-rosewood-500">*</span>
              </label>
              <input
                type="text"
                value={commForm.group_name}
                onChange={(e) => setCommForm({ ...commForm, group_name: e.target.value })}
                placeholder="例如：永續農旅跨域教學實踐社群"
                className="w-full px-4 py-3 rounded-2xl border border-linen-300 text-sm outline-none focus:border-rosewood-500"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-semibold text-stone-700 mb-1.5">
                  社群主持人（從人員名冊選取）
                </label>
                <select
                  value={commForm.organizer_id}
                  onChange={(e) => {
                    const selected = db.staff.find((s) => s.person_id === e.target.value);
                    setCommForm({
                      ...commForm,
                      organizer_id: e.target.value,
                      organizer_name: selected?.person_name || '',
                    });
                  }}
                  className="w-full px-4 py-3 rounded-2xl border border-linen-300 text-sm outline-none focus:border-rosewood-500 bg-white"
                >
                  <option value="">請選擇社群主持人...</option>
                  {db.staff.map((s) => (
                    <option key={s.person_id} value={s.person_id}>
                      {s.person_name}（{s.department}）
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-semibold text-stone-700 mb-1.5">計畫團隊</label>
                <input
                  type="text"
                  value={commForm.teams}
                  onChange={(e) => setCommForm({ ...commForm, teams: e.target.value })}
                  placeholder="例如：在地永續深耕計畫"
                  className="w-full px-4 py-3 rounded-2xl border border-linen-300 text-sm outline-none focus:border-rosewood-500"
                />
              </div>
            </div>

            <NumberStepper
              label="參與成員數"
              value={commForm.person_number}
              onChange={(v) => setCommForm({ ...commForm, person_number: v })}
              min={1}
              accent="plum"
            />

            <div>
              <label className="block text-sm font-semibold text-stone-700 mb-1.5">成員名單</label>
              <textarea
                rows={3}
                value={commForm.group}
                onChange={(e) => setCommForm({ ...commForm, group: e.target.value })}
                placeholder="請以頓號「、」分隔輸入參與教師或成員姓名..."
                className="w-full px-4 py-3 rounded-2xl border border-linen-300 text-sm outline-none focus:border-rosewood-500"
              />
            </div>
          </form>
        )}
      </Modal>
      {/* 校外競賽獲獎明細開窗 */}
      <CompetitionDetailModal
        open={detailComp !== null}
        onClose={() => setDetailComp(null)}
        record={detailComp}
        canEdit={detailComp ? canModifyRecord(role, detailComp.created_by, actorEmail) : false}
        onEdit={(rec) => {
          setCompForm({ ...rec });
          setCompModalOpen(true);
        }}
      />

      {/* 教師社群明細開窗 */}
      <CommunityDetailModal
        open={detailComm !== null}
        onClose={() => setDetailComm(null)}
        record={detailComm}
        canEdit={detailComm ? canModifyRecord(role, detailComm.created_by, actorEmail) : false}
        onEdit={(rec) => {
          setCommForm({ ...rec });
          setCommModalOpen(true);
        }}
      />
    </div>
  );
};
