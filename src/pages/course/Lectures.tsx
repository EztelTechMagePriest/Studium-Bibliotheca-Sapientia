import { m } from 'motion/react';
import { Link } from 'react-router';
import { EmptyState } from '@/components/feedback';
import { Badge } from '@/components/themed';
import { formatDuration } from '@/lib/format';
import { stagger } from '@/lib/motion';
import { useCourse } from '@/pages/course/CourseLayout';

/** Lecture titles are public for a published course; watching needs enrollment. */
export function CourseLectures() {
  const { course, lectures, member } = useCourse();
  if (lectures.length === 0) {
    return (
      <EmptyState title="No lectures yet">
        The instructor has not added lectures to this course.
      </EmptyState>
    );
  }
  return (
    <ol className="flex flex-col divide-y divide-line rounded-card bg-surface shadow-card">
      {lectures.map((lecture, i) => (
        <m.li
          key={lecture.id}
          {...stagger(i)}
          className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3"
        >
          <span className="w-6 text-muted">{i + 1}</span>
          <span className="min-w-0 flex-1 font-serif text-body">
            {member ? (
              <Link to={`/courses/${course.id}/lectures/${lecture.id}`}>{lecture.title}</Link>
            ) : (
              lecture.title
            )}
          </span>
          {lecture.durationSec !== null && (
            <span className="text-small text-muted">{formatDuration(lecture.durationSec)}</span>
          )}
          {lecture.completed && <Badge tone="nature">Complete</Badge>}
        </m.li>
      ))}
    </ol>
  );
}
