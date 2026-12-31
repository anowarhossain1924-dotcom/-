import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  AdmissionApplication,
  ApplicationStatusRecord,
  BannerSlide,
  ExamResult,
  ExamRoutineItem,
  LeaveApplication,
  Notice,
  RoutineItem,
  SchoolInfo,
} from '../types';
import { db, handleFirestoreError, OperationType } from './firebase';

const STORAGE_KEYS = {
  NOTICES: 'adarsha_notices_v2',
  CLASS_ROUTINES: 'adarsha_class_routines_v2',
  EXAM_ROUTINES: 'adarsha_exam_routines_v2',
  APPLICATIONS: 'adarsha_admissions_v2',
  BANNERS: 'adarsha_banners_v2',
  SCHOOL_INFO: 'adarsha_school_info_v2',
  RESULTS: 'adarsha_results_v2',
  LEAVE_APPLICATIONS: 'adarsha_leave_apps_v2',
  STATUS_CACHE: 'adarsha_status_cache_v1',
};

function getLocalCache<T>(key: string): T | null {
  try {
    const item = localStorage.getItem(key);
    return item ? JSON.parse(item) : null;
  } catch {
    return null;
  }
}

function setLocalCache<T>(key: string, data: T) {
  try {
    localStorage.setItem(key, JSON.stringify(data));
  } catch (e) {
    console.warn('LocalStorage quota or save error:', e);
  }
}

// ============================================================
// SANITIZATION HELPERS (Ensure strict Firestore blueprint shapes)
// ============================================================
function sanitizeId(id: string): string {
  const cleaned = id.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128);
  return cleaned || `item-${Date.now()}`;
}

function clampString(val: string | undefined | null, maxLen: number): string {
  return String(val ?? '').slice(0, maxLen);
}

const TRACKING_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generateTrackingId(prefix: 'ASK' | 'LV'): string {
  const bytes = new Uint8Array(8);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  const suffix = Array.from(bytes, (b) => TRACKING_ALPHABET[b % TRACKING_ALPHABET.length]).join('');
  return `${prefix}-${suffix}`;
}

function getGraphemes(text: string): string[] {
  try {
    const Seg = (Intl as unknown as { Segmenter?: new (loc?: string, opts?: { granularity: string }) => { segment: (s: string) => Iterable<{ segment: string }> } }).Segmenter;
    if (Seg) {
      return Array.from(new Seg('bn', { granularity: 'grapheme' }).segment(text), (s) => s.segment);
    }
  } catch {
    // fallback below
  }
  return Array.from(text);
}

export function maskApplicantName(fullName: string): string {
  const cleaned = String(fullName ?? '').trim();
  if (!cleaned) return 'আবেদনকারী';
  const parts = cleaned.split(/\s+/).slice(0, 3);
  return parts
    .map((word) => {
      const g = getGraphemes(word);
      if (g.length <= 1) return `${g[0] || ''}*`;
      if (g.length <= 3) return `${g[0]}**`;
      return `${g.slice(0, 2).join('')}***`;
    })
    .join(' ')
    .slice(0, 100);
}

function toApplicationStatusDoc(record: ApplicationStatusRecord) {
  const docData: Record<string, unknown> = {
    id: sanitizeId(record.id),
    kind: record.kind === 'leave' ? 'leave' : 'admission',
    status: record.status,
    applicantLabel: clampString(record.applicantLabel, 100) || 'আবেদনকারী',
    displayTitle: clampString(record.displayTitle, 120) || 'আবেদন',
    submittedAt: clampString(record.submittedAt, 80),
  };
  if (record.dateRange) docData.dateRange = clampString(record.dateRange, 80);
  if (record.totalDays) docData.totalDays = clampString(record.totalDays, 16);
  if (record.adminNote !== undefined && record.adminNote !== '') {
    docData.adminNote = clampString(record.adminNote, 500);
  } else if (record.adminNote === '' && record.updatedAt) {
    docData.adminNote = '';
  }
  if (record.updatedAt) docData.updatedAt = clampString(record.updatedAt, 64);
  return docData;
}

export function getCachedApplicationStatus(trackingId: string): ApplicationStatusRecord | null {
  const cleanId = trackingId.trim().toUpperCase();
  if (!cleanId) return null;
  const cache = getLocalCache<Record<string, ApplicationStatusRecord>>(STORAGE_KEYS.STATUS_CACHE) || {};
  return cache[cleanId] || null;
}

function saveCachedApplicationStatus(record: ApplicationStatusRecord) {
  const cache = getLocalCache<Record<string, ApplicationStatusRecord>>(STORAGE_KEYS.STATUS_CACHE) || {};
  const next: Record<string, ApplicationStatusRecord> = {
    ...cache,
    [record.id.toUpperCase()]: record,
  };
  // Keep cache bounded to 30 entries
  const keys = Object.keys(next);
  if (keys.length > 30) {
    keys.slice(0, keys.length - 30).forEach((k) => delete next[k]);
  }
  setLocalCache(STORAGE_KEYS.STATUS_CACHE, next);
}

export async function getApplicationStatusById(trackingId: string): Promise<{
  record: ApplicationStatusRecord | null;
  fromCache: boolean;
}> {
  const cleanId = trackingId.trim().toUpperCase();
  if (!cleanId || cleanId.length > 128 || !/^[a-zA-Z0-9_-]+$/.test(cleanId)) {
    return { record: null, fromCache: false };
  }

  try {
    const snap = await getDoc(doc(db, 'application_status', cleanId));
    if (snap.exists()) {
      const data = snap.data() as ApplicationStatusRecord;
      saveCachedApplicationStatus(data);
      return { record: data, fromCache: false };
    }
    return { record: null, fromCache: false };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `application_status/${cleanId}`, false);
    const cached = getCachedApplicationStatus(cleanId);
    if (cached) {
      return { record: cached, fromCache: true };
    }
    throw error;
  }
}

function toNoticeDoc(notice: Notice) {
  const docData: Record<string, unknown> = {
    id: sanitizeId(notice.id),
    title: clampString(notice.title, 300),
    content: clampString(notice.content, 10000),
    date: clampString(notice.date, 64),
    time: clampString(notice.time, 64),
    isPinned: Boolean(notice.isPinned),
    published: Boolean(notice.published),
  };
  if (notice.image) {
    docData.image = clampString(notice.image, 700000);
  }
  return docData;
}

function toClassRoutineDoc(item: RoutineItem) {
  const docData: Record<string, unknown> = {
    id: sanitizeId(item.id),
    className: clampString(item.className, 64),
    subject: clampString(item.subject, 200),
    teacherName: clampString(item.teacherName, 160),
    time: clampString(item.time, 100),
    room: clampString(item.room, 80),
    day: clampString(item.day, 64),
  };
  if (item.attachmentUrl) docData.attachmentUrl = clampString(item.attachmentUrl, 750000);
  if (item.attachmentName) docData.attachmentName = clampString(item.attachmentName, 255);
  if (item.attachmentType) docData.attachmentType = clampString(item.attachmentType, 32);
  if (typeof item.isFullRoutine === 'boolean') docData.isFullRoutine = item.isFullRoutine;
  if (item.note) docData.note = clampString(item.note, 1000);
  if (item.uploadedAt) docData.uploadedAt = clampString(item.uploadedAt, 64);
  return docData;
}

function toExamRoutineDoc(item: ExamRoutineItem) {
  const docData: Record<string, unknown> = {
    id: sanitizeId(item.id),
    className: clampString(item.className, 64),
    subject: clampString(item.subject, 200),
    date: clampString(item.date, 100),
    day: clampString(item.day, 64),
    time: clampString(item.time, 100),
    room: clampString(item.room, 80),
  };
  if (item.attachmentUrl) docData.attachmentUrl = clampString(item.attachmentUrl, 750000);
  if (item.attachmentName) docData.attachmentName = clampString(item.attachmentName, 255);
  if (item.attachmentType) docData.attachmentType = clampString(item.attachmentType, 32);
  if (typeof item.isFullRoutine === 'boolean') docData.isFullRoutine = item.isFullRoutine;
  if (item.examTitle) docData.examTitle = clampString(item.examTitle, 200);
  if (item.note) docData.note = clampString(item.note, 1000);
  if (item.uploadedAt) docData.uploadedAt = clampString(item.uploadedAt, 64);
  return docData;
}

function toApplicationDoc(appItem: AdmissionApplication) {
  const docData: Record<string, unknown> = {
    id: sanitizeId(appItem.id),
    studentNameBn: clampString(appItem.studentNameBn, 160),
    studentNameEn: clampString(appItem.studentNameEn, 160),
    dateOfBirth: clampString(appItem.dateOfBirth, 64),
    gender: clampString(appItem.gender, 32),
    classApplied: clampString(appItem.classApplied, 64),
    guardianName: clampString(appItem.guardianName, 160),
    guardianRelation: clampString(appItem.guardianRelation, 64),
    guardianNID: clampString(appItem.guardianNID, 64),
    phoneNumber: clampString(appItem.phoneNumber, 40),
    presentAddress: clampString(appItem.presentAddress, 400),
    permanentAddress: clampString(appItem.permanentAddress, 400),
    submittedAt: clampString(appItem.submittedAt, 80),
    status: appItem.status,
  };
  if (appItem.prevSchool) docData.prevSchool = clampString(appItem.prevSchool, 200);
  if (appItem.bloodGroup) docData.bloodGroup = clampString(appItem.bloodGroup, 16);
  if (appItem.guardianOccupation) {
    docData.guardianOccupation = clampString(appItem.guardianOccupation, 120);
  }
  if (appItem.email) docData.email = clampString(appItem.email, 200);
  return docData;
}

function toBannerDoc(banner: BannerSlide, index = 0) {
  return {
    id: sanitizeId(banner.id),
    imageUrl: clampString(banner.imageUrl, 750000),
    title: clampString(banner.title, 240),
    subtitle: clampString(banner.subtitle, 500),
    sortOrder: index,
  };
}

function toSchoolInfoDoc(info: SchoolInfo) {
  const facilities = Array.isArray(info.facilities)
    ? info.facilities.slice(0, 30).map((f) => clampString(f, 500))
    : [];
  const docData: Record<string, unknown> = {
    about: clampString(info.about, 4000),
    history: clampString(info.history, 6000),
    mission: clampString(info.mission, 3000),
    vision: clampString(info.vision, 3000),
    facilities,
    contactPhone: clampString(info.contactPhone, 40),
    contactEmail: clampString(info.contactEmail, 200),
    whatsappNumber: clampString(info.whatsappNumber, 40),
    address: clampString(info.address, 400),
  };
  if (info.logoUrl) {
    docData.logoUrl = clampString(info.logoUrl, 700000);
  }
  return docData;
}

// ============================================================
// CLIENT-SIDE IMAGE / FILE ENCODING (Compressed for 1MB doc cap)
// ============================================================
async function compressImageToDataUrl(file: File, maxDim = 1200, quality = 0.78): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('ফাইল পড়তে সমস্যা হয়েছে।'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('ছবি লোড করা যায়নি।'));
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(reader.result as string);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const mimeType = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
        let dataUrl = canvas.toDataURL(mimeType, quality);
        if (dataUrl.length > 650000 && mimeType === 'image/png') {
          dataUrl = canvas.toDataURL('image/jpeg', 0.72);
        }
        if (dataUrl.length > 680000) {
          dataUrl = canvas.toDataURL('image/jpeg', 0.55);
        }
        resolve(dataUrl);
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}

export async function uploadImageToFirestoreAsset(file: File): Promise<string> {
  if (file.type.startsWith('image/')) {
    return compressImageToDataUrl(file);
  }
  return new Promise((resolve, reject) => {
    if (file.size > 520 * 1024) {
      reject(new Error('ফাইলের আকার ৫০০ KB এর কম হতে হবে।'));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('ফাইল পড়তে সমস্যা হয়েছে।'));
    reader.onloadend = () => resolve(reader.result as string);
    reader.readAsDataURL(file);
  });
}

export async function uploadFileToFirestoreAsset(
  file: File
): Promise<{ url: string; fileName: string; fileType: string }> {
  const fileExt = file.name.split('.').pop()?.toLowerCase() || '';
  let fileType = 'other';
  if (['jpg', 'jpeg', 'png', 'gif', 'webp', 'svg', 'bmp'].includes(fileExt)) {
    fileType = 'image';
  } else if (fileExt === 'pdf') {
    fileType = 'pdf';
  } else if (['doc', 'docx', 'odt', 'rtf', 'txt'].includes(fileExt)) {
    fileType = 'doc';
  } else if (['xls', 'xlsx', 'csv'].includes(fileExt)) {
    fileType = 'sheet';
  }

  const url = await uploadImageToFirestoreAsset(file);
  return {
    url,
    fileName: file.name,
    fileType,
  };
}

export function getInitialCachedState() {
  return {
    notices: getLocalCache<Notice[]>(STORAGE_KEYS.NOTICES) || [],
    classRoutines: getLocalCache<RoutineItem[]>(STORAGE_KEYS.CLASS_ROUTINES) || [],
    examRoutines: getLocalCache<ExamRoutineItem[]>(STORAGE_KEYS.EXAM_ROUTINES) || [],
    banners: getLocalCache<BannerSlide[]>(STORAGE_KEYS.BANNERS) || [],
    schoolInfo: getLocalCache<SchoolInfo>(STORAGE_KEYS.SCHOOL_INFO) || null,
    results: getLocalCache<ExamResult[]>(STORAGE_KEYS.RESULTS) || [],
  };
}

// ============================================================
// REALTIME SUBSCRIPTIONS (Firestore persistent cache + localStorage sync)
// ============================================================
export function subscribeNotices(
  onUpdate: (data: Notice[]) => void,
  isAdmin: boolean,
  onSettled?: () => void
) {
  let settled = false;
  const markSettled = () => {
    if (!settled) {
      settled = true;
      onSettled?.();
    }
  };

  const cached = getLocalCache<Notice[]>(STORAGE_KEYS.NOTICES);
  if (cached) {
    onUpdate(isAdmin ? cached : cached.filter((n) => n.published !== false));
  }

  const path = 'notices';
  const q = isAdmin
    ? query(collection(db, path), limit(50))
    : query(collection(db, path), where('published', '==', true), limit(50));

  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => d.data() as Notice);
      items.sort((a, b) => (a.isPinned === b.isPinned ? b.date.localeCompare(a.date) : a.isPinned ? -1 : 1));
      setLocalCache(STORAGE_KEYS.NOTICES, items);
      onUpdate(items);
      markSettled();
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path, false);
      markSettled();
    }
  );
}

export function subscribeClassRoutines(
  onUpdate: (data: RoutineItem[]) => void,
  onSettled?: () => void
) {
  let settled = false;
  const markSettled = () => {
    if (!settled) {
      settled = true;
      onSettled?.();
    }
  };

  const cached = getLocalCache<RoutineItem[]>(STORAGE_KEYS.CLASS_ROUTINES);
  if (cached) {
    onUpdate(cached);
  }

  const path = 'class_routines';
  const q = query(collection(db, path), limit(100));

  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => d.data() as RoutineItem);
      setLocalCache(STORAGE_KEYS.CLASS_ROUTINES, items);
      onUpdate(items);
      markSettled();
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path, false);
      markSettled();
    }
  );
}

export function subscribeExamRoutines(
  onUpdate: (data: ExamRoutineItem[]) => void,
  onSettled?: () => void
) {
  let settled = false;
  const markSettled = () => {
    if (!settled) {
      settled = true;
      onSettled?.();
    }
  };

  const cached = getLocalCache<ExamRoutineItem[]>(STORAGE_KEYS.EXAM_ROUTINES);
  if (cached) {
    onUpdate(cached);
  }

  const path = 'exam_routines';
  const q = query(collection(db, path), limit(100));

  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => d.data() as ExamRoutineItem);
      setLocalCache(STORAGE_KEYS.EXAM_ROUTINES, items);
      onUpdate(items);
      markSettled();
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path, false);
      markSettled();
    }
  );
}

export function subscribeApplications(onUpdate: (data: AdmissionApplication[]) => void) {
  const cached = getLocalCache<AdmissionApplication[]>(STORAGE_KEYS.APPLICATIONS);
  if (cached) {
    onUpdate(cached);
  }

  const path = 'admissions';
  const q = query(collection(db, path), limit(100));

  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => d.data() as AdmissionApplication);
      setLocalCache(STORAGE_KEYS.APPLICATIONS, items);
      onUpdate(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path, false);
    }
  );
}

export function subscribeBanners(
  onUpdate: (data: BannerSlide[]) => void,
  onSettled?: () => void
) {
  let settled = false;
  const markSettled = () => {
    if (!settled) {
      settled = true;
      onSettled?.();
    }
  };

  const cached = getLocalCache<BannerSlide[]>(STORAGE_KEYS.BANNERS);
  if (cached) {
    onUpdate(cached);
  }

  const path = 'banners';
  const q = query(collection(db, path), orderBy('sortOrder', 'asc'), limit(20));

  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => {
        const data = d.data() as BannerSlide;
        return {
          id: data.id,
          imageUrl: data.imageUrl,
          title: data.title,
          subtitle: data.subtitle,
        };
      });
      setLocalCache(STORAGE_KEYS.BANNERS, items);
      onUpdate(items);
      markSettled();
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path, false);
      markSettled();
    }
  );
}

export function subscribeSchoolInfo(
  onUpdate: (data: SchoolInfo) => void,
  fallbackInfo: SchoolInfo,
  onSettled?: () => void
) {
  let settled = false;
  const markSettled = () => {
    if (!settled) {
      settled = true;
      onSettled?.();
    }
  };

  const cached = getLocalCache<SchoolInfo>(STORAGE_KEYS.SCHOOL_INFO);
  if (cached) {
    onUpdate(cached);
  }

  const path = 'school_info/main';
  return onSnapshot(
    doc(db, 'school_info', 'main'),
    (snap) => {
      if (snap.exists()) {
        const data = snap.data() as Partial<SchoolInfo>;
        const merged: SchoolInfo = {
          about: data.about ?? fallbackInfo.about,
          history: data.history ?? fallbackInfo.history,
          mission: data.mission ?? fallbackInfo.mission,
          vision: data.vision ?? fallbackInfo.vision,
          facilities: Array.isArray(data.facilities) ? data.facilities : fallbackInfo.facilities,
          contactPhone: data.contactPhone ?? fallbackInfo.contactPhone,
          contactEmail: data.contactEmail ?? fallbackInfo.contactEmail,
          whatsappNumber: data.whatsappNumber ?? fallbackInfo.whatsappNumber,
          address: data.address ?? fallbackInfo.address,
          logoUrl: data.logoUrl ?? '',
        };
        setLocalCache(STORAGE_KEYS.SCHOOL_INFO, merged);
        onUpdate(merged);
      } else if (!cached) {
        onUpdate({ ...fallbackInfo, logoUrl: '' });
      }
      markSettled();
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, path, false);
      markSettled();
    }
  );
}

// ============================================================
// CRUD WRITERS
// ============================================================
export async function saveNoticeToDb(notice: Notice) {
  const id = sanitizeId(notice.id);
  const current = getLocalCache<Notice[]>(STORAGE_KEYS.NOTICES) || [];
  const idx = current.findIndex((n) => n.id === id);
  const updated = idx >= 0 ? current.map((n) => (n.id === id ? notice : n)) : [notice, ...current];
  setLocalCache(STORAGE_KEYS.NOTICES, updated);

  try {
    await setDoc(doc(db, 'notices', id), toNoticeDoc({ ...notice, id }));
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `notices/${id}`);
  }
}

export async function deleteNoticeFromDb(id: string) {
  const cleanId = sanitizeId(id);
  const current = getLocalCache<Notice[]>(STORAGE_KEYS.NOTICES) || [];
  setLocalCache(
    STORAGE_KEYS.NOTICES,
    current.filter((n) => n.id !== cleanId)
  );

  try {
    await deleteDoc(doc(db, 'notices', cleanId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `notices/${cleanId}`);
  }
}

export async function saveClassRoutineToDb(item: RoutineItem) {
  const id = sanitizeId(item.id);
  const current = getLocalCache<RoutineItem[]>(STORAGE_KEYS.CLASS_ROUTINES) || [];
  const idx = current.findIndex((r) => r.id === id);
  const updated = idx >= 0 ? current.map((r) => (r.id === id ? item : r)) : [...current, item];
  setLocalCache(STORAGE_KEYS.CLASS_ROUTINES, updated);

  try {
    await setDoc(doc(db, 'class_routines', id), toClassRoutineDoc({ ...item, id }));
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `class_routines/${id}`);
  }
}

export async function deleteClassRoutineFromDb(id: string) {
  const cleanId = sanitizeId(id);
  const current = getLocalCache<RoutineItem[]>(STORAGE_KEYS.CLASS_ROUTINES) || [];
  setLocalCache(
    STORAGE_KEYS.CLASS_ROUTINES,
    current.filter((r) => r.id !== cleanId)
  );

  try {
    await deleteDoc(doc(db, 'class_routines', cleanId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `class_routines/${cleanId}`);
  }
}

export async function saveExamRoutineToDb(item: ExamRoutineItem) {
  const id = sanitizeId(item.id);
  const current = getLocalCache<ExamRoutineItem[]>(STORAGE_KEYS.EXAM_ROUTINES) || [];
  const idx = current.findIndex((r) => r.id === id);
  const updated = idx >= 0 ? current.map((r) => (r.id === id ? item : r)) : [...current, item];
  setLocalCache(STORAGE_KEYS.EXAM_ROUTINES, updated);

  try {
    await setDoc(doc(db, 'exam_routines', id), toExamRoutineDoc({ ...item, id }));
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `exam_routines/${id}`);
  }
}

export async function deleteExamRoutineFromDb(id: string) {
  const cleanId = sanitizeId(id);
  const current = getLocalCache<ExamRoutineItem[]>(STORAGE_KEYS.EXAM_ROUTINES) || [];
  setLocalCache(
    STORAGE_KEYS.EXAM_ROUTINES,
    current.filter((r) => r.id !== cleanId)
  );

  try {
    await deleteDoc(doc(db, 'exam_routines', cleanId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `exam_routines/${cleanId}`);
  }
}

export async function createApplicationInDb(appItem: AdmissionApplication) {
  const id = sanitizeId(appItem.id);
  const normalized: AdmissionApplication = { ...appItem, id, status: 'pending' };
  const payload = toApplicationDoc(normalized);
  const statusRecord: ApplicationStatusRecord = {
    id,
    kind: 'admission',
    status: 'pending',
    applicantLabel: maskApplicantName(normalized.studentNameBn || normalized.studentNameEn),
    displayTitle: `শ্রেণি: ${normalized.classApplied}`,
    submittedAt: normalized.submittedAt,
  };
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'admissions', id), payload);
    batch.set(doc(db, 'application_status', id), toApplicationStatusDoc(statusRecord));
    await batch.commit();
    saveCachedApplicationStatus(statusRecord);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `admissions/${id}`);
    throw error;
  }
}

export async function updateApplicationStatusInDb(
  id: string,
  status: 'pending' | 'approved' | 'rejected',
  adminNote = '',
  meta?: {
    studentName?: string;
    classApplied?: string;
    submittedAt?: string;
  }
) {
  const cleanId = sanitizeId(id);
  const updatedAt = new Date().toISOString();
  const cleanNote = clampString(adminNote, 500);
  const current = getLocalCache<AdmissionApplication[]>(STORAGE_KEYS.APPLICATIONS) || [];
  const existingApp = current.find((a) => a.id === cleanId);
  setLocalCache(
    STORAGE_KEYS.APPLICATIONS,
    current.map((a) => (a.id === cleanId ? { ...a, status } : a))
  );

  try {
    await updateDoc(doc(db, 'admissions', cleanId), { status });

    const submittedAt =
      meta?.submittedAt || existingApp?.submittedAt || new Date().toLocaleString('bn-BD', { hour12: true });
    const statusRecord: ApplicationStatusRecord = {
      id: cleanId,
      kind: 'admission',
      status,
      applicantLabel: maskApplicantName(
        meta?.studentName || existingApp?.studentNameBn || existingApp?.studentNameEn || 'শিক্ষার্থী'
      ),
      displayTitle: `শ্রেণি: ${meta?.classApplied || existingApp?.classApplied || 'নির্ধারিত নয়'}`,
      adminNote: cleanNote,
      submittedAt,
      updatedAt,
    };
    await setDoc(doc(db, 'application_status', cleanId), toApplicationStatusDoc(statusRecord));
    saveCachedApplicationStatus(statusRecord);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `admissions/${cleanId}`);
  }
}

export async function deleteApplicationFromDb(id: string) {
  const cleanId = sanitizeId(id);
  const current = getLocalCache<AdmissionApplication[]>(STORAGE_KEYS.APPLICATIONS) || [];
  setLocalCache(
    STORAGE_KEYS.APPLICATIONS,
    current.filter((a) => a.id !== cleanId)
  );

  try {
    await deleteDoc(doc(db, 'admissions', cleanId));
    await deleteDoc(doc(db, 'application_status', cleanId)).catch(() => {});
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `admissions/${cleanId}`);
  }
}

export async function saveBannerToDb(banner: BannerSlide, index = 0) {
  const id = sanitizeId(banner.id);
  const current = getLocalCache<BannerSlide[]>(STORAGE_KEYS.BANNERS) || [];
  const idx = current.findIndex((b) => b.id === id);
  const updated = idx >= 0 ? current.map((b) => (b.id === id ? banner : b)) : [...current, banner];
  setLocalCache(STORAGE_KEYS.BANNERS, updated);

  try {
    await setDoc(doc(db, 'banners', id), toBannerDoc({ ...banner, id }, index));
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `banners/${id}`);
  }
}

export async function deleteBannerFromDb(id: string) {
  const cleanId = sanitizeId(id);
  const current = getLocalCache<BannerSlide[]>(STORAGE_KEYS.BANNERS) || [];
  setLocalCache(
    STORAGE_KEYS.BANNERS,
    current.filter((b) => b.id !== cleanId)
  );

  try {
    await deleteDoc(doc(db, 'banners', cleanId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `banners/${cleanId}`);
  }
}

export async function saveSchoolInfoToDb(info: SchoolInfo) {
  setLocalCache(STORAGE_KEYS.SCHOOL_INFO, info);
  try {
    await setDoc(doc(db, 'school_info', 'main'), toSchoolInfoDoc(info));
    fetch('/api/school-logo/refresh', { method: 'POST' }).catch(() => {});
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'school_info/main');
  }
}

function toResultDoc(result: ExamResult) {
  const subjects = Array.isArray(result.subjects)
    ? result.subjects.slice(0, 25).map((s) => {
        const entry: Record<string, string> = {
          subjectName: clampString(s.subjectName, 160),
          marks: clampString(s.marks, 40),
        };
        if (s.fullMarks) entry.fullMarks = clampString(s.fullMarks, 40);
        if (s.grade) entry.grade = clampString(s.grade, 40);
        if (s.remark) entry.remark = clampString(s.remark, 200);
        return entry;
      })
    : [];

  const customFields = Array.isArray(result.customFields)
    ? result.customFields
        .filter((f) => f && f.label.trim() && f.value.trim())
        .slice(0, 10)
        .map((f) => ({
          label: clampString(f.label, 80),
          value: clampString(f.value, 240),
        }))
    : [];

  const docData: Record<string, unknown> = {
    id: sanitizeId(result.id),
    entryMode: result.entryMode === 'file' ? 'file' : 'marksheet',
    examName: clampString(result.examName, 200),
    year: clampString(result.year, 20),
    className: clampString(result.className, 64),
    studentName: clampString(result.studentName, 200),
    subjects,
    status: result.status,
    published: Boolean(result.published),
    updatedAt: clampString(result.updatedAt || new Date().toISOString(), 64),
  };

  if (result.section) docData.section = clampString(result.section, 40);
  if (result.studentId) docData.studentId = clampString(result.studentId, 64);
  if (result.guardianName) docData.guardianName = clampString(result.guardianName, 160);
  if (customFields.length > 0) docData.customFields = customFields;
  if (result.totalMarks) docData.totalMarks = clampString(result.totalMarks, 40);
  if (result.totalFullMarks) docData.totalFullMarks = clampString(result.totalFullMarks, 40);
  if (result.gpa) docData.gpa = clampString(result.gpa, 24);
  if (result.overallGrade) docData.overallGrade = clampString(result.overallGrade, 40);
  if (result.meritPosition) docData.meritPosition = clampString(result.meritPosition, 64);
  if (result.remarks) docData.remarks = clampString(result.remarks, 1500);
  if (result.attachmentUrl) docData.attachmentUrl = clampString(result.attachmentUrl, 750000);
  if (result.attachmentName) docData.attachmentName = clampString(result.attachmentName, 255);
  if (result.attachmentType) docData.attachmentType = clampString(result.attachmentType, 32);
  return docData;
}

export function subscribeResults(
  onUpdate: (data: ExamResult[]) => void,
  isAdmin: boolean,
  onSettled?: () => void
) {
  let settled = false;
  const markSettled = () => {
    if (!settled) {
      settled = true;
      onSettled?.();
    }
  };

  const cached = getLocalCache<ExamResult[]>(STORAGE_KEYS.RESULTS);
  if (cached) {
    onUpdate(isAdmin ? cached : cached.filter((r) => r.published !== false));
  }

  const path = 'results';
  const q = isAdmin
    ? query(collection(db, path), limit(200))
    : query(collection(db, path), where('published', '==', true), limit(200));

  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => d.data() as ExamResult);
      items.sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
      setLocalCache(STORAGE_KEYS.RESULTS, items);
      onUpdate(items);
      markSettled();
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path, false);
      markSettled();
    }
  );
}

export async function saveResultToDb(result: ExamResult) {
  const id = sanitizeId(result.id);
  const normalized: ExamResult = {
    ...result,
    id,
    updatedAt: result.updatedAt || new Date().toISOString(),
  };
  const current = getLocalCache<ExamResult[]>(STORAGE_KEYS.RESULTS) || [];
  const idx = current.findIndex((r) => r.id === id);
  const updated =
    idx >= 0 ? current.map((r) => (r.id === id ? normalized : r)) : [normalized, ...current];
  setLocalCache(STORAGE_KEYS.RESULTS, updated);

  try {
    await setDoc(doc(db, 'results', id), toResultDoc(normalized));
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `results/${id}`);
  }
}

export async function deleteResultFromDb(id: string) {
  const cleanId = sanitizeId(id);
  const current = getLocalCache<ExamResult[]>(STORAGE_KEYS.RESULTS) || [];
  setLocalCache(
    STORAGE_KEYS.RESULTS,
    current.filter((r) => r.id !== cleanId)
  );

  try {
    await deleteDoc(doc(db, 'results', cleanId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `results/${cleanId}`);
  }
}

// Explicit admin-triggered seeding helper (bounded <= 10 docs)
export async function seedInitialSchoolData(
  defaults: {
    notices: Notice[];
    classRoutines: RoutineItem[];
    examRoutines: ExamRoutineItem[];
    schoolInfo: SchoolInfo;
  }
) {
  try {
    const batch = writeBatch(db);
    defaults.notices.slice(0, 5).forEach((n) => {
      batch.set(doc(db, 'notices', sanitizeId(n.id)), toNoticeDoc(n));
    });
    defaults.classRoutines.slice(0, 10).forEach((r) => {
      batch.set(doc(db, 'class_routines', sanitizeId(r.id)), toClassRoutineDoc(r));
    });
    defaults.examRoutines.slice(0, 10).forEach((r) => {
      batch.set(doc(db, 'exam_routines', sanitizeId(r.id)), toExamRoutineDoc(r));
    });
    batch.set(doc(db, 'school_info', 'main'), toSchoolInfoDoc(defaults.schoolInfo));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'seed_batch');
  }
}

// ============================================================
// ONLINE LEAVE APPLICATIONS (PII isolated to admins)
// ============================================================
function toLeaveApplicationDoc(item: LeaveApplication) {
  const docData: Record<string, unknown> = {
    id: sanitizeId(item.id),
    applicantType: item.applicantType === 'staff' ? 'staff' : 'student',
    applicantName: clampString(item.applicantName, 160),
    phoneNumber: clampString(item.phoneNumber, 40),
    leaveType: clampString(item.leaveType, 80),
    startDate: clampString(item.startDate, 32),
    endDate: clampString(item.endDate, 32),
    totalDays: clampString(item.totalDays, 16),
    reason: clampString(item.reason, 2000),
    status: item.status,
    submittedAt: clampString(item.submittedAt, 80),
  };
  if (item.className) docData.className = clampString(item.className, 64);
  if (item.rollOrId) docData.rollOrId = clampString(item.rollOrId, 64);
  if (item.guardianName) docData.guardianName = clampString(item.guardianName, 160);
  if (item.attachmentUrl) docData.attachmentUrl = clampString(item.attachmentUrl, 750000);
  if (item.attachmentName) docData.attachmentName = clampString(item.attachmentName, 255);
  if (item.attachmentType) docData.attachmentType = clampString(item.attachmentType, 32);
  if (item.adminNote !== undefined && item.adminNote !== '') {
    docData.adminNote = clampString(item.adminNote, 1000);
  }
  if (item.updatedAt) docData.updatedAt = clampString(item.updatedAt, 64);
  return docData;
}

export function subscribeLeaveApplications(onUpdate: (data: LeaveApplication[]) => void) {
  const cached = getLocalCache<LeaveApplication[]>(STORAGE_KEYS.LEAVE_APPLICATIONS);
  if (cached) {
    onUpdate(cached);
  }

  const path = 'leave_applications';
  const q = query(collection(db, path), limit(150));

  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs.map((d) => d.data() as LeaveApplication);
      items.sort((a, b) => (b.updatedAt || b.submittedAt || '').localeCompare(a.updatedAt || a.submittedAt || ''));
      setLocalCache(STORAGE_KEYS.LEAVE_APPLICATIONS, items);
      onUpdate(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path, false);
    }
  );
}

export async function createLeaveApplicationInDb(item: LeaveApplication) {
  const id = sanitizeId(item.id);
  const normalized: LeaveApplication = { ...item, id, status: 'pending' };
  const payload = toLeaveApplicationDoc(normalized);
  const statusRecord: ApplicationStatusRecord = {
    id,
    kind: 'leave',
    status: 'pending',
    applicantLabel: maskApplicantName(normalized.applicantName),
    displayTitle: clampString(normalized.leaveType, 120),
    dateRange: `${normalized.startDate} → ${normalized.endDate}`,
    totalDays: clampString(normalized.totalDays, 16),
    submittedAt: normalized.submittedAt,
  };
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'leave_applications', id), payload);
    batch.set(doc(db, 'application_status', id), toApplicationStatusDoc(statusRecord));
    await batch.commit();
    saveCachedApplicationStatus(statusRecord);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `leave_applications/${id}`);
    throw error;
  }
}

export async function updateLeaveApplicationInDb(
  id: string,
  status: 'pending' | 'approved' | 'rejected',
  adminNote = '',
  meta?: {
    applicantName?: string;
    leaveType?: string;
    startDate?: string;
    endDate?: string;
    totalDays?: string;
    submittedAt?: string;
  }
) {
  const cleanId = sanitizeId(id);
  const updatedAt = new Date().toISOString();
  const cleanNote = clampString(adminNote, 1000);
  const current = getLocalCache<LeaveApplication[]>(STORAGE_KEYS.LEAVE_APPLICATIONS) || [];
  const existingItem = current.find((item) => item.id === cleanId);
  setLocalCache(
    STORAGE_KEYS.LEAVE_APPLICATIONS,
    current.map((item) =>
      item.id === cleanId ? { ...item, status, adminNote: cleanNote, updatedAt } : item
    )
  );

  try {
    await updateDoc(doc(db, 'leave_applications', cleanId), {
      status,
      adminNote: cleanNote,
      updatedAt,
    });

    const startDate = meta?.startDate || existingItem?.startDate || '';
    const endDate = meta?.endDate || existingItem?.endDate || '';
    const statusRecord: ApplicationStatusRecord = {
      id: cleanId,
      kind: 'leave',
      status,
      applicantLabel: maskApplicantName(meta?.applicantName || existingItem?.applicantName || 'আবেদনকারী'),
      displayTitle: clampString(meta?.leaveType || existingItem?.leaveType || 'ছুটির আবেদন', 120),
      dateRange: startDate && endDate ? `${startDate} → ${endDate}` : undefined,
      totalDays: meta?.totalDays || existingItem?.totalDays || undefined,
      adminNote: clampString(cleanNote, 500),
      submittedAt:
        meta?.submittedAt || existingItem?.submittedAt || new Date().toLocaleString('bn-BD', { hour12: true }),
      updatedAt,
    };
    await setDoc(doc(db, 'application_status', cleanId), toApplicationStatusDoc(statusRecord));
    saveCachedApplicationStatus(statusRecord);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `leave_applications/${cleanId}`);
  }
}

export async function deleteLeaveApplicationFromDb(id: string) {
  const cleanId = sanitizeId(id);
  const current = getLocalCache<LeaveApplication[]>(STORAGE_KEYS.LEAVE_APPLICATIONS) || [];
  setLocalCache(
    STORAGE_KEYS.LEAVE_APPLICATIONS,
    current.filter((item) => item.id !== cleanId)
  );

  try {
    await deleteDoc(doc(db, 'leave_applications', cleanId));
    await deleteDoc(doc(db, 'application_status', cleanId)).catch(() => {});
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `leave_applications/${cleanId}`);
  }
}

