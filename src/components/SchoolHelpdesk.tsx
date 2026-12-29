import React, { useEffect, useRef, useState } from 'react';
import {
  Headphones,
  Send,
  Copy,
  Check,
  Volume2,
  VolumeX,
  Trash2,
  RotateCcw,
  WifiOff,
  PhoneCall,
  ArrowRight,
  Loader2,
  Sparkles,
} from 'lucide-react';
import {
  ChatMessage,
  ExamResult,
  ExamRoutineItem,
  Notice,
  RoutineItem,
  SchoolInfo,
} from '../types';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

interface SchoolHelpdeskProps {
  schoolInfo: SchoolInfo;
  notices: Notice[];
  classRoutines: RoutineItem[];
  examRoutines: ExamRoutineItem[];
  results: ExamResult[];
  setView: (view: string) => void;
  onSwitchTab: (tab: 'gpa' | 'leave' | 'helpdesk' | 'extra') => void;
}

const STORAGE_KEY = 'ask_school_helpdesk_history_v1';

const QUICK_QUESTIONS = [
  'স্কুলে ভর্তির নিয়ম ও আবেদন করার প্রক্রিয়া কী?',
  'স্কুলের ঠিকানা, ফোন ও হোয়াটসঅ্যাপ নম্বর কী?',
  'সর্বশেষ প্রকাশিত নোটিশগুলো সংক্ষেপে বলো।',
  'ক্লাস ও পরীক্ষার রুটিন কীভাবে দেখবো?',
  'অনলাইনে ছুটির আবেদন করার নিয়ম কী?',
  'পরীক্ষার ফলাফল ও মার্কশিট কোথায় দেখা যাবে?',
];

const WELCOME_MSG: ChatMessage = {
  id: 'helpdesk-welcome',
  role: 'assistant',
  text:
    'আসসালামু আলাইকুম / নমস্কার! আমি **আদর্শ স্কুল হেল্পডেস্ক**।\n\n' +
    'ভর্তি, রুটিন, নোটিশ, ফলাফল, ছুটির আবেদন, GPA ক্যালকুলেটর বা স্কুলের যোগাযোগ তথ্য সম্পর্কিত যেকোনো প্রশ্ন করতে পারেন। আমি স্কুলের সর্বশেষ প্রকাশিত তথ্যের ভিত্তিতে আপনাকে সাহায্য করবো।',
  timestamp: new Date().toLocaleTimeString('bn-BD', { hour: '2-digit', minute: '2-digit' }),
};

function renderFormattedLine(line: string, keyPrefix: string) {
  const parts = line.split(/(\*\*[^*]+\*\*)/g);
  return (
    <span key={keyPrefix}>
      {parts.map((part, idx) => {
        if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
          return (
            <strong key={idx} className="font-extrabold">
              {part.slice(2, -2)}
            </strong>
          );
        }
        return <React.Fragment key={idx}>{part}</React.Fragment>;
      })}
    </span>
  );
}

function renderMessageText(text: string) {
  const lines = text.split('\n');
  return (
    <div className="space-y-1.5 leading-relaxed">
      {lines.map((line, i) => {
        const trimmed = line.trim();
        if (!trimmed) return <div key={i} className="h-1" />;
        if (trimmed.startsWith('- ') || trimmed.startsWith('• ') || trimmed.startsWith('* ')) {
          return (
            <div key={i} className="flex items-start gap-2 pl-1">
              <span className="mt-1.5 w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0" />
              <span>{renderFormattedLine(trimmed.slice(2), `li-${i}`)}</span>
            </div>
          );
        }
        return <p key={i}>{renderFormattedLine(trimmed, `p-${i}`)}</p>;
      })}
    </div>
  );
}

export default function SchoolHelpdesk({
  schoolInfo,
  notices,
  classRoutines,
  examRoutines,
  results,
  setView,
  onSwitchTab,
}: SchoolHelpdeskProps) {
  const isOnline = useOnlineStatus();
  const [messages, setMessages] = useState<ChatMessage[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore
    }
    return [WELCOME_MSG];
  });
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [lastQuestion, setLastQuestion] = useState('');
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(messages.slice(-30)));
    } catch {
      // ignore
    }
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const buildSchoolContext = () => ({
    schoolInfo: {
      address: schoolInfo.address,
      contactPhone: schoolInfo.contactPhone,
      whatsappNumber: schoolInfo.whatsappNumber,
      contactEmail: schoolInfo.contactEmail,
      about: schoolInfo.about,
      history: schoolInfo.history,
      mission: schoolInfo.mission,
      vision: schoolInfo.vision,
      facilities: schoolInfo.facilities,
    },
    notices: notices
      .filter((n) => n.published !== false)
      .slice(0, 10)
      .map((n) => ({ title: n.title, content: n.content.slice(0, 300), date: n.date })),
    classRoutines: classRoutines.slice(0, 20).map((r) => ({
      className: r.className,
      day: r.day,
      subject: r.subject,
      time: r.time,
      teacherName: r.teacherName,
    })),
    examRoutines: examRoutines.slice(0, 20).map((r) => ({
      className: r.className,
      date: r.date,
      subject: r.subject,
      time: r.time,
      room: r.room,
    })),
    publishedResultsCount: results.filter((r) => r.published !== false).length,
  });

  const handleSend = async (overrideText?: string) => {
    const q = (overrideText ?? input).trim();
    if (!q || isLoading) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: q,
      timestamp: new Date().toLocaleTimeString('bn-BD', { hour: '2-digit', minute: '2-digit' }),
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setLastQuestion(q);
    setIsLoading(true);

    try {
      const response = await fetch('/api/helpdesk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: messages.filter((m) => !m.isError).slice(-10),
          question: q,
          schoolContext: buildSchoolContext(),
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data?.error || 'উত্তর পাওয়া যায়নি।');
      }
      const replyMsg: ChatMessage = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        text: data.reply || 'দুঃখিত, কোনো উত্তর পাওয়া যায়নি।',
        timestamp: new Date().toLocaleTimeString('bn-BD', { hour: '2-digit', minute: '2-digit' }),
      };
      setMessages((prev) => [...prev, replyMsg]);
    } catch (err: any) {
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'assistant',
          text:
            err?.message ||
            'এই মুহূর্তে স্কুল হেল্পডেস্ক সার্ভারে সংযোগ পাওয়া যাচ্ছে না। অনুগ্রহ করে পরে আবার চেষ্টা করুন।',
          timestamp: new Date().toLocaleTimeString('bn-BD', { hour: '2-digit', minute: '2-digit' }),
          isError: true,
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text.replace(/\*\*/g, ''));
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // ignore
    }
  };

  const handleSpeak = (id: string, text: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (speakingId === id) {
      window.speechSynthesis.cancel();
      setSpeakingId(null);
      return;
    }
    window.speechSynthesis.cancel();
    const clean = text.replace(/\*\*/g, '');
    const utter = new SpeechSynthesisUtterance(clean);
    utter.lang = 'bn-BD';
    utter.onend = () => setSpeakingId(null);
    utter.onerror = () => setSpeakingId(null);
    setSpeakingId(id);
    window.speechSynthesis.speak(utter);
  };

  const handleClear = () => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setSpeakingId(null);
    setMessages([WELCOME_MSG]);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      {/* Main Chat Container */}
      <div className="lg:col-span-2 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex flex-col overflow-hidden h-[580px]">
        {/* Header */}
        <div className="bg-gradient-to-r from-blue-950 to-blue-900 text-white px-5 py-3.5 flex items-center justify-between border-b border-amber-400/50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-400 text-blue-950 flex items-center justify-center shadow-sm">
              <Headphones size={20} />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-extrabold flex items-center gap-1.5">
                <span>AI স্কুল হেল্পডেস্ক</span>
                <Sparkles size={13} className="text-amber-300" />
              </h3>
              <p className="text-[11px] text-blue-200">
                স্কুলের নোটিশ, রুটিন, ভর্তি ও নিয়মাবলি সম্পর্কিত প্রশ্নের তাৎক্ষণিক উত্তর
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClear}
            className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-blue-100 cursor-pointer"
            title="কথোপকথন মুছুন"
          >
            <Trash2 size={16} />
          </button>
        </div>

        {!isOnline && (
          <div className="bg-amber-50 dark:bg-amber-950/60 border-b border-amber-200 dark:border-amber-800 px-4 py-2 text-xs font-bold text-amber-800 dark:text-amber-300 flex items-center gap-2">
            <WifiOff size={14} />
            <span>আপনি অফলাইনে আছেন। নতুন প্রশ্নের উত্তর পেতে ইন্টারনেট সংযোগ প্রয়োজন।</span>
          </div>
        )}

        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-slate-50/70 dark:bg-slate-950/60">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[88%] rounded-2xl px-4 py-3 text-xs sm:text-sm shadow-sm ${
                  msg.role === 'user'
                    ? 'bg-blue-900 text-white rounded-br-sm'
                    : msg.isError
                    ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200 border border-rose-200 dark:border-rose-800 rounded-bl-sm'
                    : 'bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-800 rounded-bl-sm'
                }`}
              >
                {renderMessageText(msg.text)}
                <div className="flex items-center justify-between gap-4 mt-2 pt-1.5 border-t border-black/5 dark:border-white/10 text-[10px] opacity-70">
                  <span>{msg.timestamp}</span>
                  {msg.role === 'assistant' && !msg.isError && (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleSpeak(msg.id, msg.text)}
                        className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                        title="শুনুন"
                      >
                        {speakingId === msg.id ? <VolumeX size={13} /> : <Volume2 size={13} />}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCopy(msg.id, msg.text)}
                        className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                        title="কপি করুন"
                      >
                        {copiedId === msg.id ? <Check size={13} className="text-emerald-600" /> : <Copy size={13} />}
                      </button>
                    </div>
                  )}
                  {msg.isError && lastQuestion && (
                    <button
                      type="button"
                      onClick={() => handleSend(lastQuestion)}
                      className="inline-flex items-center gap-1 font-bold underline cursor-pointer"
                    >
                      <RotateCcw size={11} /> আবার চেষ্টা
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}

          {isLoading && (
            <div className="flex justify-start">
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl rounded-bl-sm px-4 py-3 text-xs text-slate-600 dark:text-slate-300 flex items-center gap-2 shadow-sm">
                <Loader2 size={15} className="animate-spin text-amber-500" />
                <span>স্কুলের তথ্য দেখে উত্তর তৈরি হচ্ছে...</span>
              </div>
            </div>
          )}
          <div ref={endRef} />
        </div>

        {/* Input */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSend();
          }}
          className="p-3 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 flex items-center gap-2"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="স্কুল সম্পর্কিত যেকোনো প্রশ্ন লিখুন..."
            maxLength={1500}
            className="flex-1 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm focus:ring-2 focus:ring-blue-500 outline-none"
          />
          <button
            type="submit"
            disabled={isLoading || !input.trim() || !isOnline}
            className="px-4 py-2.5 rounded-xl bg-blue-900 hover:bg-blue-800 disabled:opacity-40 text-white font-bold text-sm flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            <Send size={16} />
            <span className="hidden sm:inline">পাঠান</span>
          </button>
        </form>
      </div>

      {/* Side Quick Questions & Shortcuts */}
      <div className="space-y-4">
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm space-y-2.5">
          <h4 className="text-sm font-extrabold text-blue-950 dark:text-amber-400">
            সাধারণ প্রশ্নসমূহ
          </h4>
          <div className="flex flex-col gap-2">
            {QUICK_QUESTIONS.map((q) => (
              <button
                key={q}
                type="button"
                disabled={isLoading || !isOnline}
                onClick={() => handleSend(q)}
                className="text-left px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-800 hover:bg-blue-50 dark:hover:bg-blue-950/60 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer transition-colors disabled:opacity-40"
              >
                {q}
              </button>
            ))}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm space-y-2.5">
          <h4 className="text-sm font-extrabold text-blue-950 dark:text-white">
            দ্রুত শর্টকাট
          </h4>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <button
              type="button"
              onClick={() => setView('admission')}
              className="p-2.5 rounded-xl bg-blue-50 dark:bg-blue-950/50 text-blue-900 dark:text-blue-200 font-bold flex items-center justify-between cursor-pointer hover:bg-blue-100"
            >
              <span>ভর্তি ফর্ম</span>
              <ArrowRight size={13} />
            </button>
            <button
              type="button"
              onClick={() => setView('routines')}
              className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-300 font-bold flex items-center justify-between cursor-pointer hover:bg-amber-100"
            >
              <span>রুটিন</span>
              <ArrowRight size={13} />
            </button>
            <button
              type="button"
              onClick={() => setView('results')}
              className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-300 font-bold flex items-center justify-between cursor-pointer hover:bg-emerald-100"
            >
              <span>ফলাফল</span>
              <ArrowRight size={13} />
            </button>
            <button
              type="button"
              onClick={() => onSwitchTab('leave')}
              className="p-2.5 rounded-xl bg-purple-50 dark:bg-purple-950/40 text-purple-900 dark:text-purple-300 font-bold flex items-center justify-between cursor-pointer hover:bg-purple-100"
            >
              <span>ছুটির আবেদন</span>
              <ArrowRight size={13} />
            </button>
          </div>
          {schoolInfo.contactPhone && (
            <a
              href={`tel:${schoolInfo.contactPhone}`}
              className="mt-2 w-full py-2.5 rounded-xl bg-slate-900 dark:bg-amber-500 text-white dark:text-blue-950 text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer"
            >
              <PhoneCall size={14} /> সরাসরি কল করুন: {schoolInfo.contactPhone}
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
