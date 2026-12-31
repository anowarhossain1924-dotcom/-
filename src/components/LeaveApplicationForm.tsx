import React, { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  Send,
  Paperclip,
  CheckCircle2,
  Printer,
  Copy,
  Check,
  FileText,
  User,
  Briefcase,
  AlertCircle,
  Loader2,
  History,
  X,
  Search,
} from 'lucide-react';
import { ApplicationStatusRecord, LeaveApplication } from '../types';
import {
  createLeaveApplicationInDb,
  generateTrackingId,
  getApplicationStatusById,
  getCachedApplicationStatus,
  uploadImageToFirestoreAsset,
} from '../lib/firestoreDb';
import ApplicationStatusTracker, { RecentApplicationSummary } from './ApplicationStatusTracker';

interface LeaveApplicationFormProps {
  classes: string[];
}

const LEAVE_TYPES = [
  'অসুস্থতা জনিত ছুটি',
  'পারিবারিক জরুরি কাজ',
  'সামাজিক / ধর্মীয় অনুষ্ঠান',
  'চিকিৎসা / ডাক্তার দেখানো',
  'ভ্রমণ / বাইরে অবস্থান',
  'অন্যান্য',
];

const LOCAL_RECEIPTS_KEY = 'ask_my_leave_receipts_v1';

interface LocalReceipt {
  id: string;
  applicantType: 'student' | 'staff';
  applicantName: string;
  className?: string;
  leaveType: string;
  startDate: string;
  endDate: string;
  totalDays: string;
  submittedAt: string;
}

function calcDaysInclusive(start: string, end: string): number {
  if (!start || !end) return 1;
  const s = new Date(start + 'T00:00:00');
  const e = new Date(end + 'T00:00:00');
  if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime()) || e < s) return 0;
  return Math.floor((e.getTime() - s.getTime()) / (1000 * 60 * 60 * 24)) + 1;
}

export default function LeaveApplicationForm({ classes }: LeaveApplicationFormProps) {
  const today = new Date().toISOString().split('T')[0];
  const [applicantType, setApplicantType] = useState<'student' | 'staff'>('student');
  const [applicantName, setApplicantName] = useState('');
  const [className, setClassName] = useState(classes[0] || 'Play');
  const [rollOrId, setRollOrId] = useState('');
  const [guardianName, setGuardianName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [leaveType, setLeaveType] = useState(LEAVE_TYPES[0]);
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState(today);
  const [reason, setReason] = useState('');
  const [attachmentUrl, setAttachmentUrl] = useState('');
  const [attachmentName, setAttachmentName] = useState('');
  const [attachmentType, setAttachmentType] = useState('');

  const [isUploading, setIsUploading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [receipt, setReceipt] = useState<LeaveApplication | null>(null);
  const [copiedId, setCopiedId] = useState(false);

  const [viewMode, setViewMode] = useState<'apply' | 'track'>('apply');
  const [trackingIdToOpen, setTrackingIdToOpen] = useState('');
  const [receiptStatuses, setReceiptStatuses] = useState<Record<string, ApplicationStatusRecord>>({});

  const [myReceipts, setMyReceipts] = useState<LocalReceipt[]>(() => {
    try {
      const saved = localStorage.getItem(LOCAL_RECEIPTS_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    return [];
  });

  useEffect(() => {
    const ids = myReceipts.slice(0, 5).map((r) => r.id);
    if (ids.length === 0) return;
    let cancelled = false;
    (async () => {
      const updates: Record<string, ApplicationStatusRecord> = {};
      await Promise.all(
        ids.map(async (id) => {
          const cached = getCachedApplicationStatus(id);
          if (cached) updates[id.toUpperCase()] = cached;
          try {
            const res = await getApplicationStatusById(id);
            if (res.record) updates[id.toUpperCase()] = res.record;
          } catch {
            // keep cached if offline
          }
        })
      );
      if (!cancelled && Object.keys(updates).length > 0) {
        setReceiptStatuses((prev) => ({ ...prev, ...updates }));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [myReceipts]);

  const recentSummaries: RecentApplicationSummary[] = useMemo(
    () =>
      myReceipts.map((r) => ({
        id: r.id,
        label: r.applicantName,
        subtitle: `${r.startDate} → ${r.endDate} (${r.totalDays} দিন)`,
        submittedAt: r.submittedAt,
        kind: 'leave',
      })),
    [myReceipts]
  );

  const openStatusTracker = (id = '') => {
    setReceipt(null);
    setTrackingIdToOpen(id);
    setViewMode('track');
  };

  const totalDays = useMemo(() => calcDaysInclusive(startDate, endDate), [startDate, endDate]);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg('');
    setIsUploading(true);
    try {
      const url = await uploadImageToFirestoreAsset(file);
      const ext = file.name.split('.').pop()?.toLowerCase() || '';
      const fType = file.type.startsWith('image/') ? 'image' : ext === 'pdf' ? 'pdf' : 'other';
      setAttachmentUrl(url);
      setAttachmentName(file.name);
      setAttachmentType(fType);
    } catch (err: any) {
      setErrorMsg(err?.message || 'ফাইল যুক্ত করতে সমস্যা হয়েছে (সর্বোচ্চ ৫০০ KB)।');
    } finally {
      setIsUploading(false);
      e.target.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!applicantName.trim() || !phoneNumber.trim() || !reason.trim()) {
      setErrorMsg('অনুগ্রহ করে নাম, মোবাইল নম্বর এবং ছুটির কারণ পূরণ করুন।');
      return;
    }
    if (totalDays <= 0) {
      setErrorMsg('শেষ তারিখ শুরুর তারিখের সমান বা তার পরের তারিখ হতে হবে।');
      return;
    }

    const leaveApp: LeaveApplication = {
      id: generateTrackingId('LV'),
      applicantType,
      applicantName: applicantName.trim(),
      className: applicantType === 'student' ? className : undefined,
      rollOrId: rollOrId.trim() || undefined,
      guardianName: applicantType === 'student' ? guardianName.trim() || undefined : undefined,
      phoneNumber: phoneNumber.trim(),
      leaveType,
      startDate,
      endDate,
      totalDays: String(totalDays),
      reason: reason.trim(),
      attachmentUrl: attachmentUrl || undefined,
      attachmentName: attachmentName || undefined,
      attachmentType: attachmentType || undefined,
      status: 'pending',
      submittedAt: new Date().toLocaleString('bn-BD', { hour12: true }),
    };

    setIsSubmitting(true);
    try {
      await createLeaveApplicationInDb(leaveApp);
      setReceipt(leaveApp);
      const summary: LocalReceipt = {
        id: leaveApp.id,
        applicantType: leaveApp.applicantType,
        applicantName: leaveApp.applicantName,
        className: leaveApp.className,
        leaveType: leaveApp.leaveType,
        startDate: leaveApp.startDate,
        endDate: leaveApp.endDate,
        totalDays: leaveApp.totalDays,
        submittedAt: leaveApp.submittedAt,
      };
      const updated = [summary, ...myReceipts].slice(0, 10);
      setMyReceipts(updated);
      try {
        localStorage.setItem(LOCAL_RECEIPTS_KEY, JSON.stringify(updated));
      } catch {
        // ignore
      }
      // Reset form fields
      setApplicantName('');
      setRollOrId('');
      setGuardianName('');
      setPhoneNumber('');
      setReason('');
      setAttachmentUrl('');
      setAttachmentName('');
      setAttachmentType('');
    } catch {
      setErrorMsg('ছুটির আবেদন জমা দিতে সমস্যা হয়েছে। ইন্টারনেট সংযোগ পরীক্ষা করে আবার চেষ্টা করুন।');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCopyId = async (id: string) => {
    try {
      await navigator.clipboard.writeText(id);
      setCopiedId(true);
      window.setTimeout(() => setCopiedId(false), 2000);
    } catch {
      // ignore
    }
  };

  const tabBar = (
    <div className="flex flex-wrap items-center justify-center gap-2 bg-slate-100 dark:bg-slate-800/80 p-1.5 rounded-2xl max-w-md mx-auto mb-6 no-print">
      <button
        type="button"
        onClick={() => setViewMode('apply')}
        className={`flex-1 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
          viewMode === 'apply'
            ? 'bg-blue-900 text-white shadow-sm'
            : 'text-slate-600 dark:text-slate-300 hover:text-blue-900 dark:hover:text-white'
        }`}
      >
        <FileText size={15} />
        <span>নতুন ছুটির আবেদন</span>
      </button>
      <button
        type="button"
        onClick={() => {
          setReceipt(null);
          setViewMode('track');
        }}
        className={`flex-1 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-extrabold flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
          viewMode === 'track'
            ? 'bg-blue-900 text-white shadow-sm'
            : 'text-slate-600 dark:text-slate-300 hover:text-blue-900 dark:hover:text-white'
        }`}
      >
        <Search size={15} />
        <span>আবেদনের অবস্থা</span>
      </button>
    </div>
  );

  if (viewMode === 'track') {
    return (
      <div>
        {tabBar}
        <ApplicationStatusTracker
          initialTrackingId={trackingIdToOpen}
          defaultKind="leave"
          recentItems={recentSummaries}
          onChecked={(rec) =>
            setReceiptStatuses((prev) => ({ ...prev, [rec.id.toUpperCase()]: rec }))
          }
        />
      </div>
    );
  }

  if (receipt) {
    return (
      <div>
        {tabBar}
        <div className="max-w-2xl mx-auto bg-white dark:bg-slate-900 rounded-2xl border-2 border-emerald-300 dark:border-emerald-700 p-6 sm:p-8 shadow-lg space-y-5">
          <div className="text-center space-y-2">
            <div className="w-16 h-16 mx-auto rounded-full bg-emerald-100 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
              <CheckCircle2 size={36} />
            </div>
            <h3 className="text-xl sm:text-2xl font-black text-blue-950 dark:text-white">
              ছুটির আবেদন সফলভাবে জমা হয়েছে!
            </h3>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
              ট্র্যাকিং আইডিটি সংরক্ষণ করুন — যেকোনো সময় “আবেদনের অবস্থা” থেকে সিদ্ধান্ত জানতে পারবেন।
            </p>
          </div>

          <div className="bg-slate-50 dark:bg-slate-800/70 rounded-xl p-4 border border-slate-200 dark:border-slate-700 space-y-2.5 text-sm">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-700 pb-2">
              <span className="text-xs font-bold text-slate-500">আবেদন ট্র্যাকিং আইডি</span>
              <div className="flex items-center gap-2">
                <span className="font-mono font-black text-blue-900 dark:text-amber-400">{receipt.id}</span>
                <button
                  type="button"
                  onClick={() => handleCopyId(receipt.id)}
                  className="p-1 rounded bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 cursor-pointer no-print"
                  title="আইডি কপি করুন"
                >
                  {copiedId ? <Check size={13} className="text-emerald-600" /> : <Copy size={13} />}
                </button>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs sm:text-sm">
              <p><span className="text-slate-500">আবেদনকারীর ধরন:</span> <strong>{receipt.applicantType === 'student' ? 'শিক্ষার্থী' : 'শিক্ষক/কর্মচারী'}</strong></p>
              <p><span className="text-slate-500">নাম:</span> <strong>{receipt.applicantName}</strong></p>
              {receipt.className && <p><span className="text-slate-500">শ্রেণি:</span> <strong>{receipt.className}</strong></p>}
              {receipt.rollOrId && <p><span className="text-slate-500">রোল / আইডি:</span> <strong>{receipt.rollOrId}</strong></p>}
              <p><span className="text-slate-500">মোবাইল:</span> <strong>{receipt.phoneNumber}</strong></p>
              <p><span className="text-slate-500">ছুটির ধরন:</span> <strong>{receipt.leaveType}</strong></p>
              <p><span className="text-slate-500">তারিখ:</span> <strong>{receipt.startDate} থেকে {receipt.endDate}</strong></p>
              <p><span className="text-slate-500">মোট দিন:</span> <strong>{receipt.totalDays} দিন</strong></p>
            </div>
            <div className="pt-2 border-t border-slate-200 dark:border-slate-700 text-xs sm:text-sm">
              <p className="text-slate-500 font-semibold">কারণ:</p>
              <p className="text-slate-800 dark:text-slate-200 mt-0.5 whitespace-pre-line">{receipt.reason}</p>
            </div>
            <p className="text-[11px] text-slate-400 pt-1">জমার সময়: {receipt.submittedAt} • অবস্থা: পর্যালোচনাধীন (Pending)</p>
          </div>

          <div className="flex flex-wrap justify-center gap-3 no-print">
            <button
              type="button"
              onClick={() => openStatusTracker(receipt.id)}
              className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold flex items-center gap-2 cursor-pointer"
            >
              <Search size={16} /> আবেদনের অবস্থা দেখুন
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="px-5 py-2.5 rounded-xl bg-blue-900 hover:bg-blue-800 text-white text-xs sm:text-sm font-bold flex items-center gap-2 cursor-pointer"
            >
              <Printer size={16} /> রসিদ প্রিন্ট করুন
            </button>
            <button
              type="button"
              onClick={() => setReceipt(null)}
              className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-blue-950 text-xs sm:text-sm font-bold cursor-pointer"
            >
              নতুন আবেদন করুন
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div>
      {tabBar}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <form
        onSubmit={handleSubmit}
        className="lg:col-span-2 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6 shadow-sm space-y-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
          <div>
            <h3 className="text-lg font-extrabold text-blue-950 dark:text-amber-400 flex items-center gap-2">
              <FileText size={20} className="text-amber-500" />
              <span>অনলাইন ছুটির আবেদনপত্র</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              সঠিক তথ্য পূরণ করে জমা দিন — আবেদন সরাসরি স্কুল এডমিনের ড্যাশবোর্ডে পৌঁছে যাবে।
            </p>
          </div>
          <div className="flex bg-slate-100 dark:bg-slate-800 p-1 rounded-xl shrink-0">
            <button
              type="button"
              onClick={() => setApplicantType('student')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all ${
                applicantType === 'student'
                  ? 'bg-blue-900 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <User size={13} /> শিক্ষার্থী
            </button>
            <button
              type="button"
              onClick={() => setApplicantType('staff')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-all ${
                applicantType === 'staff'
                  ? 'bg-blue-900 text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              <Briefcase size={13} /> শিক্ষক/কর্মচারী
            </button>
          </div>
        </div>

        {errorMsg && (
          <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-bold flex items-center gap-2">
            <AlertCircle size={15} className="shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              {applicantType === 'student' ? 'শিক্ষার্থীর পুরো নাম *' : 'শিক্ষক/কর্মচারীর নাম *'}
            </label>
            <input
              type="text"
              required
              maxLength={160}
              value={applicantName}
              onChange={(e) => setApplicantName(e.target.value)}
              placeholder="নাম লিখুন"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm focus:ring-2 focus:ring-blue-500 outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              মোবাইল নম্বর *
            </label>
            <input
              type="tel"
              required
              maxLength={40}
              value={phoneNumber}
              onChange={(e) => setPhoneNumber(e.target.value)}
              placeholder="০১XXXXXXXXX"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm focus:ring-2 focus:ring-blue-500 outline-none"
            />
          </div>

          {applicantType === 'student' && (
            <>
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  শ্রেণি
                </label>
                <select
                  value={className}
                  onChange={(e) => setClassName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                >
                  {classes.map((cls) => (
                    <option key={cls} value={cls}>{cls}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  রোল নম্বর (ঐচ্ছিক)
                </label>
                <input
                  type="text"
                  maxLength={64}
                  value={rollOrId}
                  onChange={(e) => setRollOrId(e.target.value)}
                  placeholder="যেমন: ১২"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                  অভিভাবকের নাম (ঐচ্ছিক)
                </label>
                <input
                  type="text"
                  maxLength={160}
                  value={guardianName}
                  onChange={(e) => setGuardianName(e.target.value)}
                  placeholder="পিতা/মাতা বা অভিভাবকের নাম"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm focus:ring-2 focus:ring-blue-500 outline-none"
                />
              </div>
            </>
          )}

          {applicantType === 'staff' && (
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                পদবি / আইডি নম্বর (ঐচ্ছিক)
              </label>
              <input
                type="text"
                maxLength={64}
                value={rollOrId}
                onChange={(e) => setRollOrId(e.target.value)}
                placeholder="যেমন: সহকারী শিক্ষক / ID-102"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm focus:ring-2 focus:ring-blue-500 outline-none"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              ছুটির ধরন *
            </label>
            <select
              value={leaveType}
              onChange={(e) => setLeaveType(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm focus:ring-2 focus:ring-blue-500 outline-none"
            >
              {LEAVE_TYPES.map((type) => (
                <option key={type} value={type}>{type}</option>
              ))}
            </select>
          </div>

          <div className="flex items-end">
            <div className="w-full px-3.5 py-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs sm:text-sm font-extrabold text-amber-900 dark:text-amber-300 flex items-center justify-between">
              <span className="flex items-center gap-1.5"><Calendar size={15} /> মোট ছুটির দিন:</span>
              <span>{totalDays > 0 ? `${totalDays} দিন` : 'সঠিক তারিখ দিন'}</span>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              শুরুর তারিখ *
            </label>
            <input
              type="date"
              required
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm focus:ring-2 focus:ring-blue-500 outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
              শেষ তারিখ *
            </label>
            <input
              type="date"
              required
              min={startDate}
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm focus:ring-2 focus:ring-blue-500 outline-none"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
            ছুটির বিস্তারিত কারণ *
          </label>
          <textarea
            required
            rows={4}
            maxLength={2000}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="কেন ছুটি প্রয়োজন তা সংক্ষেপে ও পরিষ্কারভাবে লিখুন..."
            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm focus:ring-2 focus:ring-blue-500 outline-none resize-none"
          />
        </div>

        {/* Optional Attachment */}
        <div className="p-3.5 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <Paperclip size={16} className="text-blue-900 dark:text-amber-400 shrink-0" />
            <div className="min-w-0">
              <p className="text-xs font-bold text-slate-700 dark:text-slate-200">
                সহায়ক ডকুমেন্ট সংযুক্ত করুন (ঐচ্ছিক)
              </p>
              <p className="text-[11px] text-slate-500 truncate">
                {attachmentName || 'ডাক্তারের প্রেসক্রিপশন বা লিখিত আবেদনপত্র (ছবি / PDF ≤ ৫০০ KB)'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {attachmentUrl && (
              <button
                type="button"
                onClick={() => {
                  setAttachmentUrl('');
                  setAttachmentName('');
                  setAttachmentType('');
                }}
                className="p-1.5 rounded-lg bg-rose-100 text-rose-600 cursor-pointer"
                title="ফাইল সরান"
              >
                <X size={14} />
              </button>
            )}
            <label className="px-3.5 py-2 rounded-xl bg-white dark:bg-slate-700 border border-slate-300 dark:border-slate-600 text-xs font-bold cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-600 flex items-center gap-1.5">
              {isUploading ? <Loader2 size={13} className="animate-spin" /> : <Paperclip size={13} />}
              <span>{isUploading ? 'প্রসেস হচ্ছে...' : 'ফাইল বেছে নিন'}</span>
              <input
                type="file"
                accept="image/*,.pdf"
                onChange={handleFileChange}
                className="hidden"
                disabled={isUploading}
              />
            </label>
          </div>
        </div>

        <button
          type="submit"
          disabled={isSubmitting || isUploading}
          className="w-full py-3 rounded-xl bg-blue-900 hover:bg-blue-800 disabled:opacity-50 text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-md cursor-pointer transition-all"
        >
          {isSubmitting ? <Loader2 size={18} className="animate-spin" /> : <Send size={17} />}
          <span>{isSubmitting ? 'আবেদন পাঠানো হচ্ছে...' : 'ছুটির আবেদন জমা দিন'}</span>
        </button>
      </form>

      {/* Side Guide & Recent Local Receipts */}
      <div className="space-y-4">
        <div className="bg-blue-50 dark:bg-blue-950/40 rounded-2xl border border-blue-200 dark:border-blue-800 p-5 space-y-2.5">
          <h4 className="text-sm font-extrabold text-blue-950 dark:text-amber-400">
            ছুটির আবেদনের নিয়মাবলি
          </h4>
          <ul className="text-xs text-slate-700 dark:text-slate-300 space-y-1.5 list-disc pl-4 leading-relaxed">
            <li>জরুরি অসুস্থতা ছাড়া সম্ভব হলে অন্তত ১ দিন আগে আবেদন করুন।</li>
            <li>অসুস্থতা জনিত ৩ দিনের বেশি ছুটির ক্ষেত্রে ডাক্তারের পরামর্শপত্র সংযুক্ত করা ভালো।</li>
            <li>আবেদন জমা দেওয়ার পর প্রাপ্ত ট্র্যাকিং আইডি (LV-...) সংরক্ষণ করুন।</li>
            <li>অনুমোদনের বিষয়ে কর্তৃপক্ষ আপনার মোবাইল নম্বরে যোগাযোগ করবেন।</li>
          </ul>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-3">
          <h4 className="text-sm font-extrabold text-blue-950 dark:text-white flex items-center gap-2">
            <History size={16} className="text-amber-500" />
            <span>এই ডিভাইস থেকে পাঠানো আবেদন</span>
          </h4>
          {myReceipts.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              এখনও এই ডিভাইস থেকে কোনো ছুটির আবেদন পাঠানো হয়নি।
            </p>
          ) : (
            <div className="space-y-2">
              {myReceipts.map((item) => {
                const live = receiptStatuses[item.id.toUpperCase()];
                const st = live?.status;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => openStatusTracker(item.id)}
                    className="w-full text-left p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 hover:bg-blue-50 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-blue-300 dark:hover:border-amber-500/50 text-xs space-y-1 cursor-pointer transition-all"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-black text-blue-900 dark:text-amber-400">{item.id}</span>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                          st === 'approved'
                            ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300'
                            : st === 'rejected'
                            ? 'bg-rose-100 dark:bg-rose-950 text-rose-800 dark:text-rose-300'
                            : 'bg-amber-100 dark:bg-amber-900/50 text-amber-800 dark:text-amber-300'
                        }`}
                      >
                        {st === 'approved'
                          ? 'অনুমোদিত'
                          : st === 'rejected'
                          ? 'বাতিল'
                          : 'পর্যালোচনাধীন'}
                      </span>
                    </div>
                    <p className="font-bold text-slate-800 dark:text-slate-100">{item.applicantName}</p>
                    <p className="text-slate-500 dark:text-slate-400">
                      {item.startDate} → {item.endDate} ({item.totalDays} দিন)
                    </p>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
      </div>
    </div>
  );
}
