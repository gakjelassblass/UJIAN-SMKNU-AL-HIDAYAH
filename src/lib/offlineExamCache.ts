import { Answer, AppSettings, Attempt, Exam, ExamSchedule } from '../types';
import { db } from './db';

export interface ExamSessionBackup {
  exam: Exam;
  schedule: ExamSchedule | null;
  appSettings: AppSettings | null;
  strictEndTimeMs: number | null;
  attempt: Attempt;
  answers: Record<string, Answer>;
  updatedAt: number;
}

interface PendingAttemptSync {
  attempt: Attempt;
  queuedAt: number;
}

const BACKUP_PREFIX = 'cbt_exam_backup_';
const PENDING_SYNC_KEY = 'cbt_pending_attempt_syncs';

function getBackupKey(studentId: string, examId: string): string {
  return `${BACKUP_PREFIX}${studentId}_${examId}`;
}

export function saveExamSessionBackup(
  studentId: string,
  examId: string,
  data: Omit<ExamSessionBackup, 'updatedAt'>
): void {
  try {
    const payload: ExamSessionBackup = {
      ...data,
      updatedAt: Date.now(),
    };
    localStorage.setItem(getBackupKey(studentId, examId), JSON.stringify(payload));
  } catch (err) {
    console.warn('Failed to save offline exam backup:', err);
  }
}

export function loadExamSessionBackup(
  studentId: string,
  examId: string
): ExamSessionBackup | null {
  try {
    const raw = localStorage.getItem(getBackupKey(studentId, examId));
    if (!raw) return null;
    return JSON.parse(raw) as ExamSessionBackup;
  } catch (err) {
    console.warn('Failed to read offline exam backup:', err);
    return null;
  }
}

export function clearExamSessionBackup(studentId: string, examId: string): void {
  try {
    localStorage.removeItem(getBackupKey(studentId, examId));
  } catch (err) {
    console.warn('Failed to clear offline exam backup:', err);
  }
}

export function getPendingAttemptSyncs(): PendingAttemptSync[] {
  try {
    const raw = localStorage.getItem(PENDING_SYNC_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function queuePendingAttemptSync(attempt: Attempt): void {
  try {
    const existing = getPendingAttemptSyncs().filter(
      (item) => item.attempt.id !== attempt.id
    );
    existing.push({ attempt, queuedAt: Date.now() });
    localStorage.setItem(PENDING_SYNC_KEY, JSON.stringify(existing));
  } catch (err) {
    console.warn('Failed to queue pending attempt sync:', err);
  }
}

export function removePendingAttemptSync(attemptId: string): void {
  try {
    const remaining = getPendingAttemptSyncs().filter(
      (item) => item.attempt.id !== attemptId
    );
    if (remaining.length === 0) {
      localStorage.removeItem(PENDING_SYNC_KEY);
    } else {
      localStorage.setItem(PENDING_SYNC_KEY, JSON.stringify(remaining));
    }
  } catch (err) {
    console.warn('Failed to remove pending attempt sync:', err);
  }
}

export async function syncAttemptWithTimeout(
  attempt: Attempt,
  timeoutMs = 3500
): Promise<boolean> {
  queuePendingAttemptSync(attempt);

  if (!navigator.onLine) {
    // Queue write in Firestore offline persistence without blocking UI
    db.attempts.update(attempt).catch(() => {});
    return false;
  }

  try {
    const synced = await Promise.race<boolean>([
      db.attempts.update(attempt).then(() => true),
      new Promise<boolean>((resolve) =>
        setTimeout(() => resolve(false), timeoutMs)
      ),
    ]);

    if (synced) {
      removePendingAttemptSync(attempt.id);
    }
    return synced;
  } catch {
    return false;
  }
}

export async function flushPendingAttemptSyncs(): Promise<number> {
  if (!navigator.onLine) return 0;
  const pending = getPendingAttemptSyncs();
  if (pending.length === 0) return 0;

  let syncedCount = 0;
  for (const item of pending) {
    try {
      const ok = await Promise.race<boolean>([
        db.attempts.update(item.attempt).then(() => true),
        new Promise<boolean>((resolve) => setTimeout(() => resolve(false), 5000)),
      ]);
      if (ok) {
        removePendingAttemptSync(item.attempt.id);
        syncedCount += 1;
      }
    } catch {
      // Keep in queue for next retry
    }
  }
  return syncedCount;
}
