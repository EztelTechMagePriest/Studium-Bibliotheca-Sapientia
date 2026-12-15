// Response shapes of the API (studium-api/src/routes). Lists are { items, nextCursor }.
import type { Role } from '@/app/auth';

export interface Page<T> {
  items: T[];
  nextCursor: string | null;
}

export interface Ref {
  id: string;
  title: string;
}

export interface Course {
  id: string;
  title: string;
  description: string;
  status: 'draft' | 'published';
  coverUrl: string | null;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
  instructor: { id: string; name: string; avatarUrl: string | null };
}

export interface CourseDetail extends Course {
  relation: 'guest' | 'owner' | 'admin' | 'enrolled' | 'none';
}

export interface Progress {
  completed: number;
  total: number;
}

export interface Lecture {
  id: string;
  courseId: string;
  title: string;
  description: string;
  durationSec: number | null;
  position: number;
  completed: boolean;
}

export interface LectureVideo {
  type: 'file' | 'youtube' | 'link';
  url: string;
}

export interface Submission {
  id: string;
  assignmentId: string;
  studentId: string;
  fileName: string;
  submittedAt: string;
  isLate: boolean;
  grade: number | null;
  feedback: string | null;
  gradedAt: string | null;
  locked: boolean;
}

export interface Assignment {
  id: string;
  courseId: string;
  title: string;
  description: string;
  dueAt: string;
  hasAttachment: boolean;
  mySubmission?: Submission | null;
}

export interface SubmissionList extends Page<
  Submission & { student: { id: string; name: string } }
> {
  assignment: Assignment;
  missing?: { id: string; name: string }[];
}

export interface LiveClass {
  id: string;
  courseId: string;
  title: string;
  description: string;
  scheduledAt: string;
  durationMin: number;
  platform: 'zoom' | 'meet' | 'teams' | 'other';
  status: 'scheduled' | 'live' | 'completed' | 'cancelled';
}

export interface ChatMessage {
  id: string;
  courseId: string;
  body: string;
  createdAt: string;
  sender: { id: string; name: string };
}

export interface StudentDashboard {
  role: 'student';
  enrolledCourses: number;
  upcomingClasses: (LiveClass & { course: Ref })[];
  dueAssignments: { id: string; title: string; dueAt: string; course: Ref }[];
  recentGrades: {
    submissionId: string;
    grade: number;
    feedback: string | null;
    gradedAt: string;
    assignment: Ref;
    course: Ref;
  }[];
}

export interface TeachingDashboard {
  role: 'instructor' | 'admin';
  courses: number;
  toGrade: number;
  upcomingClasses: (LiveClass & { course: Ref })[];
}

export interface AdminUser {
  id: string;
  email: string | null;
  name: string;
  role: Role | null;
  createdAt: string;
}
