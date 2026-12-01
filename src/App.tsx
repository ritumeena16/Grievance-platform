import type { ReactNode } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import Layout from '@/components/Layout';
import Dashboard from '@/pages/Dashboard';
import ComplaintExplorer from '@/pages/ComplaintExplorer';
import RepeatComplaints from '@/pages/RepeatComplaints';
import RootCauseAnalysis from '@/pages/RootCauseAnalysis';
import Hotspots from '@/pages/Hotspots';
import PreventiveActions from '@/pages/PreventiveActions';
import DataImport from '@/pages/DataImport';
import { useAuth } from '@/context/AuthContext';
import { FilterProvider } from '@/context/FilterContext';

function ProtectedLayout({ children }: { children: ReactNode }) {
  const { isAuthenticated, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="w-7 h-7 border-2 border-navy-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return <Layout>{children}</Layout>;
}

export default function App() {
  const { isAuthenticated, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="w-7 h-7 border-2 border-navy-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <FilterProvider>
      <Routes>
      <Route
        path="/login"
        element={isAuthenticated ? <Navigate to="/" replace /> : <Login />}
      />
      <Route
        path="/"
        element={
          <ProtectedLayout>
            <Dashboard />
          </ProtectedLayout>
        }
      />
      <Route
        path="/explorer"
        element={
          <ProtectedLayout>
            <ComplaintExplorer />
          </ProtectedLayout>
        }
      />
      <Route
        path="/repeat"
        element={
          <ProtectedLayout>
            <RepeatComplaints />
          </ProtectedLayout>
        }
      />
      <Route
        path="/root-cause"
        element={
          <ProtectedLayout>
            <RootCauseAnalysis />
          </ProtectedLayout>
        }
      />
      <Route
        path="/hotspots"
        element={
          <ProtectedLayout>
            <Hotspots />
          </ProtectedLayout>
        }
      />
      <Route
        path="/actions"
        element={
          <ProtectedLayout>
            <PreventiveActions />
          </ProtectedLayout>
        }
      />
      <Route
        path="/import"
        element={
          <ProtectedLayout>
            <DataImport />
          </ProtectedLayout>
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </FilterProvider>
  );
}

import Login from '@/pages/Login';
