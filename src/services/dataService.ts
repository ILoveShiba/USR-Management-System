import {
  collection,
  deleteDoc,
  doc,
  Firestore,
  getCountFromServer,
  getDoc,
  onSnapshot,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  AppDatabase,
  AuthorizedUser,
  CollectionKey,
  CompetitionRecord,
  KpiItem,
  MeetingParticipant,
  MeetingRecord,
  MeetingType,
  StaffMember,
  TeacherCommunityRecord,
  UsrAwardRecord,
} from '../types/models';
import { DEMO_DATABASE } from '../data/demoData';

const DEMO_STORAGE_KEY = 'meet_manager_demo_db_v2';

export const COLLECTION_ID_FIELD: Record<CollectionKey, string> = {
  staff: 'person_id',
  meetings: 'mt_id',
  meeting_participants: 'row_id',
  kpis: 'kpi_id',
  meeting_types: 'type_id',
  usr_awards: 'rec_id',
  competitions: 'rec_id',
  teacher_communities: 'rec_id',
  authorized_users: 'email',
};

export const ALL_COLLECTIONS: CollectionKey[] = [
  'staff',
  'meetings',
  'meeting_participants',
  'kpis',
  'meeting_types',
  'usr_awards',
  'competitions',
  'teacher_communities',
  'authorized_users',
];

export function loadLocalDemoDb(): AppDatabase {
  try {
    const raw = localStorage.getItem(DEMO_STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(DEMO_DATABASE));
      return structuredClone(DEMO_DATABASE);
    }
    const parsed = JSON.parse(raw) as Partial<AppDatabase>;
    return {
      staff: parsed.staff ?? structuredClone(DEMO_DATABASE.staff),
      meetings: parsed.meetings ?? structuredClone(DEMO_DATABASE.meetings),
      meeting_participants:
        parsed.meeting_participants ?? structuredClone(DEMO_DATABASE.meeting_participants),
      kpis: parsed.kpis ?? structuredClone(DEMO_DATABASE.kpis),
      meeting_types: parsed.meeting_types ?? structuredClone(DEMO_DATABASE.meeting_types),
      usr_awards: parsed.usr_awards ?? structuredClone(DEMO_DATABASE.usr_awards),
      competitions: parsed.competitions ?? structuredClone(DEMO_DATABASE.competitions),
      teacher_communities:
        parsed.teacher_communities ?? structuredClone(DEMO_DATABASE.teacher_communities),
      authorized_users: parsed.authorized_users ?? [],
    };
  } catch {
    return structuredClone(DEMO_DATABASE);
  }
}

export function saveLocalDemoDb(db: AppDatabase) {
  localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(db));
}

export function resetLocalDemoDb(): AppDatabase {
  const fresh = structuredClone(DEMO_DATABASE);
  saveLocalDemoDb(fresh);
  return fresh;
}

export type CollectionItemMap = {
  staff: StaffMember;
  meetings: MeetingRecord;
  meeting_participants: MeetingParticipant;
  kpis: KpiItem;
  meeting_types: MeetingType;
  usr_awards: UsrAwardRecord;
  competitions: CompetitionRecord;
  teacher_communities: TeacherCommunityRecord;
  authorized_users: AuthorizedUser;
};

/**
 * 檢查並驗證 Google 登入帳號的系統授權狀態；若系統尚無任何授權帳號，自動將首位登入者設為管理員
 */
export async function verifyOrBootstrapGoogleUser(
  firestore: Firestore,
  emailRaw: string,
  displayName: string
): Promise<{ status: 'authorized' | 'unauthorized'; profile: AuthorizedUser | null }> {
  const email = emailRaw.trim().toLowerCase();
  const userRef = doc(firestore, 'authorized_users', email);
  const userSnap = await getDoc(userRef);

  if (userSnap.exists()) {
    const profile = userSnap.data() as AuthorizedUser;
    if (profile.is_active) {
      return { status: 'authorized', profile };
    }
    return { status: 'unauthorized', profile };
  }

  // 若 authorized_users 尚無任何帳號，自動將首位登入者設為管理員
  const countSnap = await getCountFromServer(collection(firestore, 'authorized_users'));
  if (countSnap.data().count === 0) {
    const firstAdmin: AuthorizedUser = {
      email,
      display_name: displayName || email.split('@')[0],
      role: 'level3',
      is_active: true,
      added_at: new Date().toISOString().slice(0, 10),
      added_by: '系統首位管理員自動初始化',
    };
    await setDoc(userRef, firstAdmin as unknown as Record<string, unknown>);
    return { status: 'authorized', profile: firstAdmin };
  }

  return { status: 'unauthorized', profile: null };
}

/**
 * 訂閱全部 8 個 Firestore Collections 即時同步
 */
export function subscribeFirestoreDatabase(
  firestore: Firestore,
  onCollectionUpdate: <K extends CollectionKey>(key: K, items: CollectionItemMap[K][]) => void,
  onError: (err: Error) => void
): () => void {
  const unsubscribers = ALL_COLLECTIONS.map((colKey) => {
    const colRef = collection(firestore, colKey);
    return onSnapshot(
      colRef,
      (snapshot) => {
        const items = snapshot.docs.map((d) => d.data()) as CollectionItemMap[typeof colKey][];
        onCollectionUpdate(colKey, items);
      },
      (err) => {
        onError(err);
      }
    );
  });

  return () => {
    unsubscribers.forEach((unsub) => unsub());
  };
}

/**
 * 寫入單筆文件至 Firestore
 */
export async function upsertFirestoreItem<K extends CollectionKey>(
  firestore: Firestore,
  colKey: K,
  item: CollectionItemMap[K]
): Promise<void> {
  const idField = COLLECTION_ID_FIELD[colKey] as keyof CollectionItemMap[K];
  const docId = String(item[idField]);
  await setDoc(doc(firestore, colKey, docId), item as unknown as Record<string, unknown>);
}

/**
 * 從 Firestore 刪除單筆文件
 */
export async function deleteFirestoreItem(
  firestore: Firestore,
  colKey: CollectionKey,
  docId: string
): Promise<void> {
  await deleteDoc(doc(firestore, colKey, docId));
}

/**
 * 批次儲存會議紀錄與其參與人員（同步新增、修改、刪除該場會議的明細）
 */
export async function saveMeetingWithParticipantsFirestore(
  firestore: Firestore,
  meeting: MeetingRecord,
  newParticipants: MeetingParticipant[],
  existingParticipantsForMeeting: MeetingParticipant[]
): Promise<void> {
  const batch = writeBatch(firestore);
  batch.set(doc(firestore, 'meetings', meeting.mt_id), meeting as unknown as Record<string, unknown>);

  const newIds = new Set(newParticipants.map((p) => p.row_id));
  for (const oldP of existingParticipantsForMeeting) {
    if (!newIds.has(oldP.row_id)) {
      batch.delete(doc(firestore, 'meeting_participants', oldP.row_id));
    }
  }

  for (const p of newParticipants) {
    batch.set(
      doc(firestore, 'meeting_participants', p.row_id),
      p as unknown as Record<string, unknown>
    );
  }

  await batch.commit();
}

/**
 * 批次刪除會議與其關聯參與人員
 */
export async function deleteMeetingWithParticipantsFirestore(
  firestore: Firestore,
  mtId: string,
  relatedParticipants: MeetingParticipant[]
): Promise<void> {
  const batch = writeBatch(firestore);
  batch.delete(doc(firestore, 'meetings', mtId));
  for (const p of relatedParticipants) {
    batch.delete(doc(firestore, 'meeting_participants', p.row_id));
  }
  await batch.commit();
}

/**
 * 將整份資料庫批次匯入至 Firestore（適用於從本機示範資料一鍵初始化雲端）
 */
export async function seedDatabaseToFirestore(
  firestore: Firestore,
  data: AppDatabase
): Promise<void> {
  const batch = writeBatch(firestore);
  for (const colKey of ALL_COLLECTIONS) {
    const idField = COLLECTION_ID_FIELD[colKey];
    const list = data[colKey] as unknown as Record<string, unknown>[];
    for (const item of list) {
      const docId = String(item[idField]);
      batch.set(doc(firestore, colKey, docId), item);
    }
  }
  await batch.commit();
}
