import { z } from 'zod';

const jobTypeEnum = z.enum([
  'internship',
  'full-time',
  'part-time',
  'contract',
  'other',
]);

const jobStatusEnum = z.enum(['saved', 'interested', 'applied', 'archived']);

const applicationUrlSchema = z
  .union([
    z
      .string()
      .trim()
      .max(500, 'Application URL must be at most 500 characters.')
      .refine(
        (val) => {
          try {
            const parsed = new URL(val);
            return parsed.protocol === 'http:' || parsed.protocol === 'https:';
          } catch {
            return false;
          }
        },
        { message: 'Application URL must be a valid http or https URL.' },
      ),
    z.literal(''),
  ])
  .optional();

export const createJobSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(2, 'Job title must be at least 2 characters.')
      .max(160, 'Job title must be at most 160 characters.'),
    company: z
      .string()
      .trim()
      .min(1, 'Company name is required.')
      .max(160, 'Company name must be at most 160 characters.'),
    location: z.string().trim().max(160).optional(),
    jobType: jobTypeEnum.default('internship'),
    applicationUrl: applicationUrlSchema,
    description: z
      .string()
      .trim()
      .min(20, 'Job description must be at least 20 characters.')
      .max(30000, 'Job description must be at most 30,000 characters.'),
    status: jobStatusEnum.default('saved'),
  })
  .strict();

export const updateJobSchema = z
  .object({
    title: z.string().trim().min(2).max(160).optional(),
    company: z.string().trim().min(1).max(160).optional(),
    location: z.string().trim().max(160).optional(),
    jobType: jobTypeEnum.optional(),
    applicationUrl: applicationUrlSchema,
    description: z.string().trim().min(20).max(30000).optional(),
    status: jobStatusEnum.optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update.',
  });

export const updateJobStatusSchema = z
  .object({
    status: jobStatusEnum,
  })
  .strict();

export const analyzeJobSchema = z
  .object({
    resumeId: z.string().trim().min(1, 'Resume ID is required.'),
  })
  .strict();

export type CreateJobInput = z.infer<typeof createJobSchema>;
export type UpdateJobInput = z.infer<typeof updateJobSchema>;
export type UpdateJobStatusInput = z.infer<typeof updateJobStatusSchema>;
export type AnalyzeJobInput = z.infer<typeof analyzeJobSchema>;
