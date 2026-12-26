import { dailyStatusCategory, isHourlyLeaveStatus, isOvertimeStatus, isWorkSheetStatus, SEMINAR_STATUS } from './dailyCounts.js';
import { TIMED_DAY_STATUSES } from './hourlyLeave.js';
import type { Org } from './org.js';

// جدول «كل الوحدات» في الموقف اليومي والتسجيل الجماعي، بلا React.

export type BoardKey =
  | 'onDuty' | 'morning' | 'day12' | 'night12' | 'shift24' | 'overtime' | 'hourly' | 'worksheet'
  | 'off' | 'annual' | 'sick' | 'otherLeave' | 'course' | 'mission' | 'detached' | 'excused' | 'absent' | 'suspended' | 'other';

export interface BoardColumn { key: BoardKey; label: string; note?: string; icon?: string; tone?: string; always: boolean }

// بترتيب الجدول. always=false يظهر عند وجود أحد فيه ذلك اليوم
export const boardColumns = (org: Org): BoardColumn[] => [
  { key: 'onDuty', label: 'الدوام الفعلي', tone: 'slate', always: true },
  { key: 'morning', label: 'صباحي', tone: 'slate', always: true },
  { key: 'day12', label: 'مناوب صباحي', note: '12 ساعة', tone: 'slate', always: true },
  { key: 'night12', label: 'مناوب مسائي', note: '12 ساعة', tone: 'slate', always: true },
  { key: 'shift24', label: 'مناوب', note: '24 ساعة', tone: 'slate', always: true },
  { key: 'overtime', label: 'إضافي', icon: '⚡', tone: 'green', always: true },
  { key: 'hourly', label: 'منهم زمنية', icon: '⏰', tone: 'blue', always: true },
  { key: 'worksheet', label: 'منهم ورقة عمل', icon: '📝', tone: 'orange', always: true },
  { key: 'off', label: 'غير الحاضرين', tone: 'slate', always: true },
  { key: 'annual', label: 'اعتيادية', icon: '🏖️', tone: 'rose', always: true },
  { key: 'sick', label: 'مرضية', icon: '🩺', tone: 'rose', always: false },
  { key: 'otherLeave', label: 'إجازة أخرى', icon: '🏖️', tone: 'rose', always: false },
  { key: 'course', label: 'دورة', icon: '🎓', tone: 'amber', always: true },
  { key: 'mission', label: 'إيفاد', icon: '✈️', tone: 'slate', always: false },
  { key: 'detached', label: `خارج ${org.terms.the}`, icon: '🏢', tone: 'slate', always: false },
  { key: 'excused', label: 'تعذر حضور', icon: '🚧', tone: 'amber', always: false },
  { key: 'absent', label: 'غياب', icon: '❌', tone: 'red', always: false },
  { key: 'suspended', label: 'سحب يد', icon: '✋', tone: 'red', always: false },
  { key: 'other', label: 'غير مصنّف', icon: '❔', tone: 'slate', always: false },
];

// كل الأعمدة التي يدخلها موقف اليوم. الحاضر في عمود تفصيل واحد (من الرئيسي)، فمجموع الخمسة يساوي الدوام الفعلي،
// والموقف الثاني (extra) يزيد «منهم زمنية» أو «منهم ورقة عمل» وحدهما
export const boardKeysOf = (status?: string | null, extra?: string | null): BoardKey[] => {
  const category = dailyStatusCategory(status);
  if (category === 'present') {
    const keys: BoardKey[] = ['onDuty',
      isOvertimeStatus(status) ? 'overtime'
        : status === 'دوام صباحي (12 ساعة)' ? 'day12'
          : status === 'دوام مسائي (12 ساعة)' ? 'night12'
            : status === 'دوام 24 ساعة' ? 'shift24' : 'morning'];
    if (isHourlyLeaveStatus(status) || isHourlyLeaveStatus(extra)) keys.push('hourly');
    if (isWorkSheetStatus(status) || isWorkSheetStatus(extra)) keys.push('worksheet');
    return keys;
  }
  if (category === 'rest') return ['off'];
  if (category === 'leave') {
    return ['off', status === 'إجازة اعتيادية' ? 'annual' : String(status).includes('مرضية') ? 'sick' : 'otherLeave'];
  }
  return ['off', category];
};

export const isOnDuty = (status?: string | null): boolean => dailyStatusCategory(status) === 'present';

export interface BoardRow { unit: string; total: number; counts: Record<BoardKey, number> }

export const NO_UNIT_ROW = 'بلا وحدة';

const BOARD_KEYS: BoardKey[] = ['onDuty', 'morning', 'day12', 'night12', 'shift24', 'overtime', 'hourly', 'worksheet',
  'off', 'annual', 'sick', 'otherLeave', 'course', 'mission', 'detached', 'excused', 'absent', 'suspended', 'other'];

const emptyRow = (unit: string): BoardRow => ({
  unit, total: 0, counts: Object.fromEntries(BOARD_KEYS.map(k => [k, 0])) as Record<BoardKey, number>,
});

// صف لكل وحدة بترتيب org.units، و«بلا وحدة» آخراً إن وُجد فيه أحد، فمجموع الصفوف يساوي العدد الكلي
export const buildBoard = (people: { unit: string; status: string; extra?: string | null }[], org: Org): { rows: BoardRow[]; total: BoardRow } => {
  const rows = org.units.map(u => emptyRow(u.name));
  const byUnit = new Map(rows.map(r => [r.unit, r]));
  const noUnit = emptyRow(NO_UNIT_ROW);
  const total = emptyRow('المجموع');
  people.forEach(p => {
    const keys = boardKeysOf(p.status, p.extra);
    [byUnit.get(p.unit) || noUnit, total].forEach(row => {
      row.total++;
      keys.forEach(k => { row.counts[k]++; });
    });
  });
  if (noUnit.total) rows.push(noUnit);
  return { rows, total };
};

// ===== التسجيل الجماعي =====
// المواقف الثابتة المتاحة جماعياً (ومعها رموز دليل الرموز المضافة). تثبيتات الأيام (ذوو الاحتياجات والحضانة
// والرعاية) لكل منتسب وحده
export const BULK_STATUSES: string[] = ['إجازة اعتيادية', 'إجازة مرضية', 'إجازة زمنية', 'ورقة عمل', 'دوام إضافي',
  'دوام صباحي', 'مكلف بواجب', 'امتحان دورة', SEMINAR_STATUS, 'تعذر حضور', 'default'];

export interface BulkFacts {
  workType: string;                 // بتاريخ الموقف
  currentStatus: string;
  hasOwnDay: boolean;               // له موقف أو ساعات مسجَّلة لهذا اليوم
  inOvertimeList: boolean;          // في كشف إضافي شهر الموقف
  openPeriodType?: string | null;   // غياب أو سحب يد يغطي اليوم
}

export interface BulkSkip<T> { emp: T; reason: string }

export const planBulkStatus = <T>({ people, status, factsOf }: { people: T[]; status: string; factsOf: (emp: T) => BulkFacts }): { apply: T[]; skipped: BulkSkip<T>[] } => {
  const apply: T[] = [];
  const skipped: BulkSkip<T>[] = [];
  people.forEach(emp => {
    const f = factsOf(emp);
    let reason = '';
    if (status === 'default') {
      if (!f.hasOwnDay) reason = 'بلا تعديل في هذا اليوم';
    } else if (status.includes('تعذر') && f.workType === 'مناوب') reason = 'مناوب، لا يشمله تعذر الحضور';
    else if (isOvertimeStatus(status) && !f.inOvertimeList) reason = 'ليس في كشف الإضافي';
    // سؤال المباشرة لا يُطرح جماعياً
    else if (f.openPeriodType && isOnDuty(status)) reason = `في ${f.openPeriodType}، وسؤال المباشرة له وحده`;
    // الإضافي والزمنية وورقة العمل تُعاد لتصحيح الساعات أو التوقيت. و«مكلف بواجب» لا: الفارغ يمحو نوع واجبه
    else if (f.currentStatus === status && !isOvertimeStatus(status) && !TIMED_DAY_STATUSES.includes(status)) reason = 'موقفه هذا أصلاً';
    if (reason) skipped.push({ emp, reason });
    else apply.push(emp);
  });
  return { apply, skipped };
};

export const peopleCountLabel = (n: number): string =>
  n === 1 ? 'منتسب واحد' : n === 2 ? 'منتسبان' : n % 100 >= 3 && n % 100 <= 10 ? `${n} منتسبين` : n >= 100 && n % 100 < 3 ? `${n} منتسب` : `${n} منتسباً`;

// خلاصة تظهر حين يُستثنى أحد: حتى خمسة أسماء ثم الباقي عدداً
export const bulkSummary = (applied: number, skipped: { name: string; reason: string }[]): string => {
  const shown = skipped.slice(0, 5).map(s => `${s.name} (${s.reason})`).join('، ');
  const rest = skipped.length - 5;
  return `سُجّل لـ${applied}. لم يُسجَّل لـ${skipped.length}: ${shown}${rest > 0 ? `، و${rest} غيرهم` : ''}`;
};

// سجل يومي (تاريخ ← موظف ← قيمة) بقيمة واحدة لعدة موظفين، أو بدونهم، دون مسّ الأصل
export const withDayValues = <V>(records: Record<string, Record<string, V>>, date: string, ids: Array<string | number>, value: V) =>
  ({ ...records, [date]: { ...(records[date] || {}), ...Object.fromEntries(ids.map(id => [id, value])) } });

export const withoutDayValues = <V>(records: Record<string, Record<string, V>>, date: string, ids: Array<string | number>) => {
  if (!records[date]) return records;
  const day = { ...records[date] };
  ids.forEach(id => { delete day[String(id)]; });
  const next = { ...records };
  if (Object.keys(day).length) next[date] = day;
  else delete next[date];
  return next;
};
