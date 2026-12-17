// كشف الساعات الإضافية لكل شهر: { 'YYYY-MM': معرّفات الموظفين }
export type OvertimeByMonth = Record<string, string[]>;

// ينظّف القيمة المقروءة من التخزين أو الحزمة: كائن عادي قيمه مصفوفات، ولا مفتاح بمصفوفة فارغة
export function sanitizeOvertimeByMonth(value: unknown): OvertimeByMonth {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  const out: OvertimeByMonth = {};
  for (const [month, ids] of Object.entries(value as Record<string, unknown>)) {
    // شهر تالف يُتجاوز وحده، ولا تُمحى معه بقية الأشهر (مراجعة Codex)
    if (!Array.isArray(ids)) continue;
    if (ids.length > 0) out[month] = ids.slice();
  }
  return out;
}

// نسخة من الخريطة بعد ضبط كشف شهر واحد (المصفوفة الفارغة تحذف المفتاح)
export function withOvertimeMonth(map: OvertimeByMonth, month: string, ids: string[]): OvertimeByMonth {
  const next: OvertimeByMonth = { ...map };
  if (ids.length > 0) next[month] = ids; else delete next[month];
  return next;
}
