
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
      return NextResponse.json(
        {
          active: false,
          membership: "free",
          plan: "free",
          currentPeriodEnd: null,
        },
        {
          status: 200,
          headers: { "Cache-Control": "no-store" },
        }
      );
    }

    const { data, error } = await supabase
      .from("subscriptions")
      .select("plan, status, current_period_end")
      .eq("user_id", user.id)
      .eq("status", "active")
      .order("current_period_end", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error) {
      throw error;
    }

    const normalizedPlan =
      data && typeof data.plan === "string"
        ? data.plan.trim().toLowerCase().replace(/[\s-]+/g, "_")
        : "";

    const validPlans = [
      "monthly",
      "yearly",
      "premium_monthly",
      "premium_yearly",
    ];

    const expiryTime =
      data && data.current_period_end
        ? new Date(data.current_period_end).getTime()
        : 0;

    const active = Boolean(
      data &&
        validPlans.includes(normalizedPlan) &&
        Number.isFinite(expiryTime) &&
        expiryTime > Date.now()
    );

    const plan = active
      ? normalizedPlan.includes("yearly")
        ? "yearly"
        : "monthly"
      : "free";

    return NextResponse.json(
      {
        active,
        membership: active ? "premium" : "free",
        plan,
        currentPeriodEnd:
          active && data ? data.current_period_end : null,
      },
      {
        status: 200,
        headers: { "Cache-Control": "no-store" },
      }
    );
  } catch (error) {
    console.error("SpendWise subscription status could not load", error);

    return NextResponse.json(
      { error: "Could not load Premium status." },
      {
        status: 500,
        headers: { "Cache-Control": "no-store" },
      }
    );
  }
}
