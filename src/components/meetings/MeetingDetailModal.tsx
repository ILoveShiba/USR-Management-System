import React, { useMemo } from 'react';
import { Calendar, Clock, Edit3, FileText, Tag, Users } from 'lucide-react';
import { MeetingParticipant, MeetingRecord } from '../../types/models';
import { useData } from '../../context/DataContext';
import {
  formatDisplayDate,
  formatDisplayTime,
  getMeetingGroupSubtotals,
  getMeetingTotalCount,
  isExpandedAttendanceYear,
} from '../../utils/formatters';
import { Modal } from '../common/Modal';

interface MeetingDetailModalProps {
  open: boolean;
  onClose: () => void;
  meeting: MeetingRecord | null;
  participants: MeetingParticipant[];
  typeName: string;
  canEdit?: boolean;
  onEdit?: (meeting: MeetingRecord) => void;
}

export const MeetingDetailModal: React.FC<MeetingDetailModalProps> = ({
  open,
  onClose,
  meeting,
  participants,
  typeName,
  canEdit = false,
  onEdit,
}) => {
  const { db } = useData();

  const linkedKpis = useMemo(() => {
    if (!meeting) return [];
    const mType = db.meeting_types.find(
      (t) => t.type_id === meeting.mt_type && t.year === meeting.year
    );
    if (!mType) return [];
    return mType.kpi_ids
      .map((kid) => db.kpis.find((k) => k.kpi_id === kid))
      .filter((k): k is NonNullable<typeof k> => Boolean(k));
  }, [db.kpis, db.meeting_types, meeting]);

  if (!meeting) return null;

  const expanded = isExpandedAttendanceYear(meeting.year);
  const subtotals = getMeetingGroupSubtotals(meeting);
  const totalCount = getMeetingTotalCount(meeting);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={meeting.mt_name}
      subtitle={`${meeting.year} 年度會議紀錄明細 ・ 編號 ${meeting.mt_id}`}
      maxWidthClass="max-w-3xl"
      footer={
        <>
          {canEdit && onEdit && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onEdit(meeting);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-linen-200 hover:bg-linen-300 text-stone-800 text-sm font-semibold transition-colors"
            >
              <Edit3 className="w-4 h-4" />
              編輯此會議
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
      <div className="space-y-6">
        {/* 基本時間與性質資訊 */}
        <div className="flex flex-wrap items-center gap-2.5 p-4 rounded-2xl bg-linen-50 border border-linen-200">
          <span className="px-3 py-1 rounded-full bg-rosewood-50 text-rosewood-700 text-xs font-bold border border-rosewood-100">
            {typeName}
          </span>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-white border border-linen-200 text-xs font-semibold text-stone-700">
            <Calendar className="w-3.5 h-3.5 text-rosewood-500" />
            {formatDisplayDate(meeting.mt_date)}
          </span>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-white border border-linen-200 text-xs font-semibold text-stone-700">
            <Clock className="w-3.5 h-3.5 text-sage-600" />
            {formatDisplayTime(meeting.mt_time)}
          </span>
          <span className="ml-auto px-3 py-1 rounded-xl bg-stone-800 text-white text-xs font-bold">
            總參與人數：{totalCount} 人
          </span>
        </div>

        {/* 對應計畫 KPI */}
        {linkedKpis.length > 0 && (
          <div className="p-4 rounded-2xl bg-sage-50/70 border border-sage-200 space-y-2">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-sage-700">
              <Tag className="w-3.5 h-3.5" />
              計入之計畫 KPI 指標
            </div>
            <div className="flex flex-wrap gap-1.5">
              {linkedKpis.map((k) => (
                <span
                  key={k.kpi_id}
                  className="px-3 py-1 rounded-xl bg-white border border-sage-200 text-xs font-medium text-sage-800"
                >
                  {k.project_name}：{k.kpi_desc}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* 出席人數明細 */}
        <div className="space-y-3">
          <h3 className="text-sm font-bold text-stone-800">出席人數明細統計</h3>
          {expanded ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-4 rounded-2xl bg-rosewood-50/50 border border-rosewood-100 space-y-2">
                <div className="flex items-center justify-between text-xs font-bold text-rosewood-700">
                  <span>校內參與</span>
                  <span>小計 {subtotals.internal} 人</span>
                </div>
                <div className="grid grid-cols-3 gap-2 text-center text-xs">
                  <div className="bg-white rounded-xl p-2 border border-rosewood-100">
                    <div className="text-stone-500">校內教師</div>
                    <div className="text-base font-bold text-stone-800 mt-0.5">
                      {meeting.in_teacher_cnt}
                    </div>
                  </div>
                  <div className="bg-white rounded-xl p-2 border border-rosewood-100">
                    <div className="text-stone-500">校內助理</div>
                    <div className="text-base font-bold text-stone-800 mt-0.5">
                      {meeting.in_assistant_cnt}
                    </div>
                  </div>
                  <div className="bg-white rounded-xl p-2 border border-rosewood-100">
                    <div className="text-stone-500">校內學生</div>
                    <div className="text-base font-bold text-stone-800 mt-0.5">
                      {meeting.in_student_cnt}
                    </div>
                  </div>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-sage-50/60 border border-sage-100 space-y-2">
                <div className="flex items-center justify-between text-xs font-bold text-sage-700">
                  <span>跨校參與</span>
                  <span>小計 {subtotals.crossSchool} 人</span>
                </div>
                <div className="grid grid-cols-3 gap-2 text-center text-xs">
                  <div className="bg-white rounded-xl p-2 border border-sage-100">
                    <div className="text-stone-500">跨校教師</div>
                    <div className="text-base font-bold text-stone-800 mt-0.5">
                      {meeting.other_teacher_cnt}
                    </div>
                  </div>
                  <div className="bg-white rounded-xl p-2 border border-sage-100">
                    <div className="text-stone-500">跨校助理</div>
                    <div className="text-base font-bold text-stone-800 mt-0.5">
                      {meeting.other_assistant_cnt}
                    </div>
                  </div>
                  <div className="bg-white rounded-xl p-2 border border-sage-100">
                    <div className="text-stone-500">跨校學生</div>
                    <div className="text-base font-bold text-stone-800 mt-0.5">
                      {meeting.other_student_cnt}
                    </div>
                  </div>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-honey-50/70 border border-honey-100 space-y-2">
                <div className="flex items-center justify-between text-xs font-bold text-honey-600">
                  <span>場域參與</span>
                  <span>小計 {subtotals.field} 人</span>
                </div>
                <div className="bg-white rounded-xl p-2.5 border border-honey-100 flex items-center justify-between text-xs">
                  <span className="text-stone-500">場域夥伴</span>
                  <span className="text-base font-bold text-stone-800">
                    {meeting.local_residents_cnt}
                  </span>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-plum-50/70 border border-plum-100 space-y-2">
                <div className="flex items-center justify-between text-xs font-bold text-plum-600">
                  <span>其他參與（公部門與 NPO）</span>
                  <span>小計 {subtotals.others} 人</span>
                </div>
                <div className="grid grid-cols-3 gap-2 text-center text-xs">
                  <div className="bg-white rounded-xl p-2 border border-plum-100">
                    <div className="text-stone-500">中央政府</div>
                    <div className="text-base font-bold text-stone-800 mt-0.5">
                      {meeting.center_gov_cnt}
                    </div>
                  </div>
                  <div className="bg-white rounded-xl p-2 border border-plum-100">
                    <div className="text-stone-500">地方政府</div>
                    <div className="text-base font-bold text-stone-800 mt-0.5">
                      {meeting.local_gov_cnt}
                    </div>
                  </div>
                  <div className="bg-white rounded-xl p-2 border border-plum-100">
                    <div className="text-stone-500">NPO / NGO</div>
                    <div className="text-base font-bold text-stone-800 mt-0.5">
                      {meeting.ngo_cnt}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-center text-xs">
              {[
                { label: '本校教師', val: meeting.in_teacher_cnt },
                { label: '助理人數', val: meeting.assistant_cnt },
                { label: '學生人數', val: meeting.student_cnt },
                { label: '校外專家', val: meeting.consultant_cnt },
                { label: '他校教師', val: meeting.other_teacher_cnt },
              ].map((item) => (
                <div
                  key={item.label}
                  className="p-3 rounded-2xl bg-linen-50 border border-linen-200"
                >
                  <div className="text-stone-500">{item.label}</div>
                  <div className="text-lg font-bold text-stone-800 mt-1">{item.val}</div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 參與人員名單 */}
        <div className="space-y-2.5">
          <h3 className="text-sm font-bold text-stone-800 flex items-center gap-1.5">
            <Users className="w-4 h-4 text-plum-500" />
            會議參與人員明細（{participants.length} 位）
          </h3>
          {participants.length === 0 ? (
            <div className="p-4 rounded-2xl bg-linen-50 border border-dashed border-linen-300 text-xs text-stone-400">
              本場會議尚未登錄個別參與人員名單
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              {participants.map((p) => (
                <div
                  key={p.row_id}
                  className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white border border-linen-300 text-xs"
                >
                  <span className="px-2 py-0.5 rounded-lg bg-plum-50 text-plum-600 font-semibold">
                    {p.role}
                  </span>
                  <span className="font-bold text-stone-800">{p.person_name}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 會議重點與備註 */}
        <div className="space-y-2">
          <h3 className="text-sm font-bold text-stone-800 flex items-center gap-1.5">
            <FileText className="w-4 h-4 text-honey-500" />
            會議重點與備註
          </h3>
          <div className="p-4 rounded-2xl bg-linen-50 border border-linen-200 text-sm text-stone-700 leading-relaxed whitespace-pre-line break-words">
            {meeting.mt_note ? meeting.mt_note : '（無備註內容）'}
          </div>
        </div>
      </div>
    </Modal>
  );
};
