import React, { useEffect, useMemo, useState } from 'react';
import {
  Calculator,
  Plus,
  Trash2,
  RotateCcw,
  Save,
  Printer,
  Download,
  Copy,
  Check,
  Sliders,
  Award,
  AlertCircle,
  History,
  BookOpen,
  Target,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { GradeBand, GpaSubjectRow, SavedGpaCalculation } from '../types';

const STORAGE_BANDS_KEY = 'ask_gpa_custom_bands_v1';
const STORAGE_HISTORY_KEY = 'ask_gpa_saved_history_v1';
const STORAGE_SCALE_KEY = 'ask_gpa_max_scale_v1';

const BD_5_BANDS: GradeBand[] = [
  { id: 'bd-ap', letter: 'A+', minPercent: 80, maxPercent: 100, gpa: 5.0, remark: 'অসাধারণ' },
  { id: 'bd-a', letter: 'A', minPercent: 70, maxPercent: 79.99, gpa: 4.0, remark: 'খুব ভালো' },
  { id: 'bd-am', letter: 'A-', minPercent: 60, maxPercent: 69.99, gpa: 3.5, remark: 'ভালো' },
  { id: 'bd-b', letter: 'B', minPercent: 50, maxPercent: 59.99, gpa: 3.0, remark: 'সন্তোষজনক' },
  { id: 'bd-c', letter: 'C', minPercent: 40, maxPercent: 49.99, gpa: 2.0, remark: 'সাধারণ' },
  { id: 'bd-d', letter: 'D', minPercent: 33, maxPercent: 39.99, gpa: 1.0, remark: 'উত্তীর্ণ' },
  { id: 'bd-f', letter: 'F', minPercent: 0, maxPercent: 32.99, gpa: 0.0, remark: 'অকৃতকার্য' },
];

const UNI_4_BANDS: GradeBand[] = [
  { id: 'u-ap', letter: 'A+', minPercent: 80, maxPercent: 100, gpa: 4.0, remark: 'Outstanding' },
  { id: 'u-a', letter: 'A', minPercent: 75, maxPercent: 79.99, gpa: 3.75, remark: 'Excellent' },
  { id: 'u-am', letter: 'A-', minPercent: 70, maxPercent: 74.99, gpa: 3.5, remark: 'Very Good' },
  { id: 'u-bp', letter: 'B+', minPercent: 65, maxPercent: 69.99, gpa: 3.25, remark: 'Good' },
  { id: 'u-b', letter: 'B', minPercent: 60, maxPercent: 64.99, gpa: 3.0, remark: 'Above Average' },
  { id: 'u-bm', letter: 'B-', minPercent: 55, maxPercent: 59.99, gpa: 2.75, remark: 'Average' },
  { id: 'u-cp', letter: 'C+', minPercent: 50, maxPercent: 54.99, gpa: 2.5, remark: 'Below Average' },
  { id: 'u-c', letter: 'C', minPercent: 45, maxPercent: 49.99, gpa: 2.25, remark: 'Pass' },
  { id: 'u-d', letter: 'D', minPercent: 40, maxPercent: 44.99, gpa: 2.0, remark: 'Marginal Pass' },
  { id: 'u-f', letter: 'F', minPercent: 0, maxPercent: 39.99, gpa: 0.0, remark: 'Fail' },
];

const PRIMARY_SUBJECTS: GpaSubjectRow[] = [
  { id: 'p1', name: 'বাংলা', fullMarks: 100, marks: '', credit: 3, directGpa: '', isOptional: false },
  { id: 'p2', name: 'ইংরেজি', fullMarks: 100, marks: '', credit: 3, directGpa: '', isOptional: false },
  { id: 'p3', name: 'গণিত', fullMarks: 100, marks: '', credit: 3, directGpa: '', isOptional: false },
  { id: 'p4', name: 'বিজ্ঞান', fullMarks: 100, marks: '', credit: 3, directGpa: '', isOptional: false },
  { id: 'p5', name: 'বাংলাদেশ ও বিশ্বপরিচয়', fullMarks: 100, marks: '', credit: 3, directGpa: '', isOptional: false },
  { id: 'p6', name: 'ইসলাম ও নৈতিক শিক্ষা', fullMarks: 100, marks: '', credit: 3, directGpa: '', isOptional: false },
];

const SECONDARY_SUBJECTS: GpaSubjectRow[] = [
  { id: 's1', name: 'বাংলা', fullMarks: 100, marks: '', credit: 3, directGpa: '', isOptional: false },
  { id: 's2', name: 'ইংরেজি', fullMarks: 100, marks: '', credit: 3, directGpa: '', isOptional: false },
  { id: 's3', name: 'গণিত', fullMarks: 100, marks: '', credit: 3, directGpa: '', isOptional: false },
  { id: 's4', name: 'বিজ্ঞান', fullMarks: 100, marks: '', credit: 3, directGpa: '', isOptional: false },
  { id: 's5', name: 'বাংলাদেশ ও বিশ্বপরিচয়', fullMarks: 100, marks: '', credit: 3, directGpa: '', isOptional: false },
  { id: 's6', name: 'তথ্য ও যোগাযোগ প্রযুক্তি', fullMarks: 50, marks: '', credit: 2, directGpa: '', isOptional: false },
  { id: 's7', name: 'ইসলাম ও নৈতিক শিক্ষা', fullMarks: 100, marks: '', credit: 3, directGpa: '', isOptional: false },
  { id: 's8', name: 'কৃষি / উচ্চতর গণিত (ঐচ্ছিক)', fullMarks: 100, marks: '', credit: 3, directGpa: '', isOptional: true },
];

function matchBandByPercent(percent: number, bands: GradeBand[]): GradeBand {
  const sorted = [...bands].sort((a, b) => b.minPercent - a.minPercent);
  for (const band of sorted) {
    if (percent >= band.minPercent && percent <= band.maxPercent + 0.001) {
      return band;
    }
  }
  return sorted.find((b) => percent >= b.minPercent) || sorted[sorted.length - 1] || BD_5_BANDS[BD_5_BANDS.length - 1];
}

function matchBandByGpa(gpa: number, bands: GradeBand[]): GradeBand {
  const sorted = [...bands].sort((a, b) => b.gpa - a.gpa);
  for (const band of sorted) {
    if (gpa >= band.gpa - 0.0001) {
      return band;
    }
  }
  return sorted[sorted.length - 1] || BD_5_BANDS[BD_5_BANDS.length - 1];
}

export default function GpaCalculator() {
  const [mode, setMode] = useState<'marks' | 'credit'>('marks');
  const [maxScale, setMaxScale] = useState<number>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_SCALE_KEY);
      const parsed = saved ? Number(saved) : 5;
      return parsed > 0 ? parsed : 5;
    } catch {
      return 5;
    }
  });
  const [useOptionalBonus, setUseOptionalBonus] = useState<boolean>(true);
  const [optionalThreshold, setOptionalThreshold] = useState<number>(2.0);
  const [showScaleEditor, setShowScaleEditor] = useState<boolean>(false);
  const [showHistory, setShowHistory] = useState<boolean>(false);
  const [studentLabel, setStudentLabel] = useState<string>('');
  const [targetGpa, setTargetGpa] = useState<string>('');
  const [copied, setCopied] = useState<boolean>(false);
  const [saveMessage, setSaveMessage] = useState<string>('');

  const [gradeBands, setGradeBands] = useState<GradeBand[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_BANDS_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length >= 2) return parsed;
      }
    } catch {
      // ignore
    }
    return BD_5_BANDS;
  });

  const [subjects, setSubjects] = useState<GpaSubjectRow[]>(PRIMARY_SUBJECTS);

  const [savedHistory, setSavedHistory] = useState<SavedGpaCalculation[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_HISTORY_KEY);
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
    try {
      localStorage.setItem(STORAGE_BANDS_KEY, JSON.stringify(gradeBands));
      localStorage.setItem(STORAGE_SCALE_KEY, String(maxScale));
    } catch {
      // ignore
    }
  }, [gradeBands, maxScale]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_HISTORY_KEY, JSON.stringify(savedHistory));
    } catch {
      // ignore
    }
  }, [savedHistory]);

  const applyPreset = (preset: 'bd5' | 'uni4') => {
    if (preset === 'bd5') {
      setGradeBands(BD_5_BANDS.map((b) => ({ ...b })));
      setMaxScale(5);
      setOptionalThreshold(2);
      setUseOptionalBonus(true);
    } else {
      setGradeBands(UNI_4_BANDS.map((b) => ({ ...b })));
      setMaxScale(4);
      setOptionalThreshold(2);
      setUseOptionalBonus(false);
    }
  };

  const addSubjectRow = (isOptional = false) => {
    setSubjects((prev) => [
      ...prev,
      {
        id: `sub-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        name: `বিষয় ${prev.length + 1}`,
        fullMarks: 100,
        marks: '',
        credit: 3,
        directGpa: '',
        isOptional,
      },
    ]);
  };

  const updateSubject = (id: string, patch: Partial<GpaSubjectRow>) => {
    setSubjects((prev) => prev.map((row) => (row.id === id ? { ...row, ...patch } : row)));
  };

  const removeSubject = (id: string) => {
    setSubjects((prev) => (prev.length > 1 ? prev.filter((row) => row.id !== id) : prev));
  };

  const addGradeBand = () => {
    setGradeBands((prev) => [
      ...prev,
      {
        id: `gb-${Date.now()}`,
        letter: 'New',
        minPercent: 0,
        maxPercent: 0,
        gpa: 0,
        remark: '',
      },
    ]);
  };

  const updateGradeBand = (id: string, patch: Partial<GradeBand>) => {
    setGradeBands((prev) => prev.map((b) => (b.id === id ? { ...b, ...patch } : b)));
  };

  const removeGradeBand = (id: string) => {
    setGradeBands((prev) => (prev.length > 2 ? prev.filter((b) => b.id !== id) : prev));
  };

  const calculation = useMemo(() => {
    const validBands = gradeBands.filter((b) => !Number.isNaN(b.gpa) && !Number.isNaN(b.minPercent));
    const sortedBands = [...validBands].sort((a, b) => b.gpa - a.gpa);
    const highestBandGpa = sortedBands[0]?.gpa || maxScale;
    const effectiveScale = Math.max(maxScale, highestBandGpa, 0.1);

    let totalMarks = 0;
    let totalFullMarks = 0;
    let enteredCount = 0;
    let failedCount = 0;
    let mainPointsSum = 0;
    let mainCreditSum = 0;
    let mainSubjectCount = 0;
    let optionalBonus = 0;

    const evaluatedRows = subjects.map((row) => {
      const full = Number(row.fullMarks) > 0 ? Number(row.fullMarks) : 100;
      const credit = Number(row.credit) > 0 ? Number(row.credit) : 1;

      if (mode === 'marks') {
        if (row.marks.trim() === '') {
          return { ...row, hasValue: false, percent: 0, point: 0, letter: '—', remark: '', isFailed: false };
        }
        const rawMarks = Math.max(0, Math.min(full, Number(row.marks) || 0));
        const percent = (rawMarks / full) * 100;
        const band = matchBandByPercent(percent, validBands);
        const isFailed = band.gpa <= 0 || band.letter.toUpperCase() === 'F';

        enteredCount += 1;
        totalMarks += rawMarks;
        totalFullMarks += full;

        if (row.isOptional && useOptionalBonus) {
          if (!isFailed && band.gpa > optionalThreshold) {
            optionalBonus += band.gpa - optionalThreshold;
          }
        } else {
          mainSubjectCount += 1;
          mainPointsSum += band.gpa;
          mainCreditSum += 1;
          if (isFailed) failedCount += 1;
        }

        return {
          ...row,
          hasValue: true,
          percent,
          point: band.gpa,
          letter: band.letter,
          remark: band.remark,
          isFailed,
        };
      } else {
        if (row.directGpa.trim() === '') {
          return { ...row, hasValue: false, percent: 0, point: 0, letter: '—', remark: '', isFailed: false };
        }
        const rawGpa = Math.max(0, Math.min(effectiveScale, Number(row.directGpa) || 0));
        const band = matchBandByGpa(rawGpa, validBands);
        const isFailed = rawGpa <= 0;

        enteredCount += 1;
        if (row.isOptional && useOptionalBonus) {
          if (!isFailed && rawGpa > optionalThreshold) {
            optionalBonus += rawGpa - optionalThreshold;
          }
        } else {
          mainSubjectCount += 1;
          mainPointsSum += rawGpa * credit;
          mainCreditSum += credit;
          if (isFailed) failedCount += 1;
        }

        return {
          ...row,
          hasValue: true,
          percent: 0,
          point: rawGpa,
          letter: band.letter,
          remark: band.remark,
          isFailed,
        };
      }
    });

    const isFailedOverall = failedCount > 0;
    let rawGpa = 0;
    if (enteredCount > 0 && !isFailedOverall && mainCreditSum > 0) {
      rawGpa = (mainPointsSum + optionalBonus) / mainCreditSum;
    }
    const finalGpa = Math.min(effectiveScale, Math.max(0, rawGpa));
    const overallBand = isFailedOverall
      ? { letter: 'F', remark: 'অকৃতকার্য' }
      : enteredCount === 0
      ? { letter: '—', remark: 'নম্বর দিন' }
      : matchBandByGpa(finalGpa, validBands);
    const overallPercent = totalFullMarks > 0 ? (totalMarks / totalFullMarks) * 100 : 0;

    return {
      rows: evaluatedRows,
      totalMarks,
      totalFullMarks,
      overallPercent,
      enteredCount,
      mainSubjectCount,
      failedCount,
      passedCount: Math.max(0, mainSubjectCount - failedCount),
      optionalBonus,
      finalGpa,
      effectiveScale,
      overallGrade: overallBand.letter,
      overallRemark: overallBand.remark,
      status: (enteredCount === 0 ? 'empty' : isFailedOverall ? 'failed' : 'passed') as
        | 'empty'
        | 'passed'
        | 'failed',
    };
  }, [subjects, gradeBands, mode, maxScale, useOptionalBonus, optionalThreshold]);

  const targetAdvice = useMemo(() => {
    const target = Number(targetGpa);
    if (!targetGpa.trim() || Number.isNaN(target) || target <= 0 || target > calculation.effectiveScale) {
      return null;
    }
    if (calculation.status === 'failed') {
      return 'কোনো বিষয়ে অকৃতকার্য (F) থাকায় লক্ষ্যমাত্রা অর্জনের জন্য আগে সেই বিষয়ে উত্তীর্ণ হতে হবে।';
    }
    if (calculation.finalGpa >= target) {
      return `অভিনন্দন! আপনার বর্তমান GPA (${calculation.finalGpa.toFixed(2)}) ইতিমধ্যেই লক্ষ্যমাত্রা (${target.toFixed(2)}) পূরণ করেছে।`;
    }
    const diff = target - calculation.finalGpa;
    return `লক্ষ্যমাত্রা (${target.toFixed(2)}) ছুঁতে আরও +${diff.toFixed(2)} GPA পয়েন্ট উন্নতি প্রয়োজন।`;
  }, [targetGpa, calculation]);

  const handleSaveSnapshot = () => {
    if (calculation.enteredCount === 0) return;
    const item: SavedGpaCalculation = {
      id: `calc-${Date.now()}`,
      label: studentLabel.trim() || `হিসাব #${savedHistory.length + 1}`,
      savedAt: new Date().toLocaleString('bn-BD', { hour12: true }),
      mode,
      maxScale: calculation.effectiveScale,
      gpa: calculation.finalGpa.toFixed(2),
      grade: calculation.overallGrade,
      status: calculation.status === 'failed' ? 'failed' : 'passed',
      totalMarks: calculation.totalMarks,
      totalFullMarks: calculation.totalFullMarks,
      subjectCount: calculation.enteredCount,
      subjects: subjects.map((s) => ({ ...s })),
      gradeBands: gradeBands.map((b) => ({ ...b })),
      useOptionalBonus,
    };
    setSavedHistory((prev) => [item, ...prev].slice(0, 20));
    setSaveMessage('হিসাবটি সংরক্ষিত হয়েছে!');
    window.setTimeout(() => setSaveMessage(''), 2500);
  };

  const handleLoadSnapshot = (item: SavedGpaCalculation) => {
    setMode(item.mode);
    setMaxScale(item.maxScale);
    setSubjects(item.subjects.map((s) => ({ ...s })));
    setGradeBands(item.gradeBands.map((b) => ({ ...b })));
    setUseOptionalBonus(item.useOptionalBonus);
    setStudentLabel(item.label);
    setShowHistory(false);
  };

  const handleDeleteSnapshot = (id: string) => {
    setSavedHistory((prev) => prev.filter((item) => item.id !== id));
  };

  const handleCopySummary = async () => {
    const lines = [
      `আদর্শ শিশু কানন স্কুল — GPA ফলাফল সারসংক্ষেপ`,
      studentLabel ? `নাম/বিবরণ: ${studentLabel}` : '',
      `মোড: ${mode === 'marks' ? 'নম্বর ভিত্তিক GPA' : 'ক্রেডিট ভিত্তিক CGPA'} (স্কেল: ${calculation.effectiveScale.toFixed(1)})`,
      mode === 'marks' ? `মোট নম্বর: ${calculation.totalMarks} / ${calculation.totalFullMarks} (${calculation.overallPercent.toFixed(1)}%)` : '',
      `অর্জিত GPA: ${calculation.finalGpa.toFixed(2)} | গ্রেড: ${calculation.overallGrade} | অবস্থা: ${calculation.status === 'failed' ? 'অকৃতকার্য' : 'উত্তীর্ণ'}`,
      '--- বিষয়ভিত্তিক বিবরণ ---',
      ...calculation.rows
        .filter((r) => r.hasValue)
        .map((r) =>
          mode === 'marks'
            ? `${r.name}${r.isOptional ? ' (ঐচ্ছিক)' : ''}: ${r.marks}/${r.fullMarks} → ${r.letter} (${r.point.toFixed(2)})`
            : `${r.name}${r.isOptional ? ' (ঐচ্ছিক)' : ''}: ক্রেডিট ${r.credit} → ${r.letter} (${r.point.toFixed(2)})`
        ),
    ].filter(Boolean);

    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  const handleDownloadCsv = () => {
    const header = mode === 'marks'
      ? ['Subject', 'Optional', 'Obtained Marks', 'Full Marks', 'Percentage', 'Letter Grade', 'GPA']
      : ['Subject', 'Optional', 'Credit', 'Letter Grade', 'GPA'];
    const rows = calculation.rows.map((r) =>
      mode === 'marks'
        ? [r.name, r.isOptional ? 'Yes' : 'No', r.marks, String(r.fullMarks), r.hasValue ? r.percent.toFixed(1) : '', r.letter, r.hasValue ? r.point.toFixed(2) : '']
        : [r.name, r.isOptional ? 'Yes' : 'No', String(r.credit), r.letter, r.hasValue ? r.point.toFixed(2) : '']
    );
    const csv = [header, ...rows]
      .map((line) => line.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(studentLabel || 'gpa-report').replace(/\s+/g, '-')}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Top Controls & Presets */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5 shadow-sm no-print">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setMode('marks')}
              className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold cursor-pointer transition-all ${
                mode === 'marks'
                  ? 'bg-blue-900 text-white shadow-sm'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              নম্বর ভিত্তিক GPA
            </button>
            <button
              type="button"
              onClick={() => setMode('credit')}
              className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold cursor-pointer transition-all ${
                mode === 'credit'
                  ? 'bg-blue-900 text-white shadow-sm'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              ক্রেডিট ভিত্তিক CGPA
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400">স্কেল প্রিসেট:</span>
            <button
              type="button"
              onClick={() => applyPreset('bd5')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer transition-colors ${
                maxScale === 5
                  ? 'bg-amber-50 border-amber-400 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300'
                  : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
              }`}
            >
              BD ৫.০ স্কেল
            </button>
            <button
              type="button"
              onClick={() => applyPreset('uni4')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer transition-colors ${
                maxScale === 4
                  ? 'bg-amber-50 border-amber-400 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300'
                  : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
              }`}
            >
              ৪.০ স্কেল
            </button>
            <button
              type="button"
              onClick={() => setShowScaleEditor((v) => !v)}
              className="px-3 py-1.5 rounded-lg text-xs font-bold bg-indigo-50 dark:bg-indigo-950/50 text-indigo-800 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 flex items-center gap-1.5 cursor-pointer hover:bg-indigo-100"
            >
              <Sliders size={13} />
              <span>গ্রেডিং কাস্টমাইজ</span>
              {showScaleEditor ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
            </button>
            <button
              type="button"
              onClick={() => setShowHistory((v) => !v)}
              className="px-3 py-1.5 rounded-lg text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 flex items-center gap-1.5 cursor-pointer hover:bg-slate-200 dark:hover:bg-slate-700"
            >
              <History size={13} />
              <span>সংরক্ষিত ({savedHistory.length})</span>
            </button>
          </div>
        </div>

        {/* Custom Grade Scale Editor */}
        {showScaleEditor && (
          <div className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-800 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h4 className="text-sm font-extrabold text-blue-950 dark:text-amber-400">
                  কাস্টম গ্রেডিং স্কেল এডিটর
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  সর্বোচ্চ স্কেল, প্রতিটি গ্রেডের নম্বর পরিসীমা (%) এবং পয়েন্ট নিজের মতো পরিবর্তন করুন। পরিবর্তন স্বয়ংক্রিয়ভাবে সংরক্ষিত থাকবে।
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <label className="text-xs font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                  সর্বোচ্চ স্কেল:
                  <input
                    type="number"
                    step="0.5"
                    min="1"
                    max="10"
                    value={maxScale}
                    onChange={(e) => setMaxScale(Math.max(1, Number(e.target.value) || 5))}
                    className="w-16 px-2 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-center"
                  />
                </label>
                <button
                  type="button"
                  onClick={addGradeBand}
                  className="px-3 py-1.5 rounded-lg bg-blue-900 text-white text-xs font-bold flex items-center gap-1 cursor-pointer hover:bg-blue-800"
                >
                  <Plus size={13} /> গ্রেড যোগ
                </button>
                <button
                  type="button"
                  onClick={() => applyPreset('bd5')}
                  className="px-3 py-1.5 rounded-lg bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-bold flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw size={13} /> রিসেট
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-left">
                    <th className="p-2 border border-slate-200 dark:border-slate-700">গ্রেড (Letter)</th>
                    <th className="p-2 border border-slate-200 dark:border-slate-700">সর্বনিম্ন %</th>
                    <th className="p-2 border border-slate-200 dark:border-slate-700">সর্বোচ্চ %</th>
                    <th className="p-2 border border-slate-200 dark:border-slate-700">পয়েন্ট (GPA)</th>
                    <th className="p-2 border border-slate-200 dark:border-slate-700">মন্তব্য</th>
                    <th className="p-2 border border-slate-200 dark:border-slate-700 text-center">মুছুন</th>
                  </tr>
                </thead>
                <tbody>
                  {gradeBands.map((band) => (
                    <tr key={band.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="p-1.5 border border-slate-200 dark:border-slate-700">
                        <input
                          type="text"
                          value={band.letter}
                          onChange={(e) => updateGradeBand(band.id, { letter: e.target.value })}
                          className="w-16 px-2 py-1 rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 font-bold"
                        />
                      </td>
                      <td className="p-1.5 border border-slate-200 dark:border-slate-700">
                        <input
                          type="number"
                          value={band.minPercent}
                          onChange={(e) => updateGradeBand(band.id, { minPercent: Number(e.target.value) })}
                          className="w-20 px-2 py-1 rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900"
                        />
                      </td>
                      <td className="p-1.5 border border-slate-200 dark:border-slate-700">
                        <input
                          type="number"
                          value={band.maxPercent}
                          onChange={(e) => updateGradeBand(band.id, { maxPercent: Number(e.target.value) })}
                          className="w-20 px-2 py-1 rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900"
                        />
                      </td>
                      <td className="p-1.5 border border-slate-200 dark:border-slate-700">
                        <input
                          type="number"
                          step="0.05"
                          value={band.gpa}
                          onChange={(e) => updateGradeBand(band.id, { gpa: Number(e.target.value) })}
                          className="w-20 px-2 py-1 rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 font-bold"
                        />
                      </td>
                      <td className="p-1.5 border border-slate-200 dark:border-slate-700">
                        <input
                          type="text"
                          value={band.remark}
                          onChange={(e) => updateGradeBand(band.id, { remark: e.target.value })}
                          className="w-32 px-2 py-1 rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900"
                        />
                      </td>
                      <td className="p-1.5 border border-slate-200 dark:border-slate-700 text-center">
                        <button
                          type="button"
                          onClick={() => removeGradeBand(band.id)}
                          disabled={gradeBands.length <= 2}
                          className="p-1 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/50 rounded disabled:opacity-30 cursor-pointer"
                          title="মুছুন"
                        >
                          <Trash2 size={14} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Saved History Drawer */}
        {showHistory && (
          <div className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2">
            <h4 className="text-sm font-extrabold text-blue-950 dark:text-amber-400">
              সংরক্ষিত হিসাবের তালিকা
            </h4>
            {savedHistory.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-3">
                এখনও কোনো হিসাব সংরক্ষণ করা হয়নি। নিচে "সংরক্ষণ করুন" বাটনে ক্লিক করে সংরক্ষণ করতে পারবেন।
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {savedHistory.map((item) => (
                  <div
                    key={item.id}
                    className="p-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-blue-950 dark:text-white truncate">{item.label}</p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        GPA: <strong className="text-blue-900 dark:text-amber-400">{item.gpa}</strong> ({item.grade}) • {item.subjectCount} বিষয়
                      </p>
                      <p className="text-[10px] text-slate-400">{item.savedAt}</p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleLoadSnapshot(item)}
                        className="px-2.5 py-1 rounded-lg bg-blue-900 text-white text-[11px] font-bold cursor-pointer hover:bg-blue-800"
                      >
                        লোড
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteSnapshot(item.id)}
                        className="p-1.5 text-rose-500 hover:bg-rose-100 dark:hover:bg-rose-950/50 rounded-lg cursor-pointer"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Main Layout: Subjects Table + Live Result Summary */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Subjects Entry */}
        <div className="xl:col-span-2 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-base sm:text-lg font-extrabold text-blue-950 dark:text-amber-400 flex items-center gap-2">
                <BookOpen size={18} className="text-amber-500" />
                <span>বিষয়ভিত্তিক নম্বর ও গ্রেড এন্ট্রি</span>
              </h3>
              <div className="flex flex-wrap items-center gap-2 mt-2 no-print">
                <input
                  type="text"
                  value={studentLabel}
                  onChange={(e) => setStudentLabel(e.target.value)}
                  placeholder="শিক্ষার্থীর নাম / পরীক্ষার নাম (ঐচ্ছিক)"
                  className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 w-60"
                />
                <button
                  type="button"
                  onClick={() => setSubjects(PRIMARY_SUBJECTS.map((s) => ({ ...s, id: `${s.id}-${Date.now()}` })))}
                  className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-blue-50 dark:bg-blue-950/60 text-blue-900 dark:text-blue-200 border border-blue-200 dark:border-blue-800 cursor-pointer"
                >
                  প্রাথমিক (৬ বিষয়)
                </button>
                <button
                  type="button"
                  onClick={() => setSubjects(SECONDARY_SUBJECTS.map((s) => ({ ...s, id: `${s.id}-${Date.now()}` })))}
                  className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-900 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-800 cursor-pointer"
                >
                  মাধ্যমিক (৮ বিষয়)
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 no-print">
              <button
                type="button"
                onClick={() => addSubjectRow(false)}
                className="px-3 py-2 rounded-xl bg-blue-900 hover:bg-blue-800 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
              >
                <Plus size={14} /> বিষয় যোগ
              </button>
              <button
                type="button"
                onClick={() => addSubjectRow(true)}
                className="px-3 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-blue-950 text-xs font-bold flex items-center gap-1 cursor-pointer"
              >
                <Plus size={14} /> ঐচ্ছিক বিষয়
              </button>
            </div>
          </div>

          {/* 4th Subject Bonus Option */}
          <div className="px-4 sm:px-5 py-2.5 bg-slate-50 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs no-print">
            <label className="flex items-center gap-2 font-bold text-slate-700 dark:text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={useOptionalBonus}
                onChange={(e) => setUseOptionalBonus(e.target.checked)}
                className="rounded accent-blue-900 w-4 h-4"
              />
              <span>ঐচ্ছিক (৪র্থ) বিষয়ের বোনাস পয়েন্ট যুক্ত করুন</span>
            </label>
            {useOptionalBonus && (
              <label className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300 font-semibold">
                কাট-অফ পয়েন্ট:
                <input
                  type="number"
                  step="0.5"
                  min="0"
                  max={maxScale}
                  value={optionalThreshold}
                  onChange={(e) => setOptionalThreshold(Math.max(0, Number(e.target.value) || 0))}
                  className="w-14 px-1.5 py-0.5 rounded border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-center font-bold"
                />
              </label>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs sm:text-sm">
              <thead>
                <tr className="bg-slate-100/80 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-left">
                  <th className="p-3 font-bold">বিষয়ের নাম</th>
                  {mode === 'marks' ? (
                    <>
                      <th className="p-3 font-bold w-24">পূর্ণমান</th>
                      <th className="p-3 font-bold w-28">প্রাপ্ত নম্বর</th>
                    </>
                  ) : (
                    <>
                      <th className="p-3 font-bold w-24">ক্রেডিট</th>
                      <th className="p-3 font-bold w-28">পয়েন্ট (GPA)</th>
                    </>
                  )}
                  <th className="p-3 font-bold text-center w-24">গ্রেড / পয়েন্ট</th>
                  <th className="p-3 font-bold text-center w-20">ঐচ্ছিক</th>
                  <th className="p-3 font-bold text-center w-12 no-print">মুছুন</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {calculation.rows.map((row) => (
                  <tr
                    key={row.id}
                    className={
                      row.hasValue && row.isFailed
                        ? 'bg-rose-50/70 dark:bg-rose-950/20'
                        : 'hover:bg-slate-50/80 dark:hover:bg-slate-800/40'
                    }
                  >
                    <td className="p-2.5">
                      <input
                        type="text"
                        value={row.name}
                        onChange={(e) => updateSubject(row.id, { name: e.target.value })}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 font-medium text-xs sm:text-sm"
                        placeholder="বিষয়ের নাম"
                      />
                    </td>
                    {mode === 'marks' ? (
                      <>
                        <td className="p-2.5">
                          <input
                            type="number"
                            min="1"
                            max="500"
                            value={row.fullMarks}
                            onChange={(e) => updateSubject(row.id, { fullMarks: Math.max(1, Number(e.target.value) || 100) })}
                            className="w-20 px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-center text-xs sm:text-sm"
                          />
                        </td>
                        <td className="p-2.5">
                          <input
                            type="number"
                            min="0"
                            max={row.fullMarks}
                            step="0.5"
                            value={row.marks}
                            onChange={(e) => updateSubject(row.id, { marks: e.target.value })}
                            placeholder="০–১০০"
                            className="w-24 px-2 py-1.5 rounded-lg border border-blue-200 dark:border-slate-600 bg-white dark:bg-slate-900 text-center font-bold text-blue-950 dark:text-amber-300 text-xs sm:text-sm"
                          />
                        </td>
                      </>
                    ) : (
                      <>
                        <td className="p-2.5">
                          <input
                            type="number"
                            min="0.5"
                            max="20"
                            step="0.5"
                            value={row.credit}
                            onChange={(e) => updateSubject(row.id, { credit: Math.max(0.5, Number(e.target.value) || 1) })}
                            className="w-20 px-2 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-center text-xs sm:text-sm"
                          />
                        </td>
                        <td className="p-2.5">
                          <input
                            type="number"
                            min="0"
                            max={calculation.effectiveScale}
                            step="0.05"
                            value={row.directGpa}
                            onChange={(e) => updateSubject(row.id, { directGpa: e.target.value })}
                            placeholder={`0-${calculation.effectiveScale}`}
                            className="w-24 px-2 py-1.5 rounded-lg border border-blue-200 dark:border-slate-600 bg-white dark:bg-slate-900 text-center font-bold text-blue-950 dark:text-amber-300 text-xs sm:text-sm"
                          />
                        </td>
                      </>
                    )}
                    <td className="p-2.5 text-center">
                      {row.hasValue ? (
                        <div className="inline-flex flex-col items-center leading-tight">
                          <span
                            className={`px-2 py-0.5 rounded-md text-xs font-extrabold ${
                              row.isFailed
                                ? 'bg-rose-100 text-rose-700 dark:bg-rose-900/50 dark:text-rose-300'
                                : 'bg-blue-100 text-blue-900 dark:bg-blue-900/50 dark:text-amber-300'
                            }`}
                          >
                            {row.letter}
                          </span>
                          <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 mt-0.5">
                            {row.point.toFixed(2)}
                          </span>
                        </div>
                      ) : (
                        <span className="text-slate-300 dark:text-slate-600">—</span>
                      )}
                    </td>
                    <td className="p-2.5 text-center">
                      <input
                        type="checkbox"
                        checked={row.isOptional}
                        onChange={(e) => updateSubject(row.id, { isOptional: e.target.checked })}
                        className="w-4 h-4 accent-amber-500 cursor-pointer"
                        title="ঐচ্ছিক বিষয় হিসেবে চিহ্নিত করুন"
                      />
                    </td>
                    <td className="p-2.5 text-center no-print">
                      <button
                        type="button"
                        onClick={() => removeSubject(row.id)}
                        disabled={subjects.length <= 1}
                        className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-100 dark:hover:bg-rose-950/50 disabled:opacity-30 cursor-pointer"
                        title="বিষয় মুছুন"
                      >
                        <Trash2 size={15} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Live Result Summary Card */}
        <div className="space-y-4">
          <div className="bg-gradient-to-br from-blue-950 via-blue-900 to-indigo-950 text-white rounded-2xl p-5 sm:p-6 shadow-xl border border-blue-800/70">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Award size={20} className="text-amber-400" />
                <h4 className="font-extrabold text-sm sm:text-base">লাইভ GPA ফলাফল</h4>
              </div>
              <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-white/10 text-amber-300">
                স্কেল {calculation.effectiveScale.toFixed(1)}
              </span>
            </div>

            {studentLabel && (
              <p className="text-xs text-blue-200 mb-3 font-medium truncate">
                {studentLabel}
              </p>
            )}

            <div className="text-center py-4 bg-white/5 rounded-2xl border border-white/10">
              <p className="text-xs text-blue-200 font-semibold">অর্জিত GPA / CGPA</p>
              <p className="text-5xl font-black text-amber-400 tracking-tight font-mono mt-1">
                {calculation.finalGpa.toFixed(2)}
              </p>
              <div className="flex items-center justify-center gap-2 mt-3">
                <span className="px-3 py-1 rounded-lg bg-amber-400 text-blue-950 text-xs font-black">
                  গ্রেড: {calculation.overallGrade}
                </span>
                <span
                  className={`px-3 py-1 rounded-lg text-xs font-extrabold ${
                    calculation.status === 'failed'
                      ? 'bg-rose-500/90 text-white'
                      : calculation.status === 'passed'
                      ? 'bg-emerald-500/90 text-white'
                      : 'bg-slate-600/80 text-white'
                  }`}
                >
                  {calculation.status === 'failed'
                    ? 'অকৃতকার্য'
                    : calculation.status === 'passed'
                    ? 'উত্তীর্ণ'
                    : 'নম্বর দিন'}
                </span>
              </div>
              <p className="text-xs text-blue-200 mt-2">{calculation.overallRemark}</p>
            </div>

            <div className="grid grid-cols-2 gap-2.5 mt-4 text-xs">
              {mode === 'marks' && (
                <>
                  <div className="bg-white/5 p-3 rounded-xl border border-white/10">
                    <p className="text-blue-300">মোট নম্বর</p>
                    <p className="text-base font-black mt-0.5 font-mono">
                      {calculation.totalMarks}/{calculation.totalFullMarks}
                    </p>
                  </div>
                  <div className="bg-white/5 p-3 rounded-xl border border-white/10">
                    <p className="text-blue-300">শতকরা হার</p>
                    <p className="text-base font-black mt-0.5 font-mono">
                      {calculation.overallPercent.toFixed(1)}%
                    </p>
                  </div>
                </>
              )}
              <div className="bg-white/5 p-3 rounded-xl border border-white/10">
                <p className="text-blue-300">উত্তীর্ণ বিষয়</p>
                <p className="text-base font-black text-emerald-300 mt-0.5">{calculation.passedCount}টি</p>
              </div>
              <div className="bg-white/5 p-3 rounded-xl border border-white/10">
                <p className="text-blue-300">অকৃতকার্য বিষয়</p>
                <p className="text-base font-black text-rose-300 mt-0.5">{calculation.failedCount}টি</p>
              </div>
            </div>

            {useOptionalBonus && calculation.optionalBonus > 0 && (
              <div className="mt-3 text-xs text-amber-200 bg-amber-500/10 border border-amber-400/30 rounded-xl p-2.5 flex items-center gap-2">
                <Calculator size={14} className="shrink-0" />
                <span>ঐচ্ছিক বিষয় থেকে +{calculation.optionalBonus.toFixed(2)} বোনাস পয়েন্ট যুক্ত হয়েছে।</span>
              </div>
            )}

            {calculation.status === 'failed' && (
              <div className="mt-3 text-xs text-rose-200 bg-rose-500/20 border border-rose-400/40 rounded-xl p-2.5 flex items-start gap-2">
                <AlertCircle size={14} className="shrink-0 mt-0.5" />
                <span>এক বা একাধিক আবশ্যিক বিষয়ে অকৃতকার্য হওয়ায় চূড়ান্ত GPA 0.00 দেখানো হচ্ছে।</span>
              </div>
            )}

            {/* Action Buttons */}
            <div className="grid grid-cols-2 gap-2 mt-5 no-print">
              <button
                type="button"
                onClick={handleSaveSnapshot}
                disabled={calculation.enteredCount === 0}
                className="px-3 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-blue-950 font-extrabold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Save size={14} /> সংরক্ষণ করুন
              </button>
              <button
                type="button"
                onClick={handleCopySummary}
                disabled={calculation.enteredCount === 0}
                className="px-3 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 disabled:opacity-40 text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {copied ? <Check size={14} /> : <Copy size={14} />}
                {copied ? 'কপি হয়েছে' : 'কপি করুন'}
              </button>
              <button
                type="button"
                onClick={handleDownloadCsv}
                disabled={calculation.enteredCount === 0}
                className="px-3 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 disabled:opacity-40 text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Download size={14} /> CSV ডাউনলোড
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="px-3 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Printer size={14} /> প্রিন্ট করুন
              </button>
            </div>
            {saveMessage && (
              <p className="text-center text-xs text-emerald-300 font-bold mt-2">{saveMessage}</p>
            )}
          </div>

          {/* Target GPA Advisor */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm no-print">
            <h5 className="text-xs sm:text-sm font-extrabold text-blue-950 dark:text-amber-400 flex items-center gap-1.5 mb-2">
              <Target size={15} className="text-amber-500" />
              <span>লক্ষ্যমাত্রা (Target GPA) যাচাই</span>
            </h5>
            <div className="flex items-center gap-2">
              <input
                type="number"
                step="0.1"
                min="0"
                max={calculation.effectiveScale}
                value={targetGpa}
                onChange={(e) => setTargetGpa(e.target.value)}
                placeholder={`যেমন: ${(calculation.effectiveScale * 0.9).toFixed(1)}`}
                className="flex-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs sm:text-sm font-bold"
              />
            </div>
            {targetAdvice && (
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-2 leading-relaxed">
                {targetAdvice}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
