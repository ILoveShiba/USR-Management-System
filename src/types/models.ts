// 統一 Firestore Collections 結構（整合 2025、2026 及未來年度擴充）

export type CollectionKey =
  | 'staff'
  | 'meetings'
  | 'meeting_participants'
  | 'kpis'
  | 'meeting_types'
  | 'usr_awards'
  | 'competitions'
  | 'teacher_communities'
  | 'authorized_users';

export type UserRole = 'level3' | 'level2' | 'level1' | 'admin' | 'editor';

export type NormalizedUserRole = 'level3' | 'level2' | 'level1';

// 授權存取系統之 Google 帳號清單
export interface AuthorizedUser {
  email: string; // 小寫 Google Email（作為文件 ID）
  display_name: string;
  role: UserRole;
  is_active: boolean;
  added_at: string;
  added_by: string;
}

// 原 ps001：人員基本資料
export interface StaffMember {
  person_id: string;
  person_name: string;
  job_title: string;
  department: string;
  phone?: string;
  email?: string;
  created_by?: string;
  updated_by?: string;
}

// 原 mt001 / mt001_2026 統一模型：年度會議紀錄表
export interface MeetingRecord {
  mt_id: string;
  year: number;
  mt_date: string; // YYYY-MM-DD
  mt_time: string; // HH:mm
  mt_type: string; // 關聯 meeting_types.type_id
  mt_name: string;

  // 校內參與（2025 與 2026+ 共用 in_teacher_cnt）
  in_teacher_cnt: number;
  // 2025 年舊制欄位
  assistant_cnt: number;
  student_cnt: number;
  consultant_cnt: number;
  // 2026 年起新制欄位（校內）
  in_assistant_cnt: number;
  in_student_cnt: number;
  // 跨校參與（2025 與 2026+ 共用 other_teacher_cnt）
  other_teacher_cnt: number;
  other_assistant_cnt: number;
  other_student_cnt: number;
  // 場域參與（2026+）
  local_residents_cnt: number;
  // 其他參與（2026+）
  center_gov_cnt: number;
  local_gov_cnt: number;
  ngo_cnt: number;

  mt_note: string;
  created_by?: string;
  updated_by?: string;
}

// 原 mt002 / mt002_2026 統一模型：會議參與人員明細
export interface MeetingParticipant {
  row_id: string;
  year: number;
  mt_id_from: string;
  role: string;
  person_id: string;
  person_name: string;
}

// 原 kpi001 / kpi001_2026 統一模型：KPI 目標與達成值
export interface KpiItem {
  kpi_id: string;
  year: number;
  project_name: string;
  plan_name: string;
  kpi_desc: string;
  target_qty: number;
  kpi_note: string;
  created_by?: string;
  updated_by?: string;
}

// 原 kpi002 / kpi002_2026 統一模型：會議性質（活動類別）與 KPI 關聯（上限 10 項）
export interface MeetingType {
  type_id: string;
  year: number;
  type_name: string;
  kpi_ids: string[];
  created_by?: string;
  updated_by?: string;
}

// 原 rec001：USR 服務優良獎項紀錄表
export interface UsrAwardRecord {
  rec_id: string;
  rec_year: string; // 學年度或日期（開窗選取）
  group: string; // 所屬單位 / 系所
  person_name: string;
  identity: string; // 身份別
  created_by?: string;
  updated_by?: string;
}

// 原 rec002：校外競賽獲獎紀錄表
export interface CompetitionRecord {
  rec_id: string;
  rec_type: string; // 類別
  rec_year: string; // 年度（西元）或日期（開窗選取）
  organizer: string; // 主辦單位
  competition_name: string; // 競賽名稱
  award_name: string; // 獎項名稱
  award_group: string; // 獲獎單位團體
  funding: string; // 補助參賽經費
  created_by?: string;
  updated_by?: string;
}

// 原 rec003：教師社群紀錄表
export interface TeacherCommunityRecord {
  rec_id: string;
  rec_year: string; // 年度（西元）或日期（開窗選取）
  rec_type: string; // 類別
  group_name: string; // 教師社群名稱
  organizer_id: string; // 社群主持人編號（關聯 staff.person_id）
  organizer_name: string; // 社群主持人名稱
  teams: string; // 計畫團隊
  person_number: number; // 參與成員數
  group: string; // 名單
  created_by?: string;
  updated_by?: string;
}

export interface AppDatabase {
  staff: StaffMember[];
  meetings: MeetingRecord[];
  meeting_participants: MeetingParticipant[];
  kpis: KpiItem[];
  meeting_types: MeetingType[];
  usr_awards: UsrAwardRecord[];
  competitions: CompetitionRecord[];
  teacher_communities: TeacherCommunityRecord[];
  authorized_users: AuthorizedUser[];
}

export interface FirebaseConfigData {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
}

export type ActiveTab =
  | 'dashboard'
  | 'meetings'
  | 'kpi'
  | 'staff'
  | 'records'
  | 'users';

export type RecordSubTab = 'usr_awards' | 'competitions' | 'teacher_communities';

export const MEETING_ROLES = [
  '主持人',
  '協同主持人',
  '專家學者',
  '教師',
  '行政人員',
  '計畫助理',
  '會議紀錄',
  '報告人',
  '出席人員',
  '列席人員',
  '場域聯絡人',
] as const;

export const USR_IDENTITIES = [
  '教師',
  '專任教師',
  '兼任教師',
  '專任助理',
  '專案助理',
  '職員',
  '行政人員',
  '學生',
  '場域夥伴',
] as const;

export const COMPETITION_TYPES = [
  'USR',
  '永續',
  '全國性競賽',
  '國際競賽',
  '產學創新競賽',
  'USR 社會實踐獎',
  '學生專題競賽',
  '其他競賽',
] as const;

export const COMMUNITY_TYPES = [
  '教師社群',
  'USR 實踐社群',
  '跨領域教學社群',
  '產學共備社群',
  '課程創新社群',
  '地方創生社群',
] as const;
