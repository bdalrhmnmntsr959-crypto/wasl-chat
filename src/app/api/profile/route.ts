import { NextResponse, type NextRequest } from "next/server";
import { updateProfileSchema } from "@/lib/validators";
import { createServerSupabaseClient, hasServerSupabaseEnv } from "@/lib/supabase/server";

export async function PATCH(request: NextRequest) {
  if (!hasServerSupabaseEnv()) {
    return NextResponse.json({ error: "Supabase غير مُعدّ." }, { status: 503 });
  }

  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "يجب تسجيل الدخول أولاً." }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "صيغة الطلب غير صالحة." }, { status: 400 });
  }

  const parsed = updateProfileSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "بيانات الملف الشخصي غير صالحة." },
      { status: 400 }
    );
  }

  if (Object.keys(parsed.data).length === 0) {
    return NextResponse.json({ error: "لا توجد تغييرات للحفظ." }, { status: 400 });
  }

  const { data: updated, error } = await supabase
    .from("users")
    .update(parsed.data)
    .eq("id", user.id)
    .select("*")
    .single();

  if (error) {
    if (error.code === "23505") {
      return NextResponse.json(
        { error: "اسم المستخدم محجوز مسبقاً. اختر اسماً آخر." },
        { status: 409 }
      );
    }
    return NextResponse.json(
      { error: "تعذّر حفظ التغييرات. حاول مرة أخرى." },
      { status: 500 }
    );
  }

  return NextResponse.json({ user: updated });
}
