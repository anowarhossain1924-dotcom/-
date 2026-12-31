import React, { useMemo, useState } from 'react';
import {
  FileSignature,
  Search,
  CheckCircle2,
  XCircle,
  Clock,
  Trash2,
  Download,
  Paperclip,
  ExternalLink,
  MessageSquare,
} from 'lucide-react';
import { LeaveApplication } from '../types';
import {
  deleteLeaveApplicationFromDb,
  updateLeaveApplicationInDb,
} from '../lib/firestoreDb';

interface AdminLeaveManagerProps {
  leaveApplications: LeaveApplication[];
  setLeaveApplications: React.Dispatch<React.SetStateAction<LeaveApplication[]>>;
}

export default function AdminLeaveManager({
  leaveApplications,
  setLeaveApplications,
}: AdminLeaveManagerProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');
  const [typeFilter, setTypeFilter] = useState<'all' | 'student' | 'staff'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [notesDraft, setNotesDraft] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  const stats = useMemo(() => {
    const total = leaveApplications.length;
    const pending = leaveApplications.filter((a) => a.status === 'pending').length;
    const approved = leaveApplications.filter((a) => a.status === 'approved').length;
    const rejected = leaveApplications.filter((a) => a.status === 'rejected').length;
    return { total, pending, approved, rejected };
  }, [leaveApplications]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return leaveApplications.filter((item) => {
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (typeFilter !== 'all' && item.applicantType !== typeFilter) return false;
      if (!q) return true;
      return (
        item.applicantName.toLowerCase().includes(q) ||
        item.id.toLowerCase().includes(q) ||
        item.phoneNumber.toLowerCase().includes(q) ||
        (item.className || '').toLowerCase().includes(q) ||
        item.leaveType.toLowerCase().includes(q) ||
        item.reason.toLowerCase().includes(q)
      );
    });
  }, [leaveApplications, statusFilter, typeFilter, searchQuery]);

  const handleUpdateStatus = async (
    item: LeaveApplication,
    status: 'pending' | 'approved' | 'rejected'
  ) => {
    const note = notesDraft[item.id] ?? item.adminNote ?? '';
    setBusyId(item.id);
    setLeaveApplications((prev) =>
      prev.map((a) =>
        a.id === item.id ? { ...a, status, adminNote: note, updatedAt: new Date().toISOString() } : a
      )
    );
    try {
      await updateLeaveApplicationInDb(item.id, status, note, {
        applicantName: item.applicantName,
        leaveType: item.leaveType,
        startDate: item.startDate,
        endDate: item.endDate,
        totalDays: item.totalDays,
        submittedAt: item.submittedAt,
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: string) => {
    setBusyId(id);
    setLeaveApplications((prev) => prev.filter((a) => a.id !== id));
    try {
      await deleteLeaveApplicationFromDb(id);
    } finally {
      setBusyId(null);
    }
  };

  const handleExportCsv = () => {
    const header = [
      'ID',
      'Type',
      'Name',
      'Class',
      'Roll/ID',
      'Phone',
      'Leave Type',
      'Start Date',
      'End Date',
      'Total Days',
      'Status',
      'Reason',
      'Admin Note',
      'Submitted At',
    ];
    const rows = filtered.map((a) => [
      a.id,
      a.applicantType,
      a.applicantName,
      a.className || '',
      a.rollOrId || '',
      a.phoneNumber,
      a.leaveType,
      a.startDate,
      a.endDate,
      a.totalDays,
      a.status,
      a.reason,
      a.adminNote || '',
      a.submittedAt,
    ]);
    const csv = [header, ...rows]
      .map((line) => line.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'leave-applications.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Header & Summary */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-xl font-black text-blue-950 flex items-center gap-2">
            <FileSignature size={22} className="text-amber-500" />
            <span>অনলাইন ছুটির আবেদন ব্যবস্থাপনা</span>
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            শিক্ষার্থী ও শিক্ষক/কর্মচারীদের পাঠানো ছুটির আবেদন অনুমোদন, বাতিল ও মন্তব্য যুক্ত করুন।
          </p>
        </div>
        <button
          type="button"
          onClick={handleExportCsv}
          disabled={filtered.length === 0}
          className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer self-start"
        >
          <Download size={14} /> CSV ডাউনলোড
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-center">
          <p className="text-xs font-bold text-slate-500">মোট আবেদন</p>
          <p className="text-2xl font-black text-blue-950">{stats.total}</p>
        </div>
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-3.5 text-center">
          <p className="text-xs font-bold text-amber-700">অপেক্ষমাণ (Pending)</p>
          <p className="text-2xl font-black text-amber-600">{stats.pending}</p>
        </div>
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3.5 text-center">
          <p className="text-xs font-bold text-emerald-700">অনুমোদিত</p>
          <p className="text-2xl font-black text-emerald-600">{stats.approved}</p>
        </div>
        <div className="bg-rose-50 border border-rose-200 rounded-xl p-3.5 text-center">
          <p className="text-xs font-bold text-rose-700">বাতিল</p>
          <p className="text-2xl font-black text-rose-600">{stats.rejected}</p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search size={15} className="absolute left-3 top-3 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="নাম, আইডি, ফোন বা কারণ দিয়ে খুঁজুন..."
            className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-200 text-xs sm:text-sm focus:ring-2 focus:ring-blue-500 outline-none"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as any)}
          className="px-3 py-2.5 rounded-xl border border-slate-200 text-xs sm:text-sm font-bold bg-white"
        >
          <option value="all">সকল অবস্থা</option>
          <option value="pending">অপেক্ষমাণ</option>
          <option value="approved">অনুমোদিত</option>
          <option value="rejected">বাতিল</option>
        </select>
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value as any)}
          className="px-3 py-2.5 rounded-xl border border-slate-200 text-xs sm:text-sm font-bold bg-white"
        >
          <option value="all">সকল আবেদনকারী</option>
          <option value="student">শিক্ষার্থী</option>
          <option value="staff">শিক্ষক/কর্মচারী</option>
        </select>
      </div>

      {/* Applications List */}
      {filtered.length === 0 ? (
        <div className="p-10 text-center bg-slate-50 rounded-2xl border border-dashed border-slate-300 text-slate-500 text-sm">
          কোনো ছুটির আবেদন পাওয়া যায়নি।
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((item) => (
            <div
              key={item.id}
              className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm space-y-3"
            >
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-black text-blue-900 bg-blue-50 px-2 py-0.5 rounded">
                      {item.id}
                    </span>
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                      {item.applicantType === 'student' ? 'শিক্ষার্থী' : 'শিক্ষক/কর্মচারী'}
                    </span>
                    <span
                      className={`text-[11px] font-bold px-2 py-0.5 rounded flex items-center gap-1 ${
                        item.status === 'approved'
                          ? 'bg-emerald-100 text-emerald-700'
                          : item.status === 'rejected'
                          ? 'bg-rose-100 text-rose-700'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {item.status === 'approved' ? (
                        <CheckCircle2 size={12} />
                      ) : item.status === 'rejected' ? (
                        <XCircle size={12} />
                      ) : (
                        <Clock size={12} />
                      )}
                      {item.status === 'approved'
                        ? 'অনুমোদিত'
                        : item.status === 'rejected'
                        ? 'বাতিল'
                        : 'অপেক্ষমাণ'}
                    </span>
                  </div>
                  <h4 className="text-base font-extrabold text-blue-950 mt-1.5">
                    {item.applicantName}{' '}
                    {item.className && (
                      <span className="text-xs font-bold text-slate-500">({item.className})</span>
                    )}
                  </h4>
                </div>
                <span className="text-[11px] text-slate-400">{item.submittedAt}</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs bg-slate-50 p-3 rounded-xl border border-slate-100">
                <p><span className="text-slate-500">ফোন:</span> <strong>{item.phoneNumber}</strong></p>
                {item.rollOrId && <p><span className="text-slate-500">রোল/আইডি:</span> <strong>{item.rollOrId}</strong></p>}
                {item.guardianName && <p><span className="text-slate-500">অভিভাবক:</span> <strong>{item.guardianName}</strong></p>}
                <p><span className="text-slate-500">ছুটির ধরন:</span> <strong>{item.leaveType}</strong></p>
                <p><span className="text-slate-500">সময়কাল:</span> <strong>{item.startDate} → {item.endDate}</strong></p>
                <p><span className="text-slate-500">মোট দিন:</span> <strong>{item.totalDays} দিন</strong></p>
              </div>

              <div className="text-xs sm:text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                <strong className="text-slate-900">কারণ: </strong>
                {item.reason}
              </div>

              {item.attachmentUrl && (
                <div className="flex items-center gap-2 text-xs">
                  <Paperclip size={13} className="text-blue-900" />
                  <a
                    href={item.attachmentUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    download={item.attachmentName || 'leave-attachment'}
                    className="font-bold text-blue-900 hover:underline flex items-center gap-1"
                  >
                    <span>{item.attachmentName || 'সংযুক্ত ডকুমেন্ট দেখুন'}</span>
                    <ExternalLink size={12} />
                  </a>
                </div>
              )}

              {/* Admin Note & Actions */}
              <div className="pt-3 border-t border-slate-100 flex flex-col lg:flex-row lg:items-center gap-3">
                <div className="flex-1 flex items-center gap-2">
                  <MessageSquare size={14} className="text-slate-400 shrink-0" />
                  <input
                    type="text"
                    maxLength={1000}
                    value={notesDraft[item.id] ?? item.adminNote ?? ''}
                    onChange={(e) =>
                      setNotesDraft((prev) => ({ ...prev, [item.id]: e.target.value }))
                    }
                    placeholder="আবেদনকারীর জন্য মন্তব্য / নির্দেশনা (ট্র্যাকিং পেজে দেখাবে)..."
                    className="flex-1 px-3 py-1.5 rounded-lg border border-slate-200 text-xs focus:ring-2 focus:ring-blue-500 outline-none"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={busyId === item.id}
                    onClick={() => handleUpdateStatus(item, 'approved')}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <CheckCircle2 size={13} /> অনুমোদন
                  </button>
                  <button
                    type="button"
                    disabled={busyId === item.id}
                    onClick={() => handleUpdateStatus(item, 'rejected')}
                    className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 disabled:opacity-40 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <XCircle size={13} /> বাতিল
                  </button>
                  <button
                    type="button"
                    disabled={busyId === item.id}
                    onClick={() => handleDelete(item.id)}
                    className="p-1.5 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 disabled:opacity-40 cursor-pointer"
                    title="আবেদন মুছুন"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
