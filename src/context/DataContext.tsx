import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Firestore } from 'firebase/firestore';
import { Auth, User } from 'firebase/auth';
import {
  AppDatabase,
  AuthorizedUser,
  CollectionKey,
  CompetitionRecord,
  FirebaseConfigData,
  KpiItem,
  MeetingParticipant,
  MeetingRecord,
  MeetingType,
  StaffMember,
  TeacherCommunityRecord,
  UsrAwardRecord,
} from '../types/models';
import {
  canCreateData,
  canModifyRecord,
  isLevel3Admin,
} from '../utils/permissions';
import {
  initFirebaseDb,
  resetFirebaseInstance,
  saveRuntimeFirebaseConfig,
  signInWithGoogle,
  signOutGoogle,
  subscribeAuthState,
} from '../services/firebase';
import {
  COLLECTION_ID_FIELD,
  CollectionItemMap,
  deleteFirestoreItem,
  deleteMeetingWithParticipantsFirestore,
  loadLocalDemoDb,
  resetLocalDemoDb,
  saveLocalDemoDb,
  saveMeetingWithParticipantsFirestore,
  seedDatabaseToFirestore,
  subscribeFirestoreDatabase,
  upsertFirestoreItem,
  verifyOrBootstrapGoogleUser,
} from '../services/dataService';

interface ToastMessage {
  id: number;
  type: 'success' | 'error' | 'info';
  text: string;
}

export type AuthGateStatus =
  | 'checking'
  | 'unauthenticated'
  | 'unauthorized'
  | 'authorized'
  | 'demo';

interface DataContextValue {
  db: AppDatabase;
  loading: boolean;
  mode: 'firebase' | 'demo';
  firebaseProjectId: string | null;
  firebaseSource: 'env' | 'runtime' | 'none';
  connectionError: string | null;

  // Google 登入與帳號驗證狀態
  authStatus: AuthGateStatus;
  currentUser: User | null;
  currentProfile: AuthorizedUser | null;
  authError: string | null;
  loginWithGoogle: () => Promise<void>;
  logoutGoogle: () => Promise<void>;

  selectedYear: number;
  setSelectedYear: (year: number) => void;
  availableYears: number[];
  addCustomYear: (year: number) => void;
  toast: ToastMessage | null;
  showToast: (text: string, type?: 'success' | 'error' | 'info') => void;

  // CRUD
  upsertStaff: (item: StaffMember) => Promise<void>;
  deleteStaff: (personId: string) => Promise<void>;

  saveMeetingWithParticipants: (
    meeting: MeetingRecord,
    participants: MeetingParticipant[]
  ) => Promise<void>;
  deleteMeeting: (mtId: string) => Promise<void>;

  upsertKpi: (item: KpiItem) => Promise<void>;
  deleteKpi: (kpiId: string) => Promise<void>;

  upsertMeetingType: (item: MeetingType) => Promise<void>;
  deleteMeetingType: (typeId: string) => Promise<void>;

  upsertUsrAward: (item: UsrAwardRecord) => Promise<void>;
  deleteUsrAward: (recId: string) => Promise<void>;

  upsertCompetition: (item: CompetitionRecord) => Promise<void>;
  deleteCompetition: (recId: string) => Promise<void>;

  upsertTeacherCommunity: (item: TeacherCommunityRecord) => Promise<void>;
  deleteTeacherCommunity: (recId: string) => Promise<void>;

  upsertAuthorizedUser: (item: AuthorizedUser) => Promise<void>;
  deleteAuthorizedUser: (email: string) => Promise<void>;

  // 系統管理
  connectRuntimeFirebase: (config: FirebaseConfigData) => Promise<boolean>;
  disconnectRuntimeFirebase: () => Promise<void>;
  pushDemoDataToFirebase: () => Promise<void>;
  resetDemoData: () => void;
  importJsonBackup: (data: AppDatabase) => Promise<void>;
}

const DataContext = createContext<DataContextValue | null>(null);

const EMPTY_DB: AppDatabase = {
  staff: [],
  meetings: [],
  meeting_participants: [],
  kpis: [],
  meeting_types: [],
  usr_awards: [],
  competitions: [],
  teacher_communities: [],
  authorized_users: [],
};

export const DataProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [db, setDb] = useState<AppDatabase>(() => loadLocalDemoDb());
  const [firestore, setFirestore] = useState<Firestore | null>(null);
  const [auth, setAuth] = useState<Auth | null>(null);
  const [mode, setMode] = useState<'firebase' | 'demo'>('demo');
  const [firebaseProjectId, setFirebaseProjectId] = useState<string | null>(null);
  const [firebaseSource, setFirebaseSource] = useState<'env' | 'runtime' | 'none'>('none');
  const [connectionError, setConnectionError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const [authStatus, setAuthStatus] = useState<AuthGateStatus>('checking');
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [currentProfile, setCurrentProfile] = useState<AuthorizedUser | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  const [selectedYear, setSelectedYear] = useState<number>(2026);
  const [customYears, setCustomYears] = useState<number[]>([2025, 2026, 2027]);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const showToast = useCallback((text: string, type: 'success' | 'error' | 'info' = 'success') => {
    const id = Date.now();
    setToast({ id, type, text });
    window.setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
    }, 3400);
  }, []);

  const bootConnection = useCallback(async () => {
    setLoading(true);
    setConnectionError(null);
    setAuthError(null);
    const res = await initFirebaseDb();
    if (res.db && res.auth) {
      setFirestore(res.db);
      setAuth(res.auth);
      setMode('firebase');
      setFirebaseProjectId(res.projectId);
      setFirebaseSource(res.source);
      setDb(EMPTY_DB);
      setAuthStatus('checking');
    } else {
      setFirestore(null);
      setAuth(null);
      setMode('demo');
      setFirebaseProjectId(null);
      setFirebaseSource('none');
      if (res.error) setConnectionError(res.error);
      setDb(loadLocalDemoDb());
      setCurrentUser(null);
      setCurrentProfile({
        email: 'demo@local',
        display_name: '本機示範管理者',
        role: 'level3',
        is_active: true,
        added_at: '2026-01-01',
        added_by: 'system',
      });
      setAuthStatus('demo');
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void bootConnection();
  }, [bootConnection]);

  // 監聽 Google Auth 狀態並驗證白名單
  useEffect(() => {
    if (!auth || !firestore) return;
    setAuthStatus('checking');

    const unsub = subscribeAuthState(auth, async (user) => {
      setCurrentUser(user);
      setAuthError(null);

      if (!user || !user.email) {
        setCurrentProfile(null);
        setAuthStatus('unauthenticated');
        setLoading(false);
        return;
      }

      try {
        const res = await verifyOrBootstrapGoogleUser(
          firestore,
          user.email,
          user.displayName || user.email
        );
        setCurrentProfile(res.profile);
        if (res.status === 'authorized') {
          setAuthStatus('authorized');
        } else {
          setAuthStatus('unauthorized');
          setLoading(false);
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : '驗證帳號授權時發生錯誤';
        setAuthError(msg);
        setAuthStatus('unauthorized');
        setLoading(false);
      }
    });

    return () => unsub();
  }, [auth, firestore]);

  // 僅於授權驗證通過後才訂閱 Firestore 資料集合
  useEffect(() => {
    if (!firestore || authStatus !== 'authorized') return;
    setLoading(true);
    let firstLoaded = false;

    const unsub = subscribeFirestoreDatabase(
      firestore,
      (colKey, items) => {
        setDb((prev) => ({
          ...prev,
          [colKey]: items,
        }));
        if (!firstLoaded) {
          firstLoaded = true;
          setLoading(false);
        }
      },
      (err) => {
        setConnectionError(`Firestore 同步異常：${err.message}`);
        setLoading(false);
      }
    );

    const timer = window.setTimeout(() => setLoading(false), 1800);
    return () => {
      window.clearTimeout(timer);
      unsub();
    };
  }, [firestore, authStatus]);

  // 即時同步個人最新授權角色（若管理員變更當前使用者權限或停用）
  useEffect(() => {
    if (mode !== 'firebase' || authStatus !== 'authorized' || !currentUser?.email) return;
    const email = currentUser.email.toLowerCase();
    const matched = db.authorized_users.find((u) => u.email.toLowerCase() === email);
    if (matched) {
      setCurrentProfile(matched);
      if (!matched.is_active) {
        setAuthStatus('unauthorized');
        showToast('此 Google 帳號權限已被管理員停用', 'error');
      }
    }
  }, [db.authorized_users, mode, authStatus, currentUser, showToast]);

  const loginWithGoogle = useCallback(async () => {
    if (!auth) {
      showToast('尚未初始化 Firebase Authentication', 'error');
      return;
    }
    setAuthError(null);
    try {
      await signInWithGoogle(auth);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google 登入取消或失敗';
      setAuthError(msg);
      showToast(msg, 'error');
    }
  }, [auth, showToast]);

  const logoutGoogle = useCallback(async () => {
    if (!auth) return;
    await signOutGoogle(auth);
    setDb(EMPTY_DB);
    setCurrentProfile(null);
    setAuthStatus('unauthenticated');
    showToast('已登出 Google 帳號', 'info');
  }, [auth, showToast]);

  const availableYears = useMemo(() => {
    const yearSet = new Set<number>(customYears);
    db.meetings.forEach((m) => yearSet.add(m.year));
    db.kpis.forEach((k) => yearSet.add(k.year));
    db.meeting_types.forEach((t) => yearSet.add(t.year));
    return Array.from(yearSet).sort((a, b) => b - a);
  }, [customYears, db.meetings, db.kpis, db.meeting_types]);

  const addCustomYear = useCallback(
    (year: number) => {
      if (year < 2020 || year > 2050) return;
      setCustomYears((prev) => (prev.includes(year) ? prev : [...prev, year]));
      setSelectedYear(year);
      showToast(`已新增並切換至 ${year} 年度`);
    },
    [showToast]
  );

  const actorEmail = (currentProfile?.email || currentUser?.email || '').trim().toLowerCase();
  const actorRole = currentProfile?.role;

  // 泛用單筆寫入（含角色權限檢核與建立者追蹤）
  const upsertGeneric = useCallback(
    async <K extends CollectionKey>(colKey: K, item: CollectionItemMap[K]) => {
      if (colKey === 'authorized_users') {
        if (!isLevel3Admin(actorRole)) {
          showToast('僅 LEVEL 3 管理者可異動帳號權限', 'error');
          throw new Error('Permission denied');
        }
      } else {
        const idField = COLLECTION_ID_FIELD[colKey] as keyof CollectionItemMap[K];
        const list = db[colKey] as CollectionItemMap[K][];
        const existing = list.find((x) => x[idField] === item[idField]) as
          | (CollectionItemMap[K] & { created_by?: string })
          | undefined;

        if (existing) {
          if (!canModifyRecord(actorRole, existing.created_by, actorEmail)) {
            showToast('您沒有修改此筆資料的權限（僅能修改自己建立的資料）', 'error');
            throw new Error('Permission denied');
          }
        } else if (!canCreateData(actorRole)) {
          showToast('目前角色（LEVEL 1 閱覽者）不具備新增資料權限', 'error');
          throw new Error('Permission denied');
        }

        const recordWithAudit = {
          ...item,
          created_by: existing?.created_by || (item as { created_by?: string }).created_by || actorEmail,
          updated_by: actorEmail,
        } as CollectionItemMap[K];

        if (firestore) {
          await upsertFirestoreItem(firestore, colKey, recordWithAudit);
          return;
        }
        setDb((prev) => {
          const prevList = prev[colKey] as CollectionItemMap[K][];
          const exists = prevList.some((x) => x[idField] === recordWithAudit[idField]);
          const nextList = exists
            ? prevList.map((x) => (x[idField] === recordWithAudit[idField] ? recordWithAudit : x))
            : [recordWithAudit, ...prevList];
          const nextDb = { ...prev, [colKey]: nextList };
          saveLocalDemoDb(nextDb);
          return nextDb;
        });
        return;
      }

      if (firestore) {
        await upsertFirestoreItem(firestore, colKey, item);
        return;
      }
      const idField = COLLECTION_ID_FIELD[colKey] as keyof CollectionItemMap[K];
      setDb((prev) => {
        const list = prev[colKey] as CollectionItemMap[K][];
        const exists = list.some((x) => x[idField] === item[idField]);
        const nextList = exists
          ? list.map((x) => (x[idField] === item[idField] ? item : x))
          : [item, ...list];
        const nextDb = { ...prev, [colKey]: nextList };
        saveLocalDemoDb(nextDb);
        return nextDb;
      });
    },
    [actorEmail, actorRole, db, firestore, showToast]
  );

  const deleteGeneric = useCallback(
    async <K extends CollectionKey>(colKey: K, docId: string) => {
      if (colKey === 'authorized_users') {
        if (!isLevel3Admin(actorRole)) {
          showToast('僅 LEVEL 3 管理者可移除帳號', 'error');
          throw new Error('Permission denied');
        }
      } else {
        const idField = COLLECTION_ID_FIELD[colKey] as keyof CollectionItemMap[K];
        const list = db[colKey] as unknown as (CollectionItemMap[K] & { created_by?: string })[];
        const existing = list.find((x) => String(x[idField]) === docId);
        if (!canModifyRecord(actorRole, existing?.created_by, actorEmail)) {
          showToast('您沒有刪除此筆資料的權限（僅能刪除自己建立的資料）', 'error');
          throw new Error('Permission denied');
        }
      }

      if (firestore) {
        await deleteFirestoreItem(firestore, colKey, docId);
        return;
      }
      const idField = COLLECTION_ID_FIELD[colKey] as keyof CollectionItemMap[K];
      setDb((prev) => {
        const list = prev[colKey] as CollectionItemMap[K][];
        const nextList = list.filter((x) => String(x[idField]) !== docId);
        const nextDb = { ...prev, [colKey]: nextList };
        saveLocalDemoDb(nextDb);
        return nextDb;
      });
    },
    [actorEmail, actorRole, db, firestore, showToast]
  );

  const upsertStaff = useCallback(
    async (item: StaffMember) => {
      await upsertGeneric('staff', item);
      showToast(`已儲存職員「${item.person_name}」資料`);
    },
    [upsertGeneric, showToast]
  );

  const deleteStaff = useCallback(
    async (personId: string) => {
      await deleteGeneric('staff', personId);
      showToast('已刪除職員資料', 'info');
    },
    [deleteGeneric, showToast]
  );

  const saveMeetingWithParticipants = useCallback(
    async (meeting: MeetingRecord, participants: MeetingParticipant[]) => {
      const existingMeeting = db.meetings.find((m) => m.mt_id === meeting.mt_id);
      if (existingMeeting) {
        if (!canModifyRecord(actorRole, existingMeeting.created_by, actorEmail)) {
          showToast('您沒有修改此場會議的權限（僅能修改自己建立的資料）', 'error');
          throw new Error('Permission denied');
        }
      } else if (!canCreateData(actorRole)) {
        showToast('目前角色（LEVEL 1 閱覽者）不具備新增會議權限', 'error');
        throw new Error('Permission denied');
      }

      const ownerEmail = existingMeeting?.created_by || meeting.created_by || actorEmail;
      const meetingWithAudit: MeetingRecord = {
        ...meeting,
        created_by: ownerEmail,
        updated_by: actorEmail,
      };
      const participantsWithAudit: MeetingParticipant[] = participants.map((p) => ({
        ...p,
        created_by: ownerEmail,
        updated_by: actorEmail,
      }));

      const existingForMeeting = db.meeting_participants.filter(
        (p) => p.mt_id_from === meeting.mt_id
      );

      if (firestore) {
        await saveMeetingWithParticipantsFirestore(
          firestore,
          meetingWithAudit,
          participantsWithAudit,
          existingForMeeting
        );
      } else {
        setDb((prev) => {
          const exists = prev.meetings.some((m) => m.mt_id === meeting.mt_id);
          const nextMeetings = exists
            ? prev.meetings.map((m) => (m.mt_id === meeting.mt_id ? meetingWithAudit : m))
            : [meetingWithAudit, ...prev.meetings];
          const otherParticipants = prev.meeting_participants.filter(
            (p) => p.mt_id_from !== meeting.mt_id
          );
          const nextDb: AppDatabase = {
            ...prev,
            meetings: nextMeetings,
            meeting_participants: [...otherParticipants, ...participantsWithAudit],
          };
          saveLocalDemoDb(nextDb);
          return nextDb;
        });
      }
      showToast(`已儲存會議「${meeting.mt_name}」`);
    },
    [actorEmail, actorRole, db.meeting_participants, db.meetings, firestore, showToast]
  );

  const deleteMeeting = useCallback(
    async (mtId: string) => {
      const existingMeeting = db.meetings.find((m) => m.mt_id === mtId);
      if (!canModifyRecord(actorRole, existingMeeting?.created_by, actorEmail)) {
        showToast('您沒有刪除此場會議的權限（僅能刪除自己建立的資料）', 'error');
        throw new Error('Permission denied');
      }
      const related = db.meeting_participants.filter((p) => p.mt_id_from === mtId);
      if (firestore) {
        await deleteMeetingWithParticipantsFirestore(firestore, mtId, related);
      } else {
        setDb((prev) => {
          const nextDb: AppDatabase = {
            ...prev,
            meetings: prev.meetings.filter((m) => m.mt_id !== mtId),
            meeting_participants: prev.meeting_participants.filter((p) => p.mt_id_from !== mtId),
          };
          saveLocalDemoDb(nextDb);
          return nextDb;
        });
      }
      showToast('已刪除該筆會議紀錄與參與人員明細', 'info');
    },
    [actorEmail, actorRole, db.meeting_participants, db.meetings, firestore, showToast]
  );

  const upsertKpi = useCallback(
    async (item: KpiItem) => {
      await upsertGeneric('kpis', item);
      showToast('已儲存 KPI 指標項目');
    },
    [upsertGeneric, showToast]
  );

  const deleteKpi = useCallback(
    async (kpiId: string) => {
      await deleteGeneric('kpis', kpiId);
      showToast('已刪除 KPI 指標項目', 'info');
    },
    [deleteGeneric, showToast]
  );

  const upsertMeetingType = useCallback(
    async (item: MeetingType) => {
      await upsertGeneric('meeting_types', item);
      showToast(`已儲存會議性質「${item.type_name}」`);
    },
    [upsertGeneric, showToast]
  );

  const deleteMeetingType = useCallback(
    async (typeId: string) => {
      await deleteGeneric('meeting_types', typeId);
      showToast('已刪除會議性質設定', 'info');
    },
    [deleteGeneric, showToast]
  );

  const upsertUsrAward = useCallback(
    async (item: UsrAwardRecord) => {
      await upsertGeneric('usr_awards', item);
      showToast('已儲存 USR 服務優良獎項紀錄');
    },
    [upsertGeneric, showToast]
  );

  const deleteUsrAward = useCallback(
    async (recId: string) => {
      await deleteGeneric('usr_awards', recId);
      showToast('已刪除 USR 服務優良獎項紀錄', 'info');
    },
    [deleteGeneric, showToast]
  );

  const upsertCompetition = useCallback(
    async (item: CompetitionRecord) => {
      await upsertGeneric('competitions', item);
      showToast('已儲存校外競賽獲獎紀錄');
    },
    [upsertGeneric, showToast]
  );

  const deleteCompetition = useCallback(
    async (recId: string) => {
      await deleteGeneric('competitions', recId);
      showToast('已刪除校外競賽獲獎紀錄', 'info');
    },
    [deleteGeneric, showToast]
  );

  const upsertTeacherCommunity = useCallback(
    async (item: TeacherCommunityRecord) => {
      await upsertGeneric('teacher_communities', item);
      showToast('已儲存教師社群紀錄');
    },
    [upsertGeneric, showToast]
  );

  const deleteTeacherCommunity = useCallback(
    async (recId: string) => {
      await deleteGeneric('teacher_communities', recId);
      showToast('已刪除教師社群紀錄', 'info');
    },
    [deleteGeneric, showToast]
  );

  const upsertAuthorizedUser = useCallback(
    async (item: AuthorizedUser) => {
      const normalized: AuthorizedUser = {
        ...item,
        email: item.email.trim().toLowerCase(),
      };
      await upsertGeneric('authorized_users', normalized);
      showToast(`已儲存授權帳號「${normalized.email}」`);
    },
    [upsertGeneric, showToast]
  );

  const deleteAuthorizedUser = useCallback(
    async (email: string) => {
      await deleteGeneric('authorized_users', email.trim().toLowerCase());
      showToast('已移除該 Google 授權帳號', 'info');
    },
    [deleteGeneric, showToast]
  );

  const connectRuntimeFirebase = useCallback(
    async (config: FirebaseConfigData): Promise<boolean> => {
      saveRuntimeFirebaseConfig(config);
      await resetFirebaseInstance();
      await bootConnection();
      showToast(`已切換連線至 Firebase 專案：${config.projectId}`);
      return true;
    },
    [bootConnection, showToast]
  );

  const disconnectRuntimeFirebase = useCallback(async () => {
    saveRuntimeFirebaseConfig(null);
    await resetFirebaseInstance();
    await bootConnection();
    showToast('已切回本機示範模式', 'info');
  }, [bootConnection, showToast]);

  const pushDemoDataToFirebase = useCallback(async () => {
    if (!firestore) {
      showToast('尚未連線至 Firebase，無法上傳示範資料', 'error');
      return;
    }
    const { DEMO_DATABASE } = await import('../data/demoData');
    const withAudit: AppDatabase = {
      staff: DEMO_DATABASE.staff.map((x) => ({ ...x, created_by: actorEmail, updated_by: actorEmail })),
      meetings: DEMO_DATABASE.meetings.map((x) => ({ ...x, created_by: actorEmail, updated_by: actorEmail })),
      meeting_participants: DEMO_DATABASE.meeting_participants.map((x) => ({
        ...x,
        created_by: actorEmail,
        updated_by: actorEmail,
      })),
      kpis: DEMO_DATABASE.kpis.map((x) => ({ ...x, created_by: actorEmail, updated_by: actorEmail })),
      meeting_types: DEMO_DATABASE.meeting_types.map((x) => ({
        ...x,
        created_by: actorEmail,
        updated_by: actorEmail,
      })),
      usr_awards: DEMO_DATABASE.usr_awards.map((x) => ({
        ...x,
        created_by: actorEmail,
        updated_by: actorEmail,
      })),
      competitions: DEMO_DATABASE.competitions.map((x) => ({
        ...x,
        created_by: actorEmail,
        updated_by: actorEmail,
      })),
      teacher_communities: DEMO_DATABASE.teacher_communities.map((x) => ({
        ...x,
        created_by: actorEmail,
        updated_by: actorEmail,
      })),
      authorized_users: [],
    };
    await seedDatabaseToFirestore(firestore, withAudit);
    showToast('已將 Excel 預設資料（共 321 筆）寫入 Cloud Firestore');
  }, [actorEmail, firestore, showToast]);

  const resetDemoData = useCallback(() => {
    const fresh = resetLocalDemoDb();
    if (!firestore) {
      setDb(fresh);
    }
    showToast('已重設本機示範資料', 'info');
  }, [firestore, showToast]);

  const importJsonBackup = useCallback(
    async (data: AppDatabase) => {
      const normalized: AppDatabase = {
        ...data,
        authorized_users: data.authorized_users ?? [],
      };
      if (firestore) {
        await seedDatabaseToFirestore(firestore, normalized);
      } else {
        saveLocalDemoDb(normalized);
        setDb(normalized);
      }
      showToast('已成功匯入備份資料');
    },
    [firestore, showToast]
  );

  const value: DataContextValue = {
    db,
    loading,
    mode,
    firebaseProjectId,
    firebaseSource,
    connectionError,
    authStatus,
    currentUser,
    currentProfile,
    authError,
    loginWithGoogle,
    logoutGoogle,
    selectedYear,
    setSelectedYear,
    availableYears,
    addCustomYear,
    toast,
    showToast,
    upsertStaff,
    deleteStaff,
    saveMeetingWithParticipants,
    deleteMeeting,
    upsertKpi,
    deleteKpi,
    upsertMeetingType,
    deleteMeetingType,
    upsertUsrAward,
    deleteUsrAward,
    upsertCompetition,
    deleteCompetition,
    upsertTeacherCommunity,
    deleteTeacherCommunity,
    upsertAuthorizedUser,
    deleteAuthorizedUser,
    connectRuntimeFirebase,
    disconnectRuntimeFirebase,
    pushDemoDataToFirebase,
    resetDemoData,
    importJsonBackup,
  };

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
};

export function useData(): DataContextValue {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error('useData 必須於 DataProvider 內部使用');
  return ctx;
}
