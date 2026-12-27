export interface MatchScoringWeights {
  requiredSkills: number;
  preferredSkills: number;
  experienceRelevance: number;
  educationAndQualifications: number;
  keywordRelevance: number;
}

export const MATCH_SCORING_WEIGHTS: MatchScoringWeights = {
  requiredSkills: 40,
  preferredSkills: 15,
  experienceRelevance: 20,
  educationAndQualifications: 15,
  keywordRelevance: 10,
};

export const DETERMINISTIC_ANALYSIS_DISCLAIMER =
  'This score is a deterministic estimate based on extracted text and keyword alignment. It is not an employment decision or a guarantee of selection.';
