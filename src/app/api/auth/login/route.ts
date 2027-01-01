import { NextResponse, type NextRequest } from "next/server";
import { loginSchema } from "@/lib/validators";
import { createServerSupabaseClient, hasServerSupabaseEnv } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export async function POST(request: NextRequest) {
  if (!hasServerSupabaseEnv()) {
    return NextResponse.json(
      { error: "إعدادات Supabase غير مكتملة. تحقق من ملف .env.local." },
      { status: 503 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "صيغة الطلب غير صالحة." }, { status: 400 });
  }

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "بيانات الدخول غير صالحة." },
      { status: 400 }
    );
  }

  const identifier = parsed.data.identifier.trim().toLowerCase().replace(/^@/, "");
  const password = parsed.data.password;

  let emailToUse = identifier;

  if (!identifier.includes("@")) {
    const admin = createAdminClient();
    if (!admin) {
      return NextResponse.json(
        {
          error:
            "لتسجيل الدخول باسم المستخدم يجب ضبط SUPABASE_SERVICE_ROLE_KEY على الخادم، أو استخدم البريد الإلكتروني مباشرة.",
        },
        { status: 400 }
      );
    }

    const { data: userRow, error: lookupError } = await admin
      .from("users")
      .select("email")
      .eq("username", identifier)
      .maybeSingle();

    if (lookupError || !userRow?.email) {
      // نفس رسالة الخطأ لتجنّب كشف وجود الحساب من عدمه
      return NextResponse.json(
        { error: "بيانات الدخول غير صحيحة. تحقق من المعرّف وكلمة المرور." },
        { status: 401 }
      );
    }
    emailToUse = userRow.email;
  }

  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: emailToUse,
    password,
  });

  if (error || !data.user) {
    const message =
      error?.message.includes("Email not confirmed")
        ? "يرجى تأكيد بريدك الإلكتروني أولاً عبر الرابط المرسل إليك."
        : "بيانات الدخول غير صحيحة. تحقق من البريد الإلكتروني أو اسم المستخدم وكلمة المرور.";
    return NextResponse.json({ error: message }, { status: 401 });
  }

  return NextResponse.json({ ok: true, userId: data.user.id });
}
