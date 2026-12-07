import React, { useMemo, useState } from 'react';
import {
  Building2,
  Download,
  Edit3,
  Mail,
  Phone,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { useData } from '../../context/DataContext';
import { StaffMember } from '../../types/models';
import { generateId } from '../../utils/formatters';
import { CellAlign, exportToXlsx, parseXlsxRows, toSafeStr } from '../../utils/excel';
import { Modal } from '../common/Modal';
import { ColumnDef, ViewControls, useViewPreferences } from '../common/ViewControls';
import { ExcelImportButton } from '../common/ExcelImportButton';
import { canCreateData, canModifyRecord } from '../../utils/permissions';

const STAFF_COLUMNS: ColumnDef[] = [
  { key: 'person_name', label: '姓名', required: true },
  { key: 'department', label: '所屬單位', defaultVisible: true },
  { key: 'job_title', label: '職稱', defaultVisible: true },
  { key: 'phone', label: '電話', defaultVisible: true },
  { key: 'email', label: '聯絡信箱', defaultVisible: true },
  { key: 'person_id', label: '人員編號', defaultVisible: false },
];

export const StaffView: React.FC = () => {
  const { db, upsertStaff, deleteStaff, showToast, mode, currentProfile, currentUser } = useData();
  const role = mode === 'demo' ? 'level3' : currentProfile?.role;
  const actorEmail = currentProfile?.email || currentUser?.email || '';
  const canCreate = canCreateData(role);

  const [keyword, setKeyword] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState<StaffMember | null>(null);

  const {
    viewMode,
    setViewMode,
    visibleCols,
    toggleColumn,
    selectAllColumns,
    resetDefaultColumns,
    isColVisible,
  } = useViewPreferences('staff_v2', STAFF_COLUMNS);

  const filtered = useMemo(() => {
    const kw = keyword.trim().toLowerCase();
    return db.staff.filter((s) => {
      if (!kw) return true;
      const text = `${s.person_name} ${s.job_title} ${s.department} ${s.phone || ''} ${s.email || ''} ${s.person_id}`.toLowerCase();
      return text.includes(kw);
    });
  }, [db.staff, keyword]);

  const openCreate = () => {
    setForm({
      person_id: generateId('PS'),
      person_name: '',
      job_title: '',
      department: '',
      phone: '',
      email: '',
    });
    setModalOpen(true);
  };

  const openEdit = (item: StaffMember) => {
    setForm({
      ...item,
      phone: item.phone || '',
      email: item.email || '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;
    if (!form.person_name.trim()) {
      showToast('請填寫人員姓名', 'error');
      return;
    }
    await upsertStaff({
      ...form,
      person_name: form.person_name.trim(),
      department: form.department.trim(),
      job_title: form.job_title.trim(),
      phone: (form.phone || '').trim(),
      email: (form.email || '').trim(),
    });
    setModalOpen(false);
  };

  const handleExport = async () => {
    const headers = ['姓名', '所屬單位', '職稱', '電話', '聯絡信箱'];
    const aligns: CellAlign[] = ['left', 'left', 'left', 'center', 'left'];
    const rows = filtered.map((s) => [
      s.person_name,
      s.department,
      s.job_title,
      s.phone || '',
      s.email || '',
    ]);
    await exportToXlsx('人員基本資料名冊', '人員名冊', headers, rows, aligns);
  };

  const handleImportExcel = async (file: File) => {
    const rows = await parseXlsxRows(file, ['姓名']);
    let successCount = 0;
    let skipCount = 0;

    for (const row of rows) {
      const name = toSafeStr(row['姓名']);
      if (!name) {
        skipCount++;
        continue;
      }
      const dept = toSafeStr(row['所屬單位']);
      const rawId = toSafeStr(row['人員編號']);
      const existing =
        (rawId ? db.staff.find((s) => s.person_id === rawId) : undefined) ||
        db.staff.find((s) => s.person_name === name && (!dept || s.department === dept));
      if (existing && !canModifyRecord(role, existing.created_by, actorEmail)) {
        skipCount++;
        continue;
      }
      await upsertStaff({
        person_id: existing?.person_id || rawId || generateId('PS'),
        person_name: name,
        department: dept,
        job_title: toSafeStr(row['職稱']),
        phone: toSafeStr(row['電話']),
        email: toSafeStr(row['聯絡信箱']),
      });
      successCount++;
    }

    showToast(
      skipCount > 0
        ? `已匯入 ${successCount} 筆人員資料（略過 ${skipCount} 筆）`
        : `已成功匯入 ${successCount} 筆人員資料`
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-stone-800">人員名冊管理</h1>
          <p className="text-sm text-stone-500 mt-0.5">
            總計 {db.staff.length} 位人員（可供會議參與人員與教師社群主持人直接點選帶入）
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <ViewControls
            viewMode={viewMode}
            onViewModeChange={setViewMode}
            columns={STAFF_COLUMNS}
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
            className="inline-flex items-center gap-2 px-4 py-2 rounded-2xl bg-white border border-linen-300 hover:bg-linen-100 text-stone-700 text-xs sm:text-sm font-semibold"
          >
            <Download className="w-4 h-4" />
            匯出 Excel
          </button>
          {canCreate && (
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-2xl bg-rosewood-500 hover:bg-rosewood-600 text-white text-xs sm:text-sm font-semibold shadow-sm"
            >
              <Plus className="w-4 h-4" />
              新增人員
            </button>
          )}
        </div>
      </div>

      {/* 搜尋欄 */}
      <div className="bg-white rounded-3xl p-4 border border-linen-300 shadow-card">
        <div className="relative max-w-xl">
          <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            placeholder="搜尋姓名、職稱、所屬單位、電話或聯絡信箱..."
            className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-linen-50 border border-linen-300 text-sm outline-none focus:border-rosewood-500 focus:bg-white"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white rounded-3xl p-12 border border-dashed border-linen-300 text-center text-stone-400">
          查無符合條件的人員資料
        </div>
      ) : viewMode === 'list' ? (
        /* 清單（Table）檢視 */
        <div className="bg-white rounded-3xl border border-linen-300 shadow-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-linen-50 border-b border-linen-200 text-xs font-bold text-stone-600">
                  {isColVisible('person_id') && <th className="py-3.5 px-4 whitespace-nowrap">人員編號</th>}
                  {isColVisible('person_name') && <th className="py-3.5 px-4 whitespace-nowrap">姓名</th>}
                  {isColVisible('department') && <th className="py-3.5 px-4">所屬單位</th>}
                  {isColVisible('job_title') && <th className="py-3.5 px-4">職稱</th>}
                  {isColVisible('phone') && <th className="py-3.5 px-4 whitespace-nowrap">電話</th>}
                  {isColVisible('email') && <th className="py-3.5 px-4 whitespace-nowrap">聯絡信箱</th>}
                  <th className="py-3.5 px-4 text-right whitespace-nowrap">操作</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-linen-200 text-sm">
                {filtered.map((s) => (
                  <tr key={s.person_id} className="hover:bg-linen-50/70 transition-colors">
                    {isColVisible('person_id') && (
                      <td className="py-3.5 px-4 text-xs font-mono text-stone-500">{s.person_id}</td>
                    )}
                    {isColVisible('person_name') && (
                      <td className="py-3.5 px-4 font-bold text-stone-800 whitespace-nowrap">
                        {s.person_name}
                      </td>
                    )}
                    {isColVisible('department') && (
                      <td className="py-3.5 px-4 text-stone-600">{s.department || '—'}</td>
                    )}
                    {isColVisible('job_title') && (
                      <td className="py-3.5 px-4 text-stone-600">{s.job_title || '—'}</td>
                    )}
                    {isColVisible('phone') && (
                      <td className="py-3.5 px-4 text-stone-600 whitespace-nowrap">
                        {s.phone || '—'}
                      </td>
                    )}
                    {isColVisible('email') && (
                      <td className="py-3.5 px-4 text-stone-600 whitespace-nowrap font-mono text-xs">
                        {s.email || '—'}
                      </td>
                    )}
                    <td className="py-3.5 px-4 whitespace-nowrap text-right">
                      {canModifyRecord(role, s.created_by, actorEmail) ? (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEdit(s)}
                            className="p-1.5 rounded-xl text-stone-500 hover:bg-linen-200 hover:text-stone-800"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (window.confirm(`確定要刪除人員「${s.person_name}」嗎？`)) {
                                void deleteStaff(s.person_id);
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
        /* 卡片檢視 */
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((s) => (
            <div
              key={s.person_id}
              className="bg-white rounded-3xl p-5 border border-linen-300 shadow-card flex flex-col justify-between gap-4"
            >
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-rosewood-50 text-rosewood-700 flex items-center justify-center text-lg font-bold shrink-0">
                    {s.person_name.slice(0, 1)}
                  </div>
                  <div className="min-w-0">
                    {isColVisible('person_name') && (
                      <h3 className="text-base font-bold text-stone-800 truncate">{s.person_name}</h3>
                    )}
                    {isColVisible('job_title') && (
                      <p className="text-xs font-medium text-stone-500 mt-0.5 truncate">
                        {s.job_title || '未填寫職稱'}
                      </p>
                    )}
                    {isColVisible('person_id') && (
                      <p className="text-[11px] font-mono text-stone-400 mt-0.5">{s.person_id}</p>
                    )}
                  </div>
                </div>

                {(isColVisible('phone') || isColVisible('email')) && (
                  <div className="space-y-1.5 text-xs text-stone-600 bg-linen-50 rounded-2xl p-3">
                    {isColVisible('phone') && (
                      <div className="flex items-center gap-2">
                        <Phone className="w-3.5 h-3.5 text-sage-600 shrink-0" />
                        <span>{s.phone || '未填寫電話'}</span>
                      </div>
                    )}
                    {isColVisible('email') && (
                      <div className="flex items-center gap-2 min-w-0">
                        <Mail className="w-3.5 h-3.5 text-rosewood-500 shrink-0" />
                        <span className="truncate font-mono">{s.email || '未填寫聯絡信箱'}</span>
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-linen-200">
                {isColVisible('department') ? (
                  <span className="inline-flex items-center gap-1.5 text-xs text-stone-600">
                    <Building2 className="w-3.5 h-3.5 text-stone-400 shrink-0" />
                    {s.department || '未填寫所屬單位'}
                  </span>
                ) : (
                  <span />
                )}

                {canModifyRecord(role, s.created_by, actorEmail) && (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEdit(s)}
                      className="p-2 rounded-xl text-stone-500 hover:bg-linen-100 hover:text-stone-800"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (window.confirm(`確定要刪除人員「${s.person_name}」嗎？`)) {
                          void deleteStaff(s.person_id);
                        }
                      }}
                      className="p-2 rounded-xl text-rosewood-500 hover:bg-rosewood-50"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* 人員表單視窗 */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={form?.person_name ? `編輯人員：${form.person_name}` : '新增人員資料'}
        maxWidthClass="max-w-lg"
        footer={
          <>
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2.5 rounded-2xl text-sm font-medium text-stone-600 hover:bg-linen-200"
            >
              取消
            </button>
            <button
              type="submit"
              form="staff-form"
              className="px-6 py-2.5 rounded-2xl bg-rosewood-500 hover:bg-rosewood-600 text-white text-sm font-semibold"
            >
              儲存人員資料
            </button>
          </>
        }
      >
        {form && (
          <form id="staff-form" onSubmit={handleSave} className="space-y-4">
            <div>
              <label className="block text-sm font-semibold text-stone-700 mb-1.5">
                姓名 <span className="text-rosewood-500">*</span>
              </label>
              <input
                type="text"
                value={form.person_name}
                onChange={(e) => setForm({ ...form, person_name: e.target.value })}
                placeholder="例如：林雅婷"
                className="w-full px-4 py-3 rounded-2xl border border-linen-300 text-sm outline-none focus:border-rosewood-500"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-stone-700 mb-1.5">所屬單位</label>
              <input
                type="text"
                value={form.department}
                onChange={(e) => setForm({ ...form, department: e.target.value })}
                placeholder="例如：大學社會責任推動中心"
                className="w-full px-4 py-3 rounded-2xl border border-linen-300 text-sm outline-none focus:border-rosewood-500"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-stone-700 mb-1.5">職稱</label>
              <input
                type="text"
                value={form.job_title}
                onChange={(e) => setForm({ ...form, job_title: e.target.value })}
                placeholder="例如：專案經理、專任助理"
                className="w-full px-4 py-3 rounded-2xl border border-linen-300 text-sm outline-none focus:border-rosewood-500"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-semibold text-stone-700 mb-1.5">電話</label>
                <input
                  type="tel"
                  value={form.phone || ''}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                  placeholder="例如：04-22840000 #123"
                  className="w-full px-4 py-3 rounded-2xl border border-linen-300 text-sm outline-none focus:border-rosewood-500"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-stone-700 mb-1.5">
                  聯絡信箱
                </label>
                <input
                  type="email"
                  value={form.email || ''}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  placeholder="例如：name@example.edu.tw"
                  className="w-full px-4 py-3 rounded-2xl border border-linen-300 text-sm outline-none focus:border-rosewood-500"
                />
              </div>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
};
