import React, { useCallback, useEffect, useState } from 'react';
import {
  Search,
  Clock,
  CheckCircle2,
  XCircle,
  Copy,
  Check,
  RefreshCw,
  Loader2,
  AlertCircle,
  MessageSquare,
  Calendar,
  FileText,
  GraduationCap,
  ShieldCheck,
  History,
  WifiOff,
} from 'lucide-react';
import { ApplicationStatusRecord } from '../types';
import { getApplicationStatusById, getCachedApplicationStatus } from '../lib/firestoreDb';

export interface RecentApplicationSummary {
  id: string;
  label: string;
  subtitle: string;
  submittedAt: string;
  kind: 'admission' | 'leave';
}

interface ApplicationStatusTrackerProps {
  initialTrackingId?: string;
  defaultKind?: 'admission' | 'leave';
  recentItems?: RecentApplicationSummary[];
  onChecked?: (record: ApplicationStatusRecord) => void;
}

function formatUpdatedTime(iso?: string): string {
  if (!iso) return '';
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleString('bn-BD', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });
  } catch {
    return iso;
  }
}

export default function ApplicationStatusTracker({
  initialTrackingId = '',
  defaultKind = 'leave',
  recentItems = [],
  onChecked,
}: ApplicationStatusTrackerProps) {
  const [queryId, setQueryId] = useState(initialTrackingId);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [notFoundId, setNotFoundId] = useState('');
  const [result, setResult] = useState<ApplicationStatusRecord | null>(null);
  const [isFromCache, setIsFromCache] = useState(false);
  const [copied, setCopied] = useState(false);
  const [recentStatuses, setRecentStatuses] = useState<Record<string, ApplicationStatusRecord>>({});

  const lookupStatus = useCallback(
    async (rawId: string) => {
      const cleaned = rawId.trim().toUpperCase();
      setErrorMsg('');
      setNotFoundId('');
      setIsFromCache(false);

      if (!cleaned) {
        setErrorMsg('অনুগ্রহ করে আপনার আবেদন ট্র্যাকিং আইডি (যেমন: LV-... বা ASK-...) লিখুন।');
        return;
      }

      if (!/^[A-Z0-9_-]{4,128}$/.test(cleaned)) {
        setResult(null);
        setErrorMsg('ট্র্যাকিং আইডিটি সঠিক নয়। ইংরেজি অক্ষর, সংখ্যা ও হাইফেন (-) ব্যবহার করুন।');
        return;
      }

      setIsLoading(true);
      try {
        const res = await getApplicationStatusById(cleaned);
        if (res.record) {
          setResult(res.record);
          setIsFromCache(res.fromCache);
          setRecentStatuses((prev) => ({ ...prev, [res.record!.id.toUpperCase()]: res.record! }));
          onChecked?.(res.record);
        } else {
          setResult(null);
          setNotFoundId(cleaned);
        }
      } catch {
        const cached = getCachedApplicationStatus(cleaned);
        if (cached) {
          setResult(cached);
          setIsFromCache(true);
        } else {
          setResult(null);
          setErrorMsg('ইন্টারনেট সংযোগ বা সার্ভার সমস্যার কারণে অবস্থা যাচাই করা যায়নি। পরে আবার চেষ্টা করুন।');
        }
      } finally {
        setIsLoading(false);
      }
    },
    [onChecked]
  );

  useEffect(() => {
    if (initialTrackingId.trim()) {
      setQueryId(initialTrackingId.trim().toUpperCase());
      lookupStatus(initialTrackingId);
    }
  }, [initialTrackingId, lookupStatus]);

  // One-time lightweight status sync for up to 5 recent items on this device
  useEffect(() => {
    const ids = recentItems.slice(0, 5).map((item) => item.id);
    if (ids.length === 0) return;

    let cancelled = false;
    (async () => {
      const updates: Record<string, ApplicationStatusRecord> = {};
      await Promise.all(
        ids.map(async (id) => {
          const cached = getCachedApplicationStatus(id);
          if (cached) {
            updates[id.toUpperCase()] = cached;
          }
          try {
            const res = await getApplicationStatusById(id);
            if (res.record) {
              updates[id.toUpperCase()] = res.record;
            }
          } catch {
            // keep cached if offline
          }
        })
      );
      if (!cancelled && Object.keys(updates).length > 0) {
        setRecentStatuses((prev) => ({ ...prev, ...updates }));
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [recentItems]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    lookupStatus(queryId);
  };

  const handleCopy = async (id: string) => {
    try {
      await navigator.clipboard.writeText(id);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  const statusMeta = result
    ? result.status === 'approved'
      ? {
          label: 'অনুমোদিত',
          enLabel: 'Approved',
          badgeClass:
            'bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-950/70 dark:text-emerald-300 dark:border-emerald-700',
          borderClass: 'border-emerald-300 dark:border-emerald-700',
          icon: <CheckCircle2 size={22} className="text-emerald-600 dark:text-emerald-400" />,
          stepText: 'আপনার আবেদনটি স্কুল কর্তৃপক্ষ অনুমোদন করেছেন।',
        }
      : result.status === 'rejected'
      ? {
          label: 'বাতিলকৃত',
          enLabel: 'Rejected',
          badgeClass:
            'bg-rose-100 text-rose-800 border-rose-300 dark:bg-rose-950/70 dark:text-rose-300 dark:border-rose-700',
          borderClass: 'border-rose-300 dark:border-rose-700',
          icon: <XCircle size={22} className="text-rose-600 dark:text-rose-400" />,
          stepText: 'দুঃখিত, এই আবেদনটি অনুমোদিত হয়নি। বিস্তারিত জানতে মন্তব্য দেখুন বা অফিসে যোগাযোগ করুন।',
        }
      : {
          label: 'পর্যালোচনাধীন',
          enLabel: 'Pending',
          badgeClass:
            'bg-amber-100 text-amber-900 border-amber-300 dark:bg-amber-950/70 dark:text-amber-300 dark:border-amber-700',
          borderClass: 'border-amber-300 dark:border-amber-700',
          icon: <Clock size={22} className="text-amber-600 dark:text-amber-400" />,
          stepText: 'আপনার আবেদনটি সফলভাবে জমা হয়েছে এবং বর্তমানে কর্তৃপক্ষের পর্যালোচনায় রয়েছে।',
        }
    : null;

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      {/* Search Card */}
      <form
        onSubmit={handleSubmit}
        className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6 shadow-sm space-y-4"
      >
        <div className="space-y-1">
          <h3 className="text-lg font-extrabold text-blue-950 dark:text-amber-400 flex items-center gap-2">
            <Search size={20} className="text-amber-500" />
            <span>আবেদনের অবস্থা যাচাই করুন</span>
          </h3>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            আবেদন জমা দেওয়ার পর প্রাপ্ত ট্র্যাকিং আইডি (
            <span className="font-mono font-bold text-slate-700 dark:text-slate-200">
              {defaultKind === 'admission' ? 'ASK-...' : 'LV-...'}
            </span>
            ) দিয়ে আপনার আবেদনের সর্বশেষ অবস্থা ও কর্তৃপক্ষের নির্দেশনা দেখুন।
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search size={16} className="absolute left-3.5 top-3.5 text-slate-400" />
            <input
              type="text"
              value={queryId}
              onChange={(e) => setQueryId(e.target.value.toUpperCase())}
              placeholder={defaultKind === 'admission' ? 'যেমন: ASK-K7P4M9X2' : 'যেমন: LV-B3N8Q5R2'}
              maxLength={64}
              className="w-full pl-10 pr-4 py-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 font-mono text-sm font-bold text-blue-950 dark:text-white tracking-wide focus:ring-2 focus:ring-blue-500 outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={isLoading}
            className="px-6 py-3 rounded-xl bg-blue-900 hover:bg-blue-800 disabled:opacity-60 text-white font-extrabold text-sm flex items-center justify-center gap-2 cursor-pointer shadow-sm transition-all shrink-0"
          >
            {isLoading ? <Loader2 size={17} className="animate-spin" /> : <Search size={17} />}
            <span>{isLoading ? 'খোঁজা হচ্ছে...' : 'অবস্থা দেখুন'}</span>
          </button>
        </div>

        <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
          <ShieldCheck size={13} className="text-emerald-600 shrink-0" />
          <span>গোপনীয়তা সুরক্ষিত: এখানে শুধু আবেদনের অবস্থা ও কর্তৃপক্ষের বার্তা দেখানো হয় (ফোন/ঠিকানা/NID গোপন থাকে)।</span>
        </div>

        {errorMsg && (
          <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-bold flex items-center gap-2">
            <AlertCircle size={15} className="shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}
      </form>

      {/* Not Found Notice */}
      {notFoundId && !isLoading && (
        <div className="bg-amber-50 dark:bg-amber-950/30 rounded-2xl border border-amber-200 dark:border-amber-800 p-5 text-center space-y-1.5">
          <AlertCircle size={26} className="mx-auto text-amber-600" />
          <p className="text-sm font-extrabold text-amber-950 dark:text-amber-200">
            ট্র্যাকিং আইডি <span className="font-mono">{notFoundId}</span> এর কোনো তথ্য পাওয়া যায়নি
          </p>
          <p className="text-xs text-amber-800 dark:text-amber-300/90 max-w-md mx-auto">
            আইডিটি সঠিক আছে কি না মিলিয়ে দেখুন। যদি এটি পুরোনো আবেদন হয় এবং কর্তৃপক্ষ এখনও আপডেট না করে থাকেন, তবে কিছু সময় পর আবার চেষ্টা করুন অথবা স্কুল অফিসে যোগাযোগ করুন।
          </p>
        </div>
      )}

      {/* Result Card */}
      {result && statusMeta && (
        <div
          className={`bg-white dark:bg-slate-900 rounded-2xl border-2 ${statusMeta.borderClass} p-5 sm:p-6 shadow-md space-y-5`}
        >
          {isFromCache && (
            <div className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[11px] font-bold flex items-center gap-2">
              <WifiOff size={13} />
              <span>অফলাইন মোড: সর্বশেষ সংরক্ষিত অবস্থা দেখানো হচ্ছে। ইন্টারনেট সংযোগ হলে আবার যাচাই করুন।</span>
            </div>
          )}

          {/* Top Summary */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-lg bg-blue-50 dark:bg-blue-950 text-blue-900 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                  {result.kind === 'admission' ? <GraduationCap size={12} /> : <FileText size={12} />}
                  {result.kind === 'admission' ? 'ভর্তি আবেদন' : 'ছুটির আবেদন'}
                </span>
                <div className="inline-flex items-center gap-1.5 font-mono text-sm font-black text-blue-950 dark:text-amber-400">
                  <span>{result.id}</span>
                  <button
                    type="button"
                    onClick={() => handleCopy(result.id)}
                    className="p-1 rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                    title="আইডি কপি করুন"
                  >
                    {copied ? <Check size={12} className="text-emerald-600" /> : <Copy size={12} />}
                  </button>
                </div>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                জমার সময়: <strong className="text-slate-700 dark:text-slate-200">{result.submittedAt}</strong>
              </p>
            </div>

            <div className="flex items-center gap-2 self-start sm:self-center">
              <span
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border text-xs sm:text-sm font-black ${statusMeta.badgeClass}`}
              >
                {statusMeta.icon}
                <span>{statusMeta.label}</span>
              </span>
              <button
                type="button"
                onClick={() => lookupStatus(result.id)}
                disabled={isLoading}
                className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 cursor-pointer disabled:opacity-50"
                title="আবার যাচাই করুন"
              >
                <RefreshCw size={15} className={isLoading ? 'animate-spin' : ''} />
              </button>
            </div>
          </div>

          {/* 3-Step Visual Progress Timeline */}
          <div className="space-y-2.5">
            <div className="grid grid-cols-3 gap-2">
              {/* Step 1: Submitted */}
              <div className="space-y-1.5">
                <div className="h-2 rounded-full bg-emerald-500" />
                <p className="text-[11px] font-extrabold text-emerald-700 dark:text-emerald-400 flex items-center gap-1">
                  <CheckCircle2 size={12} /> জমা হয়েছে
                </p>
              </div>
              {/* Step 2: Review */}
              <div className="space-y-1.5">
                <div
                  className={`h-2 rounded-full ${
                    result.status === 'pending'
                      ? 'bg-amber-400'
                      : result.status === 'approved'
                      ? 'bg-emerald-500'
                      : 'bg-rose-500'
                  }`}
                />
                <p
                  className={`text-[11px] font-extrabold flex items-center gap-1 ${
                    result.status === 'pending'
                      ? 'text-amber-700 dark:text-amber-400'
                      : result.status === 'approved'
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-rose-700 dark:text-rose-400'
                  }`}
                >
                  <Clock size={12} /> পর্যালোচনা
                </p>
              </div>
              {/* Step 3: Decision */}
              <div className="space-y-1.5">
                <div
                  className={`h-2 rounded-full ${
                    result.status === 'approved'
                      ? 'bg-emerald-500'
                      : result.status === 'rejected'
                      ? 'bg-rose-500'
                      : 'bg-slate-200 dark:bg-slate-700'
                  }`}
                />
                <p
                  className={`text-[11px] font-extrabold flex items-center gap-1 ${
                    result.status === 'approved'
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : result.status === 'rejected'
                      ? 'text-rose-700 dark:text-rose-400'
                      : 'text-slate-400 dark:text-slate-500'
                  }`}
                >
                  {result.status === 'rejected' ? <XCircle size={12} /> : <CheckCircle2 size={12} />}
                  {result.status === 'approved'
                    ? 'অনুমোদিত'
                    : result.status === 'rejected'
                    ? 'বাতিলকৃত'
                    : 'সিদ্ধান্ত'}
                </p>
              </div>
            </div>
            <p className="text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-200">
              {statusMeta.stepText}
            </p>
          </div>

          {/* Info Grid (Zero PII) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-slate-50 dark:bg-slate-800/60 p-4 rounded-xl border border-slate-200 dark:border-slate-700 text-xs sm:text-sm">
            <div>
              <span className="text-slate-500 dark:text-slate-400 block text-[11px] font-semibold">
                আবেদনকারী (সুরক্ষিত)
              </span>
              <strong className="text-slate-900 dark:text-white">{result.applicantLabel}</strong>
            </div>
            <div>
              <span className="text-slate-500 dark:text-slate-400 block text-[11px] font-semibold">
                {result.kind === 'admission' ? 'আবেদিত শ্রেণি' : 'ছুটির ধরন'}
              </span>
              <strong className="text-blue-900 dark:text-amber-400">{result.displayTitle}</strong>
            </div>
            {result.dateRange && (
              <div>
                <span className="text-slate-500 dark:text-slate-400 block text-[11px] font-semibold">
                  ছুটির সময়কাল
                </span>
                <strong className="text-slate-800 dark:text-slate-100 inline-flex items-center gap-1">
                  <Calendar size={13} className="text-amber-500" /> {result.dateRange}
                </strong>
              </div>
            )}
            {result.totalDays && (
              <div>
                <span className="text-slate-500 dark:text-slate-400 block text-[11px] font-semibold">
                  মোট দিন
                </span>
                <strong className="text-slate-800 dark:text-slate-100">{result.totalDays} দিন</strong>
              </div>
            )}
          </div>

          {/* Admin Note */}
          {result.adminNote && result.adminNote.trim() !== '' && (
            <div className="p-4 rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 space-y-1">
              <p className="text-xs font-extrabold text-blue-900 dark:text-amber-400 flex items-center gap-1.5">
                <MessageSquare size={14} />
                <span>কর্তৃপক্ষের মন্তব্য / নির্দেশনা</span>
              </p>
              <p className="text-xs sm:text-sm text-blue-950 dark:text-slate-100 whitespace-pre-line leading-relaxed">
                {result.adminNote}
              </p>
            </div>
          )}

          {result.updatedAt && (
            <p className="text-[11px] text-slate-400 text-right">
              সর্বশেষ আপডেট: {formatUpdatedTime(result.updatedAt)}
            </p>
          )}
        </div>
      )}

      {/* Recent Applications on this Device */}
      {recentItems.length > 0 && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-3">
          <h4 className="text-sm font-extrabold text-blue-950 dark:text-white flex items-center gap-2">
            <History size={16} className="text-amber-500" />
            <span>এই ডিভাইস থেকে পাঠানো সাম্প্রতিক আবেদন</span>
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {recentItems.map((item) => {
              const live = recentStatuses[item.id.toUpperCase()];
              const st = live?.status;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setQueryId(item.id);
                    lookupStatus(item.id);
                  }}
                  className="text-left p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 hover:bg-blue-50 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-blue-300 dark:hover:border-amber-500/50 transition-all cursor-pointer space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-black text-blue-900 dark:text-amber-400">
                      {item.id}
                    </span>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${
                        st === 'approved'
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                          : st === 'rejected'
                          ? 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
                          : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                      }`}
                    >
                      {st === 'approved'
                        ? 'অনুমোদিত'
                        : st === 'rejected'
                        ? 'বাতিল'
                        : 'পর্যালোচনাধীন'}
                    </span>
                  </div>
                  <p className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">
                    {item.label}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {item.subtitle}
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
