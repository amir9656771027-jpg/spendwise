
"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function LoginPage() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  async function handleLogin(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setMessage("");
    setLoading(true);

    try {
      const supabase = createClient();

      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) throw error;

      router.push("/dashboard");
      router.refresh();
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Login failed. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="relative z-[1] min-h-screen px-5 py-6 text-[#F4E9DC]">

      {/* Navigation matching public homepage */}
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
            href="/signup"
            className="text-[#F4E9DC] transition hover:text-[#E8BC69]"
          >
            Create account
          </Link>
        </div>
      </nav>

      {/* Login section */}
      <section className="flex min-h-[calc(100vh-100px)] items-center justify-center py-10">

        <div className="w-full max-w-md rounded-3xl border border-[#C58B38]/70 bg-[#250005]/85 p-7 shadow-[0_20px_80px_rgba(0,0,0,0.45)] backdrop-blur-md sm:p-9">

          <div className="mb-8 text-center">
            <p className="mb-3 text-xs font-bold tracking-[0.25em] text-[#C58B38]">
              A MINDFUL MONEY JOURNAL
            </p>

            <h1 className="text-4xl font-bold tracking-tight text-[#E8BC69]">
              Welcome Back
            </h1>

            <p className="mt-3 text-sm leading-6 text-[#F4E9DC]/85">
              Sign in to continue your financial journey with SpendWise.
            </p>
          </div>

          <form onSubmit={handleLogin} className="space-y-5">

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
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full rounded-xl border border-[#8B642E] bg-[#100609] px-4 py-3.5 text-[#F4E9DC] outline-none transition placeholder:text-[#B8A18D] focus:border-[#E8BC69] focus:ring-2 focus:ring-[#C58B38]/30"
              />
            </div>

            {message && (
              <p className="rounded-xl border border-red-400/40 bg-red-950/60 p-3 text-sm text-red-200">
                {message}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-gradient-to-r from-[#E8BC69] to-[#C58B38] px-4 py-3.5 font-bold text-[#250005] shadow-lg transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading ? "Signing in..." : "Sign In"}
            </button>

          </form>

          <div className="my-7 h-px bg-gradient-to-r from-transparent via-[#C58B38]/60 to-transparent" />

          <p className="text-center text-sm text-[#F4E9DC]/75">
            Don't have an account?{" "}
            <Link
              href="/signup"
              className="font-semibold text-[#E8BC69] hover:underline"
            >
              Create an account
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
