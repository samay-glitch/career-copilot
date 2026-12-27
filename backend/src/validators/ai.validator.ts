import { z } from 'zod';

export const bulletStyleEnum = z.enum([
  'concise-technical',
  'achievement-focused',
  'professional',
  'software-engineering',
  'internship-focused',
]);

export const generateBulletsSchema = z
  .object({
    resumeId: z.string().trim().min(1).optional(),
    originalText: z
      .string()
      .trim()
      .min(10, 'Original text must be at least 10 characters.')
      .max(2000, 'Original text must be at most 2000 characters.'),
    additionalContext: z
      .string()
      .trim()
      .max(1500, 'Additional context must be at most 1500 characters.')
      .optional(),
    style: bulletStyleEnum.default('concise-technical'),
  })
  .strict();

export const selectBulletSchema = z
  .object({
    selectedAlternative: z
      .string()
      .trim()
      .min(5, 'Selected bullet cannot be empty.')
      .max(2000, 'Selected bullet must be at most 2000 characters.'),
  })
  .strict();

export const tailorResumeSchema = z
  .object({
    resumeId: z.string().trim().min(1, 'Resume ID is required.'),
  })
  .strict();

export const skillGapAnalysisSchema = z
  .object({
    resumeId: z.string().trim().min(1, 'Resume ID is required.'),
  })
  .strict();

export const createRoadmapSchema = z
  .object({
    targetRole: z
      .string()
      .trim()
      .min(2, 'Target role must be at least 2 characters.')
      .max(160, 'Target role must be at most 160 characters.'),
    jobId: z.string().trim().min(1).optional(),
    resumeId: z.string().trim().min(1).optional(),
  })
  .strict();

export const updateRoadmapSchema = z
  .object({
    title: z.string().trim().min(2).max(200).optional(),
    status: z.enum(['active', 'completed', 'archived']).optional(),
    stages: z
      .array(
        z
          .object({
            order: z.number().int().min(1),
            title: z.string().trim().min(1).max(200),
            topics: z.array(z.string().trim().max(200)).default([]),
            practicalExercises: z.array(z.string().trim().max(400)).default([]),
            projectMilestone: z.string().trim().max(400).optional(),
            estimatedDuration: z.string().trim().min(1).max(100),
            completionCriteria: z.string().trim().min(1).max(400),
            recommendedResources: z.array(z.string().trim().max(300)).default([]),
            tasks: z
              .array(
                z
                  .object({
                    id: z.string().trim().min(1),
                    title: z.string().trim().min(1).max(200),
                    description: z.string().trim().max(600).optional(),
                    completed: z.boolean(),
                  })
                  .strict(),
              )
              .default([]),
          })
          .strict(),
      )
      .optional(),
  })
  .strict()
  .refine((d) => Object.keys(d).length > 0, {
    message: 'At least one roadmap field must be provided.',
  });

export const updateRoadmapProgressSchema = z
  .object({
    taskId: z.string().trim().min(1, 'Task ID is required.'),
    completed: z.boolean(),
  })
  .strict();

export const createConversationSchema = z
  .object({
    title: z.string().trim().min(1).max(160).optional(),
    resumeId: z.string().trim().min(1).optional(),
    jobId: z.string().trim().min(1).optional(),
    roadmapId: z.string().trim().min(1).optional(),
  })
  .strict();

export const sendMessageSchema = z
  .object({
    content: z
      .string()
      .trim()
      .min(1, 'Message cannot be empty.')
      .max(2000, 'Message must be at most 2000 characters.'),
    resumeId: z.string().trim().min(1).optional(),
    jobId: z.string().trim().min(1).optional(),
    roadmapId: z.string().trim().min(1).optional(),
  })
  .strict();

export type GenerateBulletsInput = z.infer<typeof generateBulletsSchema>;
export type SelectBulletInput = z.infer<typeof selectBulletSchema>;
export type TailorResumeInput = z.infer<typeof tailorResumeSchema>;
export type SkillGapAnalysisInput = z.infer<typeof skillGapAnalysisSchema>;
export type CreateRoadmapInput = z.infer<typeof createRoadmapSchema>;
export type UpdateRoadmapInput = z.infer<typeof updateRoadmapSchema>;
export type UpdateRoadmapProgressInput = z.infer<typeof updateRoadmapProgressSchema>;
export type CreateConversationInput = z.infer<typeof createConversationSchema>;
export type SendMessageInput = z.infer<typeof sendMessageSchema>;
