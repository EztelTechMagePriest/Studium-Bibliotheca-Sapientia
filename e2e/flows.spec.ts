// The main journey, in order: an instructor builds and publishes a course, a student finds it,
// learns, submits work, the instructor grades it, and the student sees the grade.
import { expect, test, type Page } from '@playwright/test';
import { localInput, seed, signIn, tag } from './support';

test.describe.configure({ mode: 'serial' });

const title = `E2E Rhetoric ${tag()}`;
let courseId: string;
let teacher: Page;
let student: Page;

test.beforeAll(async ({ browser }) => {
  teacher = await (await browser.newContext()).newPage();
  student = await (await browser.newContext()).newPage();
  await signIn(teacher, seed.instructor);
  await signIn(student, seed.outsider);
});

test.afterAll(async () => {
  await teacher.context().close();
  await student.context().close();
});

test('an instructor creates a draft course', async () => {
  await teacher.getByRole('button', { name: 'Create Course' }).first().click();
  await teacher.getByRole('dialog').getByLabel('Title').fill(title);
  await teacher.getByRole('button', { name: 'Create Draft' }).click();
  await expect(teacher).toHaveURL(/\/teach\/courses\/[0-9a-f-]{36}$/);
  courseId = teacher.url().split('/').pop()!;
  await expect(teacher.getByText('Draft', { exact: true })).toBeVisible();
});

test('a draft is hidden from students', async () => {
  await student.goto(`/courses/${courseId}`);
  await expect(student.getByRole('heading', { name: 'Page Not Found' })).toBeVisible();
});

test('the instructor adds a lecture, an assignment and a live class, then publishes', async () => {
  await teacher.getByRole('link', { name: 'Lectures' }).click();
  await teacher.getByRole('button', { name: 'Add Lecture' }).click();
  const lecture = teacher.getByRole('dialog');
  await lecture.getByLabel('Title').fill('On the Orator');
  await lecture.getByLabel('Video link').fill('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  await lecture.getByRole('button', { name: 'Add Lecture' }).click();
  await expect(teacher.getByText('YouTube', { exact: true })).toBeVisible();

  await teacher.getByRole('link', { name: 'Assignments' }).click();
  await teacher.getByRole('button', { name: 'Add Assignment' }).click();
  const assignment = teacher.getByRole('dialog');
  await assignment.getByLabel('Title').fill('Essay on Cicero');
  await assignment.getByLabel('Due').fill(localInput(24 * 60));
  await assignment.getByRole('button', { name: 'Add Assignment' }).click();
  await expect(teacher.getByText('Essay on Cicero')).toBeVisible();

  await teacher.getByRole('link', { name: 'Live Classes' }).click();
  await teacher.getByRole('button', { name: 'Schedule Live Class' }).click();
  const live = teacher.getByRole('dialog');
  await live.getByLabel('Title').fill('Seminar on Book I');
  await live.getByLabel('Starts').fill(localInput(5));
  await live.getByLabel('Meeting link').fill('https://meet.example.com/seminar');
  await live.getByRole('button', { name: 'Schedule Class' }).click();
  await expect(teacher.getByText('Seminar on Book I')).toBeVisible();

  await teacher.getByRole('button', { name: 'Publish' }).click();
  await expect(teacher.getByText('Course published')).toBeVisible();
});

test('a student finds the course in the catalog and enrolls', async () => {
  await student.goto('/courses');
  await student.getByLabel('Search courses').fill(title);
  await student.getByRole('link', { name: title }).click();
  // visitors and non-members see lecture titles, but no member tabs
  await expect(student.getByText('On the Orator')).toBeVisible();
  await expect(student.getByRole('link', { name: 'Chat' })).toBeHidden();
  await student.getByRole('button', { name: 'Enroll' }).click();
  await expect(student.getByText('0 of 1 lectures complete')).toBeVisible();
  await expect(student.getByRole('link', { name: 'Chat' })).toBeVisible();
});

test('the student watches the lecture and completes the course', async () => {
  await student.getByRole('link', { name: 'On the Orator' }).click();
  await expect(
    student.locator('iframe[src^="https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ"]'),
  ).toBeVisible();
  await student.getByRole('button', { name: 'Mark as Complete' }).click();
  await expect(student.getByText('Course complete. Well done!')).toBeVisible();
  await expect(student.getByRole('button', { name: /Completed/ })).toBeVisible();
});

test('the student uploads work, refused types are caught before upload', async () => {
  await student.goto(`/courses/${courseId}/assignments`);
  await student.getByRole('link', { name: 'Essay on Cicero' }).click();
  const input = student.locator('input[type=file]');
  await input.setInputFiles({
    name: 'notes.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from('hi'),
  });
  await expect(student.getByText(/This file type is not accepted/)).toBeVisible();
  await input.setInputFiles({
    name: 'essay.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('%PDF-1.4 e2e'),
  });
  await expect(student.getByText('Assignment submitted')).toBeVisible();
  await expect(student.getByText('essay.pdf')).toBeVisible();
  await expect(student.getByRole('button', { name: 'Replace File' })).toBeVisible();
});

test('the student can join the live class inside its window', async () => {
  await student.goto(`/courses/${courseId}/live`);
  await expect(student.getByRole('button', { name: 'Join' })).toBeVisible();
});

test('the instructor grades the work', async () => {
  await teacher.goto(`/teach/courses/${courseId}/assignments`);
  await teacher.getByRole('link', { name: 'Submissions' }).click();
  await expect(teacher.getByText(/1 submitted · 0 late/)).toBeVisible();
  await teacher.getByLabel('Grade, out of 100').fill('91');
  await teacher.getByLabel('Feedback').fill('A clear argument. Bene.');
  await teacher.getByRole('button', { name: 'Save Grade' }).click();
  await expect(teacher.getByText('Grade saved')).toBeVisible();
});

test('the student sees the grade and feedback, and the work is locked', async () => {
  await student.goto(`/courses/${courseId}/assignments`);
  await student.getByRole('link', { name: 'Essay on Cicero' }).click();
  await expect(student.getByText('91 out of 100')).toBeVisible();
  await expect(student.getByText('A clear argument. Bene.')).toBeVisible();
  await expect(student.getByRole('button', { name: 'Replace File' })).toBeHidden();
  await student.goto('/study/grades');
  await expect(student.getByText('Essay on Cicero')).toBeVisible();
});

test('clearing the grade reopens the work', async () => {
  await teacher.getByRole('button', { name: 'Clear Grade and Reopen' }).click();
  await expect(teacher.getByText('Grade cleared. The student can resubmit.')).toBeVisible();
  await student.goto(`/courses/${courseId}/assignments`);
  await student.getByRole('link', { name: 'Essay on Cicero' }).click();
  await expect(student.getByRole('button', { name: 'Replace File' })).toBeVisible();
});
