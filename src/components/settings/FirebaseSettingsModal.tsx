import React, { useRef, useState } from 'react';
import {
  Cloud,
  CloudOff,
  Database,
  Download,
  RefreshCw,
  Upload,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { Modal } from '../common/Modal';
import { useData } from '../../context/DataContext';
import { AppDatabase, FirebaseConfigData } from '../../types/models';
import { getActiveFirebaseConfig } from '../../services/firebase';

interface FirebaseSettingsModalProps {
  open: boolean;
  onClose: () => void;
}

export const FirebaseSettingsModal: React.FC<FirebaseSettingsModalProps> = ({ open, onClose }) => {
  const {
    db,
    mode,
    firebaseProjectId,
    firebaseSource,
    connectionError,
    connectRuntimeFirebase,
    disconnectRuntimeFirebase,
    pushDemoDataToFirebase,
    resetDemoData,
    importJsonBackup,
    showToast,
  } = useData();

  const existing = getActiveFirebaseConfig().config;
  const [form, setForm] = useState<FirebaseConfigData>({
    apiKey: existing?.apiKey || '',
    authDomain: existing?.authDomain || '',
    projectId: existing?.projectId || '',
    storageBucket: existing?.storageBucket || '',
    messagingSenderId: existing?.messagingSenderId || '',
    appId: existing?.appId || '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.apiKey.trim() || !form.projectId.trim()) {
      showToast('請至少填寫 apiKey 與 projectId', 'error');
      return;
    }
    setSubmitting(true);
    try {
      await connectRuntimeFirebase(form);
    } finally {
      setSubmitting(false);
    }
  };

  const handleExportJson = () => {
    const json = JSON.stringify(db, null, 2);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `會議管理系統備份_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('已下載系統 JSON 備份檔');
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as AppDatabase;
      if (!Array.isArray(parsed.meetings) || !Array.isArray(parsed.staff)) {
        throw new Error('JSON 檔案結構不符合本系統格式');
      }
      await importJsonBackup(parsed);
    } catch (err) {
      showToast(err instanceof Error ? err.message : '匯入失敗，請確認檔案格式', 'error');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Firebase 雲端資料庫與備份設定"
      subtitle="支援 .env 環境變數或於此視窗直接連線至您的 Cloud Firestore 專案"
      maxWidthClass="max-w-2xl"
    >
      <div className="space-y-6">
        {/* 狀態卡片 */}
        <div
          className={`p-4 rounded-2xl border flex items-start gap-3.5 ${
            mode === 'firebase'
              ? 'bg-sage-50 border-sage-200'
              : 'bg-honey-50 border-honey-100'
          }`}
        >
          <div
            className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
              mode === 'firebase' ? 'bg-sage-500 text-white' : 'bg-honey-500 text-white'
            }`}
          >
            {mode === 'firebase' ? <Cloud className="w-5 h-5" /> : <CloudOff className="w-5 h-5" />}
          </div>
          <div className="flex-1 text-sm">
            <div className="font-bold text-stone-800 flex items-center gap-2">
              {mode === 'firebase' ? (
                <>
                  <span>已連線至 Cloud Firestore</span>
                  <CheckCircle2 className="w-4 h-4 text-sage-600" />
                </>
              ) : (
                <span>目前為「本機示範模式」</span>
              )}
            </div>
            <p className="text-stone-600 mt-1 leading-relaxed">
              {mode === 'firebase'
                ? `專案 ID：${firebaseProjectId}（來源：${
                    firebaseSource === 'env' ? '.env 環境變數' : '瀏覽器快速連線設定'
                  }）。所有新增與修改皆即時同步至雲端。`
                : '資料目前安全暫存於此電腦的瀏覽器本機空間，適合體驗與測試；填入下方 Firebase 設定後即可啟用多人雲端即時同步。'}
            </p>
            {connectionError && (
              <div className="mt-2 flex items-center gap-1.5 text-rosewood-700 font-medium">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{connectionError}</span>
              </div>
            )}
          </div>
        </div>

        {/* 快速連線表單 */}
        <form onSubmit={handleConnect} className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-stone-800 flex items-center gap-2">
              <Database className="w-4 h-4 text-rosewood-500" />
              Firebase Web App 連線金鑰（firebaseConfig）
            </h3>
            {firebaseSource === 'runtime' && (
              <button
                type="button"
                onClick={() => void disconnectRuntimeFirebase()}
                className="text-xs font-semibold text-rosewood-600 hover:underline"
              >
                中斷並切回本機示範模式
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {[
              { key: 'projectId', label: 'Project ID（專案編號）*', placeholder: '例如：my-meeting-app' },
              { key: 'apiKey', label: 'API Key*', placeholder: 'AIzaSy...' },
              { key: 'authDomain', label: 'Auth Domain', placeholder: 'xxx.firebaseapp.com' },
              { key: 'storageBucket', label: 'Storage Bucket', placeholder: 'xxx.firebasestorage.app' },
              { key: 'messagingSenderId', label: 'Messaging Sender ID', placeholder: '1234567890' },
              { key: 'appId', label: 'App ID', placeholder: '1:12345:web:abcdef' },
            ].map((field) => (
              <div key={field.key}>
                <label className="block text-xs font-semibold text-stone-600 mb-1">
                  {field.label}
                </label>
                <input
                  type="text"
                  value={form[field.key as keyof FirebaseConfigData]}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, [field.key]: e.target.value }))
                  }
                  placeholder={field.placeholder}
                  disabled={firebaseSource === 'env'}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-linen-300 text-sm focus:border-rosewood-500 outline-none disabled:bg-linen-100 disabled:text-stone-400"
                />
              </div>
            ))}
          </div>

          {firebaseSource !== 'env' && (
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="submit"
                disabled={submitting}
                className="px-5 py-2.5 rounded-2xl bg-rosewood-500 hover:bg-rosewood-600 text-white text-sm font-semibold shadow-sm transition-colors disabled:opacity-50"
              >
                {submitting ? '連線中...' : '儲存並連線至 Firebase'}
              </button>
            </div>
          )}

          {mode === 'firebase' && (
            <div className="p-4 rounded-2xl bg-sage-50 border border-sage-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="text-xs text-stone-700 leading-relaxed">
                <div className="font-bold text-sage-700 text-sm">初始化雲端資料庫（Excel 預設資料）</div>
                <p className="mt-0.5">
                  將「會議管理系統20261204.xlsx」完整 321 筆資料批次寫入 Cloud Firestore。
                </p>
              </div>
              <button
                type="button"
                disabled={seeding}
                onClick={async () => {
                  if (
                    !window.confirm(
                      '確定要將 Excel 預設資料（共 321 筆）寫入目前的 Cloud Firestore 嗎？相同編號的文件將會覆蓋更新。'
                    )
                  ) {
                    return;
                  }
                  setSeeding(true);
                  try {
                    await pushDemoDataToFirebase();
                  } finally {
                    setSeeding(false);
                  }
                }}
                className="px-4 py-2.5 rounded-2xl bg-sage-600 hover:bg-sage-700 text-white text-sm font-semibold transition-colors shrink-0 disabled:opacity-50"
              >
                {seeding ? '寫入雲端中...' : '一鍵寫入 Excel 資料至雲端'}
              </button>
            </div>
          )}
        </form>

        {/* 資料備份與還原 */}
        <div className="pt-5 border-t border-linen-200 space-y-3">
          <h3 className="text-sm font-bold text-stone-800">資料備份與還原</h3>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleExportJson}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-linen-100 hover:bg-linen-200 text-stone-700 text-sm font-semibold transition-colors"
            >
              <Download className="w-4 h-4" />
              下載完整 JSON 備份
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-linen-100 hover:bg-linen-200 text-stone-700 text-sm font-semibold transition-colors"
            >
              <Upload className="w-4 h-4" />
              匯入 JSON 備份還原
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json"
              onChange={(e) => void handleImportJson(e)}
              className="hidden"
            />

            {mode === 'demo' && (
              <button
                type="button"
                onClick={resetDemoData}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl border border-linen-300 hover:bg-linen-100 text-stone-600 text-sm font-medium transition-colors"
              >
                <RefreshCw className="w-4 h-4" />
                重設示範資料
              </button>
            )}
          </div>
        </div>
      </div>
    </Modal>
  );
};
