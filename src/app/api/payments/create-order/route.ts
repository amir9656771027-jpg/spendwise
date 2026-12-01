import { NextResponse } from "next/server";
import Razorpay from "razorpay";
import { createClient } from "@/lib/supabase/server";

const prices: Record<"monthly" | "yearly", number> = {
  monthly: 9900,
  yearly: 79900,
};

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Please log in first." }, { status: 401 });
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
    }

    const plan =
      body && typeof body === "object" && "plan" in body
        ? (body as { plan?: unknown }).plan
        : null;

    if (plan !== "monthly" && plan !== "yearly") {
      return NextResponse.json({ error: "Choose a valid Premium plan." }, { status: 400 });
    }

    const keyId = process.env.RAZORPAY_KEY_ID;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;
    if (!keyId || !keySecret) {
      return NextResponse.json(
        { error: "Payments are not configured yet. Please try again later." },
        { status: 503 }
      );
    }

    const razorpay = new Razorpay({ key_id: keyId, key_secret: keySecret });
    const order = await razorpay.orders.create({
      amount: prices[plan],
      currency: "INR",
      receipt: `sw-${user.id.slice(0, 8)}-${Date.now()}`,
      notes: { user_id: user.id, plan },
    });

    return NextResponse.json({
      orderId: order.id,
      amount: order.amount,
      currency: order.currency,
      keyId,
    });
  } catch (error) {
    console.error("SpendWise could not create a Razorpay order", error);
    return NextResponse.json({ error: "Could not start checkout." }, { status: 500 });
  }
}
