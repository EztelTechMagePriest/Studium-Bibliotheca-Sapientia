// Development-only gallery of the component kit (not routed in production builds).
import { Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Button, IconButton } from '@/components/actions';
import {
  Alert,
  EmptyState,
  ErrorState,
  PageLoading,
  ProgressBar,
  Skeleton,
  useToast,
} from '@/components/feedback';
import { Field, Input, RadioCards, Select, Textarea } from '@/components/forms';
import { ConfirmDialog, Dialog } from '@/components/overlays';
import { Avatar, Badge, BookSpine, PageHeader, Ribbon, Seal } from '@/components/themed';
import { Scene3D } from '@/components/three/Scene3D';

const demoScene = () => import('@/components/three/scenes/DemoBook');

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-4 border-t border-line py-8">
      <h2 className="text-h2">{title}</h2>
      {children}
    </section>
  );
}

export function Kit() {
  const toast = useToast();
  const [dialog, setDialog] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [role, setRole] = useState<'a' | 'b'>();
  const [progress, setProgress] = useState(40);

  return (
    <>
      <PageHeader latin="Instrumenta" title="Component Kit" />

      <Section title="Actions">
        <div className="flex flex-wrap gap-3">
          <Button>Primary</Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="quiet">Quiet</Button>
          <Button variant="danger" icon={<Trash2 aria-hidden className="size-4" />}>
            Delete
          </Button>
          <Button busy>Saving</Button>
          <IconButton label="Add" icon={<Plus aria-hidden className="size-5" />} />
        </div>
      </Section>

      <Section title="Forms">
        <div className="grid max-w-xl gap-4">
          <Field label="Title" hint="Shown in the catalog.">
            {(p) => <Input {...p} placeholder="Introduction to Rhetoric" />}
          </Field>
          <Field label="Email" error="Enter your email address, like name@example.com">
            {(p) => <Input {...p} defaultValue="not-an-email" />}
          </Field>
          <Field label="Description">{(p) => <Textarea {...p} />}</Field>
          <Field label="Platform">
            {(p) => (
              <Select {...p}>
                <option>Google Meet</option>
                <option>Zoom</option>
              </Select>
            )}
          </Field>
          <Field label="Due">{(p) => <Input {...p} type="datetime-local" />}</Field>
          <RadioCards
            legend="Choose one"
            name="demo"
            value={role}
            onChange={setRole}
            options={[
              { value: 'a', title: 'First', description: 'A short description' },
              { value: 'b', title: 'Second', description: 'Another description' },
            ]}
          />
        </div>
      </Section>

      <Section title="Feedback">
        <Alert tone="info" title="Information">
          Something worth knowing.
        </Alert>
        <Alert tone="success" title="Assignment submitted">
          Your work was received.
        </Alert>
        <Alert tone="warning" title="Due tomorrow">
          Submit before 23:59.
        </Alert>
        <Alert tone="danger" title="Upload failed">
          The file is over 10 MB.
        </Alert>
        <ProgressBar label="Uploading essay.pdf" value={progress} />
        <div className="flex gap-3">
          <Button variant="secondary" onClick={() => setProgress((p) => (p >= 100 ? 0 : p + 20))}>
            Advance upload
          </Button>
          <Button variant="secondary" onClick={() => toast('Assignment submitted')}>
            Show toast
          </Button>
          <Button variant="secondary" onClick={() => toast('Could not save. Try again.', 'danger')}>
            Show error toast
          </Button>
        </div>
        <Skeleton className="h-6 w-1/2" />
        <PageLoading />
        <EmptyState title="No assignments yet" action={<Button>Create Assignment</Button>}>
          When your instructor posts work, it appears here.
        </EmptyState>
        <ErrorState
          error={new Error('Could not reach the server.')}
          onRetry={() => toast('Retrying', 'info')}
        />
      </Section>

      <Section title="Overlays">
        <div className="flex gap-3">
          <Button variant="secondary" onClick={() => setDialog(true)}>
            Open dialog
          </Button>
          <Button variant="danger" onClick={() => setConfirm(true)}>
            Delete user
          </Button>
        </div>
        <Dialog
          open={dialog}
          onClose={() => setDialog(false)}
          title="New Course"
          footer={<Button onClick={() => setDialog(false)}>Create</Button>}
        >
          <Field label="Title">{(p) => <Input {...p} />}</Field>
        </Dialog>
        <ConfirmDialog
          open={confirm}
          onClose={() => setConfirm(false)}
          title="Delete this user?"
          confirmLabel="Delete User"
          typeToConfirm="ada@studium.test"
          onConfirm={() => toast('User deleted')}
        >
          <p>This removes their 2 courses, 14 lectures and 37 submissions. It cannot be undone.</p>
        </ConfirmDialog>
      </Section>

      <Section title="Themed">
        <div className="flex flex-wrap items-center gap-4">
          <Seal grade={92} />
          <Badge>Draft</Badge>
          <Badge tone="nature">Completed</Badge>
          <Badge tone="accent">New</Badge>
          <Badge tone="success">Graded</Badge>
          <Badge tone="warning">Late</Badge>
          <Badge tone="danger">Missing</Badge>
          <Avatar name="Livia Drusilla" />
        </div>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {['c0000000-0000-4000-8000-000000000001', 'b1', 'c3', 'd4'].map((id, i) => (
            <div key={id} className="relative overflow-hidden rounded-card shadow-card">
              <BookSpine
                id={id}
                title={['Rhetoric', 'Botany', 'Latin I', 'Logic'][i]!}
                className="aspect-[3/4]"
              />
              {i === 0 && <Ribbon />}
            </div>
          ))}
        </div>
      </Section>

      <Section title="3D wrapper">
        <p className="text-muted">
          Shows the still fallback until the scene loads, and stays on it with reduced motion, data
          saver, low memory, no WebGL or under 30 frames per second.
        </p>
        <Scene3D
          className="h-72 rounded-card bg-surface"
          scene={demoScene}
          pausable
          fallback={<BookSpine id="fallback" title="Still image" className="h-full" />}
        />
      </Section>
    </>
  );
}
