import { Briefcase } from 'lucide-react';
import { PlaceholderPage } from '@/components/common/PlaceholderPage';

export function ApplicationsPage() {
  return (
    <PlaceholderPage
      title="Applications"
      description="Manage your internship and job applications, stages, and interview deadlines."
      milestoneLabel="Planned Module"
      icon={<Briefcase className="h-6 w-6" />}
      plannedCapabilities={[
        'Full CRUD application tracker persisted in MongoDB.',
        'Interview stage timeline and deadline reminders.',
        'Filtering by status, company, and match score.',
      ]}
    />
  );
}
