import React, { useState, useEffect, useRef, useCallback } from 'react';
import Header from './components/Header';
import Hero from './components/Hero';
import NoticeBoard from './components/NoticeBoard';
import AdmissionForm from './components/AdmissionForm';
import Routines from './components/Routines';
import AboutSchool from './components/AboutSchool';
import AdminPanel from './components/AdminPanel';
import Footer from './components/Footer';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PWAInstallButton } from './components/PWAInstallButton';
import { useDynamicAppIcon } from './hooks/useDynamicAppIcon';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import StudyChatbot from './components/StudyChatbot';
import StudyFloatingWidget from './components/StudyFloatingWidget';
import Results from './components/Results';
import LoadingScreen from './components/LoadingScreen';
import ToolsHub, { ToolsTab } from './components/ToolsHub';

import { 
  Notice, 
  RoutineItem, 
  ExamRoutineItem, 
  AdmissionApplication, 
  BannerSlide, 
  SchoolInfo,
  ExamResult,
  LeaveApplication
} from './types';

import { DEFAULT_SCHOOL_INFO } from './lib/initialData';

import { onAuthStateChanged, User } from 'firebase/auth';
import { auth, checkIsAdminUser } from './lib/firebase';
import { 
  getInitialCachedState,
  subscribeNotices, 
  subscribeClassRoutines, 
  subscribeExamRoutines, 
  subscribeApplications, 
  subscribeLeaveApplications,
  subscribeBanners, 
  subscribeSchoolInfo, 
  subscribeResults,
  createApplicationInDb 
} from './lib/firestoreDb';

import { 
  GraduationCap, 
  CalendarDays, 
  Clock, 
  School, 
  PhoneCall, 
  FileText, 
  MapPin, 
  MessageSquare,
  Bot,
  Sparkles,
  Award,
  Calculator,
  FileSignature,
  Headphones,
  Wrench
} from 'lucide-react';

const CLASSES = ['Play', 'Nursery', 'Class 1', 'Class 2', 'Class 3', 'Class 4', 'Class 5', 'Class 6', 'Class 7', 'Class 8', 'Class 9', 'Class 10'];
const VALID_VIEWS = new Set([
  'home',
  'notice-board',
  'admission',
  'routines',
  'results',
  'tools',
  'study-help',
  'school-info',
  'contact',
  'admin',
]);
const VALID_TOOLS_TABS = new Set<ToolsTab>(['gpa', 'leave', 'helpdesk', 'extra']);

function parseRouteFromHash(): { view: string; toolsTab: ToolsTab } {
  if (typeof window === 'undefined') return { view: 'home', toolsTab: 'gpa' };
  const raw = window.location.hash.replace(/^#\/?/, '').trim();
  if (!raw) return { view: 'home', toolsTab: 'gpa' };
  const [viewPart, tabPart] = raw.split('/');
  const view = VALID_VIEWS.has(viewPart) ? viewPart : 'home';
  const toolsTab: ToolsTab =
    tabPart && VALID_TOOLS_TABS.has(tabPart as ToolsTab) ? (tabPart as ToolsTab) : 'gpa';
  return { view, toolsTab };
}

function buildHash(view: string, toolsTab: ToolsTab): string {
  if (view === 'tools') return `#tools/${toolsTab}`;
  return `#${view}`;
}

export default function App() {
  const [initialRoute] = useState(() => parseRouteFromHash());
  const [currentView, setViewState] = useState<string>(initialRoute.view);
  const [exitToastVisible, setExitToastVisible] = useState<boolean>(false);
  const exitToastTimerRef = useRef<number | undefined>(undefined);
  const currentViewRef = useRef<string>(initialRoute.view);
  const toolsTabRef = useRef<ToolsTab>(initialRoute.toolsTab);
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState<boolean>(false);
  const [isAdminLoggedIn, setIsAdminLoggedIn] = useState<boolean>(false);

  // --- THEME STATE (LIGHT / DARK MODE) ---
  const [isDarkMode, setIsDarkMode] = useState<boolean>(() => {
    const saved = localStorage.getItem('theme');
    if (saved) return saved === 'dark';
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  });

  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('theme', 'light');
    }
  }, [isDarkMode]);

  const toggleDarkMode = () => setIsDarkMode(prev => !prev);

  const isOnline = useOnlineStatus();
  const [isAppLoading, setIsAppLoading] = useState<boolean>(true);
  const hasLoadedOnceRef = useRef<boolean>(false);
  const mountTimeRef = useRef<number>(Date.now());

  // --- FIRESTORE REALTIME STATE (HYDRATED FROM LOCAL CACHE, NO DEMO DATA) ---
  const [initialCache] = useState(() => getInitialCachedState());
  const [notices, setNotices] = useState<Notice[]>(initialCache.notices);
  const [classRoutines, setClassRoutines] = useState<RoutineItem[]>(initialCache.classRoutines);
  const [examRoutines, setExamRoutines] = useState<ExamRoutineItem[]>(initialCache.examRoutines);
  const [applications, setApplications] = useState<AdmissionApplication[]>([]);
  const [banners, setBanners] = useState<BannerSlide[]>(initialCache.banners);
  const [schoolInfo, setSchoolInfo] = useState<SchoolInfo>(() => {
    if (initialCache.schoolInfo) {
      return {
        ...initialCache.schoolInfo,
        logoUrl: initialCache.schoolInfo.logoUrl === '/icon.svg' ? '' : (initialCache.schoolInfo.logoUrl || '')
      };
    }
    return { ...DEFAULT_SCHOOL_INFO, logoUrl: '' };
  });
  const [results, setResults] = useState<ExamResult[]>(initialCache.results);
  const [leaveApplications, setLeaveApplications] = useState<LeaveApplication[]>([]);
  const [toolsTab, setToolsTabState] = useState<ToolsTab>(initialRoute.toolsTab);

  // Keep refs synchronized for popstate and history-aware callbacks
  useEffect(() => {
    currentViewRef.current = currentView;
  }, [currentView]);

  useEffect(() => {
    toolsTabRef.current = toolsTab;
  }, [toolsTab]);

  // Browser & mobile Back button support (History API + URL hash sync)
  const navigateTo = useCallback((nextView: string, nextTab?: ToolsTab) => {
    const safeView = VALID_VIEWS.has(nextView) ? nextView : 'home';
    const safeTab =
      safeView === 'tools' ? (nextTab || toolsTabRef.current || 'gpa') : toolsTabRef.current;

    if (exitToastTimerRef.current !== undefined) {
      window.clearTimeout(exitToastTimerRef.current);
      exitToastTimerRef.current = undefined;
    }
    setExitToastVisible(false);

    const viewChanged = safeView !== currentViewRef.current;
    const tabChanged = safeView === 'tools' && safeTab !== toolsTabRef.current;

    setViewState(safeView);
    currentViewRef.current = safeView;
    if (safeView === 'tools') {
      setToolsTabState(safeTab);
      toolsTabRef.current = safeTab;
    }

    if (typeof window !== 'undefined' && (viewChanged || tabChanged)) {
      window.history.pushState(
        { view: safeView, toolsTab: safeTab },
        '',
        buildHash(safeView, safeTab)
      );
    }
  }, []);

  const setView = useCallback(
    (nextView: string) => {
      navigateTo(nextView);
    },
    [navigateTo]
  );

  const handleToolsTabChange = useCallback(
    (tab: ToolsTab) => {
      navigateTo('tools', tab);
    },
    [navigateTo]
  );

  const historySeededRef = useRef<boolean>(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    if (!historySeededRef.current) {
      historySeededRef.current = true;
      // Seed a root guard entry so accidental Back from home stays on the site once with a toast
      window.history.replaceState({ view: 'home', toolsTab: 'gpa', rootGuard: true }, '', '#home');
      if (initialRoute.view === 'home') {
        window.history.pushState({ view: 'home', toolsTab: initialRoute.toolsTab }, '', '#home');
      } else {
        window.history.pushState(
          { view: initialRoute.view, toolsTab: initialRoute.toolsTab },
          '',
          buildHash(initialRoute.view, initialRoute.toolsTab)
        );
      }
    }

    const handlePopState = (event: PopStateEvent) => {
      const state = event.state as { view?: string; toolsTab?: ToolsTab; rootGuard?: boolean } | null;

      if (state?.rootGuard) {
        setViewState('home');
        currentViewRef.current = 'home';
        setExitToastVisible(true);
        if (exitToastTimerRef.current !== undefined) {
          window.clearTimeout(exitToastTimerRef.current);
        }
        exitToastTimerRef.current = window.setTimeout(() => {
          setExitToastVisible(false);
        }, 2500);
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }

      if (exitToastTimerRef.current !== undefined) {
        window.clearTimeout(exitToastTimerRef.current);
        exitToastTimerRef.current = undefined;
      }
      setExitToastVisible(false);

      const fallback = parseRouteFromHash();
      const targetView = state?.view && VALID_VIEWS.has(state.view) ? state.view : fallback.view;
      const targetTab =
        state?.toolsTab && VALID_TOOLS_TABS.has(state.toolsTab)
          ? state.toolsTab
          : fallback.toolsTab;

      setViewState(targetView);
      currentViewRef.current = targetView;
      setToolsTabState(targetTab);
      toolsTabRef.current = targetTab;
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
      if (exitToastTimerRef.current !== undefined) {
        window.clearTimeout(exitToastTimerRef.current);
      }
    };
  }, [initialRoute]);

  // Dynamically synchronize app icon and PWA install manifest with whichever logo the admin provides
  useDynamicAppIcon(schoolInfo.logoUrl);

  // Track Firebase Auth readiness & admin verification
  useEffect(() => {
    const unsubAuth = onAuthStateChanged(auth, async (user) => {
      setAuthUser(user);
      if (user) {
        const isAdmin = await checkIsAdminUser(user);
        setIsAdminLoggedIn(isAdmin);
      } else {
        setIsAdminLoggedIn(false);
      }
      setAuthReady(true);
    });
    return () => unsubAuth();
  }, []);

  // Safety timeout so offline/slow connections never remain stuck on the loading overlay
  useEffect(() => {
    const safetyMs = typeof navigator !== 'undefined' && !navigator.onLine ? 1200 : 4000;
    const timer = window.setTimeout(() => {
      if (!hasLoadedOnceRef.current) {
        hasLoadedOnceRef.current = true;
        setIsAppLoading(false);
      }
    }, safetyMs);
    return () => window.clearTimeout(timer);
  }, []);

  // Subscribe to public Firestore collections for real-time live sync
  useEffect(() => {
    if (!authReady) return;

    const totalSources = 6;
    let settledCount = 0;
    let minDelayTimer: number | undefined;
    let isDisposed = false;

    const finishInitialLoad = () => {
      if (isDisposed || hasLoadedOnceRef.current) return;
      const elapsed = Date.now() - mountTimeRef.current;
      const remaining = Math.max(0, 450 - elapsed);
      minDelayTimer = window.setTimeout(() => {
        if (!isDisposed) {
          hasLoadedOnceRef.current = true;
          setIsAppLoading(false);
        }
      }, remaining);
    };

    const markSettled = () => {
      if (hasLoadedOnceRef.current) return;
      settledCount += 1;
      if (settledCount >= totalSources) {
        finishInitialLoad();
      }
    };

    const handleSchoolInfoUpdate = (info: SchoolInfo) => {
      setSchoolInfo(
        info.logoUrl === '/icon.svg' ? { ...info, logoUrl: '' } : info
      );
    };

    const unsubNotices = subscribeNotices(setNotices, isAdminLoggedIn, markSettled);
    const unsubClassRoutines = subscribeClassRoutines(setClassRoutines, markSettled);
    const unsubExamRoutines = subscribeExamRoutines(setExamRoutines, markSettled);
    const unsubBanners = subscribeBanners(setBanners, markSettled);
    const unsubSchoolInfo = subscribeSchoolInfo(handleSchoolInfoUpdate, DEFAULT_SCHOOL_INFO, markSettled);
    const unsubResults = subscribeResults(setResults, isAdminLoggedIn, markSettled);

    const subSafetyTimer = window.setTimeout(
      finishInitialLoad,
      typeof navigator !== 'undefined' && !navigator.onLine ? 1200 : 3500
    );

    return () => {
      isDisposed = true;
      if (minDelayTimer !== undefined) window.clearTimeout(minDelayTimer);
      window.clearTimeout(subSafetyTimer);
      unsubNotices();
      unsubClassRoutines();
      unsubExamRoutines();
      unsubBanners();
      unsubSchoolInfo();
      unsubResults();
    };
  }, [authReady, isAdminLoggedIn]);

  // Gate PII-sensitive admissions & leave applications listeners strictly on verified admin auth
  useEffect(() => {
    if (!authReady || !isAdminLoggedIn) {
      setApplications([]);
      setLeaveApplications([]);
      return;
    }
    const unsubApps = subscribeApplications(setApplications);
    const unsubLeaves = subscribeLeaveApplications(setLeaveApplications);
    return () => {
      unsubApps();
      unsubLeaves();
    };
  }, [authReady, isAdminLoggedIn]);


  // --- HANDLERS ---
  const handleAdmissionSubmit = (appForm: Omit<AdmissionApplication, 'id' | 'submittedAt' | 'status'>) => {
    const newApplication: AdmissionApplication = {
      ...appForm,
      id: 'ASK-' + Math.floor(100000 + Math.random() * 900000),
      submittedAt: new Date().toLocaleString('bn-BD', { hour12: true }),
      status: 'pending'
    };
    if (isAdminLoggedIn) {
      setApplications(prev => [newApplication, ...prev]);
    }
    createApplicationInDb(newApplication).catch(err => {
      console.error('Failed to submit admission application:', err);
    });
  };

  const navigateToAdmin = () => {
    setView('admin');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openTool = (tab: ToolsTab) => {
    navigateTo('tools', tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // WhatsApp Link generator
  const cleanNumber = schoolInfo.whatsappNumber.replace(/[^0-9]/g, '');
  const whatsappUrl = `https://wa.me/${cleanNumber}`;

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-gray-800 dark:text-slate-100 font-sans selection:bg-blue-900 selection:text-white transition-colors duration-300">
      <LoadingScreen visible={isAppLoading} isOnline={isOnline} />
      
      {/* Header */}
      <Header 
        currentView={currentView} 
        setView={setView} 
        onAdminClick={navigateToAdmin} 
        isAdminLoggedIn={isAdminLoggedIn} 
        logoUrl={schoolInfo.logoUrl}
        notices={notices}
        classRoutines={classRoutines}
        examRoutines={examRoutines}
        schoolInfo={schoolInfo}
        isDarkMode={isDarkMode}
        toggleDarkMode={toggleDarkMode}
      />

      {/* Main Content View Switcher */}
      <main className="flex-grow">
        {currentView === 'home' && (
          <div className="space-y-4">
            
            {/* Hero Slider */}
            <Hero banners={banners} setView={setView} />

            {/* Android & Desktop App Install Banner */}
            <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2 no-print">
              <PWAInstallButton variant="full" />
            </section>

            {/* News Feed / Notice Board Widget - HIGHEST PRIORITY ON HOMEPAGE */}
            <NoticeBoard notices={notices} isHomepage={true} setView={setView} />

            {/* Feature Cards Grid (Main Features) */}
            <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 no-print">
              <div className="text-center mb-10">
                <h3 className="text-2xl sm:text-3xl font-black text-blue-950 dark:text-amber-400 font-sans">
                  আদর্শ শিক্ষালয়ের মূল সেবা ও সুযোগসমূহ
                </h3>
                <p className="text-gray-500 dark:text-slate-400 text-sm mt-1">
                  কোমলমতি শিশুদের আনন্দময় শিক্ষার জন্য দ্রুত অ্যাক্সেস কার্ডসমূহ
                </p>
                <div className="w-16 h-1 bg-amber-500 mx-auto mt-3 rounded-full"></div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-5">
                
                {/* Feature 1: Admission */}
                <div 
                  onClick={() => setView('admission')}
                  className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm hover:shadow-md hover:border-blue-300 dark:hover:border-blue-700 transition-all cursor-pointer text-center space-y-3 group"
                >
                  <div className="mx-auto w-12 h-12 bg-blue-100 dark:bg-blue-950 text-blue-900 dark:text-blue-300 rounded-2xl flex items-center justify-center group-hover:bg-blue-900 group-hover:text-white transition-colors duration-300">
                    <GraduationCap size={24} />
                  </div>
                  <div>
                    <h4 className="text-base font-bold text-blue-950 dark:text-white">ভর্তির আবেদন</h4>
                    <p className="text-xs text-gray-500 dark:text-slate-400 mt-1 leading-relaxed">
                      অনলাইন ভর্তি ফর্ম পূরণ এবং রসিদ সংগ্রহ করুন।
                    </p>
                  </div>
                  <span className="inline-block text-xs font-bold text-blue-900 dark:text-amber-400 group-hover:underline">ফরম পূরণ করুন →</span>
                </div>

                {/* Feature 2: Class Routine */}
                <div 
                  onClick={() => setView('routines')}
                  className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm hover:shadow-md hover:border-blue-300 dark:hover:border-blue-700 transition-all cursor-pointer text-center space-y-3 group"
                >
                  <div className="mx-auto w-12 h-12 bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 rounded-2xl flex items-center justify-center group-hover:bg-amber-500 group-hover:text-blue-950 transition-colors duration-300">
                    <Clock size={24} />
                  </div>
                  <div>
                    <h4 className="text-base font-bold text-blue-950 dark:text-white">ক্লাস রুটিন</h4>
                    <p className="text-xs text-gray-500 dark:text-slate-400 mt-1 leading-relaxed">
                      দৈনিক ক্লাস রুটিন দেখুন বা ডকুমেন্ট দেখুন।
                    </p>
                  </div>
                  <span className="inline-block text-xs font-bold text-blue-900 dark:text-amber-400 group-hover:underline">সময়সূচী দেখুন →</span>
                </div>

                {/* Feature 3: Exam Routine */}
                <div 
                  onClick={() => setView('routines')}
                  className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm hover:shadow-md hover:border-blue-300 dark:hover:border-blue-700 transition-all cursor-pointer text-center space-y-3 group"
                >
                  <div className="mx-auto w-12 h-12 bg-green-100 dark:bg-green-950/60 text-green-700 dark:text-green-400 rounded-2xl flex items-center justify-center group-hover:bg-green-600 group-hover:text-white transition-colors duration-300">
                    <CalendarDays size={24} />
                  </div>
                  <div>
                    <h4 className="text-base font-bold text-blue-950 dark:text-white">পরীক্ষার রুটিন</h4>
                    <p className="text-xs text-gray-500 dark:text-slate-400 mt-1 leading-relaxed">
                      পরীক্ষার বিস্তারিত সময়সূচী ও কক্ষ নম্বর দেখুন।
                    </p>
                  </div>
                  <span className="inline-block text-xs font-bold text-blue-900 dark:text-amber-400 group-hover:underline">পরীক্ষা সূচী দেখুন →</span>
                </div>

                {/* Feature 4: Study AI Tutor (Requested for study help) */}
                <div 
                  onClick={() => setView('study-help')}
                  className="bg-gradient-to-b from-indigo-50/90 to-white dark:from-indigo-950/40 dark:to-slate-900 p-5 rounded-2xl border-2 border-indigo-200 dark:border-indigo-800/80 shadow-sm hover:shadow-md hover:border-amber-400 dark:hover:border-amber-400 transition-all cursor-pointer text-center space-y-3 group relative"
                >
                  <div className="absolute top-2 right-2 bg-amber-400 text-blue-950 text-[10px] font-extrabold px-2 py-0.5 rounded-full flex items-center gap-0.5 shadow-xs">
                    <Sparkles size={10} />
                    <span>AI Tutor</span>
                  </div>
                  <div className="mx-auto w-12 h-12 bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-amber-400 rounded-2xl flex items-center justify-center group-hover:bg-indigo-900 group-hover:text-amber-300 transition-colors duration-300">
                    <Bot size={24} />
                  </div>
                  <div>
                    <h4 className="text-base font-bold text-blue-950 dark:text-white">পড়াশোনায় সহায়তা</h4>
                    <p className="text-xs text-gray-500 dark:text-slate-400 mt-1 leading-relaxed">
                      গণিত, ইংরেজি ও বাড়ির কাজে সার্বক্ষণিক শিক্ষাসহায়িকা।
                    </p>
                  </div>
                  <span className="inline-block text-xs font-bold text-indigo-700 dark:text-amber-400 group-hover:underline">টিউটর শুরু করুন →</span>
                </div>

                {/* Feature 5: School Info */}
                <div 
                  onClick={() => setView('school-info')}
                  className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm hover:shadow-md hover:border-blue-300 dark:hover:border-blue-700 transition-all cursor-pointer text-center space-y-3 group"
                >
                  <div className="mx-auto w-12 h-12 bg-purple-100 dark:bg-purple-950/60 text-purple-700 dark:text-purple-400 rounded-2xl flex items-center justify-center group-hover:bg-purple-700 group-hover:text-white transition-colors duration-300">
                    <School size={24} />
                  </div>
                  <div>
                    <h4 className="text-base font-bold text-blue-950 dark:text-white">স্কুল পরিচিতি</h4>
                    <p className="text-xs text-gray-500 dark:text-slate-400 mt-1 leading-relaxed">
                      স্কুলের গৌরবময় ইতিহাস ও উন্নত সুযোগ-সুবিধা জানুন।
                    </p>
                  </div>
                  <span className="inline-block text-xs font-bold text-blue-900 dark:text-amber-400 group-hover:underline">পরিচিতি দেখুন →</span>
                </div>

                {/* Feature 6: Results */}
                <div 
                  onClick={() => setView('results')}
                  className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-100 dark:border-slate-800 shadow-sm hover:shadow-md hover:border-amber-400 dark:hover:border-amber-400 transition-all cursor-pointer text-center space-y-3 group"
                >
                  <div className="mx-auto w-12 h-12 bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 rounded-2xl flex items-center justify-center group-hover:bg-amber-500 group-hover:text-blue-950 transition-colors duration-300">
                    <Award size={24} />
                  </div>
                  <div>
                    <h4 className="text-base font-bold text-blue-950 dark:text-white">পরীক্ষার ফলাফল</h4>
                    <p className="text-xs text-gray-500 dark:text-slate-400 mt-1 leading-relaxed">
                      রোল বা নাম দিয়ে ফলাফল ও মার্কশিট দেখুন।
                    </p>
                  </div>
                  <span className="inline-block text-xs font-bold text-blue-900 dark:text-amber-400 group-hover:underline">ফলাফল দেখুন →</span>
                </div>

              </div>
            </section>

            {/* All-in-One School Tools Hub Promo Section */}
            <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-12 no-print">
              <div className="bg-gradient-to-br from-slate-900 via-blue-950 to-indigo-950 rounded-3xl p-6 sm:p-8 text-white shadow-xl border border-blue-800/60">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
                  <div>
                    <div className="inline-flex items-center gap-1.5 text-amber-400 text-xs font-extrabold mb-1.5">
                      <Wrench size={14} />
                      <span>এক জায়গায় সব প্রয়োজনীয় টুল</span>
                    </div>
                    <h3 className="text-xl sm:text-2xl font-black text-white font-sans">
                      আদর্শ স্কুল টুলস হাব
                    </h3>
                    <p className="text-xs sm:text-sm text-blue-200 mt-1">
                      কাস্টম GPA ক্যালকুলেটর, অনলাইন ছুটির আবেদন, AI স্কুল হেল্পডেস্ক ও দরকারি হিসাব — সব এক টুলে।
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => openTool('gpa')}
                    className="px-5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-blue-950 font-black text-xs sm:text-sm cursor-pointer shrink-0 transition-colors"
                  >
                    সব টুলস খুলুন →
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                  <button
                    type="button"
                    onClick={() => openTool('gpa')}
                    className="p-4 rounded-2xl bg-white/10 hover:bg-white/15 border border-white/10 text-left space-y-2 cursor-pointer transition-all"
                  >
                    <Calculator size={22} className="text-amber-400" />
                    <h4 className="text-sm font-extrabold text-white">GPA ক্যালকুলেটর</h4>
                    <p className="text-[11px] text-blue-200">কাস্টম গ্রেডিং স্কেল, ঐচ্ছিক বিষয় ও প্রিন্ট সুবিধা।</p>
                  </button>

                  <button
                    type="button"
                    onClick={() => openTool('leave')}
                    className="p-4 rounded-2xl bg-white/10 hover:bg-white/15 border border-white/10 text-left space-y-2 cursor-pointer transition-all"
                  >
                    <FileSignature size={22} className="text-emerald-300" />
                    <h4 className="text-sm font-extrabold text-white">ছুটির আবেদন</h4>
                    <p className="text-[11px] text-blue-200">অনলাইনে ছুটির আবেদন ও তাৎক্ষণিক ট্র্যাকিং রসিদ।</p>
                  </button>

                  <button
                    type="button"
                    onClick={() => openTool('helpdesk')}
                    className="p-4 rounded-2xl bg-white/10 hover:bg-white/15 border border-white/10 text-left space-y-2 cursor-pointer transition-all"
                  >
                    <Headphones size={22} className="text-sky-300" />
                    <h4 className="text-sm font-extrabold text-white">AI স্কুল হেল্পডেস্ক</h4>
                    <p className="text-[11px] text-blue-200">ভর্তি, রুটিন, নোটিশ ও নিয়মাবলি নিয়ে প্রশ্নের উত্তর।</p>
                  </button>

                  <button
                    type="button"
                    onClick={() => openTool('extra')}
                    className="p-4 rounded-2xl bg-white/10 hover:bg-white/15 border border-white/10 text-left space-y-2 cursor-pointer transition-all"
                  >
                    <Wrench size={22} className="text-purple-300" />
                    <h4 className="text-sm font-extrabold text-white">বয়স ও উপস্থিতি</h4>
                    <p className="text-[11px] text-blue-200">ভর্তিযোগ্য শ্রেণি, উপস্থিতির হার ও দ্রুত শর্টকাট।</p>
                  </button>
                </div>
              </div>
            </section>

            {/* Quick Informational / Principal Welcome section */}
            <section className="bg-blue-900 text-white py-14 no-print relative overflow-hidden">
              <div className="absolute top-0 right-0 w-64 h-64 bg-amber-500/10 rounded-full blur-2xl transform translate-x-12 -translate-y-12"></div>
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-center">
                  <div className="lg:col-span-2 space-y-4">
                    <h3 className="text-2xl sm:text-3xl font-black font-sans text-amber-400">কোমলমতি শিশুদের মেধা বিকাশে আমরা অঙ্গীকারাবদ্ধ</h3>
                    <p className="text-blue-100 text-sm sm:text-base leading-relaxed">
                      ২০১১ সালে প্রতিষ্ঠার পর থেকেই আদর্শ শিশু কানন স্কুল কাশিম বাজার এবং সুন্দরগঞ্জ এলাকার কোমলমতি শিশুদের সঠিক নৈতিক শিক্ষা, শৃঙ্খলা ও উন্নত মানবিক গুণাবলী সম্পন্ন ভবিষ্যৎ নাগরিক হিসেবে গড়ে তুলছে। আমাদের দক্ষ শিক্ষক মণ্ডলীর পরম যত্ন ও আধুনিক ক্লাসরুম পাঠদান শিশুদের পড়ার ভয় দূর করে শিক্ষাকে আনন্দদায়ক করে তোলে।
                    </p>
                    <button 
                      onClick={() => setView('school-info')}
                      className="px-5 py-2.5 bg-amber-500 hover:bg-amber-400 text-blue-950 font-bold text-sm rounded-lg cursor-pointer transition-all"
                    >
                      আমাদের সুযোগ-সুবিধাসমূহ জানুন
                    </button>
                  </div>

                  {/* Director / Asst. Director Brief Details */}
                  <div className="bg-blue-950/50 p-6 rounded-2xl border border-blue-800/60 text-center space-y-3">
                    <h4 className="text-base font-black text-amber-400">জরুরী নোটিশ ও সহায়তার জন্য</h4>
                    <p className="text-xs text-blue-200">যেকোন প্রাতিষ্ঠানিক অভিযোগ বা পরামর্শ সরাসরি সহঃ পরিচালক বরাবর প্রদান করতে পারেন।</p>
                    <div className="text-xs text-slate-300">
                      <p className="font-bold text-white text-sm">মোঃ আনোয়ার হোসাইন</p>
                      <p>সহঃ পরিচালক, আদর্শ শিশু কানন স্কুল</p>
                    </div>
                    <a 
                      href={`tel:${schoolInfo.contactPhone}`}
                      className="inline-flex items-center space-x-1 px-4 py-2 bg-blue-800 hover:bg-blue-700 text-white text-xs font-bold rounded-lg transition-colors cursor-pointer"
                    >
                      <PhoneCall size={12} />
                      <span>কল করুন: ০১৯২৪-৫৩৫৫৮৯</span>
                    </a>
                  </div>
                </div>
              </div>
            </section>

            {/* High Priority WhatsApp complaints section (conforming precisely to prompt) */}
            <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 no-print">
              <div className="bg-gradient-to-r from-emerald-600 to-green-600 rounded-3xl p-6 sm:p-10 text-white flex flex-col md:flex-row justify-between items-center gap-6 shadow-xl relative overflow-hidden">
                <div className="absolute -left-10 -bottom-10 w-40 h-40 bg-white/5 rounded-full blur-xl"></div>
                <div className="space-y-2 text-center md:text-left">
                  <h4 className="text-xl sm:text-3xl font-black font-sans leading-tight">
                    যেকোন অভিযোগ ও বিস্তারিত তথ্যের জন্য যোগাযোগ করুন
                  </h4>
                  <p className="text-green-100 text-xs sm:text-sm">
                    আমাদের সম্মানিত পরিচালক অথবা সহঃ পরিচালক মহোদয়ের হোয়াটসঅ্যাপ নাম্বারে সরাসরি বার্তা পাঠান।
                  </p>
                </div>
                
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-6 py-3.5 bg-white hover:bg-slate-50 text-green-700 font-extrabold text-sm sm:text-base rounded-full shadow-lg flex items-center space-x-2 shrink-0 hover:-translate-y-0.5 transition-all duration-300 cursor-pointer"
                >
                  <MessageSquare size={18} fill="#10b981" />
                  <span>সরাসরি হোয়াটসঅ্যাপ করুন ({schoolInfo.whatsappNumber})</span>
                </a>
              </div>
            </section>

          </div>
        )}

        {/* Notice Board View */}
        {currentView === 'notice-board' && (
          <NoticeBoard notices={notices} isHomepage={false} />
        )}

        {/* Admission Application View */}
        {currentView === 'admission' && (
          <AdmissionForm onSubmit={handleAdmissionSubmit} classes={CLASSES} />
        )}

        {/* Routines View */}
        {currentView === 'routines' && (
          <Routines 
            classRoutines={classRoutines} 
            examRoutines={examRoutines} 
            classes={CLASSES} 
          />
        )}

        {/* Exam Results View */}
        {currentView === 'results' && (
          <Results
            results={results}
            classes={CLASSES}
            schoolInfo={schoolInfo}
          />
        )}

        {/* Unified School Tools Hub View */}
        {currentView === 'tools' && (
          <ToolsHub
            initialTab={toolsTab}
            onTabChange={handleToolsTabChange}
            classes={CLASSES}
            schoolInfo={schoolInfo}
            notices={notices}
            classRoutines={classRoutines}
            examRoutines={examRoutines}
            results={results}
            setView={setView}
          />
        )}

        {/* Study Help / AI Tutor View */}
        {currentView === 'study-help' && (
          <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 animate-fade-in">
            <div className="text-center mb-8">
              <div className="inline-flex items-center space-x-2 bg-indigo-100 dark:bg-indigo-950/70 text-indigo-900 dark:text-amber-300 px-4 py-1.5 rounded-full text-xs font-bold mb-3 border border-indigo-200 dark:border-indigo-800">
                <Sparkles size={14} className="text-amber-500 animate-spin-slow" />
                <span>Gemini 3.8 Flash দ্বারা পরিচালিত ২৪/৭ আদর্শ শিক্ষাসহায়িকা</span>
              </div>
              <h2 className="text-2xl sm:text-4xl font-black text-blue-950 dark:text-amber-400 font-sans">
                আদর্শ শিক্ষাসহায়িকা (AI Study Tutor)
              </h2>
              <p className="text-gray-600 dark:text-slate-400 text-xs sm:text-sm max-w-2xl mx-auto mt-2 leading-relaxed">
                কোমলমতি শিক্ষার্থীদের পড়ালেখা, প্রাথমিক গণিত সমাধান, ইংরেজি গ্রামার, বানান, বাংলা ব্যাকরণ ও বাড়ির কাজে সার্বক্ষণিক আনন্দদায়ক সহায়তার জন্য নিচে প্রশ্ন লিখুন।
              </p>
            </div>
            <StudyChatbot isFullPage={true} />
          </section>
        )}

        {/* School Info View */}
        {currentView === 'school-info' && (
          <AboutSchool info={schoolInfo} classes={CLASSES} />
        )}

        {/* Contact View */}
        {currentView === 'contact' && (
          <AboutSchool info={schoolInfo} classes={CLASSES} />
        )}

        {/* Admin Dashboard View */}
        {currentView === 'admin' && (
          <AdminPanel
            notices={notices} setNotices={setNotices}
            classRoutines={classRoutines} setClassRoutines={setClassRoutines}
            examRoutines={examRoutines} setExamRoutines={setExamRoutines}
            applications={applications} setApplications={setApplications}
            banners={banners} setBanners={setBanners}
            schoolInfo={schoolInfo} setSchoolInfo={setSchoolInfo}
            results={results} setResults={setResults}
            leaveApplications={leaveApplications} setLeaveApplications={setLeaveApplications}
            classes={CLASSES}
            isLoggedIn={isAdminLoggedIn}
            setIsLoggedIn={setIsAdminLoggedIn}
            authUser={authUser}
            authReady={authReady}
          />
        )}
      </main>

      {/* Footer */}
      <Footer info={schoolInfo} />

      {/* Floating Study Assistant Widget */}
      <StudyFloatingWidget 
        onOpenFullPage={() => {
          setView('study-help');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }} 
      />

      {/* Offline Connectivity Status Toast */}
      <OfflineIndicator />

      {/* Gentle Back-Button Guard Toast at Home Root */}
      {exitToastVisible && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[100] px-5 py-2.5 rounded-xl bg-slate-900/95 text-white text-xs sm:text-sm font-bold shadow-2xl border border-amber-400/50 whitespace-nowrap no-print"
        >
          বের হতে আবার ব্যাক বাটন চাপুন
        </div>
      )}

    </div>
  );
}
