import { z } from 'zod';

export const registerSchema = z
  .object({
    displayName: z.string().trim().min(2).max(80),
    email: z
      .string()
      .trim()
      .email()
      .max(320)
      .transform(value => value.toLowerCase()),
    password: z.string().min(8).max(256),
  })
  .strict();

export const loginSchema = z
  .object({
    email: z
      .string()
      .trim()
      .email()
      .max(320)
      .transform(value => value.toLowerCase()),
    password: z.string().min(1).max(256),
  })
  .strict();

export const refreshSchema = z
  .object({ refreshToken: z.string().min(32).max(256) })
  .strict();
export const logoutSchema = refreshSchema;
export const forgotPasswordSchema = z
  .object({
    email: z
      .string()
      .trim()
      .email()
      .max(320)
      .transform(value => value.toLowerCase()),
  })
  .strict();
