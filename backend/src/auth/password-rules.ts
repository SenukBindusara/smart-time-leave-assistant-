import { z } from 'zod';

// One password rule for reset and change: at least 8 characters, a letter and a number.
export const newPasswordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .regex(/[A-Za-z]/, 'Password must contain a letter')
  .regex(/[0-9]/, 'Password must contain a number');