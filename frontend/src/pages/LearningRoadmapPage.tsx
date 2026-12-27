import { Map } from 'lucide-react';
import { PlaceholderPage } from '@/components/common/PlaceholderPage';

export function LearningRoadmapPage() {
  return (
    <PlaceholderPage
      title="Learning Roadmap"
      description="Personalized study plans to close skill gaps for your target engineering roles."
      milestoneLabel="Planned Module"
      icon={<Map className="h-6 w-6" />}
      plannedCapabilities={[
        'Skill gap prioritization based on target job descriptions.',
        'Milestone-based learning tracks with progress tracking.',
        'Curated topic recommendations powered by Gemini API.',
      ]}
    />
  );
}
