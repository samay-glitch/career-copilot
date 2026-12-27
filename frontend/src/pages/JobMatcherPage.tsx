import { Target } from 'lucide-react';
import { PlaceholderPage } from '@/components/common/PlaceholderPage';

export function JobMatcherPage() {
  return (
    <PlaceholderPage
      title="Job Matcher"
      description="Compare your resume against target job descriptions to quantify role fit."
      milestoneLabel="Planned Module"
      icon={<Target className="h-6 w-6" />}
      plannedCapabilities={[
        'Job description parsing and requirement extraction.',
        'Resume-to-role match scoring and keyword alignment.',
        'Actionable skill gap identification per target role.',
      ]}
    />
  );
}
