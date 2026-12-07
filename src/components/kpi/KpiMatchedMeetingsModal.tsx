import React from 'react';
import { Calendar, Clock, FileText, Users } from 'lucide-react';
import { KpiItem, MeetingRecord, MeetingType } from '../../types/models';
import {
  formatDisplayDate,
  formatDisplayTime,
  getMeetingTotalCount,
} from '../../utils/formatters';
import { Modal } from '../common/Modal';

interface KpiMatchedMeetingsModalProps {
  open: boolean;
  onClose: () => void;
  kpi: KpiItem | null;
  meetings: MeetingRecord[];
  typeMap: Map<string, MeetingType>;
}

export const KpiMatchedMeetingsModal: React.FC<KpiMatchedMeetingsModalProps> = ({
  open,
  onClose,
  kpi,
  meetings,
  typeMap,
}) => {
  if (!kpi) return null;

  const sortedMeetings = [...meetings].sort((a, b) =>
    `${b.mt_date} ${b.mt_time}`.localeCompare(`${a.mt_date} ${a.mt_time}`)
  );
  const achieved = sortedMeetings.length;
  const pct =
    kpi.target_qty > 0 ? Math.min(100, Math.round((achieved / kpi.target_qty) * 100)) : 0;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="KPI 關聯會議明細"
      subtitle={`${kpi.project_name}${kpi.plan_name ? ` ・ ${kpi.plan_name}` : ''}`}
      maxWidthClass="max-w-3xl"
      footer={
        <button
          type="button"
          onClick={onClose}
          className="px-5 py-2.5 rounded-2xl bg-stone-800 hover:bg-stone-700 text-white text-sm font-semibold transition-colors"
        >
          關閉
        </button>
      }
    >
      <div className="space-y-5">
        {/* KPI 摘要 */}
        <div className="p-4 rounded-2xl bg-linen-50 border border-linen-200 space-y-2.5">
          <div className="flex items-start justify-between gap-4">
            <h3 className="text-base font-bold text-stone-800">{kpi.kpi_desc}</h3>
            <div className="text-right shrink-0">
              <span className="text-sm font-bold text-stone-800">
                {achieved} / {kpi.target_qty} 場
              </span>
              <span
                className={`ml-2 text-xs font-bold ${
                  pct >= 100
                    ? 'text-sage-600'
                    : pct >= 50
                      ? 'text-honey-600'
                      : 'text-rosewood-600'
                }`}
              >
                （{pct}%）
              </span>
            </div>
          </div>

          <div className="h-2 bg-linen-200 rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all ${
                pct >= 100 ? 'bg-sage-500' : pct >= 50 ? 'bg-honey-500' : 'bg-rosewood-500'
              }`}
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>

        {/* 關聯會議清單 */}
        {sortedMeetings.length === 0 ? (
          <div className="py-12 text-center bg-white rounded-2xl border border-dashed border-linen-300 text-stone-400 text-sm">
            目前尚未有計入此 KPI 的會議紀錄
          </div>
        ) : (
          <div className="space-y-3">
            <div className="text-xs font-bold text-stone-500">
              共計入 {sortedMeetings.length} 場會議（依日期由新至舊排序）
            </div>
            <div className="divide-y divide-linen-200 border border-linen-200 rounded-2xl overflow-hidden bg-white">
              {sortedMeetings.map((m) => {
                const typeName = typeMap.get(m.mt_type)?.type_name || '未分類會議性質';
                const total = getMeetingTotalCount(m);
                return (
                  <div key={m.mt_id} className="p-4 hover:bg-linen-50/70 transition-colors space-y-2">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2.5 py-0.5 rounded-full bg-rosewood-50 text-rosewood-700 text-xs font-bold">
                          {typeName}
                        </span>
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-stone-500">
                          <Calendar className="w-3.5 h-3.5 text-rosewood-500" />
                          {formatDisplayDate(m.mt_date)}
                        </span>
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-stone-500">
                          <Clock className="w-3.5 h-3.5 text-sage-600" />
                          {formatDisplayTime(m.mt_time)}
                        </span>
                      </div>

                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-linen-100 text-stone-700 text-xs font-semibold self-start sm:self-auto shrink-0">
                        <Users className="w-3.5 h-3.5 text-stone-500" />
                        {total} 人參與
                      </span>
                    </div>

                    <div className="text-sm font-bold text-stone-800">{m.mt_name}</div>

                    {m.mt_note && (
                      <div className="flex items-start gap-1.5 text-xs text-stone-500 bg-linen-50 px-3 py-2 rounded-xl">
                        <FileText className="w-3.5 h-3.5 text-stone-400 shrink-0 mt-0.5" />
                        <p className="line-clamp-2 whitespace-pre-line">{m.mt_note}</p>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
};
