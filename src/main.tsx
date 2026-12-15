import { QueryClientProvider } from '@tanstack/react-query';
import { domAnimation, LazyMotion, MotionConfig } from 'motion/react';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, RouterProvider } from 'react-router';
import { AuthProvider } from '@/app/auth';
import { routes } from '@/app/routes';
import { ToastProvider } from '@/components/feedback';
import { queryClient } from '@/lib/api';
import '@/lib/env';
import '@/index.css';

const router = createBrowserRouter(routes);

createRoot(document.getElementById('root')!).render(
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
