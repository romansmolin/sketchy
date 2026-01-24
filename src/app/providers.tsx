'use client';

import { ReactNode } from 'react';
import { Provider } from 'react-redux';
import { store } from '@/shared/store/store';
import { Toaster } from '@/components/ui/sonner';

/**
 * Application providers
 * Wraps the app with Redux and other providers
 */
export function Providers({ children }: { children: ReactNode }) {
  return (
    <Provider store={store}>
      {children}
      <Toaster />
    </Provider>
  );
}
