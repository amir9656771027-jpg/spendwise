import Link from "next/link";
import { Wallet, ChartNoAxesCombined, TrendingUp } from "lucide-react";
export default function MarketingHome() {
 return (
 <main className="marketing-shell">
 <nav className="marketing-nav">
 <strong>SpendWise.</strong>
 <div>
 <Link href="/pricing">Pricing</Link>
 <Link href="/login">Log in</Link>
 <Link href="/dashboard">Open app</Link>
 </div>
 </nav>
 <section className="marketing-hero">
 <p className="eyebrow">A MINDFUL MONEY JOURNAL</p>
 <h1>Make every rupee count.</h1>
 <p>Plan intentionally, understand your spending, and build healthier money habits with
 SpendWise.</p>
 <Link className="primary" href="/signup">Start for free</Link>
 </section>
 <section className="marketing-features">
  <article>
  <Wallet size={34} color="#FFD780" strokeWidth={1.8} />
  <h2>Plan</h2>
    <p>Give every rupee a purpose with smart Kakeibo budgeting.</p>
    <p>Organise your income and expenses effortlessly.</p>
    <p>Set realistic monthly budgets and stay within your limits.</p>
    <p>Separate needs, wants, culture, and unexpected expenses.</p>
    <p>Build healthier spending habits, one decision at a time.</p>
  </article>

  <article>
  <ChartNoAxesCombined size={34} color="#FFD780" strokeWidth={1.8} />
  <h2>Understand</h2>
    <p>See your spending patterns through clear visual analytics.</p>
    <p>Discover where your money goes each month.</p>
    <p>Get alerts before you exceed your budget.</p>
    <p>Monitor income, expenses, and monthly financial trends.</p>
    <p>Forecast upcoming expenses and make smarter decisions.</p>
  </article>

  <article>
  <TrendingUp size={34} color="#FFD780" strokeWidth={1.8} />
  <h2>Grow</h2>
    <p>Track savings goals and celebrate every milestone.</p>
    <p>Create a practical plan to pay off your debts.</p>
    <p>Monitor recurring bills and subscription payments.</p>
    <p>Build an emergency fund for unexpected situations.</p>
    <p>Measure your financial progress month after month.</p>
  </article>
</section>
 </main>
 );
}