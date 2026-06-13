import React, { useEffect } from 'react';
import { Toaster } from 'react-hot-toast';

export function NotificationProvider({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Toaster
        position="top-right"
        toastOptions={{
          duration: 4000,
          style: {
            borderRadius: '12px',
            background: '#1e3a5f',
            color: '#fff',
            fontSize: '14px'
          },
          success: {
            iconTheme: {
              primary: '#059669',
              secondary: '#fff'
            }
          },
          error: {
            iconTheme: {
              primary: '#dc2626',
              secondary: '#fff'
            }
          }
        }}
      />
      {children}
    </>
  );
}
