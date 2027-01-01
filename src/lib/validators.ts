import { z } from "zod";

export const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(3, "اسم المستخدم يجب أن لا يقل عن 3 أحرف")
  .max(24, "اسم المستخدم يجب أن لا يتجاوز 24 حرفاً")
  .regex(/^[a-z0-9_]+$/, "يُسمح فقط بالأحرف الإنجليزية الصغيرة والأرقام والشرطة السفلية (_)");

export const displayNameSchema = z
  .string()
  .trim()
  .min(2, "الاسم الظاهر يجب أن لا يقل عن حرفين")
  .max(60, "الاسم الظاهر يجب أن لا يتجاوز 60 حرفاً");

export const registerSchema = z.object({
  displayName: displayNameSchema,
  username: usernameSchema,
  email: z.string().trim().toLowerCase().email("يرجى إدخال بريد إلكتروني صحيح"),
  password: z
    .string()
    .min(8, "كلمة المرور يجب أن لا تقل عن 8 أحرف")
    .max(72, "كلمة المرور طويلة جداً"),
});

export const loginSchema = z.object({
  identifier: z
    .string()
    .trim()
    .min(3, "يرجى إدخال البريد الإلكتروني أو اسم المستخدم"),
  password: z.string().min(1, "يرجى إدخال كلمة المرور"),
});

export const updateProfileSchema = z.object({
  display_name: displayNameSchema.optional(),
  username: usernameSchema.optional(),
  bio: z.string().trim().max(240, "النبذة يجب أن لا تتجاوز 240 حرفاً").optional(),
  avatar_url: z.string().url("رابط الصورة غير صالح").nullable().optional(),
  needs_onboarding: z.boolean().optional(),
});

export const directConversationSchema = z.object({
  peerUserId: z.string().uuid("معرّف المستخدم غير صالح"),
});

export const linkPreviewRequestSchema = z.object({
  url: z
    .string()
    .trim()
    .url("رابط غير صالح")
    .refine((val) => {
      try {
        const u = new URL(val);
        return u.protocol === "http:" || u.protocol === "https:";
      } catch {
        return false;
      }
    }, "يُسمح فقط بروابط http و https"),
});
