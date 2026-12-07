import React, { useRef, useState } from 'react';
import { Upload } from 'lucide-react';

interface ExcelImportButtonProps {
  label?: string;
  onImportFile: (file: File) => Promise<void>;
  onError: (message: string) => void;
}

export const ExcelImportButton: React.FC<ExcelImportButtonProps> = ({
  label = '匯入 Excel',
  onImportFile,
  onError,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [importing, setImporting] = useState(false);

  const handleChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImporting(true);
    try {
      await onImportFile(file);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Excel 匯入失敗，請確認檔案格式');
    } finally {
      setImporting(false);
      e.target.value = '';
    }
  };

  return (
    <>
      <button
        type="button"
        disabled={importing}
        onClick={() => inputRef.current?.click()}
        className="inline-flex items-center gap-2 px-4 py-2 rounded-2xl bg-sage-50 border border-sage-200 hover:bg-sage-100 text-sage-700 text-xs sm:text-sm font-semibold transition-colors disabled:opacity-50"
      >
        <Upload className="w-4 h-4" />
        {importing ? '匯入中...' : label}
      </button>
      <input
        ref={inputRef}
        type="file"
        accept=".xlsx,.xls"
        onChange={(e) => void handleChange(e)}
        className="hidden"
      />
    </>
  );
};
