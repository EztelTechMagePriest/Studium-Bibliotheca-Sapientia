import { useQuery } from '@tanstack/react-query';
import { Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import { useAuth } from '@/app/auth';
import { CourseCard, CourseGrid, LoadMore } from '@/components/data';
import { EmptyState, ErrorState, Skeleton } from '@/components/feedback';
import { Input } from '@/components/forms';
import { Shelf } from '@/components/illustrations';
import { PageHeader } from '@/components/themed';
import { api } from '@/lib/api';
import { usePaged } from '@/lib/queries';
import type { Course, Page } from '@/lib/types';

export function Catalog() {
  const { profile } = useAuth();
  const [params, setParams] = useSearchParams();
  const q = params.get('q') ?? '';
  const [text, setText] = useState(q);

  // search as the user types, 300 ms after the last key; the query lives in the address
  useEffect(() => {
    const id = setTimeout(() => {
      if (text.trim() !== q) setParams(text.trim() ? { q: text.trim() } : {}, { replace: true });
    }, 300);
    return () => clearTimeout(id);
  }, [text, q, setParams]);

  const courses = usePaged<Course>(
    ['catalog', q],
    `/courses${q ? `?q=${encodeURIComponent(q)}` : ''}`,
  );
  // students see a ribbon on courses they are enrolled in
  const mine = useQuery({
    queryKey: ['my-courses', 'ids'],
    queryFn: () => api<Page<Course>>('/me/courses?limit=100'),
    enabled: profile?.role === 'student',
  });
  const enrolled = new Set(mine.data?.items.map((c) => c.id));

  return (
    <>
      <PageHeader latin="Bibliotheca" title="Course Catalog" />
      <div className="relative mb-8 max-w-xl">
        <Search
          aria-hidden
          className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted"
        />
        <Input
          type="search"
          aria-label="Search courses"
          placeholder="Search courses…"
          className="pl-9"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
      </div>
      <div aria-live="polite" className="sr-only">
        {!courses.isPending &&
          `${courses.items.length}${courses.hasNextPage ? ' or more' : ''} courses`}
      </div>
      {courses.isPending ? (
        <CourseGrid>
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <Skeleton key={i} className="aspect-[4/3]" />
          ))}
        </CourseGrid>
      ) : courses.isError ? (
        <ErrorState error={courses.error} onRetry={() => void courses.refetch()} />
      ) : courses.items.length === 0 ? (
        <EmptyState title={q ? `No courses match "${q}"` : 'No courses yet'} image={<Shelf />}>
          {q
            ? 'Try a shorter search, or another word from the title.'
            : 'Instructors are preparing the first courses. Check back soon.'}
        </EmptyState>
      ) : (
        <>
          <CourseGrid>
            {courses.items.map((course, i) => (
              <CourseCard
                key={course.id}
                course={course}
                index={i}
                enrolled={enrolled.has(course.id)}
              />
            ))}
          </CourseGrid>
          <LoadMore
            hasMore={courses.hasNextPage}
            loading={courses.isFetchingNextPage}
            onLoad={() => void courses.fetchNextPage()}
          />
        </>
      )}
    </>
  );
}
