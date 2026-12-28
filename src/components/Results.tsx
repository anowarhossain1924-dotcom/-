import React, { useMemo, useState } from 'react';
import { ExamResult, SchoolInfo } from '../types';
import Logo from './Logo';
import {
  Award,
  Search,
  Printer,
  FileText,
  Download,
  ExternalLink,
  CheckCircle2,
  XCircle,
  Clock,
  GraduationCap,
  X,
  RotateCcw,
  Sparkles,
} from 'lucide-react';

interface ResultsProps {
  results: ExamResult[];
  classes: string[];
  schoolInfo: SchoolInfo;
}

const STATUS_META: Record<
  ExamResult['status'],
  { label: string; badgeClass: string; icon: React.ReactNode }
> = {
  passed: {
    label: 'উত্তীর্ণ (Passed)',
    badgeClass: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
    icon: <CheckCircle2 size={14} />,
  },
  failed: {
    label: 'অনুত্তীর্ণ (Failed)',
    badgeClass: 'bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300 border-rose-200 dark:border-rose-800',
    icon: <XCircle size={14} />,
  },
  withheld: {
    label: 'স্থগিত (Withheld)',
    badgeClass: 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300 border-amber-200 dark:border-amber-800',
    icon: <Clock size={14} />,
  },
  published: {
    label: 'প্রকাশিত (Published)',
    badgeClass: 'bg-blue-100 text-blue-800 dark:bg-blue-950/70 dark:text-blue-300 border-blue-200 dark:border-blue-800',
    icon: <Award size={14} />,
  },
};

function normalizeSearch(val?: string) {
  return (val || '').trim().toLowerCase();
}

export default function Results({ results, classes, schoolInfo }: ResultsProps) {
  const [activeTab, setActiveTab] = useState<'marksheet' | 'file'>('marksheet');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedClass, setSelectedClass] = useState('all');
  const [selectedExam, setSelectedExam] = useState('all');
  const [selectedYear, setSelectedYear] = useState('all');
  const [selectedResult, setSelectedResult] = useState<ExamResult | null>(null);

  const publishedResults = useMemo(
    () => results.filter((r) => r.published !== false),
    [results]
  );

  const marksheetResults = useMemo(
    () => publishedResults.filter((r) => r.entryMode === 'marksheet'),
    [publishedResults]
  );

  const fileResults = useMemo(
    () => publishedResults.filter((r) => r.entryMode === 'file'),
    [publishedResults]
  );

  const availableClasses = useMemo(() => {
    const set = new Set<string>(classes);
    publishedResults.forEach((r) => {
      if (r.className) set.add(r.className);
    });
    return Array.from(set);
  }, [classes, publishedResults]);

  const availableExams = useMemo(() => {
    const set = new Set<string>();
    publishedResults.forEach((r) => {
      if (r.examName) set.add(r.examName);
    });
    return Array.from(set);
  }, [publishedResults]);

  const availableYears = useMemo(() => {
    const set = new Set<string>();
    publishedResults.forEach((r) => {
      if (r.year) set.add(r.year);
    });
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [publishedResults]);

  const filteredList = useMemo(() => {
    const source = activeTab === 'marksheet' ? marksheetResults : fileResults;
    const q = normalizeSearch(searchQuery);
    return source.filter((r) => {
      if (selectedClass !== 'all' && r.className !== selectedClass) return false;
      if (selectedExam !== 'all' && r.examName !== selectedExam) return false;
      if (selectedYear !== 'all' && r.year !== selectedYear) return false;
      if (!q) return true;
      return (
        normalizeSearch(r.studentName).includes(q) ||
        normalizeSearch(r.studentId).includes(q) ||
        normalizeSearch(r.guardianName).includes(q) ||
        normalizeSearch(r.examName).includes(q) ||
        normalizeSearch(r.className).includes(q) ||
        normalizeSearch(r.section).includes(q)
      );
    });
  }, [activeTab, marksheetResults, fileResults, searchQuery, selectedClass, selectedExam, selectedYear]);

  const resetFilters = () => {
    setSearchQuery('');
    setSelectedClass('all');
    setSelectedExam('all');
    setSelectedYear('all');
  };

  const handlePrint = () => {
    window.print();
  };

  const hasOptionalFullMarks = selectedResult?.subjects.some((s) => Boolean(s.fullMarks?.trim()));
  const hasOptionalGrade = selectedResult?.subjects.some((s) => Boolean(s.grade?.trim()));
  const hasOptionalRemark = selectedResult?.subjects.some((s) => Boolean(s.remark?.trim()));

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Page Heading */}
      <div className="text-center space-y-2 no-print">
        <div className="inline-flex items-center space-x-2 bg-amber-100 dark:bg-amber-950/60 text-amber-900 dark:text-amber-300 px-4 py-1.5 rounded-full text-xs font-bold border border-amber-200 dark:border-amber-800">
          <Award size={14} className="text-amber-600 dark:text-amber-400" />
          <span>অনলাইন ফলাফল ও মার্কশিট কর্নার</span>
        </div>
        <h2 className="text-2xl sm:text-4xl font-black text-blue-950 dark:text-amber-400 font-sans">
          পরীক্ষার ফলাফল দেখুন
        </h2>
        <p className="text-gray-600 dark:text-slate-400 text-xs sm:text-sm max-w-2xl mx-auto">
          রোল নম্বর, নাম, শ্রেণি ও পরীক্ষার নাম দিয়ে আপনার ফলাফল খুঁজুন এবং প্রিন্টযোগ্য মার্কশিট সংগ্রহ করুন।
        </p>
        <div className="w-16 h-1 bg-amber-500 mx-auto rounded-full"></div>
      </div>

      {/* Mode Switcher */}
      <div className="flex justify-center no-print">
        <div className="inline-flex bg-slate-200/80 dark:bg-slate-800 p-1 rounded-2xl gap-1">
          <button
            type="button"
            onClick={() => {
              setActiveTab('marksheet');
              setSelectedResult(null);
            }}
            className={`px-5 py-2.5 rounded-xl text-sm font-bold flex items-center gap-2 transition-all cursor-pointer ${
              activeTab === 'marksheet'
                ? 'bg-blue-900 text-white shadow-md'
                : 'text-gray-700 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-slate-700'
            }`}
          >
            <GraduationCap size={17} />
            <span>শিক্ষার্থীর ফলাফল ({marksheetResults.length})</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab('file');
              setSelectedResult(null);
            }}
            className={`px-5 py-2.5 rounded-xl text-sm font-bold flex items-center gap-2 transition-all cursor-pointer ${
              activeTab === 'file'
                ? 'bg-blue-900 text-white shadow-md'
                : 'text-gray-700 dark:text-slate-300 hover:bg-white/60 dark:hover:bg-slate-700'
            }`}
          >
            <FileText size={17} />
            <span>পূর্ণাঙ্গ ফলাফল শিট ({fileResults.length})</span>
          </button>
        </div>
      </div>

      {/* Search & Filters */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm p-5 space-y-4 no-print">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="lg:col-span-2 relative">
            <Search size={16} className="absolute left-3.5 top-3 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                activeTab === 'marksheet'
                  ? 'রোল নম্বর, শিক্ষার্থীর নাম বা অভিভাবকের নাম...'
                  : 'শিটের শিরোনাম, শ্রেণি বা পরীক্ষার নাম...'
              }
              className="w-full pl-10 pr-8 py-2.5 border border-slate-300 dark:border-slate-700 rounded-xl text-sm bg-white dark:bg-slate-950 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-3 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X size={15} />
              </button>
            )}
          </div>

          <select
            value={selectedClass}
            onChange={(e) => setSelectedClass(e.target.value)}
            className="px-3.5 py-2.5 border border-slate-300 dark:border-slate-700 rounded-xl text-sm bg-white dark:bg-slate-950 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="all">সকল শ্রেণি</option>
            {availableClasses.map((cls) => (
              <option key={cls} value={cls}>
                {cls}
              </option>
            ))}
          </select>

          <select
            value={selectedExam}
            onChange={(e) => setSelectedExam(e.target.value)}
            className="px-3.5 py-2.5 border border-slate-300 dark:border-slate-700 rounded-xl text-sm bg-white dark:bg-slate-950 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="all">সকল পরীক্ষা</option>
            {availableExams.map((exam) => (
              <option key={exam} value={exam}>
                {exam}
              </option>
            ))}
          </select>

          <div className="flex gap-2">
            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(e.target.value)}
              className="flex-1 px-3 py-2.5 border border-slate-300 dark:border-slate-700 rounded-xl text-sm bg-white dark:bg-slate-950 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="all">সকল সাল</option>
              {availableYears.map((yr) => (
                <option key={yr} value={yr}>
                  {yr}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={resetFilters}
              title="ফিল্টার রিসেট করুন"
              className="px-3 py-2.5 border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl text-slate-600 dark:text-slate-300 cursor-pointer"
            >
              <RotateCcw size={16} />
            </button>
          </div>
        </div>
      </div>

      {/* Detailed Printable Marksheet View */}
      {selectedResult && selectedResult.entryMode === 'marksheet' && (
        <div className="print-section bg-white dark:bg-slate-900 rounded-3xl border-2 border-blue-900/20 dark:border-amber-500/30 shadow-xl overflow-hidden">
          {/* Action bar (hidden on print) */}
          <div className="bg-blue-950 text-white px-6 py-3 flex flex-wrap justify-between items-center gap-3 no-print">
            <div className="flex items-center gap-2 text-sm font-bold">
              <Sparkles size={16} className="text-amber-400" />
              <span>বিস্তারিত মার্কশিট প্রিভিউ</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handlePrint}
                className="px-4 py-1.5 bg-amber-500 hover:bg-amber-400 text-blue-950 font-bold text-xs rounded-lg flex items-center gap-1.5 cursor-pointer"
              >
                <Printer size={14} />
                <span>প্রিন্ট / PDF সংরক্ষণ</span>
              </button>
              <button
                type="button"
                onClick={() => setSelectedResult(null)}
                className="px-3 py-1.5 bg-white/10 hover:bg-white/20 text-white font-bold text-xs rounded-lg flex items-center gap-1 cursor-pointer"
              >
                <X size={14} />
                <span>বন্ধ করুন</span>
              </button>
            </div>
          </div>

          <div className="p-6 sm:p-10 space-y-6">
            {/* School Header */}
            <div className="text-center border-b-2 border-blue-900/20 dark:border-slate-700 pb-5 space-y-2">
              <div className="flex justify-center">
                <Logo size={64} logoUrl={schoolInfo.logoUrl || '/icon.svg'} />
              </div>
              <h3 className="text-2xl sm:text-3xl font-black text-blue-950 dark:text-white">
                আদর্শ শিশু কানন স্কুল
              </h3>
              <p className="text-xs sm:text-sm text-gray-600 dark:text-slate-400">
                {schoolInfo.address}
              </p>
              <div className="inline-block mt-2 px-5 py-1.5 bg-blue-900 text-amber-400 font-bold text-sm rounded-full">
                {selectedResult.examName} — {selectedResult.year}
              </div>
            </div>

            {/* Student Info Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 bg-slate-50 dark:bg-slate-950/60 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 text-sm">
              <div>
                <span className="text-xs text-gray-500 dark:text-slate-400 block">শিক্ষার্থীর নাম</span>
                <span className="font-bold text-blue-950 dark:text-white">{selectedResult.studentName}</span>
              </div>
              {selectedResult.studentId && (
                <div>
                  <span className="text-xs text-gray-500 dark:text-slate-400 block">রোল / আইডি নম্বর</span>
                  <span className="font-bold text-blue-950 dark:text-white">{selectedResult.studentId}</span>
                </div>
              )}
              <div>
                <span className="text-xs text-gray-500 dark:text-slate-400 block">শ্রেণি</span>
                <span className="font-bold text-blue-950 dark:text-white">
                  {selectedResult.className}
                  {selectedResult.section ? ` (${selectedResult.section})` : ''}
                </span>
              </div>
              {selectedResult.guardianName && (
                <div>
                  <span className="text-xs text-gray-500 dark:text-slate-400 block">অভিভাবকের নাম</span>
                  <span className="font-semibold text-gray-800 dark:text-slate-200">
                    {selectedResult.guardianName}
                  </span>
                </div>
              )}
              {selectedResult.meritPosition && (
                <div>
                  <span className="text-xs text-gray-500 dark:text-slate-400 block">মেধাক্রম</span>
                  <span className="font-bold text-amber-700 dark:text-amber-400">
                    {selectedResult.meritPosition}
                  </span>
                </div>
              )}
              <div>
                <span className="text-xs text-gray-500 dark:text-slate-400 block mb-1">ফলাফলের অবস্থা</span>
                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-0.5 text-xs font-bold rounded-full border ${STATUS_META[selectedResult.status].badgeClass}`}
                >
                  {STATUS_META[selectedResult.status].icon}
                  {STATUS_META[selectedResult.status].label}
                </span>
              </div>
            </div>

            {/* Subject-wise Marks Table */}
            {selectedResult.subjects.length > 0 && (
              <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-700">
                <table className="w-full text-sm text-left">
                  <thead className="bg-blue-900 text-white">
                    <tr>
                      <th className="px-4 py-3 font-bold">ক্রম</th>
                      <th className="px-4 py-3 font-bold">বিষয়</th>
                      {hasOptionalFullMarks && (
                        <th className="px-4 py-3 font-bold text-center">পূর্ণমান</th>
                      )}
                      <th className="px-4 py-3 font-bold text-center">প্রাপ্ত নম্বর</th>
                      {hasOptionalGrade && (
                        <th className="px-4 py-3 font-bold text-center">গ্রেড</th>
                      )}
                      {hasOptionalRemark && (
                        <th className="px-4 py-3 font-bold">মন্তব্য</th>
                      )}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {selectedResult.subjects.map((sub, idx) => (
                      <tr
                        key={`${sub.subjectName}-${idx}`}
                        className="hover:bg-slate-50 dark:hover:bg-slate-800/40"
                      >
                        <td className="px-4 py-2.5 text-gray-500 dark:text-slate-400">{idx + 1}</td>
                        <td className="px-4 py-2.5 font-semibold text-blue-950 dark:text-white">
                          {sub.subjectName}
                        </td>
                        {hasOptionalFullMarks && (
                          <td className="px-4 py-2.5 text-center text-gray-700 dark:text-slate-300">
                            {sub.fullMarks || '—'}
                          </td>
                        )}
                        <td className="px-4 py-2.5 text-center font-bold text-blue-900 dark:text-amber-400">
                          {sub.marks}
                        </td>
                        {hasOptionalGrade && (
                          <td className="px-4 py-2.5 text-center font-bold text-emerald-700 dark:text-emerald-400">
                            {sub.grade || '—'}
                          </td>
                        )}
                        {hasOptionalRemark && (
                          <td className="px-4 py-2.5 text-xs text-gray-600 dark:text-slate-300">
                            {sub.remark || '—'}
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* Summary Metrics */}
            {(selectedResult.totalMarks ||
              selectedResult.gpa ||
              selectedResult.overallGrade) && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {selectedResult.totalMarks && (
                  <div className="p-4 rounded-2xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 text-center">
                    <span className="text-xs font-semibold text-blue-700 dark:text-blue-300 block">
                      মোট প্রাপ্ত নম্বর
                    </span>
                    <span className="text-2xl font-black text-blue-950 dark:text-white">
                      {selectedResult.totalMarks}
                      {selectedResult.totalFullMarks ? ` / ${selectedResult.totalFullMarks}` : ''}
                    </span>
                  </div>
                )}
                {selectedResult.gpa && (
                  <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-center">
                    <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-300 block">
                      জিপিএ (GPA)
                    </span>
                    <span className="text-2xl font-black text-emerald-900 dark:text-emerald-300">
                      {selectedResult.gpa}
                    </span>
                  </div>
                )}
                {selectedResult.overallGrade && (
                  <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-center">
                    <span className="text-xs font-semibold text-amber-800 dark:text-amber-300 block">
                      গ্রেড (Grade)
                    </span>
                    <span className="text-2xl font-black text-amber-900 dark:text-amber-300">
                      {selectedResult.overallGrade}
                    </span>
                  </div>
                )}
              </div>
            )}

            {/* Custom Extra Fields */}
            {selectedResult.customFields && selectedResult.customFields.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {selectedResult.customFields.map((field, idx) => (
                  <div
                    key={`${field.label}-${idx}`}
                    className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800"
                  >
                    <span className="text-[11px] font-bold text-gray-500 dark:text-slate-400 block">
                      {field.label}
                    </span>
                    <span className="text-sm font-bold text-blue-950 dark:text-white">
                      {field.value}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {/* Remarks */}
            {selectedResult.remarks && (
              <div className="p-4 rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 text-sm">
                <span className="font-bold text-indigo-900 dark:text-amber-300 block mb-1">
                  মন্তব্য / বিশেষ নোট:
                </span>
                <p className="text-gray-700 dark:text-slate-200 whitespace-pre-line">
                  {selectedResult.remarks}
                </p>
              </div>
            )}

            {/* Attachment Link on Marksheet */}
            {selectedResult.attachmentUrl && (
              <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 no-print">
                <div className="flex items-center gap-2 text-sm font-semibold text-blue-950 dark:text-white">
                  <FileText size={18} className="text-blue-700 dark:text-amber-400" />
                  <span>{selectedResult.attachmentName || 'সংযুক্ত ফলাফল ফাইল'}</span>
                </div>
                <a
                  href={selectedResult.attachmentUrl}
                  download={selectedResult.attachmentName || 'result-file'}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-4 py-2 bg-blue-900 hover:bg-blue-800 text-white text-xs font-bold rounded-lg inline-flex items-center gap-1.5"
                >
                  <Download size={14} />
                  <span>ডাউনলোড</span>
                </a>
              </div>
            )}

            {/* Signature Lines */}
            <div className="grid grid-cols-3 gap-6 pt-10 text-center text-xs text-gray-600 dark:text-slate-400">
              <div className="border-t border-slate-400 pt-2">শ্রেণি শিক্ষকের স্বাক্ষর</div>
              <div className="border-t border-slate-400 pt-2">অভিভাবকের স্বাক্ষর</div>
              <div className="border-t border-slate-400 pt-2">প্রধান শিক্ষক / পরিচালক</div>
            </div>
          </div>
        </div>
      )}

      {/* Results Cards List */}
      <div className="no-print">
        {filteredList.length === 0 ? (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-12 text-center space-y-3">
            <Award size={40} className="mx-auto text-slate-300 dark:text-slate-600" />
            <h3 className="text-lg font-bold text-blue-950 dark:text-white">
              কোনো প্রকাশিত ফলাফল পাওয়া যায়নি
            </h3>
            <p className="text-xs sm:text-sm text-gray-500 dark:text-slate-400 max-w-md mx-auto">
              {publishedResults.length === 0
                ? 'অ্যাডমিন প্যানেল থেকে পরীক্ষার ফলাফল প্রকাশ করা হলে এখানে দেখা যাবে।'
                : 'অন্য শ্রেণি, পরীক্ষা বা রোল নম্বর দিয়ে অনুসন্ধান করে দেখুন।'}
            </p>
          </div>
        ) : activeTab === 'marksheet' ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredList.map((item) => {
              const meta = STATUS_META[item.status] || STATUS_META.published;
              return (
                <div
                  key={item.id}
                  onClick={() => {
                    setSelectedResult(item);
                    window.scrollTo({ top: 140, behavior: 'smooth' });
                  }}
                  className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm hover:shadow-lg hover:border-blue-400 dark:hover:border-amber-400 p-5 space-y-4 transition-all cursor-pointer group"
                >
                  <div className="flex justify-between items-start gap-2">
                    <div>
                      <span className="text-[11px] font-bold text-blue-700 dark:text-amber-400 block">
                        {item.examName} • {item.year}
                      </span>
                      <h4 className="text-lg font-black text-blue-950 dark:text-white group-hover:text-blue-800 dark:group-hover:text-amber-300">
                        {item.studentName}
                      </h4>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 text-[11px] font-bold rounded-full border shrink-0 ${meta.badgeClass}`}
                    >
                      {meta.icon}
                      {meta.label.split(' ')[0]}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs text-gray-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-950/60 p-3 rounded-xl">
                    <div>
                      <span className="text-gray-400 block">শ্রেণি</span>
                      <span className="font-bold text-blue-950 dark:text-white">
                        {item.className}
                        {item.section ? ` (${item.section})` : ''}
                      </span>
                    </div>
                    <div>
                      <span className="text-gray-400 block">রোল / আইডি</span>
                      <span className="font-bold text-blue-950 dark:text-white">
                        {item.studentId || '—'}
                      </span>
                    </div>
                    {item.totalMarks && (
                      <div>
                        <span className="text-gray-400 block">মোট নম্বর</span>
                        <span className="font-bold text-blue-900 dark:text-amber-400">
                          {item.totalMarks}
                          {item.totalFullMarks ? `/${item.totalFullMarks}` : ''}
                        </span>
                      </div>
                    )}
                    {(item.gpa || item.overallGrade) && (
                      <div>
                        <span className="text-gray-400 block">জিপিএ / গ্রেড</span>
                        <span className="font-bold text-emerald-700 dark:text-emerald-400">
                          {[item.gpa, item.overallGrade].filter(Boolean).join(' • ')}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="flex justify-between items-center text-xs font-bold text-blue-900 dark:text-amber-400">
                    <span>{item.subjects.length} টি বিষয়ের নম্বর</span>
                    <span className="group-hover:underline">পূর্ণাঙ্গ মার্কশিট দেখুন →</span>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {filteredList.map((item) => (
              <div
                key={item.id}
                className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm p-5 space-y-4"
              >
                <div className="flex justify-between items-start gap-3">
                  <div>
                    <span className="text-xs font-bold text-amber-700 dark:text-amber-400">
                      {item.examName} • {item.year} • {item.className}
                      {item.section ? ` (${item.section})` : ''}
                    </span>
                    <h4 className="text-lg font-black text-blue-950 dark:text-white mt-0.5">
                      {item.studentName}
                    </h4>
                  </div>
                  <FileText size={24} className="text-blue-900 dark:text-amber-400 shrink-0" />
                </div>

                {item.remarks && (
                  <p className="text-xs text-gray-600 dark:text-slate-300 leading-relaxed">
                    {item.remarks}
                  </p>
                )}

                {item.attachmentUrl && item.attachmentType === 'image' && (
                  <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 max-h-80 bg-slate-50 dark:bg-slate-950 flex items-center justify-center">
                    <img
                      src={item.attachmentUrl}
                      alt={item.studentName}
                      className="w-full h-full object-contain max-h-80"
                    />
                  </div>
                )}

                {item.attachmentUrl && (
                  <div className="flex flex-wrap gap-2">
                    <a
                      href={item.attachmentUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-4 py-2 bg-blue-900 hover:bg-blue-800 text-white text-xs font-bold rounded-lg inline-flex items-center gap-1.5"
                    >
                      <ExternalLink size={14} />
                      <span>দেখুন</span>
                    </a>
                    <a
                      href={item.attachmentUrl}
                      download={item.attachmentName || 'result-sheet'}
                      className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-blue-950 text-xs font-bold rounded-lg inline-flex items-center gap-1.5"
                    >
                      <Download size={14} />
                      <span>ডাউনলোড ({item.attachmentName || 'ফাইল'})</span>
                    </a>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
