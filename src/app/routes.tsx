import { lazy, type ComponentType, type ReactNode } from 'react';
import type { RouteObject } from 'react-router';
import type { Role } from '@/app/auth';
import { GuestOnly, RequireAuth } from '@/app/guards';
import { Layout } from '@/app/Layout';
// the two entry pages with speed targets load with the shell (DESIGN.md section 13)
import { Catalog } from '@/pages/Catalog';
import { Landing } from '@/pages/Landing';
import { NotFound, RouteError } from '@/pages/NotFound';

// Only the landing page and the shell load up front (JavaScript budget, DESIGN.md section 13);
// every other page loads when it is first visited. Layout shows a skeleton meanwhile.
function page<M>(load: () => Promise<M>, name: keyof M) {
  return lazy(() => load().then((m) => ({ default: m[name] as ComponentType })));
}

const Login = page(() => import('@/pages/auth/Login'), 'Login');
const Signup = page(() => import('@/pages/auth/Signup'), 'Signup');
const ResetPassword = page(() => import('@/pages/auth/Passwords'), 'ResetPassword');
const UpdatePassword = page(() => import('@/pages/auth/Passwords'), 'UpdatePassword');
const AuthCallback = page(() => import('@/pages/auth/AuthLinks'), 'AuthCallback');
const AuthConfirm = page(() => import('@/pages/auth/AuthLinks'), 'AuthConfirm');
const Welcome = page(() => import('@/pages/auth/Welcome'), 'Welcome');
const Profile = page(() => import('@/pages/Profile'), 'Profile');
const CourseLayout = page(() => import('@/pages/course/CourseLayout'), 'CourseLayout');
const MembersOnly = lazy(() =>
  import('@/pages/course/CourseLayout').then((m) => ({ default: m.MembersOnly })),
);
const CourseLectures = page(() => import('@/pages/course/Lectures'), 'CourseLectures');
const LecturePlayer = page(() => import('@/pages/course/LecturePlayer'), 'LecturePlayer');
const CourseAssignments = page(() => import('@/pages/course/Assignments'), 'CourseAssignments');
const AssignmentPage = page(() => import('@/pages/course/Assignments'), 'AssignmentPage');
const CourseLiveClasses = page(() => import('@/pages/course/LiveClasses'), 'CourseLiveClasses');
const CourseChat = page(() => import('@/pages/course/Chat'), 'CourseChat');
const StudyDashboard = page(() => import('@/pages/study/StudyPages'), 'StudyDashboard');
const GradesPage = page(() => import('@/pages/study/StudyPages'), 'GradesPage');
const TeachDashboard = page(() => import('@/pages/teach/TeachDashboard'), 'TeachDashboard');
const GradingQueue = page(() => import('@/pages/teach/Grading'), 'GradingQueue');
const SubmissionsPage = page(() => import('@/pages/teach/Grading'), 'SubmissionsPage');
const CourseEditor = page(() => import('@/pages/teach/CourseEditor'), 'CourseEditor');
const EditorDetails = page(() => import('@/pages/teach/CourseEditor'), 'EditorDetails');
const EditorLectures = page(() => import('@/pages/teach/EditorLectures'), 'EditorLectures');
const EditorAssignments = page(() => import('@/pages/teach/EditorItems'), 'EditorAssignments');
const EditorLiveClasses = page(() => import('@/pages/teach/EditorItems'), 'EditorLiveClasses');
const AdminOverview = page(() => import('@/pages/admin/AdminPages'), 'AdminOverview');
const AdminUsers = page(() => import('@/pages/admin/AdminPages'), 'AdminUsers');
const AdminContent = page(() => import('@/pages/admin/AdminPages'), 'AdminContent');

const signedIn = (element: ReactNode, roles?: Role[]) => (
  <RequireAuth roles={roles}>{element}</RequireAuth>
);
const teachers: Role[] = ['instructor', 'admin'];
/** Course sections for members: signed in, and enrolled, owner or admin. */
const members = (element: ReactNode) => signedIn(<MembersOnly>{element}</MembersOnly>);

export const routes: RouteObject[] = [
  {
    element: <Layout />,
    errorElement: <RouteError />,
    children: [
      { index: true, element: <Landing /> },
      {
        path: 'login',
        element: (
          <GuestOnly>
            <Login />
          </GuestOnly>
        ),
      },
      {
        path: 'signup',
        element: (
          <GuestOnly>
            <Signup />
          </GuestOnly>
        ),
      },
      { path: 'reset-password', element: <ResetPassword /> },
      { path: 'update-password', element: signedIn(<UpdatePassword />) },
      { path: 'auth/callback', element: <AuthCallback /> },
      { path: 'auth/confirm', element: <AuthConfirm /> },
      { path: 'welcome', element: signedIn(<Welcome />) },
      { path: 'profile', element: signedIn(<Profile />) },

      { path: 'courses', element: <Catalog /> },
      {
        path: 'courses/:courseId',
        element: <CourseLayout />,
        children: [
          { index: true, element: <CourseLectures /> },
          { path: 'assignments', element: members(<CourseAssignments />) },
          { path: 'assignments/:assignmentId', element: members(<AssignmentPage />) },
          { path: 'live', element: members(<CourseLiveClasses />) },
          { path: 'chat', element: members(<CourseChat />) },
        ],
      },
      { path: 'courses/:courseId/lectures/:lectureId', element: signedIn(<LecturePlayer />) },

      { path: 'study', element: signedIn(<StudyDashboard />, ['student']) },
      { path: 'study/grades', element: signedIn(<GradesPage />, ['student']) },

      { path: 'teach', element: signedIn(<TeachDashboard />, teachers) },
      { path: 'teach/grading', element: signedIn(<GradingQueue />, teachers) },
      { path: 'teach/assignments/:assignmentId', element: signedIn(<SubmissionsPage />, teachers) },
      {
        path: 'teach/courses/:courseId',
        element: signedIn(<CourseEditor />, teachers),
        children: [
          { index: true, element: <EditorDetails /> },
          { path: 'lectures', element: <EditorLectures /> },
          { path: 'assignments', element: <EditorAssignments /> },
          { path: 'live', element: <EditorLiveClasses /> },
        ],
      },

      { path: 'admin', element: signedIn(<AdminOverview />, ['admin']) },
      { path: 'admin/users', element: signedIn(<AdminUsers />, ['admin']) },
      { path: 'admin/content', element: signedIn(<AdminContent />, ['admin']) },

      // development only: the component gallery and the still-image renderer
      ...(import.meta.env.DEV
        ? [
            { path: 'kit', lazy: async () => ({ Component: (await import('@/pages/Kit')).Kit }) },
            {
              path: 'dev/still',
              lazy: async () => ({ Component: (await import('@/pages/DevStill')).DevStill }),
            },
          ]
        : []),
      { path: '*', element: <NotFound /> },
    ],
  },
];
