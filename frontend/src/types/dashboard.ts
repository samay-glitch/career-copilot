export type ApplicationStatus =
  | 'Applied'
  | 'Screening'
  | 'Interview'
  | 'Offer'
  | 'Rejected';

export interface DashboardMetrics {
  totalApplications: number;
  interviews: number;
  pendingApplications: number;
  resumeMatchScore: number;
}

export interface RecentApplication {
  id: string;
  company: string;
  role: string;
  location: string;
  appliedDate: string;
  status: ApplicationStatus;
  matchScore: number;
}

export interface UpcomingDeadline {
  id: string;
  title: string;
  company: string;
  dueDate: string;
  daysRemaining: number;
  category: 'Application' | 'Assessment' | 'Interview';
}

export interface SkillReadinessItem {
  id: string;
  skill: string;
  category: string;
  readinessPercent: number;
  targetRoleRelevance: 'High' | 'Medium';
}

export interface DashboardMockData {
  metrics: DashboardMetrics;
  recentApplications: RecentApplication[];
  upcomingDeadlines: UpcomingDeadline[];
  skillReadiness: SkillReadinessItem[];
}
