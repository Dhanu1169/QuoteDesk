import React, { useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { api, getStoredToken, setStoredToken } from './api';
import { AuthPage } from './pages/AuthPage';
import { DashboardPage } from './pages/DashboardPage';
import { QuoteEditorPage } from './pages/QuoteEditorPage';
import { PublicQuotePage } from './pages/PublicQuotePage';
import type { AuthSession } from './types';

export const App: React.FC = () => {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [checkingAuth, setCheckingAuth] = useState(true);

  useEffect(() => {
    const token = getStoredToken();
    if (!token) {
      // Check cookie session silently
      api
        .me()
        .then((s) => {
          setStoredToken(s.token);
          setSession(s);
        })
        .catch(() => setSession(null))
        .finally(() => setCheckingAuth(false));
      return;
    }

    api
      .me()
      .then((s) => setSession(s))
      .catch(() => {
        setStoredToken(null);
        setSession(null);
      })
      .finally(() => setCheckingAuth(false));
  }, []);

  return (
    <BrowserRouter>
      <Routes>
        {/* Always public: Live client approval & e-signature portal */}
        <Route path="/q/:slug" element={<PublicQuotePage />} />

        {/* Protected founder workspace */}
        <Route
          path="/quotes/:id"
          element={
            checkingAuth ? (
              <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm text-slate-500">
                Loading QuoteDesk...
              </div>
            ) : session ? (
              <QuoteEditorPage />
            ) : (
              <AuthPage onAuthenticated={setSession} />
            )
          }
        />

        <Route
          path="/"
          element={
            checkingAuth ? (
              <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm text-slate-500">
                Loading QuoteDesk...
              </div>
            ) : session ? (
              <DashboardPage
                session={session}
                onSessionUpdate={setSession}
                onLogout={() => setSession(null)}
              />
            ) : (
              <AuthPage onAuthenticated={setSession} />
            )
          }
        />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
};

export default App;
