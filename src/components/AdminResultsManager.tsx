import React, { useMemo, useState } from 'react';
import {
  ExamResult,
  ResultCustomField,
  ResultSubjectEntry,
} from '../types';
import {
  deleteResultFromDb,
  saveResultToDb,
  uploadFileToFirestoreAsset,
} from '../lib/firestoreDb';
import {
  Award,
  Plus,
  Trash2,
  Edit,
  Save,
  UploadCloud,
  FileText,
  Loader2,
  CheckCircle2,
  Calculator,
  Copy,
  Eye,
  EyeOff,
  Search,
  Sparkles,
  X,
} from 'lucide-react';

interface AdminResultsManagerProps {
  results: ExamResult[];
  setResults: React.Dispatch<React.SetStateAction<ExamResult[]>>;
  classes: string[];
}

const EXAM_SUGGESTIONS = [
  '১ম সাময়িক পরীক্ষা',
  'অর্ধ-বার্ষিক পরীক্ষা',
  '২য় সাময়িক পরীক্ষা',
  'বার্ষিক পরীক্ষা',
  'মডেল টেস্ট',
  'প্রাক-নির্বাচনী পরীক্ষা',
];

const DEFAULT_PRIMARY_SUBJECTS = [
  'বাংলা',
  'ইংরেজি',
  'গণিত',
  'প্রাথমিক বিজ্ঞান',
  'বাংলাদেশ ও বিশ্বপরিচয়',
  'ইসলাম ও নৈতিক শিক্ষা',
];

function parseFlexibleNumber(val?: string): number | null {
  if (!val) return null;
  const bnToEn = val
    .replace(/০/g, '0')
    .replace(/১/g, '1')
    .replace(/২/g, '2')
    .replace(/৩/g, '3')
    .replace(/৪/g, '4')
    .replace(/৫/g, '5')
    .replace(/৬/g, '6')
    .replace(/৭/g, '7')
    .replace(/৮/g, '8')
    .replace(/৯/g, '9')
    .trim();
  const n = Number(bnToEn);
  return Number.isFinite(n) ? n : null;
}

function getBangladeshGradeFromPercent(pct: number): { grade: string; gpa: number } {
  if (pct >= 80) return { grade: 'A+', gpa: 5.0 };
  if (pct >= 70) return { grade: 'A', gpa: 4.0 };
  if (pct >= 60) return { grade: 'A-', gpa: 3.5 };
  if (pct >= 50) return { grade: 'B', gpa: 3.0 };
  if (pct >= 40) return { grade: 'C', gpa: 2.0 };
  if (pct >= 33) return { grade: 'D', gpa: 1.0 };
  return { grade: 'F', gpa: 0.0 };
}

function emptySubjectRow(): ResultSubjectEntry {
  return { subjectName: '', marks: '', fullMarks: '100', grade: '', remark: '' };
}

function emptyCustomField(): ResultCustomField {
  return { label: '', value: '' };
}

export default function AdminResultsManager({
  results,
  setResults,
  classes,
}: AdminResultsManagerProps) {
  const currentYear = String(new Date().getFullYear());

  const [entryMode, setEntryMode] = useState<'marksheet' | 'file'>('marksheet');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Marksheet Form State
  const [examName, setExamName] = useState('বার্ষিক পরীক্ষা');
  const [year, setYear] = useState(currentYear);
  const [className, setClassName] = useState(classes[0] || 'Play');
  const [section, setSection] = useState('');
  const [studentId, setStudentId] = useState('');
  const [studentName, setStudentName] = useState('');
  const [guardianName, setGuardianName] = useState('');
  const [subjects, setSubjects] = useState<ResultSubjectEntry[]>([
    { subjectName: 'বাংলা', marks: '', fullMarks: '100', grade: '', remark: '' },
    { subjectName: 'ইংরেজি', marks: '', fullMarks: '100', grade: '', remark: '' },
    { subjectName: 'গণিত', marks: '', fullMarks: '100', grade: '', remark: '' },
  ]);
  const [customFields, setCustomFields] = useState<ResultCustomField[]>([]);
  const [totalMarks, setTotalMarks] = useState('');
  const [totalFullMarks, setTotalFullMarks] = useState('');
  const [gpa, setGpa] = useState('');
  const [overallGrade, setOverallGrade] = useState('');
  const [meritPosition, setMeritPosition] = useState('');
  const [status, setStatus] = useState<ExamResult['status']>('passed');
  const [remarks, setRemarks] = useState('');
  const [published, setPublished] = useState(true);
  const [attachmentUrl, setAttachmentUrl] = useState('');
  const [attachmentName, setAttachmentName] = useState('');
  const [attachmentType, setAttachmentType] = useState('');

  // Filter existing list
  const [listSearch, setListSearch] = useState('');
  const [listClassFilter, setListClassFilter] = useState('all');

  const notify = (msg: string, isError = false) => {
    if (isError) {
      setErrorMsg(msg);
      setFeedback('');
    } else {
      setFeedback(msg);
      setErrorMsg('');
    }
    setTimeout(() => {
      setFeedback('');
      setErrorMsg('');
    }, 4000);
  };

  const resetForm = (keepExamMeta = false) => {
    setEditingId(null);
    if (!keepExamMeta) {
      setExamName('বার্ষিক পরীক্ষা');
      setYear(currentYear);
      setClassName(classes[0] || 'Play');
      setSection('');
    }
    setStudentId('');
    setStudentName('');
    setGuardianName('');
    setSubjects([
      { subjectName: 'বাংলা', marks: '', fullMarks: '100', grade: '', remark: '' },
      { subjectName: 'ইংরেজি', marks: '', fullMarks: '100', grade: '', remark: '' },
      { subjectName: 'গণিত', marks: '', fullMarks: '100', grade: '', remark: '' },
    ]);
    setCustomFields([]);
    setTotalMarks('');
    setTotalFullMarks('');
    setGpa('');
    setOverallGrade('');
    setMeritPosition('');
    setStatus('passed');
    setRemarks('');
    setPublished(true);
    setAttachmentUrl('');
    setAttachmentName('');
    setAttachmentType('');
  };

  const updateSubject = (
    idx: number,
    key: keyof ResultSubjectEntry,
    value: string
  ) => {
    setSubjects((prev) =>
      prev.map((row, i) => (i === idx ? { ...row, [key]: value } : row))
    );
  };

  const addSubjectRow = () => {
    if (subjects.length >= 25) {
      notify('সর্বোচ্চ ২৫টি বিষয় যোগ করা যাবে।', true);
      return;
    }
    setSubjects((prev) => [...prev, emptySubjectRow()]);
  };

  const removeSubjectRow = (idx: number) => {
    setSubjects((prev) => prev.filter((_, i) => i !== idx));
  };

  const loadDefaultSubjects = () => {
    setSubjects(
      DEFAULT_PRIMARY_SUBJECTS.map((name) => ({
        subjectName: name,
        marks: '',
        fullMarks: '100',
        grade: '',
        remark: '',
      }))
    );
  };

  const autoCalculateTotals = () => {
    let sumMarks = 0;
    let sumFull = 0;
    let hasValidMarks = false;
    let hasAnyFail = false;
    const gpas: number[] = [];

    const nextSubjects = subjects.map((row) => {
      const m = parseFlexibleNumber(row.marks);
      const fm = parseFlexibleNumber(row.fullMarks) || 100;
      if (m === null) return row;
      hasValidMarks = true;
      sumMarks += m;
      sumFull += fm;
      const pct = fm > 0 ? (m / fm) * 100 : 0;
      const res = getBangladeshGradeFromPercent(pct);
      if (res.grade === 'F') hasAnyFail = true;
      gpas.push(res.gpa);
      return { ...row, grade: res.grade };
    });

    if (!hasValidMarks) {
      notify('অটো-ক্যালকুলেটের আগে কমপক্ষে একটি বিষয়ে সংখ্যায় নম্বর লিখুন।', true);
      return;
    }

    setSubjects(nextSubjects);
    setTotalMarks(String(Math.round(sumMarks * 100) / 100));
    setTotalFullMarks(String(Math.round(sumFull * 100) / 100));

    const avgGpa = hasAnyFail
      ? 0
      : gpas.reduce((a, b) => a + b, 0) / gpas.length;
    setGpa(avgGpa.toFixed(2));
    if (hasAnyFail) {
      setOverallGrade('F');
      setStatus('failed');
    } else {
      const overallPct = sumFull > 0 ? (sumMarks / sumFull) * 100 : 0;
      setOverallGrade(getBangladeshGradeFromPercent(overallPct).grade);
      setStatus('passed');
    }
    notify('মোট নম্বর, গ্রেড ও জিপিএ স্বয়ংক্রিয়ভাবে হিসাব করা হয়েছে!');
  };

  const addCustomField = () => {
    if (customFields.length >= 10) {
      notify('সর্বোচ্চ ১০টি অতিরিক্ত কাস্টম ফিল্ড যোগ করা যাবে।', true);
      return;
    }
    setCustomFields((prev) => [...prev, emptyCustomField()]);
  };

  const updateCustomField = (
    idx: number,
    key: keyof ResultCustomField,
    value: string
  ) => {
    setCustomFields((prev) =>
      prev.map((row, i) => (i === idx ? { ...row, [key]: value } : row))
    );
  };

  const removeCustomField = (idx: number) => {
    setCustomFields((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploading(true);
    try {
      const res = await uploadFileToFirestoreAsset(file);
      setAttachmentUrl(res.url);
      setAttachmentName(res.fileName);
      setAttachmentType(res.fileType);
      notify('ফলাফল ফাইল সফলভাবে প্রস্তুত হয়েছে!');
    } catch (err: any) {
      notify(err?.message || 'ফাইল আপলোড করতে সমস্যা হয়েছে।', true);
    } finally {
      setIsUploading(false);
      e.target.value = '';
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!examName.trim() || !year.trim() || !className.trim() || !studentName.trim()) {
      notify('পরীক্ষার নাম, সাল, শ্রেণি ও নাম/শিরোনাম আবশ্যক।', true);
      return;
    }
    if (entryMode === 'file' && !attachmentUrl) {
      notify('সম্পূর্ণ ফলাফল শিটের ছবি বা ফাইল আপলোড করুন।', true);
      return;
    }

    const cleanedSubjects =
      entryMode === 'marksheet'
        ? subjects.filter((s) => s.subjectName.trim() || s.marks.trim()).map((s) => ({
            subjectName: s.subjectName.trim() || 'বিষয়',
            marks: s.marks.trim(),
            fullMarks: s.fullMarks?.trim() || undefined,
            grade: s.grade?.trim() || undefined,
            remark: s.remark?.trim() || undefined,
          }))
        : [];

    const cleanedCustomFields = customFields
      .filter((f) => f.label.trim() && f.value.trim())
      .map((f) => ({ label: f.label.trim(), value: f.value.trim() }));

    const resultObj: ExamResult = {
      id: editingId || `res-${Date.now()}`,
      entryMode,
      examName: examName.trim(),
      year: year.trim(),
      className: className.trim(),
      section: section.trim() || undefined,
      studentId: studentId.trim() || undefined,
      studentName: studentName.trim(),
      guardianName: guardianName.trim() || undefined,
      subjects: cleanedSubjects,
      customFields: cleanedCustomFields.length > 0 ? cleanedCustomFields : undefined,
      totalMarks: totalMarks.trim() || undefined,
      totalFullMarks: totalFullMarks.trim() || undefined,
      gpa: gpa.trim() || undefined,
      overallGrade: overallGrade.trim() || undefined,
      meritPosition: meritPosition.trim() || undefined,
      status,
      remarks: remarks.trim() || undefined,
      published,
      attachmentUrl: attachmentUrl || undefined,
      attachmentName: attachmentName || undefined,
      attachmentType: attachmentType || undefined,
      updatedAt: new Date().toISOString(),
    };

    setIsSaving(true);
    try {
      await saveResultToDb(resultObj);
      setResults((prev) => {
        const idx = prev.findIndex((r) => r.id === resultObj.id);
        return idx >= 0
          ? prev.map((r) => (r.id === resultObj.id ? resultObj : r))
          : [resultObj, ...prev];
      });
      notify(editingId ? 'ফলাফল সফলভাবে আপডেট করা হয়েছে!' : 'নতুন ফলাফল সফলভাবে সংরক্ষিত হয়েছে!');
      resetForm(true);
    } catch (err) {
      console.error(err);
      notify('ফলাফল সংরক্ষণ করতে সমস্যা হয়েছে। আবার চেষ্টা করুন।', true);
    } finally {
      setIsSaving(false);
    }
  };

  const handleEdit = (item: ExamResult) => {
    setEditingId(item.id);
    setEntryMode(item.entryMode);
    setExamName(item.examName);
    setYear(item.year);
    setClassName(item.className);
    setSection(item.section || '');
    setStudentId(item.studentId || '');
    setStudentName(item.studentName);
    setGuardianName(item.guardianName || '');
    setSubjects(
      item.subjects && item.subjects.length > 0 ? item.subjects : [emptySubjectRow()]
    );
    setCustomFields(item.customFields || []);
    setTotalMarks(item.totalMarks || '');
    setTotalFullMarks(item.totalFullMarks || '');
    setGpa(item.gpa || '');
    setOverallGrade(item.overallGrade || '');
    setMeritPosition(item.meritPosition || '');
    setStatus(item.status);
    setRemarks(item.remarks || '');
    setPublished(item.published !== false);
    setAttachmentUrl(item.attachmentUrl || '');
    setAttachmentName(item.attachmentName || '');
    setAttachmentType(item.attachmentType || '');
    window.scrollTo({ top: 120, behavior: 'smooth' });
  };

  const handleDuplicate = (item: ExamResult) => {
    handleEdit(item);
    setEditingId(null);
    setStudentId('');
    setStudentName('');
    setGuardianName('');
    notify('বিষয় ও পরীক্ষার তথ্য কপি করা হয়েছে — এখন নতুন শিক্ষার্থীর নাম ও নম্বর দিন।');
  };

  const handleTogglePublish = async (item: ExamResult) => {
    const updated = { ...item, published: !item.published, updatedAt: new Date().toISOString() };
    try {
      await saveResultToDb(updated);
      setResults((prev) => prev.map((r) => (r.id === item.id ? updated : r)));
      notify(updated.published ? 'ফলাফলটি প্রকাশ করা হয়েছে।' : 'ফলাফলটি খসড়া (Draft) করা হয়েছে।');
    } catch (err) {
      console.error(err);
      notify('অবস্থা পরিবর্তন করতে সমস্যা হয়েছে।', true);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('আপনি কি এই ফলাফলটি স্থায়ীভাবে মুছে ফেলতে চান?')) return;
    try {
      await deleteResultFromDb(id);
      setResults((prev) => prev.filter((r) => r.id !== id));
      if (editingId === id) resetForm();
      notify('ফলাফল মুছে ফেলা হয়েছে।');
    } catch (err) {
      console.error(err);
      notify('মুছে ফেলতে সমস্যা হয়েছে।', true);
    }
  };

  const filteredResults = useMemo(() => {
    const q = listSearch.trim().toLowerCase();
    return results.filter((r) => {
      if (listClassFilter !== 'all' && r.className !== listClassFilter) return false;
      if (!q) return true;
      return (
        r.studentName.toLowerCase().includes(q) ||
        (r.studentId || '').toLowerCase().includes(q) ||
        r.examName.toLowerCase().includes(q) ||
        r.className.toLowerCase().includes(q)
      );
    });
  }, [results, listSearch, listClassFilter]);

  return (
    <div className="space-y-8">
      {/* Feedback Banner */}
      {(feedback || errorMsg) && (
        <div
          className={`p-3.5 rounded-xl text-sm font-bold flex items-center gap-2 ${
            errorMsg
              ? 'bg-rose-50 text-rose-800 border border-rose-200'
              : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
          }`}
        >
          <CheckCircle2 size={18} className="shrink-0" />
          <span>{errorMsg || feedback}</span>
        </div>
      )}

      {/* Entry Form Card */}
      <form
        onSubmit={handleSave}
        className="bg-white rounded-2xl border border-slate-200 shadow-md p-6 space-y-6"
      >
        <div className="flex flex-wrap justify-between items-center gap-3 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2">
            <Award className="text-blue-900" size={22} />
            <h4 className="text-lg font-black text-blue-950">
              {editingId ? 'ফলাফল সংশোধন করুন' : 'নতুন পরীক্ষার ফলাফল এন্ট্রি করুন'}
            </h4>
          </div>

          <div className="flex bg-slate-100 p-1 rounded-xl gap-1">
            <button
              type="button"
              onClick={() => setEntryMode('marksheet')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                entryMode === 'marksheet'
                  ? 'bg-blue-900 text-white'
                  : 'text-gray-600 hover:bg-slate-200'
              }`}
            >
              কাস্টম মার্কশিট
            </button>
            <button
              type="button"
              onClick={() => setEntryMode('file')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                entryMode === 'file'
                  ? 'bg-blue-900 text-white'
                  : 'text-gray-600 hover:bg-slate-200'
              }`}
            >
              ফলাফল শিট আপলোড
            </button>
          </div>
        </div>

        {/* Exam Metadata */}
        <div className="space-y-3">
          <div className="flex flex-wrap gap-1.5">
            {EXAM_SUGGESTIONS.map((name) => (
              <button
                key={name}
                type="button"
                onClick={() => setExamName(name)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-bold border cursor-pointer transition-colors ${
                  examName === name
                    ? 'bg-blue-900 text-white border-blue-900'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-blue-400'
                }`}
              >
                {name}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-bold text-gray-600 mb-1">পরীক্ষার নাম *</label>
              <input
                type="text"
                required
                value={examName}
                onChange={(e) => setExamName(e.target.value)}
                placeholder="যেমন: বার্ষিক পরীক্ষা"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-600 mb-1">শিক্ষাবর্ষ / সাল *</label>
              <input
                type="text"
                required
                value={year}
                onChange={(e) => setYear(e.target.value)}
                placeholder="২০২৬"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-600 mb-1">শ্রেণি *</label>
              <input
                list="result-class-options"
                required
                value={className}
                onChange={(e) => setClassName(e.target.value)}
                placeholder="যেমন: Class 1 বা ১ম শ্রেণি"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white"
              />
              <datalist id="result-class-options">
                {classes.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-600 mb-1">শাখা (ঐচ্ছিক)</label>
              <input
                type="text"
                value={section}
                onChange={(e) => setSection(e.target.value)}
                placeholder="যেমন: ক / A"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white"
              />
            </div>
          </div>
        </div>

        {/* Student / Sheet Identity */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div className={entryMode === 'file' ? 'sm:col-span-2 lg:col-span-3' : ''}>
            <label className="block text-xs font-bold text-gray-600 mb-1">
              {entryMode === 'marksheet' ? 'শিক্ষার্থীর নাম *' : 'ফলাফল শিটের শিরোনাম *'}
            </label>
            <input
              type="text"
              required
              value={studentName}
              onChange={(e) => setStudentName(e.target.value)}
              placeholder={
                entryMode === 'marksheet'
                  ? 'শিক্ষার্থীর পূর্ণ নাম লিখুন'
                  : 'যেমন: ৫ম শ্রেণির বার্ষিক পরীক্ষার সম্পূর্ণ ফলাফল'
              }
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white"
            />
          </div>

          {entryMode === 'marksheet' && (
            <>
              <div>
                <label className="block text-xs font-bold text-gray-600 mb-1">রোল / আইডি নম্বর</label>
                <input
                  type="text"
                  value={studentId}
                  onChange={(e) => setStudentId(e.target.value)}
                  placeholder="যেমন: ০১ / 101"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-600 mb-1">
                  অভিভাবকের নাম (ঐচ্ছিক)
                </label>
                <input
                  type="text"
                  value={guardianName}
                  onChange={(e) => setGuardianName(e.target.value)}
                  placeholder="পিতা বা মাতার নাম"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white"
                />
              </div>
            </>
          )}
        </div>

        {/* Dynamic Subjects Builder (Marksheet mode) */}
        {entryMode === 'marksheet' && (
          <div className="space-y-3 border border-slate-200 rounded-2xl p-4 bg-slate-50/70">
            <div className="flex flex-wrap justify-between items-center gap-2">
              <h5 className="text-sm font-black text-blue-950">
                বিষয়ভিত্তিক নম্বর এন্ট্রি ({subjects.length} টি বিষয়)
              </h5>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={loadDefaultSubjects}
                  className="px-3 py-1.5 bg-white hover:bg-slate-100 border border-slate-300 text-xs font-bold rounded-lg text-slate-700 cursor-pointer flex items-center gap-1"
                >
                  <Sparkles size={13} className="text-amber-600" />
                  <span>ডিফল্ট বিষয়</span>
                </button>
                <button
                  type="button"
                  onClick={autoCalculateTotals}
                  className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-xs font-bold rounded-lg text-white cursor-pointer flex items-center gap-1"
                >
                  <Calculator size={13} />
                  <span>অটো গ্রেড ও GPA হিসাব</span>
                </button>
                <button
                  type="button"
                  onClick={addSubjectRow}
                  className="px-3 py-1.5 bg-blue-900 hover:bg-blue-800 text-xs font-bold rounded-lg text-white cursor-pointer flex items-center gap-1"
                >
                  <Plus size={13} />
                  <span>বিষয় যোগ</span>
                </button>
              </div>
            </div>

            <div className="space-y-2">
              {subjects.map((row, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-12 gap-2 items-center bg-white p-2.5 rounded-xl border border-slate-200"
                >
                  <input
                    type="text"
                    value={row.subjectName}
                    onChange={(e) => updateSubject(idx, 'subjectName', e.target.value)}
                    placeholder="বিষয়ের নাম"
                    className="col-span-12 sm:col-span-4 px-2.5 py-1.5 border border-gray-300 rounded-lg text-xs"
                  />
                  <input
                    type="text"
                    value={row.fullMarks || ''}
                    onChange={(e) => updateSubject(idx, 'fullMarks', e.target.value)}
                    placeholder="পূর্ণমান"
                    className="col-span-4 sm:col-span-2 px-2.5 py-1.5 border border-gray-300 rounded-lg text-xs"
                  />
                  <input
                    type="text"
                    value={row.marks}
                    onChange={(e) => updateSubject(idx, 'marks', e.target.value)}
                    placeholder="প্রাপ্ত নম্বর"
                    className="col-span-4 sm:col-span-2 px-2.5 py-1.5 border border-gray-300 rounded-lg text-xs font-bold"
                  />
                  <input
                    type="text"
                    value={row.grade || ''}
                    onChange={(e) => updateSubject(idx, 'grade', e.target.value)}
                    placeholder="গ্রেড (A+)"
                    className="col-span-4 sm:col-span-1 px-2 py-1.5 border border-gray-300 rounded-lg text-xs text-center"
                  />
                  <input
                    type="text"
                    value={row.remark || ''}
                    onChange={(e) => updateSubject(idx, 'remark', e.target.value)}
                    placeholder="মন্তব্য"
                    className="col-span-10 sm:col-span-2 px-2.5 py-1.5 border border-gray-300 rounded-lg text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => removeSubjectRow(idx)}
                    title="সারি মুছুন"
                    className="col-span-2 sm:col-span-1 p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg flex justify-center cursor-pointer"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Summary Fields (Marksheet mode) */}
        {entryMode === 'marksheet' && (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <div>
              <label className="block text-xs font-bold text-gray-600 mb-1">মোট নম্বর</label>
              <input
                type="text"
                value={totalMarks}
                onChange={(e) => setTotalMarks(e.target.value)}
                placeholder="যেমন: ৫২০"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-600 mb-1">মোট পূর্ণমান</label>
              <input
                type="text"
                value={totalFullMarks}
                onChange={(e) => setTotalFullMarks(e.target.value)}
                placeholder="যেমন: ৬০০"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-600 mb-1">GPA</label>
              <input
                type="text"
                value={gpa}
                onChange={(e) => setGpa(e.target.value)}
                placeholder="যেমন: 5.00"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-600 mb-1">গ্রেড</label>
              <input
                type="text"
                value={overallGrade}
                onChange={(e) => setOverallGrade(e.target.value)}
                placeholder="যেমন: A+"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-600 mb-1">মেধাক্রম</label>
              <input
                type="text"
                value={meritPosition}
                onChange={(e) => setMeritPosition(e.target.value)}
                placeholder="যেমন: ১ম"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-gray-600 mb-1">অবস্থা</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as ExamResult['status'])}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white"
              >
                <option value="passed">উত্তীর্ণ (Passed)</option>
                <option value="failed">অনুত্তীর্ণ (Failed)</option>
                <option value="withheld">স্থগিত (Withheld)</option>
                <option value="published">প্রকাশিত</option>
              </select>
            </div>
          </div>
        )}

        {/* Extra Custom Fields Builder */}
        <div className="space-y-2 border border-dashed border-slate-300 rounded-2xl p-4">
          <div className="flex justify-between items-center gap-2">
            <div>
              <h5 className="text-xs font-black text-blue-950">
                কাস্টম অতিরিক্ত তথ্য (ঐচ্ছিক)
              </h5>
              <p className="text-[11px] text-gray-500">
                যেমন: উপস্থিতি: ৯৫%, আচরণ: উত্তম, বৃত্তি: প্রযোজ্য
              </p>
            </div>
            <button
              type="button"
              onClick={addCustomField}
              className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold rounded-lg flex items-center gap-1 cursor-pointer"
            >
              <Plus size={13} />
              <span>কাস্টম ফিল্ড যোগ</span>
            </button>
          </div>

          {customFields.length > 0 && (
            <div className="space-y-2 pt-2">
              {customFields.map((field, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                  <input
                    type="text"
                    value={field.label}
                    onChange={(e) => updateCustomField(idx, 'label', e.target.value)}
                    placeholder="ফিল্ডের নাম (যেমন: উপস্থিতি)"
                    className="col-span-5 px-2.5 py-1.5 border border-gray-300 rounded-lg text-xs"
                  />
                  <input
                    type="text"
                    value={field.value}
                    onChange={(e) => updateCustomField(idx, 'value', e.target.value)}
                    placeholder="মান (যেমন: ৯৫%)"
                    className="col-span-6 px-2.5 py-1.5 border border-gray-300 rounded-lg text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => removeCustomField(idx)}
                    className="col-span-1 p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg flex justify-center cursor-pointer"
                  >
                    <X size={15} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* File Attachment Upload (Required in file mode, optional in marksheet mode) */}
        <div className="space-y-2">
          <label className="block text-xs font-bold text-gray-600">
            {entryMode === 'file'
              ? 'ফলাফল শিটের ছবি বা ডকুমেন্ট আপলোড করুন *'
              : 'সংযুক্ত ফাইল বা স্ক্যান করা মার্কশিট (ঐচ্ছিক)'}
          </label>
          <div className="flex flex-wrap items-center gap-3">
            <label className="px-4 py-2 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded-xl text-xs font-bold text-slate-800 cursor-pointer inline-flex items-center gap-2">
              {isUploading ? (
                <Loader2 size={15} className="animate-spin" />
              ) : (
                <UploadCloud size={15} />
              )}
              <span>{isUploading ? 'প্রসেস হচ্ছে...' : 'ফাইল নির্বাচন করুন'}</span>
              <input
                type="file"
                accept="image/*,.pdf,.doc,.docx,.xls,.xlsx"
                onChange={handleFileUpload}
                className="hidden"
              />
            </label>
            <input
              type="text"
              value={attachmentUrl}
              onChange={(e) => {
                setAttachmentUrl(e.target.value);
                if (!attachmentName) setAttachmentName('Result File');
              }}
              placeholder="অথবা ফাইলের/ছবির সরাসরি লিংক পেস্ট করুন..."
              className="flex-1 min-w-[200px] px-3 py-2 border border-gray-300 rounded-lg text-xs bg-white"
            />
            {attachmentUrl && (
              <button
                type="button"
                onClick={() => {
                  setAttachmentUrl('');
                  setAttachmentName('');
                  setAttachmentType('');
                }}
                className="px-2.5 py-1.5 text-xs font-bold text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer"
              >
                ফাইল সরান
              </button>
            )}
          </div>
          {attachmentName && (
            <div className="text-xs text-emerald-700 font-semibold flex items-center gap-1.5">
              <FileText size={14} />
              <span>সংযুক্ত: {attachmentName}</span>
            </div>
          )}
        </div>

        {/* Remarks & Publish Toggle */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-start">
          <div className="lg:col-span-2">
            <label className="block text-xs font-bold text-gray-600 mb-1">
              শিক্ষকের মন্তব্য / বিশেষ নোট (ঐচ্ছিক)
            </label>
            <textarea
              rows={2}
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="যেমন: অত্যন্ত মেধাবী শিক্ষার্থী, নিয়মিত উপস্থিত থাকার জন্য ধন্যবাদ।"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white"
            />
          </div>
          <label className="flex items-center gap-2.5 p-3.5 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer mt-5">
            <input
              type="checkbox"
              checked={published}
              onChange={(e) => setPublished(e.target.checked)}
              className="w-4 h-4 accent-blue-900"
            />
            <div>
              <span className="text-xs font-bold text-blue-950 block">
                এখনই প্রকাশ করুন (Published)
              </span>
              <span className="text-[11px] text-gray-500">
                টিক না দিলে খসড়া (Draft) হিসেবে থাকবে।
              </span>
            </div>
          </label>
        </div>

        {/* Submit / Cancel Buttons */}
        <div className="flex flex-wrap gap-3 pt-2">
          <button
            type="submit"
            disabled={isSaving}
            className="px-6 py-2.5 bg-blue-900 hover:bg-blue-800 disabled:opacity-60 text-white font-bold text-sm rounded-xl flex items-center gap-2 cursor-pointer shadow-md"
          >
            {isSaving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
            <span>{editingId ? 'পরিবর্তন সংরক্ষণ করুন' : 'ফলাফল সংরক্ষণ করুন'}</span>
          </button>
          <button
            type="button"
            onClick={() => resetForm()}
            className="px-5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-sm rounded-xl cursor-pointer"
          >
            {editingId ? 'সম্পাদনা বাতিল' : 'ফর্ম রিসেট'}
          </button>
        </div>
      </form>

      {/* Saved Results List */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
        <div className="flex flex-wrap justify-between items-center gap-3 border-b border-slate-100 pb-3">
          <h4 className="text-base font-black text-blue-950">
            সংরক্ষিত ফলাফল তালিকা ({filteredResults.length} টি)
          </h4>
          <div className="flex flex-wrap gap-2">
            <div className="relative">
              <Search size={14} className="absolute left-3 top-2.5 text-slate-400" />
              <input
                type="text"
                value={listSearch}
                onChange={(e) => setListSearch(e.target.value)}
                placeholder="নাম বা রোল খুঁজুন..."
                className="pl-8 pr-3 py-1.5 border border-gray-300 rounded-lg text-xs"
              />
            </div>
            <select
              value={listClassFilter}
              onChange={(e) => setListClassFilter(e.target.value)}
              className="px-3 py-1.5 border border-gray-300 rounded-lg text-xs bg-white"
            >
              <option value="all">সকল শ্রেণি</option>
              {classes.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        </div>

        {filteredResults.length === 0 ? (
          <p className="text-sm text-gray-500 text-center py-8">
            এখনও কোনো ফলাফল এন্ট্রি করা হয়নি। উপরের ফর্ম থেকে নতুন ফলাফল যোগ করুন।
          </p>
        ) : (
          <div className="space-y-2.5">
            {filteredResults.map((item) => (
              <div
                key={item.id}
                className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 p-4 rounded-xl border border-slate-200 hover:bg-slate-50"
              >
                <div className="space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-black text-sm text-blue-950">
                      {item.studentName}
                    </span>
                    {item.studentId && (
                      <span className="text-[11px] font-bold px-2 py-0.5 bg-slate-100 text-slate-700 rounded-md">
                        রোল: {item.studentId}
                      </span>
                    )}
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        item.published
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {item.published ? 'প্রকাশিত' : 'খসড়া'}
                    </span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-50 text-blue-800">
                      {item.entryMode === 'file' ? 'ফাইল শিট' : `${item.subjects.length} বিষয়`}
                    </span>
                  </div>
                  <p className="text-xs text-gray-600">
                    {item.examName} ({item.year}) • {item.className}
                    {item.section ? ` (${item.section})` : ''}
                    {item.totalMarks ? ` • মোট: ${item.totalMarks}` : ''}
                    {item.gpa ? ` • GPA: ${item.gpa}` : ''}
                    {item.overallGrade ? ` • গ্রেড: ${item.overallGrade}` : ''}
                  </p>
                </div>

                <div className="flex flex-wrap gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleTogglePublish(item)}
                    title={item.published ? 'খসড়া করুন' : 'প্রকাশ করুন'}
                    className="p-2 text-slate-700 hover:bg-slate-200 rounded-lg cursor-pointer"
                  >
                    {item.published ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                  {item.entryMode === 'marksheet' && (
                    <button
                      type="button"
                      onClick={() => handleDuplicate(item)}
                      title="নতুন শিক্ষার্থীর জন্য কপি করুন"
                      className="p-2 text-indigo-700 hover:bg-indigo-50 rounded-lg cursor-pointer"
                    >
                      <Copy size={15} />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleEdit(item)}
                    title="সম্পাদনা করুন"
                    className="p-2 text-blue-700 hover:bg-blue-50 rounded-lg cursor-pointer"
                  >
                    <Edit size={15} />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(item.id)}
                    title="মুছে ফেলুন"
                    className="p-2 text-rose-600 hover:bg-rose-50 rounded-lg cursor-pointer"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
