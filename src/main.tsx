import { QueryClientProvider } from '@tanstack/react-query';
import { domAnimation, LazyMotion, MotionConfig } from 'motion/react';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, RouterProvider } from 'react-router';
import { AuthProvider } from '@/app/auth';
import { routes } from '@/app/routes';
import { ToastProvider } from '@/components/feedback';
import { queryClient } from '@/lib/api';
import { envProblem } from '@/lib/env';
import '@/index.css';

const root = document.getElementById('root')!;

if (envProblem) {
  // plain DOM, no app: say what is missing instead of showing a blank page
  const names = [...envProblem.matchAll(/^\s+(\w+):/gm)].map((match) => match[1]).join(', ');
  const box = document.createElement('main');
  box.className = 'mx-auto max-w-xl px-4 py-16 prose-body';
  box.innerText = `This site is not configured yet. Missing or invalid settings: ${names}. Add them in the hosting settings, then build and deploy again.`;
  root.append(box);
  throw new Error(envProblem);
}

const router = createBrowserRouter(routes);

createRoot(root).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        {/* the smaller animation bundle; `m` components only. Reduced motion is honored everywhere */}
        <LazyMotion features={domAnimation} strict>
          <MotionConfig reducedMotion="user">
            <ToastProvider>
              <RouterProvider router={router} />
            </ToastProvider>
          </MotionConfig>
        </LazyMotion>
      </AuthProvider>
    </QueryClientProvider>
  </StrictMode>,
);
