import React from 'react';
import ReactDOM from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ReactQueryDevtools } from '@tanstack/react-query-devtools';
import { BrowserRouter } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { SocketProvider } from './context/SocketContext';
import App from './App';
import './index.css';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime:           1000 * 60 * 2,   // 2 min — data stays fresh before re-fetching
      gcTime:              1000 * 60 * 10,  // 10 min — cache kept after component unmounts

      // FIX: was `true` — caused every tab-switch to re-fetch all active queries.
      // If the access token had expired, each re-fetch returned 401, each spawned
      // a simultaneous refresh call (no mutex guard), and the "Too many requests"
      // toast appeared. Set to false; the staleTime window handles freshness.
      refetchOnWindowFocus: false,

      // Only retry server errors (5xx). 4xx errors (401, 403, 404, 422) are
      // definitive — retrying them wastes bandwidth and can re-trigger auth loops.
      retry: (failureCount, error) => {
        if (error?.response?.status < 500) return false;
        return failureCount < 2;
      },
    },
  },
});

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <QueryClientProvider client={queryClient}>
        <SocketProvider>
          <App />
          <Toaster position="top-right" toastOptions={{ duration: 4000 }} />
          <ReactQueryDevtools initialIsOpen={false} />
        </SocketProvider>
      </QueryClientProvider>
    </BrowserRouter>
  </React.StrictMode>
);
