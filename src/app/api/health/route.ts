import { NextResponse } from "next/server";
import { hasServerSupabaseEnv } from "@/lib/supabase/server";

export async function GET() {
  return NextResponse.json({
    ok: true,
    app: "wasl-chat",
    supabaseConfigured: hasServerSupabaseEnv(),
    usernameLoginEnabled: Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY),
    timestamp: new Date().toISOString(),
  });
}
