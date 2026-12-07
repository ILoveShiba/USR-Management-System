import React from 'react';
import {
  Building2,
  Calendar,
  Edit3,
  Trophy,
  User,
  UsersRound,
  Wallet,
} from 'lucide-react';
import {
  CompetitionRecord,
  TeacherCommunityRecord,
} from '../../types/models';
import { useData } from '../../context/DataContext';
import { formatRecordYear } from '../../utils/formatters';
import { Modal } from '../common/Modal';

interface CompetitionDetailModalProps {
  open: boolean;
  onClose: () => void;
  record: CompetitionRecord | null;
  canEdit?: boolean;
  onEdit?: (record: CompetitionRecord) => void;
}

export const CompetitionDetailModal: React.FC<CompetitionDetailModalProps> = ({
  open,
  onClose,
  record,
  canEdit = false,
  onEdit,
}) => {
  if (!record) return null;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={record.competition_name || '（未填寫競賽名稱）'}
      subtitle={`校外競賽獲獎紀錄明細 ・ 編號 ${record.rec_id}`}
      maxWidthClass="max-w-2xl"
      footer={
        <>
          {canEdit && onEdit && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onEdit(record);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-linen-200 hover:bg-linen-300 text-stone-800 text-sm font-semibold transition-colors"
            >
              <Edit3 className="w-4 h-4" />
              編輯此紀錄
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 rounded-2xl bg-stone-800 hover:bg-stone-700 text-white text-sm font-semibold transition-colors"
          >
            關閉
          </button>
        </>
      }
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-center gap-2.5 p-4 rounded-2xl bg-linen-50 border border-linen-200">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-honey-50 text-honey-700 text-xs font-bold border border-honey-100">
            <Calendar className="w-3.5 h-3.5" />
            {formatRecordYear(record.rec_year, 'calendar')}
          </span>
          <span className="px-3 py-1 rounded-full bg-rosewood-50 text-rosewood-700 text-xs font-bold border border-rosewood-100">
            {record.rec_type || '未分類'}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div className="p-4 rounded-2xl bg-white border border-linen-200 space-y-1">
            <div className="text-xs font-semibold text-stone-500 flex items-center gap-1.5">
              <Building2 className="w-3.5 h-3.5 text-stone-400" />
              主辦單位
            </div>
            <div className="text-sm font-bold text-stone-800">{record.organizer || '—'}</div>
          </div>

          <div className="p-4 rounded-2xl bg-white border border-linen-200 space-y-1">
            <div className="text-xs font-semibold text-stone-500 flex items-center gap-1.5">
              <Trophy className="w-3.5 h-3.5 text-rosewood-500" />
              獎項名稱
            </div>
            <div className="text-sm font-bold text-rosewood-700">{record.award_name || '—'}</div>
          </div>

          <div className="p-4 rounded-2xl bg-white border border-linen-200 space-y-1">
            <div className="text-xs font-semibold text-stone-500 flex items-center gap-1.5">
              <UsersRound className="w-3.5 h-3.5 text-plum-500" />
              獲獎單位團體
            </div>
            <div className="text-sm font-semibold text-stone-800">
              {record.award_group || '—'}
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-white border border-linen-200 space-y-1">
            <div className="text-xs font-semibold text-stone-500 flex items-center gap-1.5">
              <Wallet className="w-3.5 h-3.5 text-sage-600" />
              補助參賽經費
            </div>
            <div className="text-sm font-bold text-sage-700">{record.funding || '0'}</div>
          </div>
        </div>
      </div>
    </Modal>
  );
};

interface CommunityDetailModalProps {
  open: boolean;
  onClose: () => void;
  record: TeacherCommunityRecord | null;
  canEdit?: boolean;
  onEdit?: (record: TeacherCommunityRecord) => void;
}

export const CommunityDetailModal: React.FC<CommunityDetailModalProps> = ({
  open,
  onClose,
  record,
  canEdit = false,
  onEdit,
}) => {
  const { db } = useData();

  if (!record) return null;

  const organizerInfo = db.staff.find(
    (s) =>
      (record.organizer_id && s.person_id === record.organizer_id) ||
      (record.organizer_name && s.person_name === record.organizer_name)
  );

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={record.group_name || '（未填寫教師社群名稱）'}
      subtitle={`教師社群紀錄明細 ・ 編號 ${record.rec_id}`}
      maxWidthClass="max-w-2xl"
      footer={
        <>
          {canEdit && onEdit && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onEdit(record);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-linen-200 hover:bg-linen-300 text-stone-800 text-sm font-semibold transition-colors"
            >
              <Edit3 className="w-4 h-4" />
              編輯此紀錄
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 rounded-2xl bg-stone-800 hover:bg-stone-700 text-white text-sm font-semibold transition-colors"
          >
            關閉
          </button>
        </>
      }
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-center gap-2.5 p-4 rounded-2xl bg-linen-50 border border-linen-200">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-sage-50 text-sage-700 text-xs font-bold border border-sage-200">
            <Calendar className="w-3.5 h-3.5" />
            {formatRecordYear(record.rec_year, 'calendar')}
          </span>
          <span className="px-3 py-1 rounded-full bg-plum-50 text-plum-600 text-xs font-bold border border-plum-100">
            {record.rec_type || '未分類'}
          </span>
          <span className="ml-auto px-3 py-1 rounded-xl bg-stone-800 text-white text-xs font-bold">
            參與成員數：{record.person_number} 位
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div className="p-4 rounded-2xl bg-white border border-linen-200 space-y-1">
            <div className="text-xs font-semibold text-stone-500 flex items-center gap-1.5">
              <User className="w-3.5 h-3.5 text-rosewood-500" />
              社群主持人
            </div>
            <div className="text-sm font-bold text-stone-800">
              {record.organizer_name || '—'}
            </div>
            {organizerInfo && (
              <div className="text-xs text-stone-500">
                {[organizerInfo.department, organizerInfo.job_title].filter(Boolean).join(' ・ ')}
              </div>
            )}
          </div>

          <div className="p-4 rounded-2xl bg-white border border-linen-200 space-y-1">
            <div className="text-xs font-semibold text-stone-500 flex items-center gap-1.5">
              <Building2 className="w-3.5 h-3.5 text-sage-600" />
              計畫團隊
            </div>
            <div className="text-sm font-semibold text-stone-800">{record.teams || '—'}</div>
          </div>
        </div>

        <div className="space-y-2">
          <div className="text-sm font-bold text-stone-800 flex items-center gap-1.5">
            <UsersRound className="w-4 h-4 text-plum-500" />
            參與名單
          </div>
          <div className="p-4 rounded-2xl bg-linen-50 border border-linen-200 text-sm text-stone-700 leading-relaxed whitespace-pre-line break-words">
            {record.group || '（無名單資料）'}
          </div>
        </div>
      </div>
    </Modal>
  );
};
