import type {
  ResumeEducationItem,
  ResumeExperienceItem,
  ResumeExtractionConfidence,
  ResumeParsedData,
  ResumePersonalInfo,
  ResumeProjectItem,
  ResumeSkills,
} from '../models/Resume';

type SectionKey = 'header' | 'education' | 'experience' | 'projects' | 'skills' | 'other';

const SECTION_PATTERNS: Array<{ key: SectionKey; pattern: RegExp }> = [
  {
    key: 'education',
    pattern: /^(education|academic background|academics|qualifications)$/i,
  },
  {
    key: 'experience',
    pattern:
      /^(experience|work experience|professional experience|employment|internships|internship experience|career history)$/i,
  },
  {
    key: 'projects',
    pattern: /^(projects|personal projects|academic projects|key projects|selected projects)$/i,
  },
  {
    key: 'skills',
    pattern:
      /^(skills|technical skills|core competencies|technologies|tech stack|skills & tools)$/i,
  },
  {
    key: 'other',
    pattern:
      /^(summary|profile|objective|certifications|achievements|awards|publications|extracurriculars|leadership)$/i,
  },
];

const SKILL_DICTIONARY: Record<keyof ResumeSkills, string[]> = {
  languages: [
    'TypeScript',
    'JavaScript',
    'Python',
    'Java',
    'C++',
    'C#',
    'Go',
    'Golang',
    'Rust',
    'Ruby',
    'PHP',
    'Swift',
    'Kotlin',
    'Scala',
    'SQL',
    'HTML',
    'CSS',
    'Bash',
    'C',
  ],
  frameworks: [
    'React',
    'Next.js',
    'Angular',
    'Vue.js',
    'Svelte',
    'Express.js',
    'Express',
    'NestJS',
    'Fastify',
    'Django',
    'Flask',
    'FastAPI',
    'Spring Boot',
    'ASP.NET',
    'Ruby on Rails',
    'Tailwind CSS',
    'Bootstrap',
  ],
  libraries: [
    'Node.js',
    'Redux',
    'Zustand',
    'React Query',
    'TanStack Query',
    'Mongoose',
    'Prisma',
    'TypeORM',
    'Axios',
    'Zod',
    'Pandas',
    'NumPy',
    'PyTorch',
    'TensorFlow',
    'scikit-learn',
    'GraphQL',
    'Socket.IO',
    'Jest',
    'Vitest',
    'Playwright',
  ],
  databases: [
    'MongoDB',
    'PostgreSQL',
    'MySQL',
    'SQLite',
    'Redis',
    'DynamoDB',
    'Firebase',
    'Firestore',
    'Supabase',
    'Cassandra',
    'Elasticsearch',
  ],
  tools: [
    'Git',
    'GitHub',
    'GitLab',
    'Docker',
    'Kubernetes',
    'AWS',
    'Google Cloud',
    'GCP',
    'Azure',
    'Vercel',
    'Netlify',
    'Cloudflare',
    'Linux',
    'Vite',
    'Webpack',
    'CI/CD',
    'GitHub Actions',
    'Postman',
    'Figma',
    'Jira',
  ],
  other: [
    'REST APIs',
    'Microservices',
    'System Design',
    'Data Structures',
    'Algorithms',
    'Object-Oriented Programming',
    'Agile',
    'Scrum',
    'Unit Testing',
    'JWT',
    'OAuth',
  ],
};

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function matchSkillInText(text: string, skill: string): boolean {
  const escaped = escapeRegExp(skill);
  const pattern = new RegExp(`(^|[^a-zA-Z0-9+#.])${escaped}(?=$|[^a-zA-Z0-9+#.])`, 'i');
  return pattern.test(text);
}

function extractSkills(text: string): ResumeSkills {
  const result: ResumeSkills = {
    languages: [],
    frameworks: [],
    libraries: [],
    databases: [],
    tools: [],
    other: [],
  };

  (Object.keys(SKILL_DICTIONARY) as Array<keyof ResumeSkills>).forEach((category) => {
    const matched = new Set<string>();
    for (const skill of SKILL_DICTIONARY[category]) {
      if (matchSkillInText(text, skill)) {
        matched.add(skill);
      }
    }
    result[category] = Array.from(matched);
  });

  return result;
}

function splitIntoSections(text: string): Record<SectionKey, string[]> {
  const sections: Record<SectionKey, string[]> = {
    header: [],
    education: [],
    experience: [],
    projects: [],
    skills: [],
    other: [],
  };

  let currentSection: SectionKey = 'header';
  const lines = text.split('\n');

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      if (sections[currentSection].length > 0) {
        sections[currentSection].push('');
      }
      continue;
    }

    const cleanedHeading = line.replace(/[:\-–—_]+$/g, '').trim();
    const matchedSection = SECTION_PATTERNS.find((entry) =>
      entry.pattern.test(cleanedHeading),
    );

    if (matchedSection) {
      currentSection = matchedSection.key;
      continue;
    }

    sections[currentSection].push(line);
  }

  return sections;
}

function normalizeUrl(raw: string): string {
  if (/^https?:\/\//i.test(raw)) {
    return raw;
  }
  return `https://${raw}`;
}

function extractPersonalInfo(text: string, headerLines: string[]): ResumePersonalInfo {
  const info: ResumePersonalInfo = {};

  const emailMatch = text.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  if (emailMatch) {
    info.email = emailMatch[0].toLowerCase();
  }

  const phoneMatch = text.match(
    /(?:\+?\d{1,3}[\s.-]?)?(?:\(\d{3}\)|\d{3})[\s.-]?\d{3}[\s.-]?\d{4}/,
  );
  if (phoneMatch) {
    info.phone = phoneMatch[0].trim();
  }

  const linkedinMatch = text.match(
    /(?:https?:\/\/)?(?:www\.)?linkedin\.com\/in\/[a-zA-Z0-9_-]+\/?/i,
  );
  if (linkedinMatch) {
    info.linkedinUrl = normalizeUrl(linkedinMatch[0]);
  }

  const githubMatch = text.match(
    /(?:https?:\/\/)?(?:www\.)?github\.com\/[a-zA-Z0-9_-]+\/?/i,
  );
  if (githubMatch) {
    info.githubUrl = normalizeUrl(githubMatch[0]);
  }

  const allUrls = text.match(/https?:\/\/[^\s|,;)]+/gi) ?? [];
  const portfolioCandidate = allUrls.find(
    (url) =>
      !/linkedin\.com/i.test(url) &&
      !/github\.com/i.test(url) &&
      !/mailto:/i.test(url),
  );
  if (portfolioCandidate) {
    info.portfolioUrl = portfolioCandidate.replace(/[.,;)]+$/, '');
  }

  const nonEmptyHeader = headerLines.filter((l) => l.length > 0);
  for (const line of nonEmptyHeader.slice(0, 4)) {
    const looksLikeContact =
      /@|https?:\/\/|linkedin\.com|github\.com|\d{3}[\s.-]\d{3}/i.test(line);
    if (!looksLikeContact && line.length >= 2 && line.length <= 60) {
      const wordCount = line.split(/\s+/).length;
      if (wordCount >= 2 && wordCount <= 5 && /^[a-zA-Z.\s'-]+$/.test(line)) {
        info.fullName = line;
        break;
      }
    }
  }

  const locationLine = nonEmptyHeader
    .slice(0, 6)
    .join(' | ')
    .match(/\b([A-Z][a-zA-Z\s]+,\s*(?:[A-Z]{2}|[A-Z][a-zA-Z\s]+))\b/);
  if (locationLine && !/@/.test(locationLine[1])) {
    info.location = locationLine[1].trim();
  }

  return info;
}

function groupBlocks(lines: string[]): string[][] {
  const blocks: string[][] = [];
  let current: string[] = [];

  for (const line of lines) {
    if (!line) {
      if (current.length > 0) {
        blocks.push(current);
        current = [];
      }
      continue;
    }
    current.push(line);
  }
  if (current.length > 0) {
    blocks.push(current);
  }
  return blocks;
}

function extractEducation(lines: string[]): ResumeEducationItem[] {
  const blocks = groupBlocks(lines);
  if (blocks.length === 0) {
    return [];
  }

  const items: ResumeEducationItem[] = [];
  const degreeRegex =
    /(?:^|[\s,(])(B\.?S\.?|B\.?Sc\.?|B\.?Tech\.?|B\.?E\.?|M\.?S\.?|M\.?Sc\.?|M\.?Tech\.?|Ph\.?D\.?|Bachelor(?:'s)?|Master(?:'s)?|Associate(?:'s)?|MBA)(?=$|[\s,)|–-])/i;

  for (const block of blocks) {
    const joined = block.join(' ');
    const item: ResumeEducationItem = {};

    const institutionLine = block.find((l) =>
      /\b(University|College|Institute|School|Academy|Polytechnic)\b/i.test(l),
    );
    if (institutionLine) {
      item.institution = institutionLine.replace(/\s*\|\s*.*$/, '').slice(0, 200);
    } else if (block[0]) {
      item.institution = block[0].slice(0, 200);
    }

    const degreeLine = block.find((l) => degreeRegex.test(l));
    if (degreeLine) {
      const degreeMatch = degreeLine.match(degreeRegex);
      if (degreeMatch?.[1]) {
        item.degree = degreeMatch[1].trim();
      }
      const fieldMatch = degreeLine.match(
        /(?:in|of)\s+([A-Za-z\s&]+?)(?=\s*(?:\||,|–|-|\(|$|\d{4}))/i,
      );
      if (fieldMatch?.[1]) {
        item.fieldOfStudy = fieldMatch[1].trim().slice(0, 160);
      }
    }

    const years = joined.match(/\b(19\d{2}|20\d{2})\b/g);
    if (years && years.length >= 2) {
      item.startYear = years[0];
      item.endYear = years[1];
    } else if (years && years.length === 1) {
      item.endYear = years[0];
    }

    const gradeMatch = joined.match(
      /(?:CGPA|GPA|Grade)[:\s]*(\d+(?:\.\d+)?(?:\s*\/\s*\d+(?:\.\d+)?)?)/i,
    );
    if (gradeMatch?.[1]) {
      item.grade = gradeMatch[1].trim();
    }

    if (item.institution || item.degree || item.fieldOfStudy) {
      items.push(item);
    }
  }

  return items;
}

const DURATION_REGEX =
  /((?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+\d{4}\s*(?:–|-|—|to)\s*(?:Present|Current|(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+\d{4})|\d{4}\s*(?:–|-|—|to)\s*(?:Present|Current|\d{4}))/i;

function extractExperience(lines: string[]): ResumeExperienceItem[] {
  const blocks = groupBlocks(lines);
  const items: ResumeExperienceItem[] = [];

  for (const block of blocks) {
    if (block.length === 0) {
      continue;
    }

    const item: ResumeExperienceItem = {};
    const headerLine = block[0];
    const durationMatch = block.join(' ').match(DURATION_REGEX);
    if (durationMatch) {
      item.duration = durationMatch[1].trim();
    }

    const cleanHeader = headerLine.replace(DURATION_REGEX, '').trim();
    const parts = cleanHeader.split(/\s*(?:\||—|–| - | @ | at )\s*/);
    if (parts.length >= 2) {
      item.role = parts[0].trim().slice(0, 160);
      item.organization = parts[1].trim().slice(0, 200);
    } else if (cleanHeader) {
      item.role = cleanHeader.slice(0, 160);
      if (block[1] && !block[1].startsWith('•') && !block[1].startsWith('-')) {
        item.organization = block[1].replace(DURATION_REGEX, '').trim().slice(0, 200);
      }
    }

    const descriptionLines = block.slice(1).filter((line) => {
      if (item.organization && line.includes(item.organization) && !line.startsWith('•')) {
        return false;
      }
      return true;
    });

    if (descriptionLines.length > 0) {
      item.description = descriptionLines.join('\n').slice(0, 2500);
    }

    if (item.role || item.organization) {
      items.push(item);
    }
  }

  return items;
}

function extractProjects(lines: string[]): ResumeProjectItem[] {
  const blocks = groupBlocks(lines);
  const items: ResumeProjectItem[] = [];

  for (const block of blocks) {
    if (block.length === 0) {
      continue;
    }

    const firstLine = block[0];
    const [rawName, inlineTech] = firstLine.split(/\s*\|\s*/);
    const name = rawName?.trim().slice(0, 160);
    const bodyText = block.slice(1).join('\n').trim();
    const fullBlockText = `${inlineTech ?? ''}\n${bodyText}`;

    const matchedSkills = extractSkills(fullBlockText);
    const technologies = Array.from(
      new Set([
        ...matchedSkills.languages,
        ...matchedSkills.frameworks,
        ...matchedSkills.libraries,
        ...matchedSkills.databases,
        ...matchedSkills.tools,
      ]),
    );

    if (name) {
      items.push({
        name,
        ...(bodyText ? { description: bodyText.slice(0, 2500) } : {}),
        technologies,
      });
    }
  }

  return items;
}

function computeConfidence(parsed: Omit<ResumeParsedData, 'confidence' | 'isManuallyEdited'>): ResumeExtractionConfidence {
  const personalFields = [
    parsed.personalInfo.fullName,
    parsed.personalInfo.email,
    parsed.personalInfo.phone,
    parsed.personalInfo.linkedinUrl || parsed.personalInfo.githubUrl,
  ].filter(Boolean).length;

  const personalInfo = Number((personalFields / 4).toFixed(2));
  const education = parsed.education.length > 0 ? 0.85 : 0;
  const experience = parsed.experience.length > 0 ? 0.8 : 0;
  const projects = parsed.projects.length > 0 ? 0.8 : 0;

  const totalSkills =
    parsed.skills.languages.length +
    parsed.skills.frameworks.length +
    parsed.skills.libraries.length +
    parsed.skills.databases.length +
    parsed.skills.tools.length +
    parsed.skills.other.length;

  const skills = totalSkills >= 5 ? 0.9 : totalSkills > 0 ? 0.6 : 0;

  const overall = Number(
    ((personalInfo + education + experience + projects + skills) / 5).toFixed(2),
  );

  return {
    overall,
    personalInfo,
    education,
    experience,
    projects,
    skills,
  };
}

export function parseResumeText(extractedText: string): ResumeParsedData {
  const sections = splitIntoSections(extractedText);
  const personalInfo = extractPersonalInfo(extractedText, sections.header);
  const education = extractEducation(sections.education);
  const experience = extractExperience(sections.experience);
  const projects = extractProjects(sections.projects);
  const skills = extractSkills(extractedText);

  const partial = {
    personalInfo,
    education,
    experience,
    projects,
    skills,
  };

  return {
    ...partial,
    confidence: computeConfidence(partial),
    isManuallyEdited: false,
  };
}
