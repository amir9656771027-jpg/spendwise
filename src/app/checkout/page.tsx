"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type Plan = "monthly" | "yearly";
type RazorpaySuccess = {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
};
type RazorpayOptions = {
  key: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  order_id: string;
  theme: { color: string };
  handler: (response: RazorpaySuccess) => void | Promise<void>;
  modal?: { ondismiss?: () => void };
};
type RazorpayInstance = {
  open: () => void;
  on: (event: string, callback: (response: { error?: { description?: string } }) => void) => void;
};

declare global {
  interface Window {
    Razorpay?: new (options: RazorpayOptions) => RazorpayInstance;
  }
}

export default function CheckoutPage() {
  const [plan, setPlan] = useState<Plan>("monthly");
  const [scriptReady, setScriptReady] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    const requestedPlan = new URLSearchParams(window.location.search).get("plan");
    if (requestedPlan === "yearly") setPlan("yearly");

    if (window.Razorpay) {
      setScriptReady(true);
      return;
    }

    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => setScriptReady(true);
    script.onerror = () => setMessage("The secure payment window could not load. Check your connection and try again.");
    document.body.appendChild(script);
  }, []);

  async function startPayment() {
    setMessage("");
    setLoading(true);

    try {
      const RazorpayConstructor = window.Razorpay;
      if (!scriptReady || !RazorpayConstructor) {
        throw new Error("The payment window is still loading. Please try again in a moment.");
      }

      const orderResponse = await fetch("/api/payments/create-order", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan }),
      });
      const order = await orderResponse.json();
      if (!orderResponse.ok) throw new Error(order.error || "Could not create payment order.");

      const checkout = new RazorpayConstructor({
        key: order.keyId,
        amount: order.amount,
        currency: order.currency,
        name: "SpendWise",
        description: plan === "monthly" ? "Premium Monthly" : "Premium Yearly",
        order_id: order.orderId,
        theme: { color: "#D9B36C" },
        handler: async (paymentResponse) => {
          try {
            const verifyResponse = await fetch("/api/payments/verify", {
              method: "POST",
              credentials: "same-origin",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ ...paymentResponse, plan }),
            });
            const verification = await verifyResponse.json();
            if (!verifyResponse.ok || !verification.verified) {
              throw new Error(verification.error || "Payment received but could not be verified. Contact support before paying again.");
            }
            setSuccess(true);
            setMessage("Your Premium payment has been verified and your plan is active.");
          } catch (error) {
            setMessage(error instanceof Error ? error.message : "Payment verification failed.");
          } finally {
            setLoading(false);
          }
        },
        modal: { ondismiss: () => setLoading(false) },
      });

      checkout.on("payment.failed", (response) => {
        setMessage(response.error?.description || "The payment did not complete. You have not been charged successfully.");
        setLoading(false);
      });
      checkout.open();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not start checkout.");
      setLoading(false);
    }
  }

  const price = plan === "monthly" ? "₹99" : "₹799";

  return (
    <main className="marketing-shell">
      <div className="mx-auto w-full max-w-2xl rounded-3xl border border-[#B88A45]/35 bg-[#24151D]/95 p-6 text-white shadow-2xl sm:p-9">
        <Link href="/pricing" className="text-sm text-[#E7C98D] hover:underline">← Back to pricing</Link>
        <p className="mt-7 text-xs font-bold tracking-[0.2em] text-[#D9B36C]">SECURE CHECKOUT</p>
        <h1 className="mt-2 text-3xl font-bold text-[#F2CD83]">Upgrade to SpendWise Premium</h1>
        <p className="mt-3 text-sm text-gray-300">Choose a plan. Your payment is processed by Razorpay.</p>

        <div className="mt-7 grid gap-3 sm:grid-cols-2">
          <button type="button" onClick={() => setPlan("monthly")} className={`rounded-2xl border p-4 text-left ${plan === "monthly" ? "border-[#F2CD83] bg-[#D9B36C]/10" : "border-[#76533C] bg-[#170F14]"}`}>
            <span className="block text-sm text-gray-300">Monthly</span>
            <strong className="mt-1 block text-2xl text-[#F2CD83]">₹99</strong>
            <span className="text-xs text-gray-400">One-time payment · 30 days access</span>
          </button>
          <button type="button" onClick={() => setPlan("yearly")} className={`rounded-2xl border p-4 text-left ${plan === "yearly" ? "border-[#F2CD83] bg-[#D9B36C]/10" : "border-[#76533C] bg-[#170F14]"}`}>
            <span className="block text-sm text-gray-300">Yearly</span>
            <strong className="mt-1 block text-2xl text-[#F2CD83]">₹799</strong>
            <span className="text-xs text-gray-400">One-time payment · 12 months access</span>
          </button>
        </div>

        <div className="mt-6 flex items-center justify-between border-t border-[#76533C] pt-5">
          <span className="text-gray-300">Total due today</span>
          <strong className="text-2xl text-[#F2CD83]">{price}</strong>
        </div>

        {message && <p role="status" className={`mt-5 rounded-xl border p-3 text-sm ${success ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-200" : "border-red-500/30 bg-red-500/10 text-red-200"}`}>{message}</p>}

        {success ? (
          <Link href="/dashboard" className="mt-6 block rounded-xl bg-[#D9B36C] px-5 py-3 text-center font-bold text-[#1A1014]">Go to SpendWise</Link>
        ) : (
          <button type="button" onClick={startPayment} disabled={loading || !scriptReady} className="mt-6 w-full rounded-xl bg-[#D9B36C] px-5 py-3 font-bold text-[#1A1014] transition hover:bg-[#F2CD83] disabled:cursor-not-allowed disabled:opacity-50">
            {loading ? "Preparing secure checkout…" : scriptReady ? `Pay ${price} securely` : "Loading payment…"}
          </button>
        )}
        <p className="mt-4 text-xs leading-5 text-gray-400">The listed prices are the current project defaults. Confirm your final prices, taxes, renewal and cancellation terms before accepting live payments.</p>
      </div>
    </main>
  );
}
