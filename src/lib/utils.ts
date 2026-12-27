import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { format, lastDayOfMonth } from "date-fns";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatCurrency(value: number | string | null | undefined): string {
  const num = typeof value === "string" ? parseFloat(value) : Number(value);
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(Number.isFinite(num) ? num : 0);
}

/**
 * Converte string de valor monetário ("1.200,50" ou "1200.50") para número
 */
export function parseCurrencyInput(raw: string | number | null | undefined): number {
  if (typeof raw === "number") return Number.isFinite(raw) ? raw : 0;
  if (!raw) return 0;
  const cleaned = raw.trim().replace(/[R$\s]/g, "");
  if (!cleaned) return 0;
  const normalized = cleaned.includes(",")
    ? cleaned.replace(/\./g, "").replace(",", ".")
    : cleaned;
  const parsed = parseFloat(normalized);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
}

/**
 * Constrói uma data YYYY-MM-DD válida dentro do mês de referência (YYYY-MM-01)
 * ajustando dias como 29/30/31 para o último dia do mês quando necessário.
 */
export function buildDueDateForMonth(referenceMonth: string, dueDay: number | null | undefined): string {
  const [yearStr, monthStr] = referenceMonth.split("-");
  const year = parseInt(yearStr, 10);
  const monthIdx = parseInt(monthStr, 10) - 1;
  const baseDate = new Date(year, monthIdx, 1);
  const maxDay = lastDayOfMonth(baseDate).getDate();
  const safeDay = Math.min(Math.max(Number(dueDay) || 10, 1), maxDay);
  return format(new Date(year, monthIdx, safeDay), "yyyy-MM-dd");
}
