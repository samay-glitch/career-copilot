export interface SkillDictionary {
  languages: string[];
  frameworks: string[];
  libraries: string[];
  databases: string[];
  tools: string[];
  other: string[];
}

export const SKILL_DICTIONARY: SkillDictionary = {
  languages: [
    'TypeScript',
    'JavaScript',
    'Python',
    'Java',
    'C++',
    'C#',
    'Go',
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

const SKILL_ALIASES: Record<string, string> = {
  ts: 'TypeScript',
  js: 'JavaScript',
  'node': 'Node.js',
  'nodejs': 'Node.js',
  'reactjs': 'React',
  'react.js': 'React',
  'nextjs': 'Next.js',
  'vuejs': 'Vue.js',
  'express': 'Express.js',
  'expressjs': 'Express.js',
  'golang': 'Go',
  'postgres': 'PostgreSQL',
  'mongo': 'MongoDB',
  'k8s': 'Kubernetes',
  'gcp': 'Google Cloud',
  'tailwind': 'Tailwind CSS',
  'tailwindcss': 'Tailwind CSS',
  'rest': 'REST APIs',
  'rest api': 'REST APIs',
  'restful apis': 'REST APIs',
  'oop': 'Object-Oriented Programming',
  'ci cd': 'CI/CD',
};

const CANONICAL_BY_LOWER = new Map<string, string>();
for (const list of Object.values(SKILL_DICTIONARY)) {
  for (const skill of list) {
    CANONICAL_BY_LOWER.set(skill.toLowerCase(), skill);
  }
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function normalizeSkillName(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) {
    return '';
  }
  const lower = trimmed.toLowerCase();
  if (SKILL_ALIASES[lower]) {
    return SKILL_ALIASES[lower];
  }
  if (CANONICAL_BY_LOWER.has(lower)) {
    return CANONICAL_BY_LOWER.get(lower)!;
  }
  return trimmed;
}

export function deduplicateSkills(skills: string[]): string[] {
  const seen = new Map<string, string>();
  for (const raw of skills) {
    const canonical = normalizeSkillName(raw);
    if (!canonical) {
      continue;
    }
    const key = canonical.toLowerCase();
    if (!seen.has(key)) {
      seen.set(key, canonical);
    }
  }
  return Array.from(seen.values());
}

export function matchTermInText(text: string, term: string): boolean {
  const escaped = escapeRegExp(term);
  const pattern = new RegExp(`(^|[^a-zA-Z0-9+#])${escaped}(?=$|[^a-zA-Z0-9+#])`, 'i');
  return pattern.test(text);
}

export function extractCategorizedSkills(text: string): SkillDictionary {
  const result: SkillDictionary = {
    languages: [],
    frameworks: [],
    libraries: [],
    databases: [],
    tools: [],
    other: [],
  };

  const categoryByCanonical = new Map<string, keyof SkillDictionary>();
  (Object.keys(SKILL_DICTIONARY) as Array<keyof SkillDictionary>).forEach((category) => {
    for (const skill of SKILL_DICTIONARY[category]) {
      categoryByCanonical.set(skill.toLowerCase(), category);
      if (matchTermInText(text, skill)) {
        result[category].push(skill);
      }
    }
  });

  // Also check aliases in text and map them to their canonical category
  for (const [alias, canonical] of Object.entries(SKILL_ALIASES)) {
    if (matchTermInText(text, alias)) {
      const category = categoryByCanonical.get(canonical.toLowerCase());
      if (category && !result[category].includes(canonical)) {
        result[category].push(canonical);
      }
    }
  }

  return result;
}

export function flattenSkillDictionary(skills: SkillDictionary): string[] {
  return deduplicateSkills([
    ...skills.languages,
    ...skills.frameworks,
    ...skills.libraries,
    ...skills.databases,
    ...skills.tools,
    ...skills.other,
  ]);
}
