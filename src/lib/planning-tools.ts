export type DebtPlanItem = {
id: string;
name: string;
balance: number;
annualRate: number;
monthlyPayment: number;
};
export type PayoffRow = {
id: string;
name: string;
months: number | null;
interestEstimate: number | null;
warning?: string;
};
function payoffMonths(balance: number, annualRate: number, payment: number) {
if (balance <= 0) return { months: 0, interest: 0 };
const monthlyRate = annualRate / 1200;
if (payment <= 0 || (monthlyRate > 0 && payment <= balance * monthlyRate)) {
return null;
}
if (monthlyRate === 0) {
const months = Math.ceil(balance / payment);
return { months, interest: Math.max(0, months * payment - balance) };
}
const months = Math.ceil(
-Math.log(1 - (balance * monthlyRate) / payment) / Math.log(1 + monthlyRate)
);
let remaining = balance;
let interest = 0;
for (let i = 0; i < months && i < 1200; i++) {
const monthInterest = remaining * monthlyRate;
interest += monthInterest;
remaining = Math.max(0, remaining + monthInterest - payment);
}
return { months, interest };
}
export function buildDebtPayoffPlan(debts: DebtPlanItem[], method: "snowball" | "avalanche"): PayoffRow[]
{
const sorted = [...debts].sort((a, b) =>
method === "snowball"
? a.balance - b.balance
: b.annualRate - a.annualRate
);
return sorted.map((debt) => {
const result = payoffMonths(debt.balance, debt.annualRate, debt.monthlyPayment);
return result
? { id: debt.id, name: debt.name, months: result.months, interestEstimate: result.interest }
: { id: debt.id, name: debt.name, months: null, interestEstimate: null,
warning: "Monthly payment does not cover the estimated interest or is zero." };
});
}
export function nextRecurringDate(date: string, frequency: "daily" | "weekly" | "monthly" | "yearly") {
const next = new Date(`${date}T12:00:00`);
if (frequency === "daily") next.setDate(next.getDate() + 1);
if (frequency === "weekly") next.setDate(next.getDate() + 7);
if (frequency === "monthly") next.setMonth(next.getMonth() + 1);
if (frequency === "yearly") next.setFullYear(next.getFullYear() + 1);
return `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2,
"0")}-${String(next.getDate()).padStart(2, "0")}`;
}
export function createScheduledExpense(input: {
id: string; name: string; amount: number; category: string; date: string;
}) {
if (!input.name.trim() || !Number.isFinite(input.amount) || input.amount <= 0) {
throw new Error("A valid name and positive amount are required.");
}
return {
id: input.id,
type: "expense" as const,
amount: input.amount,
category: input.category,
description: input.name.trim(),
date: input.date
};
}
export function estimateSavingsPlan(target: number, saved: number, months: number) {
const remaining = Math.max(0, target - saved);
return {
remaining,
monthlyContribution: months > 0 ? remaining / months : remaining,
progress: target > 0 ? Math.min(100, (saved / target) * 100) : 0
};
}