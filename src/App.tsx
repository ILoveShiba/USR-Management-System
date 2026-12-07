import React, { useState } from 'react';
import {
  Award,
  BookOpenCheck,
  CalendarDays,
  Cloud,
  CloudOff,
  LayoutDashboard,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Settings,
  ShieldCheck,
  Target,
  Users,
  X,
  CheckCircle2,
  AlertCircle,
  Info,
} from 'lucide-react';
import { DataProvider, useData } from './context/DataContext';
import { ActiveTab, MeetingRecord } from './types/models';
import { DashboardView } from './components/dashboard/DashboardView';
import { MeetingsView } from './components/meetings/MeetingsView';
import { MeetingFormModal } from './components/meetings/MeetingFormModal';
import { KpiManagementView } from './components/kpi/KpiManagementView';
import { StaffView } from './components/staff/StaffView';
import { SpecialRecordsView } from './components/records/SpecialRecordsView';
import { FirebaseSettingsModal } from './components/settings/FirebaseSettingsModal';
import { LoginGate } from './components/auth/LoginGate';
import { UserManagementView } from './components/auth/UserManagementView';
import { Modal } from './components/common/Modal';
import { canCreateData, getRoleShortLabel, isLevel3Admin } from './utils/permissions';

const NAV_ITEMS: {
  id: ActiveTab;
  label: string;
  desc: string;
  icon: React.FC<{ className?: string }>;
}[] = [
  { id: 'dashboard', label: '總覽儀表板', desc: '年度統計與進度', icon: LayoutDashboard },
  { id: 'meetings', label: '會議紀錄管理', desc: '開窗登錄與人數統計', icon: CalendarDays },
  { id: 'kpi', label: 'KPI 與會議性質', desc: '目標設定與關聯', icon: Target },
  { id: 'staff', label: '人員名冊管理', desc: '單位、職稱、電話與信箱', icon: Users },
  { id: 'records', label: '獲獎與教師社群', desc: 'USR、競賽與社群清冊', icon: Award },
  { id: 'users', label: '帳號與權限', desc: 'Google 登入白名單', icon: ShieldCheck },
];

const AppShell: React.FC = () => {
  const {
    mode,
    firebaseProjectId,
    authStatus,
    currentUser,
    currentProfile,
    logoutGoogle,
    selectedYear,
    setSelectedYear,
    availableYears,
    addCustomYear,
    toast,
    loading,
  } = useData();

  const [activeTab, setActiveTab] = useState<ActiveTab>('dashboard');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.innerWidth <= Math.floor(window.screen.availWidth * 0.5) || window.innerWidth <= 960;
  });
  const [manualCollapsed, setManualCollapsed] = useState<boolean | null>(null);
  const [meetingModalOpen, setMeetingModalOpen] = useState(false);
  const [editingMeeting, setEditingMeeting] = useState<MeetingRecord | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [addYearOpen, setAddYearOpen] = useState(false);
  const [newYearInput, setNewYearInput] = useState(String(Math.max(...availableYears, 2026) + 1));

  // 視窗橫向縮小至螢幕一半以下時自動收攏側邊欄
  React.useEffect(() => {
    const checkWidth = () => {
      const halfScreenWidth = Math.floor((window.screen?.availWidth || 1920) * 0.5);
      const isCompact = window.innerWidth <= halfScreenWidth || window.innerWidth <= 960;
      if (isCompact) {
        setSidebarCollapsed(true);
      } else if (manualCollapsed === null) {
        setSidebarCollapsed(false);
      } else {
        setSidebarCollapsed(manualCollapsed);
      }
    };
    checkWidth();
    window.addEventListener('resize', checkWidth);
    return () => window.removeEventListener('resize', checkWidth);
  }, [manualCollapsed]);

  const handleToggleSidebar = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      setManualCollapsed(next);
      return next;
    });
  };

  const isAdmin = mode === 'demo' || isLevel3Admin(currentProfile?.role);
  const canCreate = mode === 'demo' || canCreateData(currentProfile?.role);
  const showYearSwitcher = activeTab === 'meetings' || activeTab === 'kpi';

  const visibleNavItems = NAV_ITEMS.filter((item) => {
    if (item.id === 'users' && !isAdmin) return false;
    return true;
  });

  React.useEffect(() => {
    if (activeTab === 'users' && !isAdmin) {
      setActiveTab('dashboard');
    }
  }, [activeTab, isAdmin]);

  const openCreateMeeting = () => {
    setEditingMeeting(null);
    setMeetingModalOpen(true);
  };

  const openEditMeeting = (meeting: MeetingRecord) => {
    setEditingMeeting(meeting);
    setMeetingModalOpen(true);
  };

  const handleConfirmAddYear = (e: React.FormEvent) => {
    e.preventDefault();
    const y = parseInt(newYearInput, 10);
    if (!Number.isNaN(y) && y >= 2020 && y <= 2050) {
      addCustomYear(y);
      setAddYearOpen(false);
    }
  };

  const renderSidebarContent = (collapsed = false) => (
    <div className="flex flex-col h-full">
      {/* 品牌標誌與收合按鈕 */}
      <div
        className={`py-5 flex items-center ${
          collapsed ? 'px-3 justify-center flex-col gap-3' : 'px-5 justify-between gap-2'
        }`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-rosewood-500 to-rosewood-600 text-white flex items-center justify-center shadow-sm shrink-0">
            <BookOpenCheck className="w-5 h-5" />
          </div>
          {!collapsed && (
            <div className="min-w-0">
              <div className="text-base font-bold text-stone-800 leading-tight truncate">
                USR 管理系統
              </div>
              <div className="text-xs text-stone-500 mt-0.5 truncate">計畫績效與會議紀錄</div>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={handleToggleSidebar}
          title={collapsed ? '展開側邊欄' : '收攏側邊欄'}
          aria-label={collapsed ? '展開側邊欄' : '收攏側邊欄'}
          className="hidden md:flex p-2 rounded-xl text-stone-500 hover:text-stone-800 hover:bg-linen-200/70 transition-colors shrink-0"
        >
          {collapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
        </button>
      </div>

      {/* 導覽選單 */}
      <nav className={`flex-1 space-y-1.5 overflow-y-auto ${collapsed ? 'px-2.5' : 'px-3.5'}`}>
        {visibleNavItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              title={collapsed ? `${item.label}：${item.desc}` : undefined}
              onClick={() => {
                setActiveTab(item.id);
                setMobileNavOpen(false);
              }}
              className={`w-full flex items-center rounded-2xl transition-all ${
                collapsed ? 'justify-center p-3' : 'gap-3.5 px-4 py-3 text-left'
              } ${
                active
                  ? 'bg-rosewood-500 text-white shadow-sm'
                  : 'text-stone-700 hover:bg-linen-200/70'
              }`}
            >
              <Icon className={`w-5 h-5 shrink-0 ${active ? 'text-white' : 'text-stone-500'}`} />
              {!collapsed && (
                <div className="min-w-0">
                  <div className="text-sm font-bold leading-tight truncate">{item.label}</div>
                  <div
                    className={`text-[11px] mt-0.5 truncate ${
                      active ? 'text-rosewood-100' : 'text-stone-400'
                    }`}
                  >
                    {item.desc}
                  </div>
                </div>
              )}
            </button>
          );
        })}
      </nav>

      {/* 底部登入帳號與 Firebase 狀態卡 */}
      <div className={`${collapsed ? 'p-2.5' : 'p-3.5'} border-t border-linen-200 space-y-2`}>
        {mode === 'firebase' && currentUser && (
          <div
            className={`rounded-2xl bg-linen-50 border border-linen-200 flex items-center ${
              collapsed ? 'justify-center p-2 flex-col gap-1.5' : 'p-2.5 gap-2.5'
            }`}
          >
            {currentUser.photoURL ? (
              <img
                src={currentUser.photoURL}
                alt={currentProfile?.display_name || ''}
                className="w-8 h-8 rounded-full border border-linen-300 shrink-0"
              />
            ) : (
              <div className="w-8 h-8 rounded-full bg-rosewood-100 text-rosewood-700 flex items-center justify-center text-xs font-bold shrink-0">
                {(currentProfile?.display_name || 'U').slice(0, 1)}
              </div>
            )}
            {!collapsed && (
              <div className="flex-1 min-w-0">
                <div className="text-xs font-bold text-stone-800 truncate flex items-center gap-1.5">
                  <span className="truncate">{currentProfile?.display_name}</span>
                  <span className="px-1.5 py-0.5 rounded bg-rosewood-50 text-rosewood-700 text-[10px] shrink-0">
                    {getRoleShortLabel(currentProfile?.role)}
                  </span>
                </div>
                <div className="text-[11px] text-stone-500 truncate">{currentUser.email}</div>
              </div>
            )}
            <button
              type="button"
              onClick={() => void logoutGoogle()}
              title="登出 Google 帳號"
              aria-label="登出 Google 帳號"
              className="p-1.5 rounded-xl text-stone-500 hover:text-rosewood-600 hover:bg-rosewood-50 transition-colors shrink-0"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        )}

        {isAdmin && (
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            title={
              collapsed
                ? mode === 'firebase'
                  ? `Firebase 雲端同步中 (${firebaseProjectId})`
                  : '本機示範模式（點此設定 Firebase 連線）'
                : undefined
            }
            className={`w-full rounded-2xl border transition-all flex items-center ${
              collapsed ? 'justify-center p-2.5' : 'p-3 gap-3 text-left'
            } ${
              mode === 'firebase'
                ? 'bg-sage-50 border-sage-200 hover:bg-sage-100/70'
                : 'bg-honey-50 border-honey-100 hover:bg-honey-100/60'
            }`}
          >
            <div
              className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                mode === 'firebase' ? 'bg-sage-500 text-white' : 'bg-honey-500 text-white'
              }`}
            >
              {mode === 'firebase' ? <Cloud className="w-4 h-4" /> : <CloudOff className="w-4 h-4" />}
            </div>
            {!collapsed && (
              <>
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-bold text-stone-800 truncate">
                    {mode === 'firebase' ? 'Firebase 雲端同步中' : '本機示範模式'}
                  </div>
                  <div className="text-[11px] text-stone-500 truncate mt-0.5">
                    {mode === 'firebase' ? firebaseProjectId : '點此設定 Firebase 連線'}
                  </div>
                </div>
                <Settings className="w-4 h-4 text-stone-400 shrink-0" />
              </>
            )}
          </button>
        )}
      </div>
    </div>
  );

  // Firebase 已連線但尚未通過 Google 帳號登入與白名單驗證時，顯示純淨登入閘門（不露出 Firebase 設定）
  if (mode === 'firebase' && authStatus !== 'authorized') {
    return (
      <>
        <LoginGate />
        {toast && (
          <div className="fixed bottom-6 right-6 z-[80] max-w-sm">
            <div
              className={`flex items-center gap-2.5 px-4 py-3 rounded-2xl shadow-modal border text-sm font-semibold ${
                toast.type === 'error'
                  ? 'bg-rosewood-600 text-white border-rosewood-700'
                  : toast.type === 'info'
                    ? 'bg-stone-800 text-white border-stone-700'
                    : 'bg-sage-600 text-white border-sage-700'
              }`}
            >
              <span>{toast.text}</span>
            </div>
          </div>
        )}
      </>
    );
  }

  return (
    <div className="min-h-screen flex bg-linen-100 text-stone-800">
      {/* 桌機與平板左側邊欄（支援手動與半寬自動收攏） */}
      <aside
        className={`hidden md:block shrink-0 bg-white border-r border-linen-300 sticky top-0 h-screen transition-all duration-300 ${
          sidebarCollapsed ? 'w-20' : 'w-72'
        }`}
      >
        {renderSidebarContent(sidebarCollapsed)}
      </aside>

      {/* 手機抽屜選單 */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-50 md:hidden bg-stone-900/40 backdrop-blur-[1px]"
          onClick={() => setMobileNavOpen(false)}
        >
          <div
            className="w-72 h-full bg-white shadow-modal relative"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setMobileNavOpen(false)}
              className="absolute right-3 top-4 p-2 rounded-xl text-stone-400 hover:bg-linen-100"
            >
              <X className="w-5 h-5" />
            </button>
            {renderSidebarContent(false)}
          </div>
        </div>
      )}

      {/* 右側主畫面 */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* 頂部工具列：年度切換器 */}
        <header className="sticky top-0 z-30 bg-linen-100/90 backdrop-blur-md border-b border-linen-300/80 px-4 sm:px-8 py-3.5">
          <div className="max-w-6xl mx-auto flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileNavOpen(true)}
                aria-label="開啟主選單"
                className="md:hidden p-2 rounded-xl bg-white border border-linen-300 text-stone-700"
              >
                <Menu className="w-5 h-5" />
              </button>

              {showYearSwitcher ? (
                <div className="flex items-center gap-2 bg-white px-2.5 py-1.5 rounded-2xl border border-linen-300 shadow-sm">
                  <span className="text-xs font-semibold text-stone-500 pl-1.5 hidden sm:inline">
                    作業年度
                  </span>
                  <div className="flex items-center gap-1">
                    {availableYears.map((yr) => (
                      <button
                        key={yr}
                        type="button"
                        onClick={() => setSelectedYear(yr)}
                        className={`px-3 py-1 rounded-xl text-xs font-bold transition-all ${
                          selectedYear === yr
                            ? 'bg-rosewood-500 text-white shadow-sm'
                            : 'text-stone-600 hover:bg-linen-100'
                        }`}
                      >
                        {yr} 年
                      </button>
                    ))}
                    {canCreate && (
                      <button
                        type="button"
                        onClick={() => {
                          setNewYearInput(String(Math.max(...availableYears, 2026) + 1));
                          setAddYearOpen(true);
                        }}
                        title="新增未來年度"
                        className="p-1.5 rounded-xl text-stone-500 hover:bg-linen-100 hover:text-rosewood-600 transition-colors"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <div className="text-sm font-bold text-stone-700">
                  {NAV_ITEMS.find((n) => n.id === activeTab)?.label || 'USR 管理系統'}
                </div>
              )}
            </div>

            {canCreate && (
              <button
                type="button"
                onClick={openCreateMeeting}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl bg-stone-800 hover:bg-stone-700 text-white text-xs sm:text-sm font-semibold shadow-sm transition-colors"
              >
                <Plus className="w-4 h-4" />
                <span className="hidden sm:inline">快速新增會議</span>
                <span className="sm:hidden">新增</span>
              </button>
            )}
          </div>
        </header>

        {/* 主內容區 */}
        <main className="flex-1 px-4 sm:px-8 py-6">
          <div className="max-w-6xl mx-auto">
            {loading ? (
              <div className="py-24 text-center text-stone-500 text-sm">正在載入資料...</div>
            ) : (
              <>
                {activeTab === 'dashboard' && (
                  <DashboardView
                    onNavigate={setActiveTab}
                    onQuickCreateMeeting={openCreateMeeting}
                  />
                )}
                {activeTab === 'meetings' && (
                  <MeetingsView onOpenCreate={openCreateMeeting} onOpenEdit={openEditMeeting} />
                )}
                {activeTab === 'kpi' && <KpiManagementView />}
                {activeTab === 'staff' && <StaffView />}
                {activeTab === 'records' && <SpecialRecordsView />}
                {activeTab === 'users' && isAdmin && <UserManagementView />}
              </>
            )}
          </div>
        </main>
      </div>

      {/* 全域會議編輯視窗 */}
      <MeetingFormModal
        open={meetingModalOpen}
        onClose={() => setMeetingModalOpen(false)}
        editingMeeting={editingMeeting}
      />

      {/* Firebase 連線與備份視窗（僅管理員或本機示範模式可開啟） */}
      {isAdmin && (
        <FirebaseSettingsModal open={settingsOpen} onClose={() => setSettingsOpen(false)} />
      )}

      {/* 新增年度視窗 */}
      <Modal
        open={addYearOpen}
        onClose={() => setAddYearOpen(false)}
        title="新增作業年度"
        subtitle="系統採用統一資料結構，可隨時擴充未來年度（如 2027、2028 年）"
        maxWidthClass="max-w-sm"
        footer={
          <>
            <button
              type="button"
              onClick={() => setAddYearOpen(false)}
              className="px-4 py-2 rounded-xl text-sm font-medium text-stone-600 hover:bg-linen-200"
            >
              取消
            </button>
            <button
              type="submit"
              form="add-year-form"
              className="px-5 py-2 rounded-xl bg-rosewood-500 hover:bg-rosewood-600 text-white text-sm font-semibold"
            >
              建立年度
            </button>
          </>
        }
      >
        <form id="add-year-form" onSubmit={handleConfirmAddYear} className="space-y-3">
          <label className="block text-sm font-semibold text-stone-700">輸入西元年度</label>
          <input
            type="number"
            min={2020}
            max={2050}
            value={newYearInput}
            onChange={(e) => setNewYearInput(e.target.value)}
            className="w-full px-4 py-3 rounded-2xl border border-linen-300 text-base font-bold text-stone-800 outline-none focus:border-rosewood-500"
          />
        </form>
      </Modal>

      {/* 全域 Toast 提示 */}
      {toast && (
        <div className="fixed bottom-6 right-6 z-[80] max-w-sm">
          <div
            className={`flex items-center gap-2.5 px-4 py-3 rounded-2xl shadow-modal border text-sm font-semibold ${
              toast.type === 'error'
                ? 'bg-rosewood-600 text-white border-rosewood-700'
                : toast.type === 'info'
                  ? 'bg-stone-800 text-white border-stone-700'
                  : 'bg-sage-600 text-white border-sage-700'
            }`}
          >
            {toast.type === 'error' ? (
              <AlertCircle className="w-4 h-4 shrink-0" />
            ) : toast.type === 'info' ? (
              <Info className="w-4 h-4 shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            )}
            <span>{toast.text}</span>
          </div>
        </div>
      )}
    </div>
  );
};

export default function App() {
  return (
    <DataProvider>
      <AppShell />
    </DataProvider>
  );
}
