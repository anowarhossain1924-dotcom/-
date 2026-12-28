import React, { useState, useEffect } from 'react';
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
import StudyChatbot from './components/StudyChatbot';
import StudyFloatingWidget from './components/StudyFloatingWidget';
import Results from './components/Results';

import { 
  Notice, 
  RoutineItem, 
  ExamRoutineItem, 
  AdmissionApplication, 
  BannerSlide, 
  SchoolInfo,
  ExamResult
} from './types';

import { 
  DEFAULT_NOTICES, 
  DEFAULT_CLASS_ROUTINES, 
  DEFAULT_EXAM_ROUTINES, 
  DEFAULT_APPLICATIONS, 
  DEFAULT_BANNERS, 
  DEFAULT_SCHOOL_INFO 
} from './lib/initialData';

import { onAuthStateChanged, User } from 'firebase/auth';
import { auth, checkIsAdminUser } from './lib/firebase';
import { 
  subscribeNotices, 
  subscribeClassRoutines, 
  subscribeExamRoutines, 
  subscribeApplications, 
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
  Award
} from 'lucide-react';

const CLASSES = ['Play', 'Nursery', 'Class 1', 'Class 2', 'Class 3', 'Class 4', 'Class 5', 'Class 6', 'Class 7', 'Class 8', 'Class 9', 'Class 10'];

export default function App() {
  const [currentView, setView] = useState<string>('home');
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

  // --- FIRESTORE REALTIME STATE ---
  const [notices, setNotices] = useState<Notice[]>(DEFAULT_NOTICES);
  const [classRoutines, setClassRoutines] = useState<RoutineItem[]>(DEFAULT_CLASS_ROUTINES);
  const [examRoutines, setExamRoutines] = useState<ExamRoutineItem[]>(DEFAULT_EXAM_ROUTINES);
  const [applications, setApplications] = useState<AdmissionApplication[]>(DEFAULT_APPLICATIONS);
  const [banners, setBanners] = useState<BannerSlide[]>(DEFAULT_BANNERS);
  const [schoolInfo, setSchoolInfo] = useState<SchoolInfo>(DEFAULT_SCHOOL_INFO);
  const [results, setResults] = useState<ExamResult[]>([]);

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

  // Subscribe to public Firestore collections for real-time live sync
  useEffect(() => {
    if (!authReady) return;
    const unsubNotices = subscribeNotices(setNotices, DEFAULT_NOTICES, isAdminLoggedIn);
    const unsubClassRoutines = subscribeClassRoutines(setClassRoutines, DEFAULT_CLASS_ROUTINES);
    const unsubExamRoutines = subscribeExamRoutines(setExamRoutines, DEFAULT_EXAM_ROUTINES);
    const unsubBanners = subscribeBanners(setBanners);
    const unsubSchoolInfo = subscribeSchoolInfo(setSchoolInfo, DEFAULT_SCHOOL_INFO);
    const unsubResults = subscribeResults(setResults, isAdminLoggedIn);

    return () => {
      unsubNotices();
      unsubClassRoutines();
      unsubExamRoutines();
      unsubBanners();
      unsubSchoolInfo();
      unsubResults();
    };
  }, [authReady, isAdminLoggedIn]);

  // Gate PII-sensitive admissions listener strictly on verified admin auth
  useEffect(() => {
    if (!authReady || !isAdminLoggedIn) {
      setApplications([]);
      return;
    }
    const unsubApps = subscribeApplications(setApplications);
    return () => unsubApps();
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

  // WhatsApp Link generator
  const cleanNumber = schoolInfo.whatsappNumber.replace(/[^0-9]/g, '');
  const whatsappUrl = `https://wa.me/${cleanNumber}`;

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-gray-800 dark:text-slate-100 font-sans selection:bg-blue-900 selection:text-white transition-colors duration-300">
      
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

    </div>
  );
}
