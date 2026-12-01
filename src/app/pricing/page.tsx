import Link from "next/link";

const plans = [
  {
    name: "Free",
    price: "₹0",
    period: "Forever free",
    detail: "Take control of your everyday finances without paying anything.",
    description: "Perfect for students, beginners and anyone who wants to understand where their money goes.",
    features: [
      "Track daily income and expenses",
      "Add and manage your transactions",
      "Organise spending with expense categories",
      "Create and manage monthly budgets",
      "Monitor your budget spending",
      "View your income versus expenses",
      "See expense distribution charts",
      "Monitor your financial activity from the dashboard",
      "Manage your financial records",
      "Access your account anytime",
    ],
    button: "Start for free",
    popular: false,
  },
  {
    name: "Premium Monthly",
    price: "₹99",
    period: "Per month",
    detail: "Get more control, deeper insights and smarter financial management.",
    description: "For people who want to go beyond basic tracking and manage their money more efficiently.",
    features: [
      "Everything included in the Free plan",
      "Advanced financial analytics and insights",
      "Detailed monthly and yearly reports",
      "More powerful budget monitoring",
      "Enhanced financial goal tracking",
      "Smarter spending alerts and notifications",
      "Recurring income and expense management",
      "Advanced transaction organisation",
      "Exportable financial reports",
      "Premium features and future upgrades",
    ],
    button: "Choose Monthly",
    popular: true,
  },
  {
    name: "Premium Yearly",
    price: "₹799",
    period: "Per year",
    detail: "Enjoy the full premium experience while saving more over the year.",
    description: "Best for people who want to build long-term financial habits and keep their finances organised throughout the year.",
    features: [
      "Everything included in the Free plan",
      "All Premium Monthly features",
      "12 months of premium membership",
      "Advanced financial analytics and insights",
      "Detailed financial reports",
      "Enhanced budget and goal management",
      "Smarter spending alerts and notifications",
      "Recurring transaction management",
      "Exportable financial reports",
      "Access to eligible future premium upgrades",
    ],
    button: "Choose Yearly",
    popular: false,
  },
];

export default function PricingPage() {
  return (
    <main className="marketing-shell relative z-[1] min-h-screen px-6 py-12">
      <nav className="marketing-nav mx-auto flex max-w-6xl items-center justify-between">
        <Link href="/" className="text-xl font-bold tracking-wide text-[#E8BC69]">
          SpendWise
        </Link>

        <div className="flex items-center gap-6 text-sm">
          <Link href="/" className="text-[#F4E9DC] hover:text-[#E8BC69]">
            Home
          </Link>
          <Link href="/login" className="text-[#F4E9DC] hover:text-[#E8BC69]">
            Login
          </Link>
          <Link href="/signup" className="text-[#E8BC69] hover:text-white">
            Create account
          </Link>
        </div>
      </nav>

      <section className="mx-auto mt-16 max-w-4xl text-center">
        <p className="mb-3 text-sm font-semibold uppercase tracking-[0.3em] text-[#C58B38]">
          SpendWise Membership
        </p>

        <h1 className="text-4xl font-bold text-[#E8BC69] md:text-5xl">
          Choose how you manage your money
        </h1>

        <p className="mx-auto mt-5 max-w-2xl text-base leading-7 text-[#F4E9DC]/80">
          Start with essential money management for free, or unlock more
          powerful tools with Premium. Find the plan that fits your financial
          goals.
        </p>
      </section>

      <section className="pricing-grid mx-auto mt-14 grid max-w-7xl gap-7 md:grid-cols-3">
        {plans.map((plan) => (
          <article
            key={plan.name}
            className={`panel relative flex flex-col rounded-2xl border bg-gradient-to-br from-[#550007] to-[#1F0002] p-7 shadow-2xl ${
              plan.popular
                ? "border-[#E8BC69] shadow-[#C58B38]/20"
                : "border-[#C58B38]/50"
            }`}
          >
            {plan.popular && (
              <div className="mb-5 self-start rounded-full border border-[#E8BC69]/70 bg-[#C58B38]/20 px-4 py-1 text-xs font-bold uppercase tracking-wider text-[#E8BC69]">
                Popular choice
              </div>
            )}

            <h2 className="text-xl font-bold text-[#E8BC69]">
              {plan.name}
            </h2>

            <div className="mt-5 flex items-baseline gap-2">
              <strong className="text-4xl font-bold text-[#F4E9DC]">
                {plan.price}
              </strong>
              <span className="text-sm text-[#E8D8C5]/70">
                {plan.period}
              </span>
            </div>

            <p className="mt-4 text-sm font-semibold leading-6 text-[#F4E9DC]">
              {plan.detail}
            </p>

            <p className="mt-3 min-h-16 text-sm leading-6 text-[#E8D8C5]/75">
              {plan.description}
            </p>

            <div className="my-6 h-px bg-[#C58B38]/40" />

            <h3 className="mb-4 text-sm font-bold uppercase tracking-wider text-[#E8BC69]">
              What you get
            </h3>

            <ul className="mb-8 flex-1 space-y-3">
              {plan.features.map((feature) => (
                <li key={feature} className="flex gap-3 text-sm leading-6 text-[#F4E9DC]">
                  <span className="font-bold text-[#E8BC69]">✓</span>
                  <span>{feature}</span>
                </li>
              ))}
            </ul>

            <Link
              className={`inline-flex w-full items-center justify-center rounded-xl px-5 py-3 font-bold transition hover:brightness-110 ${
                plan.popular
                  ? "bg-gradient-to-r from-[#C58B38] to-[#E8BC69] text-[#250005]"
                  : "border border-[#C58B38]/70 bg-[#350006] text-[#E8BC69] hover:bg-[#550007]"
              }`}
              href={
                plan.name === "Free"
                  ? "/signup"
                  : plan.name === "Premium Yearly"
                    ? "/checkout?plan=yearly"
                    : "/checkout?plan=monthly"
              }
            >
              {plan.button}
            </Link>
          </article>
        ))}
      </section>

      <section className="mx-auto mt-16 max-w-5xl text-center">
        <h2 className="text-2xl font-bold text-[#E8BC69]">
          Why choose SpendWise Premium?
        </h2>

        <p className="mx-auto mt-4 max-w-3xl text-sm leading-7 text-[#F4E9DC]/80">
          Tracking money is just the beginning. Premium is designed to help
          you understand your spending patterns, plan your budgets, monitor
          your financial goals and make more informed financial decisions.
          Spend less time organising your finances and more time working
          towards your goals.
        </p>
      </section>

      <section className="mx-auto mt-12 max-w-5xl rounded-2xl border border-[#C58B38]/40 bg-[#250005]/70 p-7 text-center">
        <h2 className="text-xl font-bold text-[#E8BC69]">
          Frequently asked questions
        </h2>

        <div className="mt-6 space-y-6 text-left">
          <div>
            <h3 className="font-semibold text-[#F4E9DC]">
              Can I use SpendWise for free?
            </h3>
            <p className="mt-2 text-sm leading-6 text-[#E8D8C5]/75">
              Yes. The Free plan costs ₹0 and gives you access to essential
              income tracking, expense tracking, budgets and financial
              dashboard features.
            </p>
          </div>

          <div>
            <h3 className="font-semibold text-[#F4E9DC]">
              What happens when I upgrade to Premium?
            </h3>
            <p className="mt-2 text-sm leading-6 text-[#E8D8C5]/75">
              You get access to the premium features included in your
              selected membership plan, in addition to the Free plan
              features.
            </p>
          </div>

          <div>
            <h3 className="font-semibold text-[#F4E9DC]">
              Is the yearly plan better value?
            </h3>
            <p className="mt-2 text-sm leading-6 text-[#E8D8C5]/75">
              The yearly plan costs ₹799 for twelve months, compared with
              ₹1,188 for twelve months at the monthly price of ₹99. That
              saves ₹389 over a year.
            </p>
          </div>

          <div>
            <h3 className="font-semibold text-[#F4E9DC]">
              Can I start with Free and upgrade later?
            </h3>
            <p className="mt-2 text-sm leading-6 text-[#E8D8C5]/75">
              Absolutely. Start with the Free plan and choose Premium
              whenever you are ready.
            </p>
          </div>
        </div>
      </section>

      <p className="mx-auto mt-10 max-w-3xl text-center text-xs leading-6 text-[#E8D8C5]/60">
        Premium features must be implemented and enabled for subscribers
        before being advertised as available. Prices are proposed
        introductory prices and should be reviewed before public launch.
      </p>
    </main>
  );
}