
"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function SignupPage() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  async function handleSignup(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMessage("");

    if (password !== confirmPassword) {
      setMessage("Passwords do not match.");
      return;
    }

    if (password.length < 6) {
      setMessage("Password must contain at least 6 characters.");
      return;
    }

    setLoading(true);

    try {
      const supabase = createClient();

      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback`,
        },
      });

      if (error) throw error;

      if (data.session) {
        router.push("/dashboard");
        router.refresh();
      } else {
        setMessage(
          "Account created! Please check your email and confirm your account before logging in."
        );
      }
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Signup failed. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="relative z-[1] min-h-screen px-5 py-6 text-[#F4E9DC]">

      {/* Navigation matching homepage and login */}
      <nav className="mx-auto flex w-full max-w-[1120px] items-center justify-between gap-4 py-3">
        <Link
          href="/"
          className="text-xl font-bold tracking-wide text-[#E8BC69]"
        >
          SpendWise.
        </Link>

        <div className="flex flex-wrap items-center gap-5 text-sm">
          <Link
            href="/pricing"
            className="text-[#F4E9DC] transition hover:text-[#E8BC69]"
          >
            Pricing
          </Link>

          <Link
            href="/login"
            className="text-[#F4E9DC] transition hover:text-[#E8BC69]"
          >
            Log in
          </Link>
        </div>
      </nav>

      {/* Signup section */}
      <section className="flex min-h-[calc(100vh-100px)] items-center justify-center py-10">

        <div className="w-full max-w-md rounded-3xl border border-[#C58B38]/70 bg-[#250005]/85 p-7 shadow-[0_20px_80px_rgba(0,0,0,0.45)] backdrop-blur-md sm:p-9">

          <div className="mb-8 text-center">
            <p className="mb-3 text-xs font-bold tracking-[0.25em] text-[#C58B38]">
              A MINDFUL MONEY JOURNAL
            </p>

            <h1 className="text-4xl font-bold tracking-tight text-[#E8BC69]">
              Create Account
            </h1>

            <p className="mt-3 text-sm leading-6 text-[#F4E9DC]/85">
              Start your financial journey and build healthier money habits with SpendWise.
            </p>
          </div>

          <form onSubmit={handleSignup} className="space-y-5">

            <div>
              <label className="mb-2 block text-sm font-medium text-[#F4E9DC]">
                Email address
              </label>

              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-xl border border-[#8B642E] bg-[#100609] px-4 py-3.5 text-[#F4E9DC] outline-none transition placeholder:text-[#B8A18D] focus:border-[#E8BC69] focus:ring-2 focus:ring-[#C58B38]/30"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-[#F4E9DC]">
                Password
              </label>

              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Create a password"
                className="w-full rounded-xl border border-[#8B642E] bg-[#100609] px-4 py-3.5 text-[#F4E9DC] outline-none transition placeholder:text-[#B8A18D] focus:border-[#E8BC69] focus:ring-2 focus:ring-[#C58B38]/30"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-[#F4E9DC]">
                Confirm password
              </label>

              <input
                type="password"
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Enter your password again"
                className="w-full rounded-xl border border-[#8B642E] bg-[#100609] px-4 py-3.5 text-[#F4E9DC] outline-none transition placeholder:text-[#B8A18D] focus:border-[#E8BC69] focus:ring-2 focus:ring-[#C58B38]/30"
              />
            </div>

            {message && (
              <p className="rounded-xl border border-[#C58B38]/40 bg-[#C58B38]/10 p-3 text-sm leading-6 text-[#F4D99C]">
                {message}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-gradient-to-r from-[#E8BC69] to-[#C58B38] px-4 py-3.5 font-bold text-[#250005] shadow-lg transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading ? "Creating account..." : "Create Account"}
            </button>

          </form>

          <div className="my-7 h-px bg-gradient-to-r from-transparent via-[#C58B38]/60 to-transparent" />

          <p className="text-center text-sm text-[#F4E9DC]/75">
            Already have an account?{" "}
            <Link
              href="/login"
              className="font-semibold text-[#E8BC69] hover:underline"
            >
              Sign in
            </Link>
          </p>

          <p className="mt-6 text-center text-xs text-[#F4E9DC]/50">
            Spend intentionally. Understand your money. Grow with purpose.
          </p>

        </div>
      </section>
    </main>
  );
}
