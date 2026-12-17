import { useQuery } from '@tanstack/react-query';
import { m } from 'motion/react';
import { Link } from 'react-router';
import { homeFor, useAuth } from '@/app/auth';
import { ButtonLink } from '@/components/actions';
import { CourseCard, CourseGrid } from '@/components/data';
import { Skeleton } from '@/components/feedback';
import { Bell, Quill } from '@/components/illustrations';
import { FlourishRule } from '@/components/themed';
import { Scene3D } from '@/components/three/Scene3D';
import { useThemeColors } from '@/components/three/theme';
import { api } from '@/lib/api';
import { stagger } from '@/lib/motion';
import type { Course, Page } from '@/lib/types';

const studyScene = () => import('@/components/three/scenes/Study');

export function Landing() {
  const { profile } = useAuth();
  const { dark } = useThemeColors();
  const newest = useQuery({
    queryKey: ['courses', 'newest'],
    queryFn: () => api<Page<Course>>('/courses?limit=3'),
  });

  return (
    <>
      <title>Studium Bibliotheca Sapientia</title>
      <section className="grid items-center gap-10 py-6 md:grid-cols-[1fr_1.1fr] md:py-12">
        <div className="flex flex-col items-start gap-5">
          <m.p {...stagger(0)} lang="la" className="font-serif text-body text-muted italic">
            Sapere aude
          </m.p>
          {/* the headline is plain HTML and the largest content: it never waits for 3D */}
          {/* not animated: it is the page's largest content, shown as soon as possible */}
          <h1 tabIndex={-1} className="text-display outline-none">
            Dare to know
          </h1>
          <m.p {...stagger(2)} className="prose-body text-muted">
            Courses, live classes and feedback in one quiet library.
          </m.p>
          <m.div {...stagger(3)} className="flex flex-wrap gap-3">
            <ButtonLink to="/courses">Browse courses</ButtonLink>
            {profile ? (
              <ButtonLink variant="secondary" to={homeFor(profile.role)}>
                Go to my desk
              </ButtonLink>
            ) : (
              <ButtonLink variant="secondary" to="/signup">
                Create account
              </ButtonLink>
            )}
          </m.div>
        </div>
        <Scene3D
          className="aspect-[16/10] w-full rounded-card"
          scene={studyScene}
          pausable
          fallback={
            <img
              src={dark ? '/images/study-dark.webp' : '/images/study-light.webp'}
              alt=""
              width={720}
              height={450}
              className="h-full w-full object-contain"
            />
          }
        />
      </section>

      <section className="pt-8 pb-10">
        <div className="mb-6 flex items-baseline justify-between gap-4">
          <h2 className="text-h2">Newest courses</h2>
          <Link to="/courses" className="text-ui">
            See all courses
          </Link>
        </div>
        {newest.isPending ? (
          <CourseGrid>
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="aspect-[4/3]" />
            ))}
          </CourseGrid>
        ) : newest.data?.items.length ? (
          <CourseGrid>
            {newest.data.items.map((course, i) => (
              <CourseCard key={course.id} course={course} index={i} />
            ))}
          </CourseGrid>
        ) : (
          <p className="text-muted">The first courses are being written. Check back soon.</p>
        )}
      </section>

      <FlourishRule className="mx-auto my-6" />

      <section className="grid gap-10 pt-10 md:grid-cols-2">
        <div className="flex gap-5">
          <Quill className="shrink-0" />
          <div>
            <h2 className="text-h3">For students</h2>
            <p className="prose-body text-muted">
              Watch lectures at your own pace, submit your work, and read your instructor's feedback
              beside your grade.
            </p>
          </div>
        </div>
        <div className="flex gap-5">
          <Bell className="shrink-0" />
          <div>
            <h2 className="text-h3">For instructors</h2>
            <p className="prose-body text-muted">
              Build a course, grade from one queue, and meet your students live when it matters.
            </p>
          </div>
        </div>
      </section>
    </>
  );
}
