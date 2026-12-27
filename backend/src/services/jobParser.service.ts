import type { JobExtractedRequirements, JobType } from '../models/Job';
import {
  deduplicateSkills,
  extractCategorizedSkills,
  flattenSkillDictionary,
} from '../utils/skills';

type JobSectionKey =
  | 'general'
  | 'required'
  | 'preferred'
  | 'responsibilities'
  | 'qualifications';

const SECTION_PATTERNS: Array<{ key: JobSectionKey; pattern: RegExp }> = [
  {
    key: 'preferred',
    pattern:
      /^(preferred qualifications|nice to have|bonus|bonus points|preferred skills|plus|desired|optional qualifications)$/i,
  },
  {
    key: 'required',
    pattern:
      /^(requirements|required qualifications|minimum qualifications|basic qualifications|what you bring|who you are|must have|required skills|qualifications|skills)$/i,
  },
  {
    key: 'responsibilities',
    pattern:
      /^(responsibilities|what you will do|what you'll do|role overview|key responsibilities|your impact|duties)$/i,
  },
];

const STOP_WORDS = new Set([
  'with',
  'that',
  'this',
  'from',
  'will',
  'your',
  'have',
  'work',
  'team',
  'experience',
  'skills',
  'ability',
  'strong',
  'using',
  'build',
  'building',
  'develop',
  'development',
  'software',
  'engineering',
  'engineer',
  'intern',
  'internship',
  'role',
  'requirements',
  'preferred',
  'required',
  'including',
  'such',
  'about',
  'into',
  'their',
  'they',
  'other',
  'more',
  'than',
]);

function splitJobSections(description: string): Record<JobSectionKey, string[]> {
  const sections: Record<JobSectionKey, string[]> = {
    general: [],
    required: [],
    preferred: [],
    responsibilities: [],
    qualifications: [],
  };

  let current: JobSectionKey = 'general';
  const lines = description
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n');

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      continue;
    }

    const cleanedHeading = line.replace(/[:\-–—_]+$/g, '').trim();
    const matched = SECTION_PATTERNS.find((entry) => entry.pattern.test(cleanedHeading));
    if (matched) {
      current = matched.key;
      continue;
    }

    sections[current].push(line);
  }

  return sections;
}

function cleanBullet(line: string): string {
  return line.replace(/^[•\-*▪◦‣]\s*/, '').trim();
}

function extractQualifications(lines: string[]): string[] {
  const qualificationPattern =
    /\b(bachelor|master|ph\.?d|b\.?s\.?|b\.?tech|m\.?s\.?|degree|computer science|software engineering|currently enrolled|pursuing|university|college|graduation)\b/i;

  const matched = new Set<string>();
  for (const line of lines) {
    const cleaned = cleanBullet(line);
    if (cleaned.length >= 8 && qualificationPattern.test(cleaned)) {
      matched.add(cleaned.slice(0, 240));
    }
  }
  return Array.from(matched).slice(0, 10);
}

function extractExperienceRequirements(lines: string[]): string[] {
  const expPattern =
    /\b(\d+\+?\s*(?:years?|yrs?)\s+(?:of\s+)?experience|prior internship|hands-on experience|experience with|proficiency in|familiarity with|track record)\b/i;

  const matched = new Set<string>();
  for (const line of lines) {
    const cleaned = cleanBullet(line);
    if (cleaned.length >= 8 && expPattern.test(cleaned)) {
      matched.add(cleaned.slice(0, 240));
    }
  }
  return Array.from(matched).slice(0, 10);
}

function extractResponsibilities(lines: string[]): string[] {
  const matched = new Set<string>();
  for (const line of lines) {
    const cleaned = cleanBullet(line);
    if (cleaned.length >= 10) {
      matched.add(cleaned.slice(0, 240));
    }
  }
  return Array.from(matched).slice(0, 12);
}

function extractKeywords(description: string, knownSkills: string[]): string[] {
  const tokenCounts = new Map<string, number>();
  const words = description.toLowerCase().match(/[a-z][a-z0-9.+#/-]{2,}/g) ?? [];

  for (const word of words) {
    const cleaned = word.replace(/^[./-]+|[.,;:/-]+$/g, '');
    if (cleaned.length < 3 || STOP_WORDS.has(cleaned)) {
      continue;
    }
    tokenCounts.set(cleaned, (tokenCounts.get(cleaned) ?? 0) + 1);
  }

  const topTerms = Array.from(tokenCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 12)
    .map(([term]) => term);

  return deduplicateSkills([...knownSkills, ...topTerms]).slice(0, 20);
}

export function inferJobTypeFromText(description: string): JobType | undefined {
  if (/\b(intern|internship|co-op|summer\s+20\d{2})\b/i.test(description)) {
    return 'internship';
  }
  if (/\b(full[-\s]?time)\b/i.test(description)) {
    return 'full-time';
  }
  if (/\b(part[-\s]?time)\b/i.test(description)) {
    return 'part-time';
  }
  if (/\b(contract|freelance|contractor)\b/i.test(description)) {
    return 'contract';
  }
  return undefined;
}

export function parseJobDescription(description: string): JobExtractedRequirements {
  const normalized = description.trim();
  if (!normalized) {
    return {
      requiredSkills: [],
      preferredSkills: [],
      languages: [],
      frameworksAndLibraries: [],
      databases: [],
      toolsAndPlatforms: [],
      qualifications: [],
      experienceRequirements: [],
      responsibilities: [],
      keywords: [],
    };
  }

  const sections = splitJobSections(normalized);
  const allCategorized = extractCategorizedSkills(normalized);
  const allKnownSkills = flattenSkillDictionary(allCategorized);

  const requiredText = sections.required.join('\n');
  const preferredText = sections.preferred.join('\n');

  let requiredSkills = requiredText
    ? flattenSkillDictionary(extractCategorizedSkills(requiredText))
    : [];
  const preferredSkillsRaw = preferredText
    ? flattenSkillDictionary(extractCategorizedSkills(preferredText))
    : [];

  // Also detect inline "preferred / nice to have / bonus" lines outside dedicated sections
  const inlinePreferredLines = [...sections.general, ...sections.required].filter((line) =>
    /\b(preferred|nice to have|bonus|plus|desired)\b/i.test(line),
  );
  const inlinePreferredSkills = inlinePreferredLines.length
    ? flattenSkillDictionary(extractCategorizedSkills(inlinePreferredLines.join('\n')))
    : [];

  const preferredSkills = deduplicateSkills([
    ...preferredSkillsRaw,
    ...inlinePreferredSkills,
  ]);

  if (requiredSkills.length === 0) {
    const preferredSet = new Set(preferredSkills.map((s) => s.toLowerCase()));
    requiredSkills = allKnownSkills.filter((s) => !preferredSet.has(s.toLowerCase()));
  } else {
    const requiredSet = new Set(requiredSkills.map((s) => s.toLowerCase()));
    // Keep required and preferred cleanly separated
    const filteredPreferred = preferredSkills.filter(
      (s) => !requiredSet.has(s.toLowerCase()),
    );
    preferredSkills.splice(0, preferredSkills.length, ...filteredPreferred);
  }

  const allLines = [
    ...sections.required,
    ...sections.preferred,
    ...sections.general,
    ...sections.responsibilities,
  ];

  const qualifications = extractQualifications(allLines);
  const experienceRequirements = extractExperienceRequirements(allLines);
  const responsibilities = extractResponsibilities(
    sections.responsibilities.length > 0 ? sections.responsibilities : [],
  );
  const keywords = extractKeywords(normalized, allKnownSkills);

  return {
    requiredSkills,
    preferredSkills,
    languages: allCategorized.languages,
    frameworksAndLibraries: deduplicateSkills([
      ...allCategorized.frameworks,
      ...allCategorized.libraries,
    ]),
    databases: allCategorized.databases,
    toolsAndPlatforms: allCategorized.tools,
    qualifications,
    experienceRequirements,
    responsibilities,
    keywords,
  };
}
