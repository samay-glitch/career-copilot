import { z } from 'zod';

const optionalTrimmedString = (max: number) =>
  z.string().trim().max(max).optional();

const personalInfoSchema = z
  .object({
    fullName: optionalTrimmedString(120),
    email: z
      .union([z.string().trim().email('Invalid email address.').max(254), z.literal('')])
      .optional(),
    phone: optionalTrimmedString(40),
    location: optionalTrimmedString(120),
    linkedinUrl: optionalTrimmedString(300),
    githubUrl: optionalTrimmedString(300),
    portfolioUrl: optionalTrimmedString(300),
  })
  .strict();

const educationItemSchema = z
  .object({
    institution: optionalTrimmedString(200),
    degree: optionalTrimmedString(160),
    fieldOfStudy: optionalTrimmedString(160),
    startYear: optionalTrimmedString(20),
    endYear: optionalTrimmedString(20),
    grade: optionalTrimmedString(40),
  })
  .strict();

const experienceItemSchema = z
  .object({
    organization: optionalTrimmedString(200),
    role: optionalTrimmedString(160),
    duration: optionalTrimmedString(100),
    description: optionalTrimmedString(2500),
  })
  .strict();

const projectItemSchema = z
  .object({
    name: optionalTrimmedString(160),
    description: optionalTrimmedString(2500),
    technologies: z.array(z.string().trim().min(1).max(60)).max(30).default([]),
  })
  .strict();

const stringListSchema = z.array(z.string().trim().min(1).max(60)).max(50);

const skillsSchema = z
  .object({
    languages: stringListSchema.default([]),
    frameworks: stringListSchema.default([]),
    libraries: stringListSchema.default([]),
    databases: stringListSchema.default([]),
    tools: stringListSchema.default([]),
    other: stringListSchema.default([]),
  })
  .strict();

export const updateResumeAnalysisSchema = z
  .object({
    personalInfo: personalInfoSchema.optional(),
    education: z.array(educationItemSchema).max(20).optional(),
    experience: z.array(experienceItemSchema).max(30).optional(),
    projects: z.array(projectItemSchema).max(30).optional(),
    skills: skillsSchema.optional(),
  })
  .strict()
  .refine(
    (data) =>
      data.personalInfo !== undefined ||
      data.education !== undefined ||
      data.experience !== undefined ||
      data.projects !== undefined ||
      data.skills !== undefined,
    { message: 'At least one resume section must be provided for update.' },
  );

export type UpdateResumeAnalysisInput = z.infer<typeof updateResumeAnalysisSchema>;
