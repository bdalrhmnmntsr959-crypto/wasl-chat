import { createClient as createSupabaseClient } from "@supabase/supabase-js";

/**
 * عميل إداري يعمل على الخادم فقط (لا يُستورد أبداً في ملفات Client Component).
 * يُستخدم اختيارياً عند توفر SUPABASE_SERVICE_ROLE_KEY للسماح بتسجيل الدخول
 * باستخدام اسم المستخدم (username) دون كشف عناوين البريد للمستخدمين غير المسجلين.
 */
export function createAdminClient() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    return null;
  }

  return createSupabaseClient(supabaseUrl, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
