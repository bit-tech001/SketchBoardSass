import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import type { ExcalidrawElement } from '../types/excalidraw';
import { generateId } from '../utils/elements';
import { db, handleFirestoreError, OperationType } from './firebase';

export type PlanTier = 'free' | 'pro' | 'team';
export type BillingCycle = 'monthly' | 'annual';
export type BoardCategory = 'General' | 'Architecture' | 'Wireframe' | 'Flowchart';

export interface UserProfileRecord {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  plan: PlanTier;
  billingCycle: BillingCycle;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface BoardAppState {
  canvasBackgroundColor: string;
  gridMode: boolean;
  theme: 'light' | 'dark';
}

export interface CloudBoard {
  id: string;
  ownerId: string;
  title: string;
  category: BoardCategory;
  starred: boolean;
  elements: ExcalidrawElement[];
  elementCount: number;
  appState: BoardAppState;
  createdAtMs: number;
  updatedAtMs: number;
}

function toMillis(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'number') return val;
  return Date.now();
}

export function sanitizeElementsForFirestore(
  elements: ExcalidrawElement[]
): ExcalidrawElement[] {
  const active = elements.filter((e) => !e.isDeleted).slice(0, 500);
  // Strip undefined properties so Firestore stores clean native maps & lists
  const cleaned = JSON.parse(JSON.stringify(active)) as ExcalidrawElement[];
  const serializedLen = JSON.stringify(cleaned).length;
  if (serializedLen > 880_000) {
    throw new Error(
      'Board exceeds cloud document size limit. Please reduce embedded image sizes.'
    );
  }
  return cleaned;
}

export async function ensureUserProfile(
  user: User,
  preferredPlan: PlanTier = 'free',
  preferredBilling: BillingCycle = 'monthly'
): Promise<UserProfileRecord> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      const displayName = (user.displayName || user.email?.split('@')[0] || 'Creator').slice(0, 100);
      const email = (user.email || 'user@example.com').slice(0, 254);
      const payload: Record<string, unknown> = {
        uid: user.uid,
        email,
        displayName,
        plan: preferredPlan,
        billingCycle: preferredBilling,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (user.photoURL) {
        payload.photoURL = user.photoURL.slice(0, 500);
      }
      await setDoc(ref, payload);
      return {
        uid: user.uid,
        email,
        displayName,
        photoURL: user.photoURL || undefined,
        plan: preferredPlan,
        billingCycle: preferredBilling,
        createdAtMs: Date.now(),
        updatedAtMs: Date.now(),
      };
    }

    const data = snap.data();
    return {
      uid: String(data.uid || user.uid),
      email: String(data.email || user.email || ''),
      displayName: String(data.displayName || user.displayName || 'Creator'),
      photoURL: typeof data.photoURL === 'string' ? data.photoURL : undefined,
      plan: (data.plan as PlanTier) || 'free',
      billingCycle: (data.billingCycle as BillingCycle) || 'monthly',
      createdAtMs: toMillis(data.createdAt),
      updatedAtMs: toMillis(data.updatedAt),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateUserPlan(
  uid: string,
  plan: PlanTier,
  billingCycle: BillingCycle
): Promise<void> {
  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);
  try {
    await updateDoc(ref, {
      plan,
      billingCycle,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function listUserBoards(uid: string): Promise<CloudBoard[]> {
  const path = 'boards';
  try {
    const q = query(
      collection(db, path),
      where('ownerId', '==', uid),
      limit(50)
    );
    const snap = await getDocs(q);
    const boards: CloudBoard[] = snap.docs.map((d) => {
      const data = d.data();
      const rawAppState = (data.appState || {}) as Partial<BoardAppState>;
      return {
        id: d.id,
        ownerId: String(data.ownerId || uid),
        title: String(data.title || 'Untitled Board'),
        category: (data.category as BoardCategory) || 'General',
        starred: Boolean(data.starred),
        elements: Array.isArray(data.elements)
          ? (data.elements as ExcalidrawElement[])
          : [],
        elementCount: typeof data.elementCount === 'number' ? data.elementCount : 0,
        appState: {
          canvasBackgroundColor: rawAppState.canvasBackgroundColor || '#ffffff',
          gridMode: Boolean(rawAppState.gridMode),
          theme: rawAppState.theme === 'dark' ? 'dark' : 'light',
        },
        createdAtMs: toMillis(data.createdAt),
        updatedAtMs: toMillis(data.updatedAt),
      };
    });
    boards.sort((a, b) => b.updatedAtMs - a.updatedAtMs);
    return boards;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createCloudBoard(
  ownerId: string,
  title: string,
  category: BoardCategory,
  elements: ExcalidrawElement[],
  appState: BoardAppState
): Promise<CloudBoard> {
  const boardId = `brd_${generateId()}`;
  const path = `boards/${boardId}`;
  const cleanTitle = title.trim().slice(0, 120) || 'Untitled Board';
  const sanitized = sanitizeElementsForFirestore(elements);

  try {
    await setDoc(doc(db, 'boards', boardId), {
      ownerId,
      title: cleanTitle,
      category,
      starred: false,
      elements: sanitized,
      elementCount: sanitized.length,
      appState,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const now = Date.now();
    return {
      id: boardId,
      ownerId,
      title: cleanTitle,
      category,
      starred: false,
      elements: sanitized,
      elementCount: sanitized.length,
      appState,
      createdAtMs: now,
      updatedAtMs: now,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function saveCloudBoardContent(
  boardId: string,
  elements: ExcalidrawElement[],
  appState: BoardAppState
): Promise<void> {
  const path = `boards/${boardId}`;
  const sanitized = sanitizeElementsForFirestore(elements);
  try {
    await updateDoc(doc(db, 'boards', boardId), {
      elements: sanitized,
      elementCount: sanitized.length,
      appState,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateCloudBoardMeta(
  boardId: string,
  patch: { title?: string; category?: BoardCategory; starred?: boolean }
): Promise<void> {
  const path = `boards/${boardId}`;
  const updatePayload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (patch.title !== undefined) {
    updatePayload.title = patch.title.trim().slice(0, 120) || 'Untitled Board';
  }
  if (patch.category !== undefined) {
    updatePayload.category = patch.category;
  }
  if (patch.starred !== undefined) {
    updatePayload.starred = patch.starred;
  }
  try {
    await updateDoc(doc(db, 'boards', boardId), updatePayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteCloudBoard(boardId: string): Promise<void> {
  const path = `boards/${boardId}`;
  try {
    await deleteDoc(doc(db, 'boards', boardId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
