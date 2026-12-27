import type { DashboardMockData } from '@/types/dashboard';

/**
 * Static mock dataset for the Dashboard foundation preview.
 * Intentionally separated from backend API services; will be replaced
 * by live MongoDB-backed endpoints in upcoming milestones.
 */
export const MOCK_DASHBOARD_DATA: DashboardMockData = {
  metrics: {
    totalApplications: 24,
    interviews: 5,
    pendingApplications: 14,
    resumeMatchScore: 84,
  },
  recentApplications: [
    {
      id: 'app-1',
      company: 'Stripe',
      role: 'Software Engineer Intern',
      location: 'San Francisco, CA (Hybrid)',
      appliedDate: 'Dec 22, 2026',
      status: 'Interview',
      matchScore: 89,
    },
    {
      id: 'app-2',
      company: 'Linear',
      role: 'Frontend Engineering Intern',
      location: 'Remote',
      appliedDate: 'Dec 20, 2026',
      status: 'Screening',
      matchScore: 91,
    },
    {
      id: 'app-3',
      company: 'Datadog',
      role: 'Full-Stack Software Intern',
      location: 'New York, NY',
      appliedDate: 'Dec 18, 2026',
      status: 'Applied',
      matchScore: 78,
    },
    {
      id: 'app-4',
      company: 'Vercel',
      role: 'Product Engineer Intern',
      location: 'Remote',
      appliedDate: 'Dec 14, 2026',
      status: 'Interview',
      matchScore: 86,
    },
    {
      id: 'app-5',
      company: 'Cloudflare',
      role: 'Systems Engineering Intern',
      location: 'Austin, TX',
      appliedDate: 'Dec 10, 2026',
      status: 'Applied',
      matchScore: 74,
    },
  ],
  upcomingDeadlines: [
    {
      id: 'dl-1',
      title: 'Technical Coding Assessment',
      company: 'Stripe',
      dueDate: 'Dec 29, 2026',
      daysRemaining: 2,
      category: 'Assessment',
    },
    {
      id: 'dl-2',
      title: 'Summer 2027 Internship Cutoff',
      company: 'Figma',
      dueDate: 'Jan 02, 2027',
      daysRemaining: 6,
      category: 'Application',
    },
    {
      id: 'dl-3',
      title: 'System Design Screen',
      company: 'Vercel',
      dueDate: 'Jan 05, 2027',
      daysRemaining: 9,
      category: 'Interview',
    },
    {
      id: 'dl-4',
      title: 'Portfolio & Resume Submission',
      company: 'Notion',
      dueDate: 'Jan 10, 2027',
      daysRemaining: 14,
      category: 'Application',
    },
  ],
  skillReadiness: [
    {
      id: 'sk-1',
      skill: 'TypeScript & React',
      category: 'Frontend',
      readinessPercent: 90,
      targetRoleRelevance: 'High',
    },
    {
      id: 'sk-2',
      skill: 'Node.js & REST APIs',
      category: 'Backend',
      readinessPercent: 82,
      targetRoleRelevance: 'High',
    },
    {
      id: 'sk-3',
      skill: 'Data Structures & Algorithms',
      category: 'Fundamentals',
      readinessPercent: 76,
      targetRoleRelevance: 'High',
    },
    {
      id: 'sk-4',
      skill: 'System Design Basics',
      category: 'Architecture',
      readinessPercent: 64,
      targetRoleRelevance: 'Medium',
    },
    {
      id: 'sk-5',
      skill: 'MongoDB & Data Modeling',
      category: 'Database',
      readinessPercent: 72,
      targetRoleRelevance: 'Medium',
    },
  ],
};
