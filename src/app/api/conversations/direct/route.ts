import { NextResponse, type NextRequest } from "next/server";
import { directConversationSchema } from "@/lib/validators";
import { createServerSupabaseClient, hasServerSupabaseEnv } from "@/lib/supabase/server";

export async function POST(request: NextRequest) {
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

  const parsed = directConversationSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "معرّف المستخدم غير صالح." },
      { status: 400 }
    );
  }

  const { data: conversationId, error } = await supabase.rpc(
    "get_or_create_direct_conversation",
    { p_other_user_id: parsed.data.peerUserId }
  );

  if (error || !conversationId) {
    return NextResponse.json(
      { error: error?.message ?? "تعذّر إنشاء المحادثة." },
      { status: 400 }
    );
  }

  return NextResponse.json({ conversationId });
}
