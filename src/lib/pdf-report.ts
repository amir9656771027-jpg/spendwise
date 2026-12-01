import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
export type ReportRow = {
 date: string;
 type: string;
 category: string;
 description: string;
 amount: number;
};
export function downloadFinanceReport(rows: ReportRow[], title: string, period: string) {
 const doc = new jsPDF();
 doc.setFontSize(20);
 doc.text("SpendWise", 14, 18);
 doc.setFontSize(13);
 doc.text(title, 14, 28);
 doc.setFontSize(9);
 doc.text(`Period: ${period}`, 14, 35);
 autoTable(doc, {
 startY: 43,
 head: [["Date", "Type", "Category", "Description", "Amount (INR)"]],
 body: rows.map((row) => [
 row.date, row.type, row.category, row.description,
 row.amount.toLocaleString("en-IN")
 ]),
 styles: { fontSize: 8 },
 headStyles: { fillColor: [110, 23, 34] }
 });
 doc.save(`spendwise-report-${period}.pdf`);
}
