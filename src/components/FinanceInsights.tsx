"use client";
import {
BudgetLine, FinanceTransaction, getBudgetAlerts,
getExpenseForecast, getFinancialInsights, getBudgetForecastStatus
} from "@/lib/finance-engine";
type Props = {
transactions: FinanceTransaction[];
month: string;
budgets: BudgetLine[];
};
export default function FinanceInsights({ transactions, month, budgets }: Props) {
const alerts = getBudgetAlerts(budgets);
const forecast = getExpenseForecast(transactions, month);
const insights = getFinancialInsights(transactions, month);
const totalBudget = budgets.reduce((sum, item) => sum + item.budget + (item.rollover ?? 0), 0);
return (
<div className="stack">
<section className="panel">
<h3>Smart budget alerts</h3>
{alerts.length === 0
? <p className="muted">No budget thresholds have been reached.</p>
: alerts.map((alert) => (
<div className="tx-row" key={alert.category}>
<div>
<b>{alert.category}</b>
<small>{alert.percentUsed.toFixed(0)}% of budget used</small>
</div>
<strong className={alert.level === "over" ? "red" : "muted"}>
n{alert.spent.toLocaleString("en-IN")}
</strong>
</div>
))}
</section>
<section className="panel">
<h3>Spending forecast</h3>
<div className="grid three">
<div><small className="muted">Spent so
far</small><h2>n{forecast.spentSoFar.toLocaleString("en-IN")}</h2></div>
<div><small className="muted">Daily
average</small><h2>n{forecast.dailyAverage.toFixed(0)}</h2></div>
<div><small className="muted">Projected
month</small><h2>n{forecast.projectedTotal.toFixed(0)}</h2></div>
</div>
<p className="muted">
{getBudgetForecastStatus(forecast.projectedTotal, totalBudget)}
</p>
</section>
<section className="panel">
<h3>Financial insights</h3>
{insights.map((insight) => <p key={insight}>{insight}</p>)}
</section>
</div>
);
}