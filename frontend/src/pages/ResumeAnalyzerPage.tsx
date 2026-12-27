import { FileSearch } from 'lucide-react';
import { PlaceholderPage } from '@/components/common/PlaceholderPage';

export function ResumeAnalyzerPage() {
  return (
    <PlaceholderPage
      title="Resume Analyzer"
      description="Upload PDF/DOCX resumes to extract skills, experience, and ATS readiness."
      milestoneLabel="Planned Module"
      icon={<FileSearch className="h-6 w-6" />}
      plannedCapabilities={[
        'PDF and DOCX resume upload with structured text extraction.',
        'Automated skill, project, and education parsing.',
        'Gemini-powered contextual resume feedback and section scoring.',
      ]}
    />
  );
}
