import { Sparkles } from 'lucide-react';
import { PlaceholderPage } from '@/components/common/PlaceholderPage';

export function ResumeAssistantPage() {
  return (
    <PlaceholderPage
      title="Resume Assistant"
      description="Refine resume bullet points with AI-assisted impact and clarity suggestions."
      milestoneLabel="Planned Module"
      icon={<Sparkles className="h-6 w-6" />}
      plannedCapabilities={[
        'Context-aware bullet point rewriting tailored to target roles.',
        'Quantifiable impact and action-verb recommendations via Gemini API.',
        'Side-by-side comparison before applying edits.',
      ]}
    />
  );
}
