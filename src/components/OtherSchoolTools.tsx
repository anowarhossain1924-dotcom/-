import React, { useMemo, useState } from 'react';
import {
  Baby,
  CheckCircle2,
  Percent,
  ArrowRight,
  PhoneCall,
  GraduationCap,
  Award,
  CalendarDays,
  Bell,
  School,
} from 'lucide-react';

interface OtherSchoolToolsProps {
  setView: (view: string) => void;
}

function getSuggestedClass(years: number): string {
  if (years < 3) return 'এখনও ভর্তির ন্যূনতম বয়স পূর্ণ হয়নি (প্রাথমিক পরামর্শের জন্য অফিসে যোগাযোগ করুন)।';
  if (years < 4) return 'Play (প্লে)';
  if (years < 5) return 'Nursery (নার্সারি)';
  if (years < 6) return 'Class 1 / KG (প্রথম শ্রেণি / কেজি)';
  if (years < 7) return 'Class 1 (১ম শ্রেণি)';
  if (years < 8) return 'Class 2 (২য় শ্রেণি)';
  if (years < 9) return 'Class 3 (৩য় শ্রেণি)';
  if (years < 10) return 'Class 4 (৪র্থ শ্রেণি)';
  if (years < 11) return 'Class 5 (৫ম শ্রেণি)';
  if (years < 12) return 'Class 6 (৬ষ্ঠ শ্রেণি)';
  if (years < 13) return 'Class 7 (৭ম শ্রেণি)';
  if (years < 14) return 'Class 8 (৮ম শ্রেণি)';
  if (years < 15) return 'Class 9 (৯ম শ্রেণি)';
  return 'Class 10 (১০ম শ্রেণি)';
}

export default function OtherSchoolTools({ setView }: OtherSchoolToolsProps) {
  // Age & Admission Eligibility Calculator
  const today = new Date().toISOString().split('T')[0];
  const [dob, setDob] = useState('');
  const [refDate, setRefDate] = useState(today);

  const ageResult = useMemo(() => {
    if (!dob || !refDate) return null;
    const birth = new Date(dob + 'T00:00:00');
    const ref = new Date(refDate + 'T00:00:00');
    if (Number.isNaN(birth.getTime()) || Number.isNaN(ref.getTime()) || ref < birth) {
      return { error: 'সঠিক জন্ম তারিখ এবং হিসাবের তারিখ নির্বাচন করুন।' };
    }
    let years = ref.getFullYear() - birth.getFullYear();
    let months = ref.getMonth() - birth.getMonth();
    let days = ref.getDate() - birth.getDate();

    if (days < 0) {
      months -= 1;
      const prevMonth = new Date(ref.getFullYear(), ref.getMonth(), 0);
      days += prevMonth.getDate();
    }
    if (months < 0) {
      years -= 1;
      months += 12;
    }

    return {
      years,
      months,
      days,
      suggestedClass: getSuggestedClass(years + months / 12),
    };
  }, [dob, refDate]);

  // Attendance Calculator
  const [totalDays, setTotalDays] = useState('100');
  const [attendedDays, setAttendedDays] = useState('72');
  const [targetPercent, setTargetPercent] = useState('75');

  const attendanceResult = useMemo(() => {
    const t = Math.max(0, Number(totalDays) || 0);
    const a = Math.max(0, Math.min(t, Number(attendedDays) || 0));
    const target = Math.max(1, Math.min(100, Number(targetPercent) || 75));
    if (t === 0) return null;

    const currentPct = (a / t) * 100;
    const meets = currentPct >= target;
    let neededDays = 0;
    let canMissDays = 0;

    if (!meets) {
      if (target >= 100) {
        neededDays = -1;
      } else {
        neededDays = Math.ceil((target * t - 100 * a) / (100 - target));
      }
    } else {
      canMissDays = Math.floor((100 * a) / target - t);
    }

    return {
      currentPct,
      meets,
      neededDays,
      canMissDays: Math.max(0, canMissDays),
      target,
    };
  }, [totalDays, attendedDays, targetPercent]);

  const shortcuts = [
    { id: 'admission', label: 'ভর্তির আবেদন', desc: 'অনলাইন ভর্তি ফর্ম ও রসিদ', icon: GraduationCap, color: 'text-blue-900 dark:text-blue-300 bg-blue-100 dark:bg-blue-950' },
    { id: 'results', label: 'পরীক্ষার ফলাফল', desc: 'মার্কশিট ও গ্রেড দেখুন', icon: Award, color: 'text-amber-700 dark:text-amber-300 bg-amber-100 dark:bg-amber-950/60' },
    { id: 'routines', label: 'রুটিন সমূহ', desc: 'ক্লাস ও পরীক্ষার সময়সূচী', icon: CalendarDays, color: 'text-emerald-700 dark:text-emerald-300 bg-emerald-100 dark:bg-emerald-950/60' },
    { id: 'notice-board', label: 'নোটিশ বোর্ড', desc: 'স্কুলের সকল জরুরি ঘোষণা', icon: Bell, color: 'text-purple-700 dark:text-purple-300 bg-purple-100 dark:bg-purple-950/60' },
    { id: 'contact', label: 'যোগাযোগ', desc: 'ফোন, ঠিকানা ও হোয়াটসঅ্যাপ তথ্য', icon: PhoneCall, color: 'text-indigo-700 dark:text-indigo-300 bg-indigo-100 dark:bg-indigo-950/60' },
    { id: 'school-info', label: 'স্কুল পরিচিতি', desc: 'ইতিহাস, সুবিধা ও যোগাযোগ', icon: School, color: 'text-rose-700 dark:text-rose-300 bg-rose-100 dark:bg-rose-950/60' },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Age & Class Eligibility */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6 shadow-sm space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-blue-100 dark:bg-blue-950 text-blue-900 dark:text-amber-400 flex items-center justify-center">
              <Baby size={20} />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-blue-950 dark:text-white">
                বয়স ও ভর্তিযোগ্য শ্রেণি ক্যালকুলেটর
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                জন্ম তারিখ দিলে শিক্ষার্থীর সঠিক বয়স ও সম্ভাব্য শ্রেণি জানতে পারবেন
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                শিক্ষার্থীর জন্ম তারিখ
              </label>
              <input
                type="date"
                value={dob}
                onChange={(e) => setDob(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                যে তারিখ অনুযায়ী হিসাব
              </label>
              <input
                type="date"
                value={refDate}
                onChange={(e) => setRefDate(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
              />
            </div>
          </div>

          {ageResult && 'error' in ageResult ? (
            <p className="text-xs font-bold text-rose-600">{ageResult.error}</p>
          ) : ageResult ? (
            <div className="p-4 rounded-xl bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-800 space-y-2">
              <p className="text-sm font-black text-blue-950 dark:text-amber-400">
                বয়স: {ageResult.years} বছর, {ageResult.months} মাস, {ageResult.days} দিন
              </p>
              <p className="text-xs text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                <CheckCircle2 size={14} className="text-emerald-600 shrink-0" />
                <span>সম্ভাব্য ভর্তিযোগ্য শ্রেণি: <strong>{ageResult.suggestedClass}</strong></span>
              </p>
            </div>
          ) : (
            <p className="text-xs text-slate-400">ফলাফল দেখতে শিক্ষার্থীর জন্ম তারিখ নির্বাচন করুন।</p>
          )}
        </div>

        {/* Attendance Percentage Calculator */}
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6 shadow-sm space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 flex items-center justify-center">
              <Percent size={20} />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-blue-950 dark:text-white">
                উপস্থিতি (Attendance) ক্যালকুলেটর
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                মোট কার্যদিবস ও উপস্থিতির সংখ্যা দিয়ে শতকরা হার বের করুন
              </p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                মোট ক্লাস দিন
              </label>
              <input
                type="number"
                min="1"
                value={totalDays}
                onChange={(e) => setTotalDays(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-bold text-center"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                উপস্থিত দিন
              </label>
              <input
                type="number"
                min="0"
                value={attendedDays}
                onChange={(e) => setAttendedDays(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-bold text-center"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                লক্ষ্যমাত্রা (%)
              </label>
              <input
                type="number"
                min="1"
                max="100"
                value={targetPercent}
                onChange={(e) => setTargetPercent(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-bold text-center"
              />
            </div>
          </div>

          {attendanceResult && (
            <div
              className={`p-4 rounded-xl border space-y-1.5 ${
                attendanceResult.meets
                  ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800'
                  : 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800'
              }`}
            >
              <p className="text-base font-black text-blue-950 dark:text-white">
                বর্তমান উপস্থিতি: <span className="font-mono">{attendanceResult.currentPct.toFixed(1)}%</span>
              </p>
              <p className="text-xs text-slate-700 dark:text-slate-200">
                {attendanceResult.meets
                  ? `লক্ষ্যমাত্রা (${attendanceResult.target}%) পূরণ হয়েছে। প্রয়োজনে আরও ${attendanceResult.canMissDays} দিন অনুপস্থিত থাকলেও লক্ষ্যমাত্রা বজায় থাকবে।`
                  : attendanceResult.neededDays < 0
                  ? '১০০% উপস্থিতি অর্জন করতে কোনো অনুপস্থিতি থাকা যাবে না।'
                  : `${attendanceResult.target}% উপস্থিতি পূরণ করতে পরবর্তী টানা ${attendanceResult.neededDays}টি ক্লাস দিনে উপস্থিত থাকতে হবে।`}
              </p>
            </div>
          )}
        </div>
      </div>

      {/* All School Modules Shortcut Grid */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6 shadow-sm">
        <h3 className="text-base font-extrabold text-blue-950 dark:text-amber-400 mb-4">
          স্কুলের অন্যান্য সব সেবা (এক জায়গা থেকে দ্রুত প্রবেশ)
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {shortcuts.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setView(item.id);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="p-4 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-blue-400 dark:hover:border-amber-400 bg-slate-50/70 dark:bg-slate-800/50 text-left flex items-center justify-between gap-3 cursor-pointer transition-all group"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${item.color}`}>
                    <Icon size={18} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-extrabold text-blue-950 dark:text-white truncate">{item.label}</p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{item.desc}</p>
                  </div>
                </div>
                <ArrowRight size={15} className="text-slate-400 group-hover:text-blue-900 dark:group-hover:text-amber-400 shrink-0" />
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
