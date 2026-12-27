import { z } from 'zod';

const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .email('Please provide a valid email address.')
  .max(254, 'Email must be at most 254 characters.');

const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters long.')
  .max(72, 'Password must be at most 72 characters long.');

export const registerSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, 'Name must be at least 2 characters long.')
      .max(100, 'Name must be at most 100 characters long.'),
    email: emailSchema,
    password: passwordSchema,
  })
  .strict();

export const loginSchema = z
  .object({
    email: emailSchema,
    password: z
      .string()
      .min(1, 'Password is required.')
      .max(72, 'Password must be at most 72 characters long.'),
  })
  .strict();

export const updateProfileSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, 'Name must be at least 2 characters long.')
      .max(100, 'Name must be at most 100 characters long.')
      .optional(),
    headline: z
      .string()
      .trim()
      .max(160, 'Headline must be at most 160 characters.')
      .optional(),
    university: z
      .string()
      .trim()
      .max(160, 'University must be at most 160 characters.')
      .optional(),
    degree: z
      .string()
      .trim()
      .max(120, 'Degree must be at most 120 characters.')
      .optional(),
    graduationYear: z
      .union([
        z.coerce
          .number()
          .int('Graduation year must be a whole number.')
          .min(1950, 'Graduation year must be 1950 or later.')
          .max(2050, 'Graduation year must be 2050 or earlier.'),
        z.null(),
      ])
      .optional(),
  })
  .strict();

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
