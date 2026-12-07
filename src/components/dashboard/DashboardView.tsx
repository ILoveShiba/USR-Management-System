import React, { useMemo } from 'react';
import {
  Award,
  CalendarDays,
  ChevronRight,
  Plus,
  Target,
  Users,
  Sparkles,
} from 'lucide-react';
import { useData } from '../../context/DataContext';
import { ActiveTab } from '../../types/models';
import {
  formatDisplayDate,
  formatDisplayTime,
  getMeetingGroupSubtotals,
  getMeetingTotalCount,
  isExpandedAttendanceYear,
} from '../../utils/formatters';
import { canCreateData } from '../../utils/permissions';
import { KpiMatchedMeetingsModal } from '../kpi/KpiMatchedMeetingsModal';

interface DashboardViewProps {
  onNavigate: (tab: ActiveTab) => void;
  onQuickCreateMeeting: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  onNavigate,
  onQuickCreateMeeting,
}) => {
  const { db, selectedYear, mode, currentProfile } = useData();
  const canCreate = mode === 'demo' || canCreateData(currentProfile?.role);
  const [detailKpi, setDetailKpi] = React.useState<(typeof db.kpis)[number] | null>(null);

  const yearMeetings = useMemo(
    () =>
      db.meetings
        .filter((m) => m.year === selectedYear)
        .sort((a, b) => `${b.mt_date} ${b.mt_time}`.localeCompare(`${a.mt_date} ${a.mt_time}`)),
    [db.meetings, selectedYear]
  );

  const yearKpis = useMemo(
    () => db.kpis.filter((k) => k.year === selectedYear),
    [db.kpis, selectedYear]
  );

  const yearTypes = useMemo(
    () => db.meeting_types.filter((t) => t.year === selectedYear),
    [db.meeting_types, selectedYear]
  );

  const typeMap = useMemo(
    () => new Map(yearTypes.map((t) => [t.type_id, t])),
    [yearTypes]
  );

  // 計算每個 KPI 達成場次與關聯會議
  const { kpiStats, kpiMeetingsMap } = useMemo(() => {
    const map = new Map<string, typeof yearMeetings>();
    for (const m of yearMeetings) {
      const mType = typeMap.get(m.mt_type);
      if (!mType) continue;
      for (const kpiId of mType.kpi_ids) {
        const list = map.get(kpiId) || [];
        list.push(m);
        map.set(kpiId, list);
      }
    }
    const stats = yearKpis.map((kpi) => {
      const achieved = (map.get(kpi.kpi_id) || []).length;
      const pct = kpi.target_qty > 0 ? Math.min(100, Math.round((achieved / kpi.target_qty) * 100)) : 0;
      return { kpi, achieved, pct };
    });
    return { kpiStats: stats, kpiMeetingsMap: map };
  }, [yearKpis, yearMeetings, typeMap]);

  const totalParticipants = useMemo(
    () => yearMeetings.reduce((acc, m) => acc + getMeetingTotalCount(m), 0),
    [yearMeetings]
  );

  const avgKpiRate = useMemo(() => {
    if (kpiStats.length === 0) return 0;
    const sum = kpiStats.reduce((acc, item) => acc + item.pct, 0);
    return Math.round(sum / kpiStats.length);
  }, [kpiStats]);

  // 2026+ 四大參與結構統計
  const attendanceBreakdown = useMemo(() => {
    if (isExpandedAttendanceYear(selectedYear)) {
      const sums = { internal: 0, crossSchool: 0, field: 0, others: 0 };
      for (const m of yearMeetings) {
        const sub = getMeetingGroupSubtotals(m);
        sums.internal += sub.internal;
        sums.crossSchool += sub.crossSchool;
        sums.field += sub.field;
        sums.others += sub.others;
      }
      return [
        { label: '校內師生與助理', count: sums.internal, barClass: 'bg-rosewood-500' },
        { label: '跨校合作夥伴', count: sums.crossSchool, barClass: 'bg-sage-500' },
        { label: '場域夥伴', count: sums.field, barClass: 'bg-honey-500' },
        { label: '政府與 NPO/NGO', count: sums.others, barClass: 'bg-plum-500' },
      ];
    }
    return [
      {
        label: '本校教師',
        count: yearMeetings.reduce((s, m) => s + (m.in_teacher_cnt || 0), 0),
        barClass: 'bg-rosewood-500',
      },
      {
        label: '助理與學生',
        count: yearMeetings.reduce(
          (s, m) => s + (m.assistant_cnt || 0) + (m.student_cnt || 0),
          0
        ),
        barClass: 'bg-sage-500',
      },
      {
        label: '校外專家',
        count: yearMeetings.reduce((s, m) => s + (m.consultant_cnt || 0), 0),
        barClass: 'bg-honey-500',
      },
      {
        label: '他校教師',
        count: yearMeetings.reduce((s, m) => s + (m.other_teacher_cnt || 0), 0),
        barClass: 'bg-plum-500',
      },
    ];
  }, [yearMeetings, selectedYear]);

  const totalSpecialRecords =
    db.usr_awards.length + db.competitions.length + db.teacher_communities.length;

  return (
    <div className="space-y-6">
      {/* 歡迎橫幅與快速操作 */}
      <div className="bg-gradient-to-r from-rosewood-50 via-white to-linen-50 rounded-3xl p-6 sm:p-7 border border-rosewood-100 shadow-card flex flex-col md:flex-row md:items-center md:justify-between gap-5">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-rosewood-200 text-rosewood-700 text-xs font-semibold mb-2.5">
            <Sparkles className="w-3.5 h-3.5" />
            {selectedYear} 年度行政紀錄工作台
          </div>
          <h1 className="text-2xl font-bold text-stone-800 tracking-tight">
            {selectedYear} 年度會議與計畫績效總覽
          </h1>
          <p className="text-sm text-stone-600 mt-1.5">
            所有會議人數、KPI 達成率與獲獎紀錄皆已自動彙整，點擊右側按鈕即可快速登錄新會議。
          </p>
        </div>

        {canCreate && (
          <button
            type="button"
            onClick={onQuickCreateMeeting}
            className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl bg-rosewood-500 hover:bg-rosewood-600 text-white font-semibold shadow-sm transition-all active:scale-[0.98] shrink-0"
          >
            <Plus className="w-5 h-5" />
            新增一筆會議紀錄
          </button>
        )}
      </div>

      {/* 四大指標卡片 */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => onNavigate('meetings')}
          className="text-left bg-white rounded-3xl p-5 border border-linen-300 shadow-card hover:border-rosewood-300 transition-all group"
        >
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-stone-500">{selectedYear} 年會議場次</span>
            <div className="w-10 h-10 rounded-2xl bg-rosewood-50 text-rosewood-600 flex items-center justify-center">
              <CalendarDays className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-bold text-stone-800">{yearMeetings.length}</span>
            <span className="text-sm text-stone-500">場</span>
          </div>
          <div className="mt-2 text-xs text-rosewood-600 font-medium flex items-center gap-1 group-hover:translate-x-0.5 transition-transform">
            查看全部會議 <ChevronRight className="w-3.5 h-3.5" />
          </div>
        </button>

        <div className="bg-white rounded-3xl p-5 border border-linen-300 shadow-card">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-stone-500">累計參與總人次</span>
            <div className="w-10 h-10 rounded-2xl bg-sage-50 text-sage-600 flex items-center justify-center">
              <Users className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-bold text-stone-800">{totalParticipants}</span>
            <span className="text-sm text-stone-500">人次</span>
          </div>
          <div className="mt-2 text-xs text-stone-500">
            平均每場{' '}
            {yearMeetings.length > 0 ? Math.round(totalParticipants / yearMeetings.length) : 0} 人出席
          </div>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('kpi')}
          className="text-left bg-white rounded-3xl p-5 border border-linen-300 shadow-card hover:border-honey-500 transition-all group"
        >
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-stone-500">KPI 平均達成率</span>
            <div className="w-10 h-10 rounded-2xl bg-honey-50 text-honey-600 flex items-center justify-center">
              <Target className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-bold text-stone-800">{avgKpiRate}%</span>
            <span className="text-sm text-stone-500">共 {yearKpis.length} 項指標</span>
          </div>
          <div className="mt-2 text-xs text-honey-600 font-medium flex items-center gap-1 group-hover:translate-x-0.5 transition-transform">
            檢視 KPI 達成明細 <ChevronRight className="w-3.5 h-3.5" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('records')}
          className="text-left bg-white rounded-3xl p-5 border border-linen-300 shadow-card hover:border-plum-500 transition-all group"
        >
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-stone-500">獲獎與社群特色紀錄</span>
            <div className="w-10 h-10 rounded-2xl bg-plum-50 text-plum-600 flex items-center justify-center">
              <Award className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-bold text-stone-800">{totalSpecialRecords}</span>
            <span className="text-sm text-stone-500">筆成果</span>
          </div>
          <div className="mt-2 text-xs text-plum-600 font-medium flex items-center gap-1 group-hover:translate-x-0.5 transition-transform">
            管理 USR、競賽與社群 <ChevronRight className="w-3.5 h-3.5" />
          </div>
        </button>
      </div>

      {/* 下方雙欄：KPI 進度 + 參與人數分布 */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* KPI 目標進度 */}
        <div className="lg:col-span-2 bg-white rounded-3xl p-6 border border-linen-300 shadow-card">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h2 className="text-base font-bold text-stone-800">
                {selectedYear} 年度計畫 KPI 達成進度
              </h2>
              <p className="text-xs text-stone-500 mt-0.5">
                依據「會議性質」自動統計各指標已舉辦場次
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('kpi')}
              className="text-xs font-semibold text-rosewood-600 hover:text-rosewood-700"
            >
              管理指標設定 →
            </button>
          </div>

          {kpiStats.length === 0 ? (
            <div className="py-10 text-center text-stone-400 text-sm bg-linen-50 rounded-2xl border border-dashed border-linen-300">
              {selectedYear} 年度尚未建立 KPI 指標項目
            </div>
          ) : (
            <div className="space-y-4">
              {kpiStats.map(({ kpi, achieved, pct }) => (
                <button
                  key={kpi.kpi_id}
                  type="button"
                  onClick={() => setDetailKpi(kpi)}
                  title="點擊查看關聯會議明細"
                  className="w-full text-left p-4 rounded-2xl bg-linen-50/80 border border-linen-200 hover:border-rosewood-300 hover:bg-rosewood-50/40 transition-all space-y-2 cursor-pointer"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5 mb-1">
                        <span className="px-2 py-0.5 rounded-lg bg-white border border-linen-300 text-[11px] font-semibold text-stone-600">
                          {kpi.project_name}
                        </span>
                        <span className="text-xs text-stone-500">{kpi.plan_name}</span>
                      </div>
                      <p className="text-sm font-semibold text-stone-800">{kpi.kpi_desc}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="text-base font-bold text-stone-800">{achieved}</span>
                      <span className="text-xs text-stone-500"> / {kpi.target_qty} 場</span>
                      <div
                        className={`text-xs font-bold ${
                          pct >= 100
                            ? 'text-sage-600'
                            : pct >= 50
                              ? 'text-honey-600'
                              : 'text-rosewood-600'
                        }`}
                      >
                        {pct}%
                      </div>
                    </div>
                  </div>
                  <div className="h-2.5 w-full bg-linen-200 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        pct >= 100 ? 'bg-sage-500' : pct >= 50 ? 'bg-honey-500' : 'bg-rosewood-500'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* 參與者結構分布 */}
        <div className="bg-white rounded-3xl p-6 border border-linen-300 shadow-card flex flex-col justify-between">
          <div>
            <h2 className="text-base font-bold text-stone-800">參與人員組成分布</h2>
            <p className="text-xs text-stone-500 mt-0.5">
              {isExpandedAttendanceYear(selectedYear)
                ? '依 2026 新制四大類別統計人次'
                : '依 2025 舊制人員分類統計人次'}
            </p>

            <div className="mt-5 space-y-4">
              {attendanceBreakdown.map((row) => {
                const ratio =
                  totalParticipants > 0 ? Math.round((row.count / totalParticipants) * 100) : 0;
                return (
                  <div key={row.label} className="space-y-1.5">
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-medium text-stone-700">{row.label}</span>
                      <span className="font-bold text-stone-800">
                        {row.count} 人 <span className="text-xs font-normal text-stone-400">({ratio}%)</span>
                      </span>
                    </div>
                    <div className="h-2 bg-linen-200 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${row.barClass}`}
                        style={{ width: `${ratio}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-linen-200 text-xs text-stone-500 flex items-center justify-between">
            <span>人員名冊總數</span>
            <span className="font-bold text-stone-700">{db.staff.length} 位</span>
          </div>
        </div>
      </div>

      {/* 最近會議紀錄 */}
      <div className="bg-white rounded-3xl p-6 border border-linen-300 shadow-card">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-bold text-stone-800">最近登錄的會議紀錄</h2>
          <button
            type="button"
            onClick={() => onNavigate('meetings')}
            className="text-xs font-semibold text-rosewood-600 hover:text-rosewood-700"
          >
            檢視完整列表 →
          </button>
        </div>

        {yearMeetings.length === 0 ? (
          <div className="py-10 text-center text-stone-400 text-sm">
            尚無 {selectedYear} 年會議紀錄，請點擊上方「新增一筆會議紀錄」。
          </div>
        ) : (
          <div className="divide-y divide-linen-200">
            {yearMeetings.slice(0, 5).map((m) => {
              const typeObj = typeMap.get(m.mt_type);
              const total = getMeetingTotalCount(m);
              return (
                <div
                  key={m.mt_id}
                  className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rosewood-50 text-rosewood-700">
                        {typeObj?.type_name || '未分類性質'}
                      </span>
                      <span className="font-semibold text-stone-800">{m.mt_name}</span>
                    </div>
                    <p className="text-xs text-stone-500 mt-1">
                      {formatDisplayDate(m.mt_date)} ・ {formatDisplayTime(m.mt_time)}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="px-3 py-1 rounded-xl bg-linen-100 text-stone-700 text-xs font-semibold">
                      共 {total} 人參與
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
      {/* KPI 關聯會議明細開窗 */}
      <KpiMatchedMeetingsModal
        open={detailKpi !== null}
        onClose={() => setDetailKpi(null)}
        kpi={detailKpi}
        meetings={detailKpi ? kpiMeetingsMap.get(detailKpi.kpi_id) || [] : []}
        typeMap={typeMap}
      />
    </div>
  );
};
