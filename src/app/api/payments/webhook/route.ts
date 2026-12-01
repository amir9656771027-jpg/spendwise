import { NextResponse } from "next/server";
import crypto from "node:crypto";
import Razorpay from "razorpay";
import { createAdminClient } from "@/lib/supabase/admin";

const prices: Record<"monthly" | "yearly", number> = {
  monthly: 9900,
  yearly: 79900,
};

export async function POST(request: Request) {
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
  const signature = request.headers.get("x-razorpay-signature");

  if (!webhookSecret || !signature) {
    return NextResponse.json({ error: "Webhook is not configured." }, { status: 400 });
  }

  const rawBody = await request.text();
  const expected = crypto.createHmac("sha256", webhookSecret).update(rawBody).digest("hex");
  const expectedBuffer = Buffer.from(expected, "utf8");
  const receivedBuffer = Buffer.from(signature, "utf8");

  if (
    expectedBuffer.length !== receivedBuffer.length ||
    !crypto.timingSafeEqual(expectedBuffer, receivedBuffer)
  ) {
    return NextResponse.json({ error: "Invalid webhook signature." }, { status: 400 });
  }

  try {
    const event = JSON.parse(rawBody) as {
      event?: string;
      payload?: { payment?: { entity?: { id?: string; order_id?: string; status?: string } } };
    };

    if (event.event !== "payment.captured") {
      return NextResponse.json({ received: true, ignored: true });
    }

    const paymentId = event.payload?.payment?.entity?.id;
    const orderId = event.payload?.payment?.entity?.order_id;
    if (!paymentId || !orderId) {
      return NextResponse.json({ error: "Webhook payment details are incomplete." }, { status: 400 });
    }

    const keyId = process.env.RAZORPAY_KEY_ID;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;
    if (!keyId || !keySecret) {
      return NextResponse.json({ error: "Razorpay API credentials are missing." }, { status: 503 });
    }

    const razorpay = new Razorpay({ key_id: keyId, key_secret: keySecret });
    const [order, payment] = await Promise.all([
      razorpay.orders.fetch(orderId),
      razorpay.payments.fetch(paymentId),
    ]);

    const userId = order.notes?.user_id;
    const plan = order.notes?.plan;
    if (
  !userId ||
  (plan !== "monthly" && plan !== "yearly") ||
  order.status !== "paid" ||
  payment.status !== "captured" ||
      payment.order_id !== orderId ||
      payment.amount !== prices[plan] ||
      payment.currency !== "INR" ||
      order.amount !== prices[plan] ||
      order.currency !== "INR"
    ) {
      return NextResponse.json({ error: "Captured payment did not match the order." }, { status: 400 });
    }

    const admin = createAdminClient();
    const periodStart = new Date();
    const periodEnd = new Date(periodStart);
    if (plan === "monthly") periodEnd.setMonth(periodEnd.getMonth() + 1);
    else periodEnd.setFullYear(periodEnd.getFullYear() + 1);

    const { data, error } = await admin
      .from("subscriptions")
      .insert({
        user_id: userId,
        plan,
        status: "active",
        razorpay_order_id: orderId,
        razorpay_payment_id: paymentId,
        current_period_start: periodStart.toISOString(),
        current_period_end: periodEnd.toISOString(),
      })
      .select("id")
      .single();

    if (error && error.code !== "23505") throw error;

    if (data?.id) {
      const { error: expireError } = await admin
        .from("subscriptions")
        .update({ status: "expired" })
        .eq("user_id", userId)
        .eq("status", "active")
        .neq("id", data.id);
      if (expireError) console.error("Could not expire previous Premium record", expireError);
    }

    return NextResponse.json({ received: true });
  } catch (error) {
    console.error("SpendWise Razorpay webhook failed", error);
    return NextResponse.json({ error: "Webhook processing failed." }, { status: 500 });
  }
}
