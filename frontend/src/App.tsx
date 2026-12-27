import { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { PublicOnlyRoute } from '@/components/auth/PublicOnlyRoute';
import { AppLayout } from '@/layouts/AppLayout';
import { ApplicationsPage } from '@/pages/ApplicationsPage';
import { DashboardPage } from '@/pages/DashboardPage';
import { JobCreatePage } from '@/pages/JobCreatePage';
import { JobDetailPage } from '@/pages/JobDetailPage';
import { JobMatcherPage } from '@/pages/JobMatcherPage';
import { LearningRoadmapPage } from '@/pages/LearningRoadmapPage';
import { LoginPage } from '@/pages/LoginPage';
import { RegisterPage } from '@/pages/RegisterPage';
import { ResumeAnalyzerPage } from '@/pages/ResumeAnalyzerPage';
import { ResumeDetailPage } from '@/pages/ResumeDetailPage';
import { ResumeAssistantPage } from '@/pages/ResumeAssistantPage';
import { SettingsPage } from '@/pages/SettingsPage';
import { useAuthStore } from '@/stores/useAuthStore';

export function App() {
  const initializeAuth = useAuthStore((state) => state.initializeAuth);

  useEffect(() => {
    void initializeAuth();
  }, [initializeAuth]);

  return (
    <BrowserRouter>
      <Routes>
        <Route element={<PublicOnlyRoute />}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
        </Route>

        <Route element={<ProtectedRoute />}>
          <Route element={<AppLayout />}>
            <Route path="/" element={<DashboardPage />} />
            <Route path="/resume-analyzer" element={<ResumeAnalyzerPage />} />
            <Route path="/resume-analyzer/:id" element={<ResumeDetailPage />} />
            <Route path="/job-matcher" element={<JobMatcherPage />} />
            <Route path="/job-matcher/new" element={<JobCreatePage />} />
            <Route path="/job-matcher/:id" element={<JobDetailPage />} />
            <Route path="/resume-assistant" element={<ResumeAssistantPage />} />
            <Route path="/applications" element={<ApplicationsPage />} />
            <Route path="/learning-roadmap" element={<LearningRoadmapPage />} />
            <Route path="/settings" element={<SettingsPage />} />
          </Route>
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
