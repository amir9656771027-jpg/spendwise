import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { data, error } = await supabase
      .from("user_finance_data")
      .select("data, updated_at")
      .eq("user_id", user.id)
      .maybeSingle();

    if (error) {
      console.error("SpendWise cloud data read failed", error);
      return NextResponse.json({ error: "Could not load cloud data." }, { status: 500 });
    }

    return NextResponse.json({
      data: data?.data ?? null,
      updatedAt: data?.updated_at ?? null,
    });
  } catch (error) {
    console.error("SpendWise cloud data read failed", error);
    return NextResponse.json({ error: "Could not load cloud data." }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
    }

    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
    }

    const payload = body as { data?: unknown; expectedUpdatedAt?: unknown };
    if (!payload.data || typeof payload.data !== "object" || Array.isArray(payload.data)) {
      return NextResponse.json({ error: "Invalid finance data." }, { status: 400 });
    }

    const expected = payload.expectedUpdatedAt ?? null;
    if (expected !== null && typeof expected !== "string") {
      return NextResponse.json({ error: "Invalid sync version." }, { status: 400 });
    }

    const { data: updatedAt, error } = await supabase.rpc("sync_user_finance_data", {
      p_data: payload.data,
      p_expected_updated_at: expected,
    });

    if (error) {
      if (error.code === "40001" || error.message?.includes("SYNC_CONFLICT")) {
        const { data: current } = await supabase
          .from("user_finance_data")
          .select("updated_at")
          .eq("user_id", user.id)
          .maybeSingle();

        return NextResponse.json({
          error: "Cloud data changed on another device. Sync before saving.",
          updatedAt: current?.updated_at ?? null,
        }, { status: 409 });
      }

      console.error("SpendWise cloud data write failed", error);
      return NextResponse.json({ error: "Cloud save failed." }, { status: 500 });
    }

   return NextResponse.json({
  ok: true,
  updatedAt: updatedAt ?? null,
});
  } catch (error) {
    console.error("SpendWise cloud data write failed", error);
    return NextResponse.json({ error: "Cloud save failed." }, { status: 500 });
  }
}
