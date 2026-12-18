import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import type { MealPlanSlotItem } from '../types';

export function exportMealPlanToPdf(params: {
  title: string;
  childName?: string;
  ageMonths: number;
  dietaryPreference: string;
  regionalPreference: string;
  dailyBudgetInr: number;
  totals: {
    calories_kcal: number;
    protein_g: number;
    carbs_g: number;
    fat_g: number;
    estimated_cost_inr: number;
  };
  items: MealPlanSlotItem[];
}) {
  const doc = new jsPDF();
  doc.setFontSize(16);
  doc.setTextColor(15, 23, 42);
  doc.text('Smart Anganwadi Nutrition System', 14, 18);
  doc.setFontSize(12);
  doc.setTextColor(2, 132, 199);
  doc.text(params.title, 14, 26);

  doc.setFontSize(9.5);
  doc.setTextColor(71, 85, 105);
  const metaLine = [
    params.childName ? `Child: ${params.childName}` : 'General Plan',
    `Age: ${params.ageMonths} months`,
    `Diet: ${params.dietaryPreference}`,
    `Region: ${params.regionalPreference}`,
    `Budget Target: INR ${params.dailyBudgetInr}`,
  ].join('  |  ');
  doc.text(metaLine, 14, 34);

  autoTable(doc, {
    startY: 40,
    head: [['Meal Slot', 'Meal Name', 'Portion', 'Kcal', 'Protein (g)', 'Cost (INR)']],
    body: params.items.map((it) => [
      it.meal_slot.replace('_', ' '),
      it.meal_name,
      it.portion_info,
      String(it.calories_kcal),
      String(it.protein_g),
      `INR ${it.estimated_cost_inr.toFixed(2)}`,
    ]),
    styles: { fontSize: 8.5, cellPadding: 3 },
    headStyles: { fillColor: [2, 132, 199] },
  });

  const finalY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 120;
  doc.setFontSize(10);
  doc.setTextColor(15, 23, 42);
  doc.text(
    `Daily Totals: ${params.totals.calories_kcal} kcal | ${params.totals.protein_g} g protein | ${params.totals.carbs_g} g carbs | ${params.totals.fat_g} g fat | Est. Cost: INR ${params.totals.estimated_cost_inr.toFixed(2)}`,
    14,
    finalY + 10
  );
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text(
    'Note: Screening and meal planning guidance only. Not a medical therapeutic diet.',
    14,
    finalY + 18
  );

  doc.save(`${params.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.pdf`);
}

export function exportTableToPdf(params: {
  title: string;
  subtitle: string;
  headers: string[];
  rows: Array<Array<string | number>>;
  filename: string;
}) {
  const doc = new jsPDF({ orientation: 'landscape' });
  doc.setFontSize(15);
  doc.setTextColor(15, 23, 42);
  doc.text('Smart Anganwadi Nutrition System', 14, 16);
  doc.setFontSize(11);
  doc.setTextColor(2, 132, 199);
  doc.text(params.title, 14, 23);
  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  doc.text(params.subtitle, 14, 29);

  autoTable(doc, {
    startY: 34,
    head: [params.headers],
    body: params.rows.map((r) => r.map((c) => String(c ?? ''))),
    styles: { fontSize: 8, cellPadding: 2.5 },
    headStyles: { fillColor: [2, 132, 199] },
  });

  doc.save(params.filename);
}

export function exportDataToExcel(rows: Array<Record<string, unknown>>, sheetName: string, filename: string) {
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheetName);
  XLSX.writeFile(wb, filename);
}
