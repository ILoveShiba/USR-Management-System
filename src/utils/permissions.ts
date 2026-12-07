import { NormalizedUserRole, UserRole } from '../types/models';

export function normalizeRole(role?: UserRole | string | null): NormalizedUserRole {
  if (role === 'level3' || role === 'admin') return 'level3';
  if (role === 'level2' || role === 'editor') return 'level2';
  return 'level1';
}

export function getRoleLabel(role?: UserRole | string | null): string {
  const norm = normalizeRole(role);
  if (norm === 'level3') return 'LEVEL 3：管理者';
  if (norm === 'level2') return 'LEVEL 2：維護者';
  return 'LEVEL 1：閱覽者';
}

export function getRoleShortLabel(role?: UserRole | string | null): string {
  const norm = normalizeRole(role);
  if (norm === 'level3') return 'LEVEL 3 管理者';
  if (norm === 'level2') return 'LEVEL 2 維護者';
  return 'LEVEL 1 閱覽者';
}

/**
 * 是否可進入「帳號與權限」與「Firebase 設定」（僅 LEVEL 3 管理者）
 */
export function isLevel3Admin(role?: UserRole | string | null): boolean {
  return normalizeRole(role) === 'level3';
}

/**
 * 是否具備新增資料權限（LEVEL 3 管理者、LEVEL 2 維護者）
 */
export function canCreateData(role?: UserRole | string | null): boolean {
  const norm = normalizeRole(role);
  return norm === 'level3' || norm === 'level2';
}

/**
 * 是否具備修改或刪除指定資料之權限：
 * - LEVEL 3 管理者：可修改與刪除全部資料
 * - LEVEL 2 維護者：僅可修改與刪除自己建立的資料（不可異動其他同級者或他人建立之資料）
 * - LEVEL 1 閱覽者：不具備任何修改或刪除權限
 */
export function canModifyRecord(
  role: UserRole | string | null | undefined,
  createdBy: string | undefined,
  currentEmail: string | undefined
): boolean {
  const norm = normalizeRole(role);
  if (norm === 'level3') return true;
  if (norm === 'level1') return false;
  if (!createdBy || !currentEmail) return false;
  return createdBy.trim().toLowerCase() === currentEmail.trim().toLowerCase();
}
