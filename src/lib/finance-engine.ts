export type FinanceTransaction = {
  id: string;
  type: "income" | "expense";
  amount: number;
  category: string;
  description: string;
  date: string;
};

export type BudgetLine = {
  category: string;
  budget: number;
  spent: number;
  rollover?: number;
};

export type BudgetAlert = {
  category: string;
  spent: number;
  available: number;
  percentUsed: number;
  level: "watch" | "warning" | "over";
};

export function getBudgetAlerts(
  lines: BudgetLine[],
  thresholds = [75, 90, 100]
): BudgetAlert[] {
  return lines.flatMap((line) => {
    const available = Math.max(0, line.budget + (line.rollover ?? 0));
    if (available <= 0) return [];

    const percentUsed = (line.spent / available) * 100;
    if (!thresholds.some((threshold) => percentUsed >= threshold)) return [];

   const level: BudgetAlert["level"] = percentUsed >= 100
  ? "over"
  : percentUsed >= 90
  ? "warning"
  : "watch";
    return [{
      category: line.category,
      spent: line.spent,
      available,
      percentUsed,
      level
    }];
  }).sort((a, b) => b.percentUsed - a.percentUsed);
}

export function getMonthlyTotals(
  transactions: FinanceTransaction[],
  month: string
) {
  const selected = transactions.filter(
    (item) => item.date.slice(0, 7) === month
  );

  const income = selected
    .filter((item) => item.type === "income")
    .reduce((sum, item) => sum + item.amount, 0);

  const expenses = selected
    .filter((item) => item.type === "expense")
    .reduce((sum, item) => sum + item.amount, 0);

  return {
    income,
    expenses,
    net: income - expenses,
    count: selected.length
  };
}

export function getExpenseForecast(
  transactions: FinanceTransaction[],
  month: string,
  todayDate = new Date()
) {
  const [year, monthNumber] = month.split("-").map(Number);
  const daysInMonth = new Date(year, monthNumber, 0).getDate();
  const elapsedDays = Math.max(
    1,
    Math.min(todayDate.getDate(), daysInMonth)
  );

  const spent = getMonthlyTotals(transactions, month).expenses;
  const dailyAverage = spent / elapsedDays;

  return {
    spentSoFar: spent,
    dailyAverage,
    projectedTotal: dailyAverage * daysInMonth,
    daysElapsed: elapsedDays,
    daysInMonth
  };
}

export function getFinancialInsights(
  transactions: FinanceTransaction[],
  month: string
): string[] {
  const current = getMonthlyTotals(transactions, month);

  const previousDate = new Date(`${month}-01T12:00:00`);
  previousDate.setMonth(previousDate.getMonth() - 1);

  const previousMonth = `${previousDate.getFullYear()}-${String(
    previousDate.getMonth() + 1
  ).padStart(2, "0")}`;

  const previous = getMonthlyTotals(transactions, previousMonth);
  const insights: string[] = [];

  const currentExpenses = transactions.filter(
    t => t.type === "expense" && t.date.slice(0, 7) === month
  );

  const previousExpenses = transactions.filter(
    t => t.type === "expense" && t.date.slice(0, 7) === previousMonth
  );

  // Income and expense overview
  if (current.income === 0 && current.expenses > 0) {
    insights.push(
      "You have recorded expenses but no income for this month."
    );
  }

  if (current.net < 0) {
    insights.push(
      "Your recorded expenses are higher than your recorded income. Review your spending."
    );
  }

  // Month-to-month spending trend
  if (previous.expenses > 0) {
    const change =
      ((current.expenses - previous.expenses) / previous.expenses) * 100;

    insights.push(
      change > 0
        ? `Expenses are ${change.toFixed(1)}% higher than last month.`
        : `Expenses are ${Math.abs(change).toFixed(1)}% lower than last month.`
    );
  }

  // Highest spending category
  const categoryTotals: Record<string, number> = {};

  currentExpenses.forEach(t => {
    categoryTotals[t.category] =
      (categoryTotals[t.category] || 0) + t.amount;
  });

  const highestCategory = Object.entries(categoryTotals)
    .sort((a, b) => b[1] - a[1])[0];

  if (highestCategory) {
    insights.push(
      `${highestCategory[0]} is your highest spending category at ₹${highestCategory[1].toFixed(0)}.`
    );
  }

  // Unusual category spending
  const currentByCategory: Record<string, number> = {};
  const previousByCategory: Record<string, number> = {};

  currentExpenses.forEach(t => {
    currentByCategory[t.category] =
      (currentByCategory[t.category] || 0) + t.amount;
  });

  previousExpenses.forEach(t => {
    previousByCategory[t.category] =
      (previousByCategory[t.category] || 0) + t.amount;
  });

  Object.entries(currentByCategory).forEach(([category, amount]) => {
    const previousAmount = previousByCategory[category] || 0;

    if (
      previousAmount >= 500 &&
      amount >= previousAmount * 1.5 &&
      amount - previousAmount >= 500
    ) {
      insights.push(
        `Unusual spending detected: ${category} expenses increased by ${(((amount - previousAmount) / previousAmount) * 100).toFixed(0)}% compared with last month.`
      );
    }
  });

  // Savings rate
  if (current.income > 0) {
    const savingsRate = (current.net / current.income) * 100;

    insights.push(
      `Your savings rate is ${savingsRate.toFixed(1)}% this month.`
    );

    if (savingsRate < 20 && savingsRate >= 0) {
      insights.push(
        "Try increasing your savings by reviewing non-essential purchases."
      );
    } else if (savingsRate >= 20) {
      insights.push(
        "Good progress! You are keeping at least 20% of your income."
      );
    }
  }

  // Personalized saving suggestion
  if (highestCategory && current.income > 0) {
    const categoryShare =
      (highestCategory[1] / current.expenses) * 100;

    if (categoryShare >= 40) {
      insights.push(
        `Consider setting a spending limit for ${highestCategory[0]}, which accounts for ${categoryShare.toFixed(1)}% of your expenses.`
      );
    }
  }

  if (current.count === 0) {
    insights.push(
      "Add transactions to unlock your monthly financial insights."
    );
  }

  return insights;
}


export function calculateRollover(
  monthlyBudget: number,
  previousMonthSpent: number
) {
  return Math.max(0, monthlyBudget - previousMonthSpent);
}

export function getBudgetForecastStatus(
  projected: number,
  budget: number
) {
  if (budget <= 0) return "Set a budget to see a forecast.";

  const difference = budget - projected;

  if (difference < 0) {
    return `Projected to exceed budget by ₹${Math.abs(difference).toFixed(0)}.`;
  }

  return `Projected to remain ₹${difference.toFixed(0)} under budget.`;
}


export function getCategoryBudgetForecast(
  transactions: FinanceTransaction[],
  category: string,
  month: string,
  budget: number,
  todayDate = new Date()
) {
  const [year, monthNumber] = month.split("-").map(Number);
  const daysInMonth = new Date(year, monthNumber, 0).getDate();

  const daysElapsed = Math.max(
    1,
    Math.min(todayDate.getDate(), daysInMonth)
  );

  const spent = transactions
    .filter(
      t =>
        t.type === "expense" &&
        t.category === category &&
        t.date.slice(0, 7) === month
    )
    .reduce((sum, t) => sum + t.amount, 0);

  const dailyAverage = spent / daysElapsed;
  const projectedSpending = dailyAverage * daysInMonth;
  const remainingBudget = budget - spent;
  const projectedDifference = budget - projectedSpending;

  let status: "safe" | "warning" | "over";

  if (projectedSpending > budget) {
    status = "over";
  } else if (projectedSpending >= budget * 0.9) {
    status = "warning";
  } else {
    status = "safe";
  }

  return {
    category,
    budget,
    spent,
    dailyAverage,
    projectedSpending,
    remainingBudget,
    projectedDifference,
    daysElapsed,
    daysInMonth,
    status
  };
}
export function calculateSavingsPlan(
  targetAmount: number,
  currentAmount: number,
  monthlyContribution: number,
  targetDate: string
) {
  const remaining = Math.max(0, targetAmount - currentAmount);

  const today = new Date();
  const deadline = new Date(`${targetDate}T12:00:00`);

  const monthsRemaining = Math.max(
    0,
    (deadline.getFullYear() - today.getFullYear()) * 12 +
      deadline.getMonth() -
      today.getMonth()
  );

  const requiredMonthly = monthsRemaining > 0
    ? remaining / monthsRemaining
    : remaining;

  const estimatedMonths = monthlyContribution > 0
    ? Math.ceil(remaining / monthlyContribution)
    : null;

  const estimatedDate = estimatedMonths !== null
    ? new Date(
        today.getFullYear(),
        today.getMonth() + estimatedMonths,
        1
      )
    : null;

  return {
    remaining,
    monthsRemaining,
    requiredMonthly,
    monthlyContribution,
    estimatedMonths,
    estimatedDate,
    isOnTrack: monthlyContribution >= requiredMonthly,
  };
}
export type DebtStrategy = "snowball" | "avalanche";

export type DebtPriority = {
  id: string;
  name: string;
  balance: number;
  interestRate: number;
  monthlyPayment: number;
  priority: number;
};

export function getDebtPayoffOrder(
  debts: {
    id: string;
    name: string;
    balance: number;
    interestRate: number;
    monthlyPayment: number;
  }[],
  strategy: DebtStrategy
): DebtPriority[] {
  const sorted = [...debts]
    .filter(debt => debt.balance > 0)
    .sort((a, b) => {
      if (strategy === "snowball") {
        return a.balance - b.balance;
      }

      return b.interestRate - a.interestRate;
    });

  return sorted.map((debt, index) => ({
    ...debt,
    priority: index + 1,
  }));
}