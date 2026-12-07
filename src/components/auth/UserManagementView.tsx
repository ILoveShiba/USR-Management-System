import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Edit3,
  Plus,
  Search,
  Shield,
  ShieldAlert,
  Trash2,
  UserCheck,
  UserX,
} from 'lucide-react';
import { useData } from '../../context/DataContext';
import { AuthorizedUser, UserRole } from '../../types/models';
import { Modal } from '../common/Modal';
import { ColumnDef, ViewControls, useViewPreferences } from '../common/ViewControls';
import { getRoleLabel, isLevel3Admin, normalizeRole } from '../../utils/permissions';

const USER_COLUMNS: ColumnDef[] = [
  { key: 'email', label: 'Google 帳號 Email', required: true },
  { key: 'display_name', label: '使用者姓名', defaultVisible: true },
  { key: 'role', label: '系統角色', defaultVisible: true },
  { key: 'is_active', label: '啟用狀態', defaultVisible: true },
  { key: 'added_by', label: '授權人 / 日期', defaultVisible: false },
];

export const UserManagementView: React.FC = () => {
  const {
    db,
    mode,
    currentProfile,
    upsertAuthorizedUser,
    deleteAuthorizedUser,
    showToast,
  } = useData();

  const [keyword, setKeyword] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingEmail, setEditingEmail] = useState<string | null>(null);
  const [form, setForm] = useState<AuthorizedUser>({
    email: '',
    display_name: '',
    role: 'level2',
    is_active: true,
    added_at: new Date().toISOString().slice(0, 10),
    added_by: currentProfile?.email || 'admin',
  });

  const {
    viewMode,
    setViewMode,
    visibleCols,
    toggleColumn,
    selectAllColumns,
    resetDefaultColumns,
    isColVisible,
  } = useViewPreferences('authorized_users', USER_COLUMNS);

  const isAdmin = isLevel3Admin(currentProfile?.role);

  const filtered = useMemo(() => {
    const kw = keyword.trim().toLowerCase();
    return db.authorized_users.filter((u) =>
      `${u.email} ${u.display_name} ${u.role}`.toLowerCase().includes(kw)
    );
  }, [db.authorized_users, keyword]);

  const openCreate = () => {
    setEditingEmail(null);
    setForm({
      email: '',
      display_name: '',
      role: 'level2',
      is_active: true,
      added_at: new Date().toISOString().slice(0, 10),
      added_by: currentProfile?.email || 'admin',
    });
    setModalOpen(true);
  };

  const openEdit = (item: AuthorizedUser) => {
    setEditingEmail(item.email);
    setForm({ ...item, role: normalizeRole(item.role) });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = form.email.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      showToast('請輸入正確的 Google 帳號 Email', 'error');
      return;
    }
    if (!form.display_name.trim()) {
      showToast('請輸入使用者姓名或稱呼', 'error');
      return;
    }
    await upsertAuthorizedUser({
      ...form,
      email: cleanEmail,
      display_name: form.display_name.trim(),
      added_by: form.added_by || currentProfile?.email || 'admin',
    });
    setModalOpen(false);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-stone-800">Google 帳號與權限管理</h1>
          <p className="text-sm text-stone-500 mt-0.5">
            控管可登入系統之 Google 帳號白名單，支援「LEVEL 3：管理者」、「LEVEL 2：維護者」與「LEVEL 1：閱覽者」
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <ViewControls
            viewMode={viewMode}
            onViewModeChange={setViewMode}
            columns={USER_COLUMNS}
            visibleCols={visibleCols}
            onToggleCol={toggleColumn}
            onSelectAllCols={selectAllColumns}
            onResetCols={resetDefaultColumns}
          />
          {isAdmin && (
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-2xl bg-rosewood-500 hover:bg-rosewood-600 text-white text-xs sm:text-sm font-semibold shadow-sm"
            >
              <Plus className="w-4 h-4" />
              新增授權帳號
            </button>
          )}
        </div>
      </div>

      {/* 目前登入者提示 */}
      <div className="bg-white rounded-3xl p-4 border border-linen-300 shadow-card flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-sage-50 text-sage-600 flex items-center justify-center shrink-0">
            <Shield className="w-5 h-5" />
          </div>
          <div className="text-sm">
            <div className="font-bold text-stone-800">
              目前登入帳號：{currentProfile?.display_name}（{currentProfile?.email}）
            </div>
            <div className="text-xs text-stone-500 mt-0.5">
              {mode === 'demo'
                ? '本機示範模式中不需 Google 驗證；連線 Firebase 後即自動啟用 Google 帳號閘門驗證。'
                : isAdmin
                  ? '您具備管理員權限，可新增、停用或調整其他維護者的帳號角色。'
                  : '您目前為一般維護者（Editor），僅管理員可修改授權名單。'}
            </div>
          </div>
        </div>
        <span
          className={`px-3 py-1 rounded-full text-xs font-bold self-start sm:self-auto ${
            isAdmin ? 'bg-rosewood-50 text-rosewood-700' : 'bg-sage-50 text-sage-700'
          }`}
        >
          {getRoleLabel(currentProfile?.role)}
        </span>
      </div>

      {/* 搜尋欄 */}
      <div className="relative max-w-md">
        <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={keyword}
          onChange={(e) => setKeyword(e.target.value)}
          placeholder="搜尋 Google Email 或姓名..."
          className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-white border border-linen-300 text-sm outline-none focus:border-rosewood-500"
        />
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white rounded-3xl p-12 border border-dashed border-linen-300 text-center space-y-2">
          <p className="text-stone-500 text-sm">尚未建立任何 Google 授權帳號紀錄</p>
          {isAdmin && (
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl bg-rosewood-500 text-white text-xs font-semibold"
            >
              <Plus className="w-4 h-4" />
              立即新增第一位協作者
            </button>
          )}
        </div>
      ) : viewMode === 'list' ? (
        <div className="bg-white rounded-3xl border border-linen-300 shadow-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-linen-50 border-b border-linen-200 text-xs font-bold text-stone-600">
                  {isColVisible('email') && <th className="py-3.5 px-4">Google 帳號 Email</th>}
                  {isColVisible('display_name') && <th className="py-3.5 px-4">使用者姓名</th>}
                  {isColVisible('role') && <th className="py-3.5 px-4">系統角色</th>}
                  {isColVisible('is_active') && <th className="py-3.5 px-4">帳號狀態</th>}
                  {isColVisible('added_by') && <th className="py-3.5 px-4">授權紀錄</th>}
                  {isAdmin && <th className="py-3.5 px-4 text-right">操作</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-linen-200 text-sm">
                {filtered.map((u) => {
                  const isSelf = u.email.toLowerCase() === currentProfile?.email?.toLowerCase();
                  return (
                    <tr key={u.email} className="hover:bg-linen-50/70">
                      {isColVisible('email') && (
                        <td className="py-3.5 px-4 font-mono text-xs text-stone-800">
                          {u.email}
                          {isSelf && (
                            <span className="ml-2 px-2 py-0.5 rounded bg-linen-200 text-[10px] font-sans font-bold text-stone-600">
                              目前登入
                            </span>
                          )}
                        </td>
                      )}
                      {isColVisible('display_name') && (
                        <td className="py-3.5 px-4 font-bold text-stone-800">{u.display_name}</td>
                      )}
                      {isColVisible('role') && (
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span
                            className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                              normalizeRole(u.role) === 'level3'
                                ? 'bg-rosewood-50 text-rosewood-700'
                                : normalizeRole(u.role) === 'level2'
                                  ? 'bg-plum-50 text-plum-600'
                                  : 'bg-linen-200 text-stone-700'
                            }`}
                          >
                            {getRoleLabel(u.role)}
                          </span>
                        </td>
                      )}
                      {isColVisible('is_active') && (
                        <td className="py-3.5 px-4">
                          <button
                            type="button"
                            disabled={!isAdmin || isSelf}
                            onClick={() =>
                              void upsertAuthorizedUser({ ...u, is_active: !u.is_active })
                            }
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold ${
                              u.is_active
                                ? 'bg-sage-50 text-sage-700'
                                : 'bg-linen-200 text-stone-500'
                            } disabled:opacity-70`}
                          >
                            {u.is_active ? (
                              <UserCheck className="w-3.5 h-3.5" />
                            ) : (
                              <UserX className="w-3.5 h-3.5" />
                            )}
                            {u.is_active ? '已啟用' : '已停用'}
                          </button>
                        </td>
                      )}
                      {isColVisible('added_by') && (
                        <td className="py-3.5 px-4 text-xs text-stone-500">
                          {u.added_at} ・ {u.added_by}
                        </td>
                      )}
                      {isAdmin && (
                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEdit(u)}
                              className="p-1.5 rounded-xl text-stone-500 hover:bg-linen-200"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            {!isSelf && (
                              <button
                                type="button"
                                onClick={() => {
                                  if (window.confirm(`確定要移除授權帳號「${u.email}」嗎？`)) {
                                    void deleteAuthorizedUser(u.email);
                                  }
                                }}
                                className="p-1.5 rounded-xl text-rosewood-500 hover:bg-rosewood-50"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((u) => {
            const isSelf = u.email.toLowerCase() === currentProfile?.email?.toLowerCase();
            return (
              <div
                key={u.email}
                className="bg-white rounded-3xl p-5 border border-linen-300 shadow-card space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    {isColVisible('display_name') && (
                      <h3 className="text-base font-bold text-stone-800">{u.display_name}</h3>
                    )}
                    {isColVisible('email') && (
                      <p className="text-xs font-mono text-stone-500 mt-0.5 break-all">{u.email}</p>
                    )}
                  </div>
                  {isColVisible('role') && (
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-xs font-semibold shrink-0 ${
                        normalizeRole(u.role) === 'level3'
                          ? 'bg-rosewood-50 text-rosewood-700'
                          : normalizeRole(u.role) === 'level2'
                            ? 'bg-plum-50 text-plum-600'
                            : 'bg-linen-200 text-stone-700'
                      }`}
                    >
                      {getRoleLabel(u.role)}
                    </span>
                  )}
                </div>

                {isColVisible('added_by') && (
                  <p className="text-xs text-stone-400">
                    授權於 {u.added_at}（{u.added_by}）
                  </p>
                )}

                <div className="pt-3 border-t border-linen-200 flex items-center justify-between">
                  {isColVisible('is_active') ? (
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold ${
                        u.is_active ? 'bg-sage-50 text-sage-700' : 'bg-linen-200 text-stone-500'
                      }`}
                    >
                      {u.is_active ? (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      ) : (
                        <ShieldAlert className="w-3.5 h-3.5" />
                      )}
                      {u.is_active ? '已啟用' : '已停用'}
                    </span>
                  ) : (
                    <span />
                  )}

                  {isAdmin && (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEdit(u)}
                        className="p-1.5 rounded-xl text-stone-500 hover:bg-linen-100"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      {!isSelf && (
                        <button
                          type="button"
                          onClick={() => {
                            if (window.confirm(`確定要移除授權帳號「${u.email}」嗎？`)) {
                              void deleteAuthorizedUser(u.email);
                            }
                          }}
                          className="p-1.5 rounded-xl text-rosewood-500 hover:bg-rosewood-50"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 新增 / 編輯授權帳號 Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingEmail ? '編輯 Google 授權帳號' : '新增 Google 授權帳號'}
        subtitle="僅列於授權名單且狀態為啟用的 Google 帳號可登入並維護資料"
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
              form="auth-user-form"
              className="px-6 py-2.5 rounded-2xl bg-rosewood-500 hover:bg-rosewood-600 text-white text-sm font-semibold"
            >
              儲存帳號權限
            </button>
          </>
        }
      >
        <form id="auth-user-form" onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="block text-sm font-semibold text-stone-700 mb-1.5">
              Google 帳號 Email <span className="text-rosewood-500">*</span>
            </label>
            <input
              type="email"
              value={form.email}
              disabled={editingEmail !== null}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="例如：example@gmail.com"
              className="w-full px-4 py-3 rounded-2xl border border-linen-300 text-sm outline-none focus:border-rosewood-500 disabled:bg-linen-100 disabled:text-stone-500"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-stone-700 mb-1.5">
              使用者姓名 <span className="text-rosewood-500">*</span>
            </label>
            <input
              type="text"
              value={form.display_name}
              onChange={(e) => setForm({ ...form, display_name: e.target.value })}
              placeholder="例如：王小明"
              className="w-full px-4 py-3 rounded-2xl border border-linen-300 text-sm outline-none focus:border-rosewood-500"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-stone-700 mb-1.5">權限角色</label>
            <select
              value={normalizeRole(form.role)}
              onChange={(e) => setForm({ ...form, role: e.target.value as UserRole })}
              className="w-full px-4 py-3 rounded-2xl border border-linen-300 text-sm outline-none focus:border-rosewood-500 bg-white"
            >
              <option value="level3">LEVEL 3：管理者 — 具全部作業增刪改查與帳號管理權限</option>
              <option value="level2">LEVEL 2：維護者 — 可新增並僅能編刪自己建立之業務資料</option>
              <option value="level1">LEVEL 1：閱覽者 — 僅供查詢與匯出，不具增刪改權限</option>
            </select>
          </div>

          <div className="flex items-center justify-between p-4 rounded-2xl bg-linen-50 border border-linen-200">
            <div>
              <div className="text-sm font-semibold text-stone-800">帳號啟用狀態</div>
              <div className="text-xs text-stone-500">停用後該 Google 帳號將無法再登入系統</div>
            </div>
            <button
              type="button"
              onClick={() => setForm({ ...form, is_active: !form.is_active })}
              className={`w-14 h-8 rounded-full p-1 transition-colors ${
                form.is_active ? 'bg-sage-500' : 'bg-stone-300'
              }`}
            >
              <div
                className={`w-6 h-6 rounded-full bg-white shadow transition-transform ${
                  form.is_active ? 'translate-x-6' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
