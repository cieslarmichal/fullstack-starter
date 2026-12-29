import { z } from 'zod';

export const emailSchema = z.email('Invalid email address').max(255);

export const newPasswordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(64)
  .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
  .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
  .regex(/\d/, 'Password must contain at least one digit')
  .regex(/[!@#$%^&*(),.?":{}|<>]/, 'Password must contain at least one special character');
