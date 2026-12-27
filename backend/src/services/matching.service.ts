import {
  DETERMINISTIC_ANALYSIS_DISCLAIMER,
  MATCH_SCORING_WEIGHTS,
  type MatchScoringWeights,
} from '../config/scoring';
import type { JobExtractedRequirements } from '../models/Job';
import type {
  AnalysisRecommendations,
  ExperienceAnalysis,
  KeywordAnalysis,
  ScoreBreakdown,
} from '../models/JobAnalysis';
import type { ResumeParsedData } from '../models/Resume';
import {
  deduplicateSkills,
  extractCategorizedSkills,
  flattenSkillDictionary,
  matchTermInText,
} from '../utils/skills';

export interface MatchComputationResult {
  overallScore: number;
  scoreBreakdown: ScoreBreakdown;
  matchedSkills: string[];
  missingRequiredSkills: string[];
  missingPreferredSkills: string[];
  matchedQualifications: string[];
  missingQualifications: string[];
  relevantEducation: string[];
  experienceAnalysis: ExperienceAnalysis;
  keywordAnalysis: KeywordAnalysis;
  recommendations: AnalysisRecommendations;
  disclaimer: string;
}

const TOKEN_STOPWORDS = new Set([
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
  'and',
  'the',
  'for',
  'are',
  'you',
  'our',
  'in',
  'to',
  'of',
  'on',
  'as',
  'or',
  'an',
  'be',
  'by',
]);

function tokenizeMeaningfulTerms(text: string): Set<string> {
  const tokens = text.toLowerCase().match(/[a-z0-9+#.]{3,}/g) ?? [];
  const filtered = new Set<string>();
  for (const token of tokens) {
    if (!TOKEN_STOPWORDS.has(token)) {
      filtered.add(token);
    }
  }
  return filtered;
}

function collectResumeSkills(
  parsedData: ResumeParsedData,
  extractedText: string,
): Set<string> {
  const fromParsed = parsedData.skills
    ? flattenSkillDictionary(parsedData.skills)
    : [];
  const fromProjects = (parsedData.projects ?? []).flatMap(
    (p) => p.technologies ?? [],
  );
  const fromText = extractedText
    ? flattenSkillDictionary(extractCategorizedSkills(extractedText))
    : [];

  const all = deduplicateSkills([...fromParsed, ...fromProjects, ...fromText]);
  return new Set(all.map((s) => s.toLowerCase()));
}

function scoreSkillsDimension(
  jobSkillsRaw: string[],
  resumeSkillSet: Set<string>,
  weight: number,
  label: string,
): {
  matched: string[];
  missing: string[];
  score: number;
  explanation: string;
} {
  const jobSkills = deduplicateSkills(jobSkillsRaw);
  if (jobSkills.length === 0) {
    const neutralScore = Math.round(weight * 0.5);
    return {
      matched: [],
      missing: [],
      score: neutralScore,
      explanation: `No explicit ${label.toLowerCase()} were extracted from this job description (neutral baseline applied).`,
    };
  }

  const matched: string[] = [];
  const missing: string[] = [];

  for (const skill of jobSkills) {
    if (resumeSkillSet.has(skill.toLowerCase())) {
      matched.push(skill);
    } else {
      missing.push(skill);
    }
  }

  const ratio = matched.length / jobSkills.length;
  const score = Math.round(ratio * weight);

  return {
    matched,
    missing,
    score,
    explanation: `Matched ${matched.length} of ${jobSkills.length} ${label.toLowerCase()} (${Math.round(ratio * 100)}%).`,
  };
}

function evaluateEducation(
  qualifications: string[],
  parsedData: ResumeParsedData,
  weight: number,
): {
  matchedQualifications: string[];
  missingQualifications: string[];
  relevantEducation: string[];
  score: number;
  explanation: string;
} {
  const educationItems = parsedData.education ?? [];
  const relevantEducation = educationItems
    .map((edu) =>
      [edu.degree, edu.fieldOfStudy, edu.institution]
        .filter(Boolean)
        .join(' — '),
    )
    .filter((s) => s.length > 0);

  if (qualifications.length === 0) {
    const score = educationItems.length > 0 ? weight : Math.round(weight * 0.5);
    return {
      matchedQualifications: [],
      missingQualifications: [],
      relevantEducation,
      score,
      explanation:
        educationItems.length > 0
          ? 'No specific educational qualifications were listed; your resume includes education details.'
          : 'No specific educational qualifications were listed in the job description.',
    };
  }

  const resumeEduText = educationItems
    .map((e) => `${e.degree ?? ''} ${e.fieldOfStudy ?? ''} ${e.institution ?? ''}`)
    .join(' ')
    .toLowerCase();

  const hasBachelorOrHigher =
    /\b(b\.?s\.?|b\.?sc|b\.?tech|b\.?e\.?|bachelor|m\.?s\.?|m\.?tech|master|ph\.?d|mba)\b/i.test(
      resumeEduText,
    );
  const hasMasterOrHigher =
    /\b(m\.?s\.?|m\.?sc|m\.?tech|master|ph\.?d)\b/i.test(resumeEduText);

  const matchedQualifications: string[] = [];
  const missingQualifications: string[] = [];

  for (const qual of qualifications) {
    const qualLower = qual.toLowerCase();
    let isMatched = false;

    if (/\b(master|m\.?s\.?|ph\.?d)\b/i.test(qualLower)) {
      isMatched = hasMasterOrHigher;
    } else if (
      /\b(bachelor|b\.?s\.?|b\.?tech|degree|enrolled|pursuing|university|college)\b/i.test(
        qualLower,
      )
    ) {
      isMatched = hasBachelorOrHigher || educationItems.length > 0;
    }

    if (!isMatched) {
      const qualTerms = tokenizeMeaningfulTerms(qual);
      const eduTerms = tokenizeMeaningfulTerms(resumeEduText);
      let overlap = 0;
      for (const t of qualTerms) {
        if (eduTerms.has(t)) {
          overlap += 1;
        }
      }
      if (overlap >= 2) {
        isMatched = true;
      }
    }

    if (isMatched) {
      matchedQualifications.push(qual);
    } else {
      missingQualifications.push(qual);
    }
  }

  const ratio = matchedQualifications.length / qualifications.length;
  const score = Math.round(ratio * weight);

  return {
    matchedQualifications,
    missingQualifications,
    relevantEducation,
    score,
    explanation: `Matched ${matchedQualifications.length} of ${qualifications.length} extracted qualification requirements.`,
  };
}

function evaluateExperience(
  jobRequirements: JobExtractedRequirements,
  parsedData: ResumeParsedData,
  weight: number,
): {
  analysis: ExperienceAnalysis;
  score: number;
  explanation: string;
} {
  const experienceItems = parsedData.experience ?? [];
  const projectItems = parsedData.projects ?? [];

  const relevantRoles = experienceItems
    .map((exp) =>
      [exp.role, exp.organization, exp.duration].filter(Boolean).join(' • '),
    )
    .filter((s) => s.length > 0);

  const resumeWorkText = [
    ...experienceItems.map(
      (e) => `${e.role ?? ''} ${e.organization ?? ''} ${e.description ?? ''}`,
    ),
    ...projectItems.map(
      (p) => `${p.name ?? ''} ${p.description ?? ''} ${(p.technologies ?? []).join(' ')}`,
    ),
  ].join('\n');

  const resumeTokens = tokenizeMeaningfulTerms(resumeWorkText);
  const targets = [
    ...jobRequirements.experienceRequirements,
    ...jobRequirements.responsibilities,
  ];

  if (targets.length === 0) {
    const score =
      experienceItems.length > 0
        ? weight
        : projectItems.length > 0
          ? Math.round(weight * 0.7)
          : Math.round(weight * 0.35);

    return {
      analysis: {
        relevantRoles,
        matchingResponsibilities: [],
        missingExperienceRequirements: [],
        summary:
          relevantRoles.length > 0
            ? `Found ${relevantRoles.length} experience entry(ies) on your resume.`
            : 'No formal work experience entries were found; projects were considered where available.',
      },
      score,
      explanation:
        'Job description did not list explicit experience bullets; scored based on available resume experience and projects.',
    };
  }

  if (resumeTokens.size === 0) {
    return {
      analysis: {
        relevantRoles: [],
        matchingResponsibilities: [],
        missingExperienceRequirements: targets.slice(0, 6),
        summary: 'No experience or project descriptions were detected on the selected resume.',
      },
      score: 0,
      explanation: '0% experience alignment because no experience or project text was detected.',
    };
  }

  const matchingResponsibilities: string[] = [];
  const missingExperienceRequirements: string[] = [];

  for (const target of targets) {
    const targetTokens = tokenizeMeaningfulTerms(target);
    if (targetTokens.size === 0) {
      continue;
    }
    let overlapCount = 0;
    for (const token of targetTokens) {
      if (resumeTokens.has(token)) {
        overlapCount += 1;
      }
    }
    const overlapRatio = overlapCount / targetTokens.size;
    if (overlapCount >= 2 || overlapRatio >= 0.3) {
      matchingResponsibilities.push(target);
    } else {
      missingExperienceRequirements.push(target);
    }
  }

  const totalEvaluated =
    matchingResponsibilities.length + missingExperienceRequirements.length;
  const ratio = totalEvaluated > 0 ? matchingResponsibilities.length / totalEvaluated : 0.5;
  const score = Math.round(ratio * weight);

  return {
    analysis: {
      relevantRoles,
      matchingResponsibilities: matchingResponsibilities.slice(0, 8),
      missingExperienceRequirements: missingExperienceRequirements.slice(0, 8),
      summary: `Aligned with ${matchingResponsibilities.length} of ${totalEvaluated} extracted responsibility/experience items.`,
    },
    score,
    explanation: `Matched ${matchingResponsibilities.length} of ${totalEvaluated} experience and responsibility items (${Math.round(ratio * 100)}%).`,
  };
}

function evaluateKeywords(
  keywordsRaw: string[],
  resumeText: string,
  resumeSkillSet: Set<string>,
  weight: number,
): {
  keywordAnalysis: KeywordAnalysis;
  score: number;
  explanation: string;
} {
  const keywords = deduplicateSkills(keywordsRaw);
  if (keywords.length === 0) {
    return {
      keywordAnalysis: { matchedKeywords: [], missingKeywords: [] },
      score: Math.round(weight * 0.5),
      explanation: 'No distinct keywords were extracted from the job description.',
    };
  }

  const matchedKeywords: string[] = [];
  const missingKeywords: string[] = [];

  for (const keyword of keywords) {
    if (
      resumeSkillSet.has(keyword.toLowerCase()) ||
      matchTermInText(resumeText, keyword)
    ) {
      matchedKeywords.push(keyword);
    } else {
      missingKeywords.push(keyword);
    }
  }

  const ratio = matchedKeywords.length / keywords.length;
  const score = Math.round(ratio * weight);

  return {
    keywordAnalysis: {
      matchedKeywords: matchedKeywords.slice(0, 15),
      missingKeywords: missingKeywords.slice(0, 15),
    },
    score,
    explanation: `Found ${matchedKeywords.length} of ${keywords.length} extracted job keywords in your resume.`,
  };
}

function buildRecommendations(
  missingRequiredSkills: string[],
  missingPreferredSkills: string[],
  missingQualifications: string[],
  experienceAnalysis: ExperienceAnalysis,
  parsedData: ResumeParsedData,
): AnalysisRecommendations {
  const prioritySkillsToLearn = [
    ...missingRequiredSkills.slice(0, 5),
    ...missingPreferredSkills.slice(0, 3),
  ];

  const resumeSectionsToImprove: string[] = [];
  if ((parsedData.experience ?? []).length === 0) {
    resumeSectionsToImprove.push(
      'Experience section is empty — add internships, part-time roles, or relevant leadership experience.',
    );
  }
  if ((parsedData.projects ?? []).length === 0) {
    resumeSectionsToImprove.push(
      'Projects section is empty — highlight technical projects demonstrating required stack skills.',
    );
  }
  if ((parsedData.education ?? []).length === 0) {
    resumeSectionsToImprove.push(
      'Education section is missing — include your institution, degree, and expected graduation year.',
    );
  }
  if (missingRequiredSkills.length > 0) {
    resumeSectionsToImprove.push(
      'Skills section — ensure any proficient required technologies are explicitly listed.',
    );
  }

  const experienceClarifications: string[] = [];
  if (experienceAnalysis.missingExperienceRequirements.length > 0) {
    experienceClarifications.push(
      `Clarify experience or projects related to: ${experienceAnalysis.missingExperienceRequirements[0]}`,
    );
  }
  if (missingQualifications.length > 0) {
    experienceClarifications.push(
      `Address qualification requirement where applicable: ${missingQualifications[0]}`,
    );
  }

  const nextSteps: string[] = [];
  if (missingRequiredSkills.length > 0) {
    nextSteps.push(
      `Review missing required skills (${missingRequiredSkills.slice(0, 3).join(', ')}) and build or document hands-on examples.`,
    );
  }
  if (experienceAnalysis.matchingResponsibilities.length > 0) {
    nextSteps.push(
      'Tailor your existing experience bullet points to emphasize measurable impact on matching responsibilities.',
    );
  }
  if (nextSteps.length === 0) {
    nextSteps.push(
      'Your resume covers the extracted baseline requirements well; review formatting and apply when ready.',
    );
  }

  return {
    prioritySkillsToLearn,
    resumeSectionsToImprove,
    experienceClarifications,
    nextSteps,
  };
}

export function matchResumeToJob(
  parsedData: ResumeParsedData,
  resumeExtractedText: string,
  jobRequirements: JobExtractedRequirements,
  weights: MatchScoringWeights = MATCH_SCORING_WEIGHTS,
): MatchComputationResult {
  const resumeSkillSet = collectResumeSkills(parsedData, resumeExtractedText);

  const reqResult = scoreSkillsDimension(
    jobRequirements.requiredSkills ?? [],
    resumeSkillSet,
    weights.requiredSkills,
    'Required skills',
  );

  const prefResult = scoreSkillsDimension(
    jobRequirements.preferredSkills ?? [],
    resumeSkillSet,
    weights.preferredSkills,
    'Preferred skills',
  );

  const eduResult = evaluateEducation(
    jobRequirements.qualifications ?? [],
    parsedData,
    weights.educationAndQualifications,
  );

  const expResult = evaluateExperience(
    jobRequirements,
    parsedData,
    weights.experienceRelevance,
  );

  const combinedResumeText = [
    resumeExtractedText,
    ...(parsedData.experience ?? []).map((e) => e.description ?? ''),
    ...(parsedData.projects ?? []).map((p) => p.description ?? ''),
  ].join('\n');

  const kwResult = evaluateKeywords(
    jobRequirements.keywords ?? [],
    combinedResumeText,
    resumeSkillSet,
    weights.keywordRelevance,
  );

  const matchedSkills = deduplicateSkills([
    ...reqResult.matched,
    ...prefResult.matched,
  ]);

  const rawTotal =
    reqResult.score +
    prefResult.score +
    expResult.score +
    eduResult.score +
    kwResult.score;

  const overallScore = Math.max(0, Math.min(100, Math.round(rawTotal)));

  const scoreBreakdown: ScoreBreakdown = {
    requiredSkills: {
      score: reqResult.score,
      maxScore: weights.requiredSkills,
      weight: weights.requiredSkills,
      explanation: reqResult.explanation,
    },
    preferredSkills: {
      score: prefResult.score,
      maxScore: weights.preferredSkills,
      weight: weights.preferredSkills,
      explanation: prefResult.explanation,
    },
    experienceRelevance: {
      score: expResult.score,
      maxScore: weights.experienceRelevance,
      weight: weights.experienceRelevance,
      explanation: expResult.explanation,
    },
    educationAndQualifications: {
      score: eduResult.score,
      maxScore: weights.educationAndQualifications,
      weight: weights.educationAndQualifications,
      explanation: eduResult.explanation,
    },
    keywordRelevance: {
      score: kwResult.score,
      maxScore: weights.keywordRelevance,
      weight: weights.keywordRelevance,
      explanation: kwResult.explanation,
    },
  };

  const recommendations = buildRecommendations(
    reqResult.missing,
    prefResult.missing,
    eduResult.missingQualifications,
    expResult.analysis,
    parsedData,
  );

  return {
    overallScore,
    scoreBreakdown,
    matchedSkills,
    missingRequiredSkills: reqResult.missing,
    missingPreferredSkills: prefResult.missing,
    matchedQualifications: eduResult.matchedQualifications,
    missingQualifications: eduResult.missingQualifications,
    relevantEducation: eduResult.relevantEducation,
    experienceAnalysis: expResult.analysis,
    keywordAnalysis: kwResult.keywordAnalysis,
    recommendations,
    disclaimer: DETERMINISTIC_ANALYSIS_DISCLAIMER,
  };
}
