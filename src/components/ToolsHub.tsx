import React, { useEffect, useState } from 'react';
import {
  Calculator,
  FileSignature,
  Headphones,
  Wrench,
  LayoutGrid,
} from 'lucide-react';
import {
  ExamResult,
  ExamRoutineItem,
  Notice,
  RoutineItem,
  SchoolInfo,
} from '../types';
import GpaCalculator from './GpaCalculator';
import LeaveApplicationForm from './LeaveApplicationForm';
import SchoolHelpdesk from './SchoolHelpdesk';
import OtherSchoolTools from './OtherSchoolTools';

export type ToolsTab = 'gpa' | 'leave' | 'helpdesk' | 'extra';

interface ToolsHubProps {
  initialTab?: ToolsTab;
  onTabChange?: (tab: ToolsTab) => void;
  classes: string[];
  schoolInfo: SchoolInfo;
  notices: Notice[];
  classRoutines: RoutineItem[];
  examRoutines: ExamRoutineItem[];
  results: ExamResult[];
  setView: (view: string) => void;
}

const TABS: Array<{
  id: ToolsTab;
  label: string;
  subtitle: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
}> = [
  {
    id: 'gpa',
    label: 'GPA ক্যালকুলেটর',
    subtitle: 'কাস্টম গ্রেডিং স্কেল ও মার্কশিট হিসাব',
    icon: Calculator,
  },
  {
    id: 'leave',
    label: 'ছুটির আবেদন',
    subtitle: 'অনলাইন ছুটির আবেদন ও ট্র্যাকিং রসিদ',
    icon: FileSignature,
  },
  {
    id: 'helpdesk',
    label: 'AI হেল্পডেস্ক',
    subtitle: 'স্কুল সম্পর্কিত যেকোনো প্রশ্নের উত্তর',
    icon: Headphones,
  },
  {
    id: 'extra',
    label: 'দরকারি টুলস',
    subtitle: 'বয়স, উপস্থিতি ও দ্রুত লিংকসমূহ',
    icon: LayoutGrid,
  },
];

export default function ToolsHub({
  initialTab = 'gpa',
  onTabChange,
  classes,
  schoolInfo,
  notices,
  classRoutines,
  examRoutines,
  results,
  setView,
}: ToolsHubProps) {
  const [activeTab, setActiveTab] = useState<ToolsTab>(initialTab);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  const handleSelectTab = (tab: ToolsTab) => {
    setActiveTab(tab);
    onTabChange?.(tab);
  };

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6 animate-fade-in">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-blue-950 via-blue-900 to-indigo-950 text-white rounded-3xl p-6 sm:p-8 shadow-xl border border-blue-800/60 no-print">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-lg bg-amber-400/20 border border-amber-400/40 text-amber-300 text-xs font-extrabold">
              <Wrench size={14} />
              <span>অল-ইন-ওয়ান স্কুল টুলস</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-black text-white font-sans">
              প্রয়োজনীয় সব স্কুল টুল এক জায়গায়
            </h2>
            <p className="text-xs sm:text-sm text-blue-100/90 max-w-2xl leading-relaxed">
              কাস্টম GPA গ্রেডিং ক্যালকুলেটর, অনলাইন ছুটির আবেদন, AI স্কুল হেল্পডেস্ক, বয়স ও উপস্থিতি হিসাবসহ দরকারি সব সুবিধা সহজেই ব্যবহার করুন।
            </p>
          </div>
        </div>

        {/* Unified Tool Tabs */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 mt-6">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleSelectTab(tab.id)}
                className={`p-3.5 rounded-2xl text-left border transition-all cursor-pointer flex items-center gap-3 ${
                  active
                    ? 'bg-amber-400 text-blue-950 border-amber-300 shadow-lg'
                    : 'bg-white/10 hover:bg-white/15 text-white border-white/15'
                }`}
              >
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                    active ? 'bg-blue-950/15 text-blue-950' : 'bg-white/10 text-amber-300'
                  }`}
                >
                  <Icon size={20} />
                </div>
                <div className="min-w-0">
                  <p className="text-xs sm:text-sm font-black truncate">{tab.label}</p>
                  <p className={`text-[10px] sm:text-[11px] truncate ${active ? 'text-blue-950/80' : 'text-blue-200'}`}>
                    {tab.subtitle}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Active Tool Body */}
      <div>
        {activeTab === 'gpa' && <GpaCalculator />}
        {activeTab === 'leave' && <LeaveApplicationForm classes={classes} />}
        {activeTab === 'helpdesk' && (
          <SchoolHelpdesk
            schoolInfo={schoolInfo}
            notices={notices}
            classRoutines={classRoutines}
            examRoutines={examRoutines}
            results={results}
            setView={setView}
            onSwitchTab={handleSelectTab}
          />
        )}
        {activeTab === 'extra' && <OtherSchoolTools setView={setView} />}
      </div>
    </section>
  );
}
