export interface Notice {
  id: string;
  title: string;
  content: string;
  date: string;
  time: string;
  isPinned: boolean;
  image?: string; // Base64 or URL
  published: boolean;
}

export interface RoutineItem {
  id: string;
  className: string;
  subject: string;
  teacherName: string;
  time: string;
  room: string;
  day: string; // e.g. Saturday, Sunday, etc.
  attachmentUrl?: string; // Image, PDF, Doc, Sheet, or any format (Base64 or URL)
  attachmentName?: string; // Original filename (e.g. class5_routine.pdf)
  attachmentType?: string; // 'image' | 'pdf' | 'doc' | 'sheet' | 'other'
  isFullRoutine?: boolean; // True if this is a complete uploaded routine document/image for the entire class
  note?: string; // Description or note
  uploadedAt?: string;
}

export interface ExamRoutineItem {
  id: string;
  className: string;
  subject: string;
  date: string;
  day: string;
  time: string;
  room: string;
  attachmentUrl?: string; // Image, PDF, Doc, Sheet, or any format (Base64 or URL)
  attachmentName?: string; // Original filename (e.g. final_exam_routine.pdf)
  attachmentType?: string; // 'image' | 'pdf' | 'doc' | 'sheet' | 'other'
  isFullRoutine?: boolean; // True if this is a complete uploaded exam routine document/image for the class
  examTitle?: string; // Title of the exam (e.g. বার্ষিক পরীক্ষা ২০২৫)
  note?: string;
  uploadedAt?: string;
}

export interface AdmissionApplication {
  id: string;
  studentNameBn: string;
  studentNameEn: string;
  dateOfBirth: string;
  gender: string;
  classApplied: string;
  prevSchool?: string;
  bloodGroup?: string;
  
  guardianName: string;
  guardianRelation: string;
  guardianNID: string;
  guardianOccupation: string;
  phoneNumber: string;
  email?: string;
  presentAddress: string;
  permanentAddress: string;
  
  submittedAt: string;
  status: 'pending' | 'approved' | 'rejected';
}

export interface BannerSlide {
  id: string;
  imageUrl: string;
  title: string;
  subtitle: string;
}

export interface SchoolInfo {
  about: string;
  history: string;
  mission: string;
  vision: string;
  facilities: string[];
  contactPhone: string;
  contactEmail: string;
  whatsappNumber: string; // Bengali text config
  address: string;
  logoUrl?: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
  isError?: boolean;
}

export type StudyGrade = 'প্লে' | 'নার্সারি' | 'কেজি' | '১ম শ্রেণি' | '২য় শ্রেণি' | '৩য় শ্রেণি' | '৪র্থ শ্রেণি' | '৫ম শ্রেণি';

export type StudySubject = 'বাংলা' | 'ইংরেজি (English)' | 'প্রাথমিক গণিত' | 'প্রাথমিক বিজ্ঞান' | 'বাংলাদেশ ও বিশ্বপরিচয়' | 'ইসলাম ও নৈতিক শিক্ষা' | 'সাধারণ জ্ঞান ও কুইজ' | 'দৈনিক পড়ার রুটিন ও টিপস';

export interface ResultSubjectEntry {
  subjectName: string;
  marks: string;
  fullMarks?: string;
  grade?: string;
  remark?: string;
}

export interface ResultCustomField {
  label: string;
  value: string;
}

export interface ExamResult {
  id: string;
  entryMode: 'marksheet' | 'file';
  examName: string;
  year: string;
  className: string;
  section?: string;
  studentId?: string;
  studentName: string;
  guardianName?: string;
  subjects: ResultSubjectEntry[];
  customFields?: ResultCustomField[];
  totalMarks?: string;
  totalFullMarks?: string;
  gpa?: string;
  overallGrade?: string;
  meritPosition?: string;
  status: 'passed' | 'failed' | 'withheld' | 'published';
  remarks?: string;
  published: boolean;
  attachmentUrl?: string;
  attachmentName?: string;
  attachmentType?: string;
  updatedAt: string;
}

export interface LeaveApplication {
  id: string;
  applicantType: 'student' | 'staff';
  applicantName: string;
  className?: string;
  rollOrId?: string;
  guardianName?: string;
  phoneNumber: string;
  leaveType: string;
  startDate: string;
  endDate: string;
  totalDays: string;
  reason: string;
  attachmentUrl?: string;
  attachmentName?: string;
  attachmentType?: string;
  status: 'pending' | 'approved' | 'rejected';
  adminNote?: string;
  submittedAt: string;
  updatedAt?: string;
}

export interface GradeBand {
  id: string;
  letter: string;
  minPercent: number;
  maxPercent: number;
  gpa: number;
  remark: string;
}

export interface GpaSubjectRow {
  id: string;
  name: string;
  fullMarks: number;
  marks: string;
  credit: number;
  directGpa: string;
  isOptional: boolean;
}

export interface SavedGpaCalculation {
  id: string;
  label: string;
  savedAt: string;
  mode: 'marks' | 'credit';
  maxScale: number;
  gpa: string;
  grade: string;
  status: 'passed' | 'failed';
  totalMarks: number;
  totalFullMarks: number;
  subjectCount: number;
  subjects: GpaSubjectRow[];
  gradeBands: GradeBand[];
  useOptionalBonus: boolean;
}

