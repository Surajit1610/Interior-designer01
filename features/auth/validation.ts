import { z } from "zod";

const email = z.email().max(254).transform((value) => value.toLowerCase());
const password = z.string().min(12).max(128);

export const signInInput = z.strictObject({ email, password: z.string().min(1).max(128) });
export const requestResetInput = z.strictObject({ email });
export const resetInput = z.strictObject({ newPassword: password, token: z.string().min(1).max(256) });
export const changePasswordInput = z.strictObject({ currentPassword: z.string().min(1).max(128), newPassword: password })
  .refine(({ currentPassword, newPassword }) => currentPassword !== newPassword);
export const provisionInput = z.strictObject({ email, password, name: z.string().trim().min(1).max(120) });
