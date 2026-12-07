import React from 'react';
import {
  AlertTriangle,
  BookOpenCheck,
  LogOut,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { useData } from '../../context/DataContext';

export const LoginGate: React.FC = () => {
  const {
    authStatus,
    currentUser,
    authError,
    loginWithGoogle,
    logoutGoogle,
  } = useData();

  return (
    <div className="min-h-screen bg-linen-100 flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md bg-white rounded-3xl shadow-modal border border-linen-300 overflow-hidden">
        {/* 頂部識別區 */}
        <div className="px-7 pt-8 pb-6 bg-gradient-to-br from-rosewood-50 via-white to-linen-50 border-b border-linen-200 text-center">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-gradient-to-br from-rosewood-500 to-rosewood-600 text-white flex items-center justify-center shadow-sm mb-4">
            <BookOpenCheck className="w-7 h-7" />
          </div>
          <h1 className="text-xl font-bold text-stone-800">USR 管理系統</h1>
          <p className="text-xs text-stone-500 mt-1.5">請使用已授權之 Google 帳號登入系統</p>
        </div>

        {/* 內容區 */}
        <div className="p-7 space-y-5">
          {authStatus === 'checking' ? (
            <div className="py-8 text-center space-y-3">
              <RefreshCw className="w-7 h-7 text-rosewood-500 animate-spin mx-auto" />
              <p className="text-sm font-medium text-stone-600">正在驗證 Google 帳號與授權狀態...</p>
            </div>
          ) : authStatus === 'unauthorized' && currentUser ? (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-honey-50 border border-honey-100 flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-honey-600 shrink-0 mt-0.5" />
                <div className="text-sm">
                  <div className="font-bold text-stone-800">此 Google 帳號尚未開通系統權限</div>
                  <p className="text-stone-600 text-xs mt-1 leading-relaxed">
                    本系統採授權白名單管理機制。請將下方您的 Google Email 提供給系統管理員，待開通權限後再重新登入。
                  </p>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-linen-50 border border-linen-200 flex items-center gap-3">
                {currentUser.photoURL ? (
                  <img
                    src={currentUser.photoURL}
                    alt={currentUser.displayName || ''}
                    className="w-10 h-10 rounded-full border border-linen-300"
                  />
                ) : (
                  <div className="w-10 h-10 rounded-full bg-rosewood-100 text-rosewood-700 flex items-center justify-center font-bold">
                    {(currentUser.displayName || currentUser.email || 'U').slice(0, 1)}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-bold text-stone-800 truncate">
                    {currentUser.displayName || 'Google 使用者'}
                  </div>
                  <div className="text-xs font-mono text-stone-600 truncate">
                    {currentUser.email}
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-2.5">
                <button
                  type="button"
                  onClick={() => void loginWithGoogle()}
                  className="w-full py-3 px-4 rounded-2xl bg-rosewood-500 hover:bg-rosewood-600 text-white text-sm font-semibold transition-colors"
                >
                  改用其他 Google 帳號登入
                </button>
                <button
                  type="button"
                  onClick={() => void logoutGoogle()}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-2xl bg-linen-100 hover:bg-linen-200 text-stone-700 text-sm font-medium transition-colors"
                >
                  <LogOut className="w-4 h-4" />
                  登出目前帳號
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-sage-50/70 border border-sage-200 flex items-start gap-3">
                <ShieldCheck className="w-5 h-5 text-sage-600 shrink-0 mt-0.5" />
                <div className="text-xs text-stone-600 leading-relaxed">
                  為確保多人共同維護資料的安全性與可追蹤性，本系統僅限使用{' '}
                  <strong className="text-stone-800">Google 帳號</strong> 登入。
                </div>
              </div>

              {authError && (
                <div className="p-3.5 rounded-2xl bg-rosewood-50 border border-rosewood-200 text-xs text-rosewood-700 font-medium">
                  {authError}
                </div>
              )}

              <button
                type="button"
                onClick={() => void loginWithGoogle()}
                className="w-full flex items-center justify-center gap-3 py-3.5 px-5 rounded-2xl bg-white border-2 border-linen-300 hover:border-rosewood-400 hover:bg-linen-50 text-stone-800 font-bold text-sm shadow-sm transition-all active:scale-[0.99]"
              >
                {/* Google SVG 標誌 */}
                <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24">
                  <path
                    fill="#4285F4"
                    d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                  />
                </svg>
                使用 Google 帳號登入系統
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
