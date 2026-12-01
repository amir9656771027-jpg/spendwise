import { NextResponse } from "next/server";
import crypto from "node:crypto";
import Razorpay from "razorpay";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

const prices: Record<"monthly" | "yearly", number> = {
  monthly: 9900,
  yearly: 79900,
};

type VerifyBody = {
  razorpay_order_id?: unknown;
  razorpay_payment_id?: unknown;
  razorpay_signature?: unknown;
  plan?: unknown;
};

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Please log in again." }, { status: 401 });
    }

    let body: VerifyBody;
    try {
      body = (await request.json()) as VerifyBody;
    } catch {
      return NextResponse.json({ error: "Invalid verification request." }, { status: 400 });
    }

    const orderId = body.razorpay_order_id;
    const paymentId = body.razorpay_payment_id;
    const signature = body.razorpay_signature;
    const plan = body.plan;

    if (
      typeof orderId !== "string" ||
      typeof paymentId !== "string" ||
      typeof signature !== "string" ||
      (plan !== "monthly" && plan !== "yearly")
    ) {
      return NextResponse.json({ error: "Missing or invalid payment details." }, { status: 400 });
    }

    const keyId = process.env.RAZORPAY_KEY_ID;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;
    if (!keyId || !keySecret) {
      return NextResponse.json({ error: "Payment verification is not configured." }, { status: 503 });
    }

    const expectedSignature = crypto
      .createHmac("sha256", keySecret)
      .update(`${orderId}|${paymentId}`)
      .digest("hex");
    const expectedBuffer = Buffer.from(expectedSignature, "utf8");
    const receivedBuffer = Buffer.from(signature, "utf8");

    if (
      expectedBuffer.length !== receivedBuffer.length ||
      !crypto.timingSafeEqual(expectedBuffer, receivedBuffer)
    ) {
      return NextResponse.json({ error: "Payment signature verification failed." }, { status: 400 });
    }

    // A valid checkout signature alone is not enough: confirm the order and
    // captured payment directly with Razorpay before granting Premium.
    const razorpay = new Razorpay({ key_id: keyId, key_secret: keySecret });
    const [order, payment] = await Promise.all([
      razorpay.orders.fetch(orderId),
      razorpay.payments.fetch(paymentId),
    ]);

    const expectedAmount = prices[plan];
    if (
  order.id !== orderId ||
  order.status !== "paid" ||
  order.amount !== expectedAmount ||
      order.currency !== "INR" ||
      order.notes?.user_id !== user.id ||
      order.notes?.plan !== plan ||
      payment.order_id !== orderId ||
      payment.amount !== expectedAmount ||
      payment.currency !== "INR" ||
      payment.status !== "captured"
    ) {
      return NextResponse.json({ error: "The payment could not be confirmed." }, { status: 400 });
    }

    const admin = createAdminClient();
    const { data: existingPayment, error: lookupError } = await admin
      .from("subscriptions")
      .select("id, current_period_end")
      .eq("razorpay_payment_id", paymentId)
      .maybeSingle();

    if (lookupError) throw lookupError;
    if (existingPayment) {
      return NextResponse.json({
        verified: true,
        alreadyProcessed: true,
        currentPeriodEnd: existingPayment.current_period_end,
      });
    }

    const periodStart = new Date();
    const periodEnd = new Date(periodStart);
    if (plan === "monthly") periodEnd.setMonth(periodEnd.getMonth() + 1);
    else periodEnd.setFullYear(periodEnd.getFullYear() + 1);

    const { data: subscription, error: insertError } = await admin
      .from("subscriptions")
      .insert({
        user_id: user.id,
        plan,
        status: "active",
        razorpay_order_id: orderId,
        razorpay_payment_id: paymentId,
        current_period_start: periodStart.toISOString(),
        current_period_end: periodEnd.toISOString(),
      })
      .select("id, current_period_end")
      .single();

    if (insertError) throw insertError;

    // Expire any previous active record only after the new record is stored.
    const { error: expireError } = await admin
      .from("subscriptions")
      .update({ status: "expired" })
      .eq("user_id", user.id)
      .eq("status", "active")
      .neq("id", subscription.id);

    if (expireError) console.error("Could not expire an older SpendWise plan", expireError);

    return NextResponse.json({
      verified: true,
      currentPeriodEnd: subscription.current_period_end,
    });
  } catch (error) {
    console.error("SpendWise payment verification failed", error);
    return NextResponse.json({ error: "Payment verification could not be completed." }, { status: 500 });
  }
}
