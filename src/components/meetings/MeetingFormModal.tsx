import React, { useEffect, useMemo, useState } from 'react';
import { Plus, Trash2, Users, Tag, CheckCircle2 } from 'lucide-react';
import { Modal } from '../common/Modal';
import { NumberStepper } from '../common/NumberStepper';
import { DatePickerField } from '../pickers/DatePickerModal';
import { TimePickerField } from '../pickers/TimePickerModal';
import { useData } from '../../context/DataContext';
import {
  MEETING_ROLES,
  MeetingParticipant,
  MeetingRecord,
} from '../../types/models';
import {
  generateId,
  getMeetingGroupSubtotals,
  getMeetingTotalCount,
  getTodayIso,
  isExpandedAttendanceYear,
} from '../../utils/formatters';

interface MeetingFormModalProps {
  open: boolean;
  onClose: () => void;
  editingMeeting: MeetingRecord | null;
}

function createBlankMeeting(year: number, defaultTypeId: string): MeetingRecord {
  const today = getTodayIso();
  const defaultDate = today.startsWith(String(year)) ? today : `${year}-05-01`;
  return {
    mt_id: generateId(`MT-${year}`),
    year,
    mt_date: defaultDate,
    mt_time: '14:00',
    mt_type: defaultTypeId,
    mt_name: '',
    in_teacher_cnt: 0,
    assistant_cnt: 0,
    student_cnt: 0,
    consultant_cnt: 0,
    in_assistant_cnt: 0,
    in_student_cnt: 0,
    other_teacher_cnt: 0,
    other_assistant_cnt: 0,
    other_student_cnt: 0,
    local_residents_cnt: 0,
    center_gov_cnt: 0,
    local_gov_cnt: 0,
    ngo_cnt: 0,
    mt_note: '',
  };
}

export const MeetingFormModal: React.FC<MeetingFormModalProps> = ({
  open,
  onClose,
  editingMeeting,
}) => {
  const { db, selectedYear, saveMeetingWithParticipants, showToast } = useData();

  const activeYear = editingMeeting ? editingMeeting.year : selectedYear;
  const yearTypes = useMemo(
    () => db.meeting_types.filter((t) => t.year === activeYear),
    [db.meeting_types, activeYear]
  );
  const yearKpiMap = useMemo(
    () => new Map(db.kpis.filter((k) => k.year === activeYear).map((k) => [k.kpi_id, k])),
    [db.kpis, activeYear]
  );

  const [form, setForm] = useState<MeetingRecord>(() =>
    createBlankMeeting(activeYear, yearTypes[0]?.type_id || '')
  );
  const [participants, setParticipants] = useState<MeetingParticipant[]>([]);
  const [pickStaffId, setPickStaffId] = useState<string>('');
  const [pickRole, setPickRole] = useState<string>(MEETING_ROLES[0]);
  const [saving, setSaving] = useState(false);

  const activeStaff = db.staff;

  useEffect(() => {
    if (!open) return;
    if (editingMeeting) {
      setForm({ ...editingMeeting });
      setParticipants(
        db.meeting_participants.filter((p) => p.mt_id_from === editingMeeting.mt_id)
      );
    } else {
      setForm(createBlankMeeting(selectedYear, yearTypes[0]?.type_id || ''));
      setParticipants([]);
    }
    setPickStaffId(activeStaff[0]?.person_id || '');
    setPickRole(MEETING_ROLES[0]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, editingMeeting, selectedYear]);

  // 依據所選會議日期自動同步年度（若使用者於開窗選到不同年份）
  const handleDateChange = (iso: string) => {
    const nextYear = iso ? Number(iso.slice(0, 4)) : form.year;
    setForm((prev) => ({
      ...prev,
      mt_date: iso,
      year: !Number.isNaN(nextYear) && nextYear >= 2020 ? nextYear : prev.year,
    }));
  };

  const currentYearTypes = useMemo(
    () => db.meeting_types.filter((t) => t.year === form.year),
    [db.meeting_types, form.year]
  );

  const selectedTypeObj = useMemo(
    () => currentYearTypes.find((t) => t.type_id === form.mt_type),
    [currentYearTypes, form.mt_type]
  );

  const linkedKpis = useMemo(() => {
    if (!selectedTypeObj) return [];
    return selectedTypeObj.kpi_ids
      .map((id) => yearKpiMap.get(id) || db.kpis.find((k) => k.kpi_id === id))
      .filter((k): k is NonNullable<typeof k> => Boolean(k));
  }, [selectedTypeObj, yearKpiMap, db.kpis]);

  const handleAddParticipant = () => {
    const staff = db.staff.find((s) => s.person_id === pickStaffId);
    if (!staff) {
      showToast('請先選擇一位人員', 'error');
      return;
    }
    const duplicate = participants.some(
      (p) => p.person_id === staff.person_id && p.role === pickRole
    );
    if (duplicate) {
      showToast(`「${staff.person_name}」已以「${pickRole}」身份加入名單`, 'info');
      return;
    }
    setParticipants((prev) => [
      ...prev,
      {
        row_id: generateId('MP'),
        year: form.year,
        mt_id_from: form.mt_id,
        role: pickRole,
        person_id: staff.person_id,
        person_name: staff.person_name,
      },
    ]);
  };

  const handleRemoveParticipant = (rowId: string) => {
    setParticipants((prev) => prev.filter((p) => p.row_id !== rowId));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.mt_name.trim()) {
      showToast('請填寫會議名稱', 'error');
      return;
    }
    if (!form.mt_date) {
      showToast('請點選會議日期', 'error');
      return;
    }
    if (!form.mt_time) {
      showToast('請點選會議時間', 'error');
      return;
    }
    setSaving(true);
    try {
      const normalizedParticipants = participants.map((p) => ({
        ...p,
        year: form.year,
        mt_id_from: form.mt_id,
      }));
      await saveMeetingWithParticipants(form, normalizedParticipants);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const expanded = isExpandedAttendanceYear(form.year);
  const subtotals = getMeetingGroupSubtotals(form);
  const grandTotal = getMeetingTotalCount(form);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editingMeeting ? '編輯會議紀錄' : `新增 ${selectedYear} 年度會議紀錄`}
      subtitle={
        expanded
          ? '目前採用 2026+ 新制人數統計（校內、跨校、場域、政府與 NPO）'
          : '目前採用 2025 舊制五欄人數統計'
      }
      maxWidthClass="max-w-4xl"
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 rounded-2xl text-sm font-medium text-stone-600 hover:bg-linen-200 transition-colors"
          >
            取消
          </button>
          <button
            type="submit"
            form="meeting-record-form"
            disabled={saving}
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-2xl bg-rosewood-500 hover:bg-rosewood-600 text-white text-sm font-semibold shadow-sm transition-colors disabled:opacity-50"
          >
            <CheckCircle2 className="w-4 h-4" />
            {saving ? '儲存中...' : '儲存會議紀錄'}
          </button>
        </>
      }
    >
      <form id="meeting-record-form" onSubmit={handleSubmit} className="space-y-7">
        {/* 區塊一：基本資訊 */}
        <section className="space-y-4">
          <div className="flex items-center gap-2">
            <span className="w-6 h-6 rounded-full bg-rosewood-500 text-white text-xs font-bold flex items-center justify-center">
              1
            </span>
            <h3 className="text-base font-bold text-stone-800">會議基本資訊</h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <DatePickerField
              label="會議日期"
              value={form.mt_date}
              onChange={handleDateChange}
              required
            />
            <TimePickerField
              label="會議時間"
              value={form.mt_time}
              onChange={(t) => setForm((prev) => ({ ...prev, mt_time: t }))}
              required
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-stone-700 mb-1.5">
                會議名稱 <span className="text-rosewood-500">*</span>
              </label>
              <input
                type="text"
                value={form.mt_name}
                onChange={(e) => setForm((prev) => ({ ...prev, mt_name: e.target.value }))}
                placeholder="例如：春季社區場域夥伴共識會議"
                className="w-full px-4 py-3 rounded-2xl border border-linen-300 bg-white focus:border-rosewood-500 focus:ring-2 focus:ring-rosewood-100 outline-none text-sm"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-stone-700 mb-1.5">
                會議性質（對應計畫 KPI）
              </label>
              <select
                value={form.mt_type}
                onChange={(e) => setForm((prev) => ({ ...prev, mt_type: e.target.value }))}
                className="w-full px-4 py-3 rounded-2xl border border-linen-300 bg-white focus:border-rosewood-500 focus:ring-2 focus:ring-rosewood-100 outline-none text-sm"
              >
                <option value="">請選擇會議性質</option>
                {currentYearTypes.map((t) => (
                  <option key={t.type_id} value={t.type_id}>
                    {t.type_name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* 顯示自動連動之 KPI */}
          {linkedKpis.length > 0 && (
            <div className="p-3.5 rounded-2xl bg-sage-50 border border-sage-200 flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 text-xs font-bold text-sage-700">
                <Tag className="w-3.5 h-3.5" />
                此會議性質將自動計入以下 KPI：
              </span>
              {linkedKpis.map((k) => (
                <span
                  key={k.kpi_id}
                  className="px-2.5 py-1 rounded-xl bg-white border border-sage-200 text-xs font-medium text-sage-700"
                >
                  {k.kpi_desc}
                </span>
              ))}
            </div>
          )}
        </section>

        {/* 區塊二：出席人數統計 */}
        <section className="space-y-4 pt-5 border-t border-linen-200">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-sage-500 text-white text-xs font-bold flex items-center justify-center">
                2
              </span>
              <h3 className="text-base font-bold text-stone-800">出席人數統計</h3>
            </div>
            <div className="px-4 py-1.5 rounded-2xl bg-rosewood-50 border border-rosewood-200 text-rosewood-700 text-sm font-bold">
              總參與人數：{grandTotal} 人
            </div>
          </div>

          {expanded ? (
            <div className="space-y-4">
              {/* 校內參與 */}
              <div className="p-4 rounded-2xl bg-rosewood-50/50 border border-rosewood-100 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-rosewood-700">校內參與</span>
                  <span className="text-xs font-semibold text-rosewood-600">
                    小計 {subtotals.internal} 人
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <NumberStepper
                    label="校內教師"
                    value={form.in_teacher_cnt}
                    onChange={(v) => setForm((p) => ({ ...p, in_teacher_cnt: v }))}
                    accent="rosewood"
                  />
                  <NumberStepper
                    label="校內助理"
                    value={form.in_assistant_cnt}
                    onChange={(v) => setForm((p) => ({ ...p, in_assistant_cnt: v }))}
                    accent="rosewood"
                  />
                  <NumberStepper
                    label="校內學生"
                    value={form.in_student_cnt}
                    onChange={(v) => setForm((p) => ({ ...p, in_student_cnt: v }))}
                    accent="rosewood"
                  />
                </div>
              </div>

              {/* 跨校參與 */}
              <div className="p-4 rounded-2xl bg-sage-50/60 border border-sage-100 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-sage-700">跨校參與</span>
                  <span className="text-xs font-semibold text-sage-600">
                    小計 {subtotals.crossSchool} 人
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <NumberStepper
                    label="跨校教師"
                    value={form.other_teacher_cnt}
                    onChange={(v) => setForm((p) => ({ ...p, other_teacher_cnt: v }))}
                    accent="sage"
                  />
                  <NumberStepper
                    label="跨校助理"
                    value={form.other_assistant_cnt}
                    onChange={(v) => setForm((p) => ({ ...p, other_assistant_cnt: v }))}
                    accent="sage"
                  />
                  <NumberStepper
                    label="跨校學生"
                    value={form.other_student_cnt}
                    onChange={(v) => setForm((p) => ({ ...p, other_student_cnt: v }))}
                    accent="sage"
                  />
                </div>
              </div>

              {/* 場域與其他參與 */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                <div className="p-4 rounded-2xl bg-honey-50/70 border border-honey-100 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-honey-600">場域參與</span>
                    <span className="text-xs font-semibold text-honey-600">
                      小計 {subtotals.field} 人
                    </span>
                  </div>
                  <NumberStepper
                    label="場域夥伴"
                    value={form.local_residents_cnt}
                    onChange={(v) => setForm((p) => ({ ...p, local_residents_cnt: v }))}
                    accent="honey"
                  />
                </div>

                <div className="lg:col-span-2 p-4 rounded-2xl bg-plum-50/70 border border-plum-100 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-plum-600">其他參與（公部門與 NPO）</span>
                    <span className="text-xs font-semibold text-plum-600">
                      小計 {subtotals.others} 人
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <NumberStepper
                      label="中央政府"
                      value={form.center_gov_cnt}
                      onChange={(v) => setForm((p) => ({ ...p, center_gov_cnt: v }))}
                      accent="plum"
                    />
                    <NumberStepper
                      label="地方政府"
                      value={form.local_gov_cnt}
                      onChange={(v) => setForm((p) => ({ ...p, local_gov_cnt: v }))}
                      accent="plum"
                    />
                    <NumberStepper
                      label="NPO / NGO"
                      value={form.ngo_cnt}
                      onChange={(v) => setForm((p) => ({ ...p, ngo_cnt: v }))}
                      accent="plum"
                    />
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="p-4 rounded-2xl bg-linen-50 border border-linen-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <NumberStepper
                label="本校教師人數"
                value={form.in_teacher_cnt}
                onChange={(v) => setForm((p) => ({ ...p, in_teacher_cnt: v }))}
              />
              <NumberStepper
                label="助理人數"
                value={form.assistant_cnt}
                onChange={(v) => setForm((p) => ({ ...p, assistant_cnt: v }))}
              />
              <NumberStepper
                label="學生人數"
                value={form.student_cnt}
                onChange={(v) => setForm((p) => ({ ...p, student_cnt: v }))}
              />
              <NumberStepper
                label="校外專家人數"
                value={form.consultant_cnt}
                onChange={(v) => setForm((p) => ({ ...p, consultant_cnt: v }))}
              />
              <NumberStepper
                label="他校教師人數"
                value={form.other_teacher_cnt}
                onChange={(v) => setForm((p) => ({ ...p, other_teacher_cnt: v }))}
              />
            </div>
          )}
        </section>

        {/* 區塊三：會議參與人員明細 */}
        <section className="space-y-4 pt-5 border-t border-linen-200">
          <div className="flex items-center gap-2">
            <span className="w-6 h-6 rounded-full bg-plum-500 text-white text-xs font-bold flex items-center justify-center">
              3
            </span>
            <h3 className="text-base font-bold text-stone-800">會議參與人員明細（關聯人員名冊）</h3>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5 bg-linen-50 p-3.5 rounded-2xl border border-linen-200">
            <select
              value={pickRole}
              onChange={(e) => setPickRole(e.target.value)}
              className="sm:w-40 px-3.5 py-2.5 rounded-xl border border-linen-300 bg-white text-sm font-medium outline-none focus:border-plum-500"
            >
              {MEETING_ROLES.map((role) => (
                <option key={role} value={role}>
                  {role}
                </option>
              ))}
            </select>

            <select
              value={pickStaffId}
              onChange={(e) => setPickStaffId(e.target.value)}
              className="flex-1 px-3.5 py-2.5 rounded-xl border border-linen-300 bg-white text-sm font-medium outline-none focus:border-plum-500"
            >
              <option value="">選擇人員...</option>
              {activeStaff.map((s) => (
                <option key={s.person_id} value={s.person_id}>
                  {s.person_name}（{s.department} ・ {s.job_title}）
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={handleAddParticipant}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-plum-500 hover:bg-plum-600 text-white text-sm font-semibold transition-colors shrink-0"
            >
              <Plus className="w-4 h-4" />
              加入名單
            </button>
          </div>

          {participants.length === 0 ? (
            <div className="text-center py-5 text-xs text-stone-400 bg-white rounded-2xl border border-dashed border-linen-300">
              尚未加入參與人員，可於上方下拉選擇人員與角色後點擊「加入名單」。
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              {participants.map((p) => (
                <div
                  key={p.row_id}
                  className="inline-flex items-center gap-2 pl-3 pr-2 py-1.5 rounded-xl bg-white border border-linen-300 shadow-sm text-sm"
                >
                  <Users className="w-3.5 h-3.5 text-plum-500" />
                  <span className="px-2 py-0.5 rounded-lg bg-plum-50 text-plum-600 text-xs font-semibold">
                    {p.role}
                  </span>
                  <span className="font-medium text-stone-800">{p.person_name}</span>
                  <button
                    type="button"
                    onClick={() => handleRemoveParticipant(p.row_id)}
                    aria-label={`移除${p.person_name}`}
                    className="p-1 rounded-lg text-stone-400 hover:text-rosewood-600 hover:bg-rosewood-50 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* 區塊四：備註 */}
        <section className="space-y-2 pt-5 border-t border-linen-200">
          <div className="flex items-center gap-2">
            <span className="w-6 h-6 rounded-full bg-honey-500 text-white text-xs font-bold flex items-center justify-center">
              4
            </span>
            <h3 className="text-base font-bold text-stone-800">會議重點與備註</h3>
          </div>
          <textarea
            rows={3}
            value={form.mt_note}
            onChange={(e) => setForm((p) => ({ ...p, mt_note: e.target.value }))}
            placeholder="可記錄重要決議、待辦追蹤事項或核銷提醒..."
            className="w-full px-4 py-3 rounded-2xl border border-linen-300 bg-white focus:border-rosewood-500 focus:ring-2 focus:ring-rosewood-100 outline-none text-sm leading-relaxed"
          />
        </section>
      </form>
    </Modal>
  );
};
