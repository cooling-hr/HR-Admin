// أنواع البيانات المشتركة لوحدات core وdomain، مستخرجة من الاستعمال الفعلي في هذه
// الوحدات وحدها (كل حقل تقرؤه إحداها). كل حقل غير مؤكّد يُعلَن اختيارياً، وفهرس
// [key: string]: unknown في Employee يغطّي بقية حقول السجل التي لا تقرؤها هذه الوحدات
// (ولا تُحذف من البيانات) — فالسجلات الحقيقية أوسع من هذه القائمة.

import type { RestPoint } from './specialNeedsRest.js';

// الأنواع ثابتة وتطابق PERIOD_TYPES حرفياً؛ لا يُضاف نوع إلا بطلب صريح من أسامة.
// كانت ثمانية، ووُسِّعت إلى 17 بطلبه (2026-10-22) بالمواقف الطويلة الرسمية في استمارة ضبط الوقت.
// والإجازة خارج العراق نوع واحد، لا يُميَّز فيها براتب أو بدونه (طلبه 2026-10-24).
export type PeriodType =
  | 'إجازة اعتيادية'
  | 'في دورة'
  | 'إيفاد'
  | 'إجازة بدون راتب'
  | 'إجازة طويلة'
  | 'إجازة أمومة'
  | 'غياب'
  | 'سحب يد'
  | 'إجازة خارج العراق'
  | 'إجازة دراسية'
  | 'إجازة أربع أو خمس سنوات'
  | 'إجازة ولادة'
  | 'إيفاد خارج العراق'
  | 'أيام العدة'
  | 'أيام بقسم آخر'
  | 'خارج الخدمة'
  | 'إصابة عمل';

export interface StatusPeriod {
  // المعرّف اختياري: فترات قديمة بلا معرّف قائمة فعلاً (periodIdentityOf يتعامل معها)
  id?: string;
  // string إلى جانب PeriodType: حالات قديمة جاءت من استيراد Excel أو من emp.status
  type: PeriodType | string;
  from: string;                                 // YYYY-MM-DD
  to?: string | null;                           // فارغة/null = مفتوحة النهاية
  note?: string;
  // يُقرأ بالتحقق من صحته فقط (!!)؛ الواجهة تكتبه true، والقديم قد يكون تاريخاً
  confirmedReturn?: boolean | string | null;
  legacy?: boolean;                             // فترة مشتقّة من emp.status، غير مخزَّنة
}

// نوع المناوبة: 24 ساعة (ثلاثية الوجبات) أو 12 ساعة (ثنائية)
export type ShiftKind = '24h' | '12h';

// نقطة تغيير مؤرَّخة لنوع الدوام والوجبة (from = '' تعني «منذ الأزل»)
export interface WorkPoint {
  from: string;                                 // YYYY-MM-DD أو ''
  workType: 'صباحي' | 'مناوب';
  squad: string;
  shiftKind?: ShiftKind;
  until?: string;                               // آخر يوم شامل؛ بعده يعود صباحياً
}

export interface Employee {
  id: string | number;
  name?: string;
  status?: string;                              // النص القديم قبل الفترات المؤرَّخة — لا يُحذف أبداً
  statusPeriods?: StatusPeriod[];
  jobNumber?: string;
  jobTitle?: string;
  gender?: string;
  unit?: string;
  lastSafetyDelivery?: string;
  bank?: string;
  birthDate?: string;
  education?: string;
  hireDate?: string;
  mobile?: string;
  squad?: string;
  workType?: string;
  workHistory?: WorkPoint[];                    // سجل نوع الدوام والوجبة المؤرَّخ (emp.workType/squad يبقيان)
  lastModified?: string;
  // تعديل يدوي لقائمة ماء شهر بعينه (domain/water.ts: waterAdjustOf)
  waterAdjust?: Record<string, { action: 'exclude' | 'include'; reason: string; at?: string; by?: string }>;
  // أولوية ترتيب صريحة تتجاوز الترتيب الهرمي الاعتيادي حسب العنوان الوظيفي —
  // الأصغر يظهر أولاً. اختيارية: تبقى القائمة العادية لمن لا يحمل قيمة هنا.
  globalPriorityRank?: number;                  // أولوية عامة تسبق كل الوحدات (sortByJobNumber/sortByJobTitleHierarchy/ensureTopTwo)
  unitPriorityRank?: number;                    // أولوية ضمن وحدته فقط (sortByJobTitleHierarchy)
  caregiverEarlyLeaveFrom?: string;             // إذن خروج مبكر يومي (يعيل ذويه المرضى) اعتباراً من YYYY-MM-DD؛ فارغ = لا إذن
  caregiverEarlyLeaveTo?: string;               // آخر يوم للإذن أعلاه (شاملاً) بعد إلغائه من قائمة الموقف؛ فارغ = ساري
  nurseryEarlyLeaveFrom?: string;               // إذن خروج مبكر يومي (أم لطفل في الحضانة) اعتباراً من YYYY-MM-DD؛ فارغ = لا إذن
  nurseryEarlyLeaveTo?: string;                 // آخر يوم للإذن أعلاه (شاملاً) بعد إلغائه من قائمة الموقف؛ فارغ = ساري
  specialNeedsRest?: RestPoint[];           // يوم استراحة ذوي الاحتياجات الخاصة الثابت، مؤرَّخ (domain/specialNeedsRest.ts)
  safetyRosterExempt?: boolean;                 // استثناء إداري من قائمة تجهيزات السلامة (isInSafetyRoster)
  documents?: EmployeeDocument[];               // الوثائق الرسمية (EditEmployeeModal): الملف نفسه بصيغة data URL
  [key: string]: unknown;                       // بقية الحقول تُعلَن عند الحاجة
}

export interface EmployeeDocument {
  id?: string | number;
  name?: string;
  type?: string;
  data?: string;
}

// مسوّدة الفترة في نافذة الإجراء السريع: count نصّ لأنه يأتي من input.value مباشرة
export interface PeriodDraft {
  from?: string;
  to?: string;
  mode?: string;                                // 'date' = تُقرأ النهاية، غير ذلك = تُحتسب من المدة
  count?: string;
  unit?: string;                                // 'months' أو غيره (أيام)
  [key: string]: unknown;
}

export type SafetyStatusType =
  | 'ok'
  | 'due-never'
  | 'due-both'
  | 'alert-both'
  | 'due-uniform'
  | 'alert-uniform';

export interface SafetyStatus {
  label: string;
  type: SafetyStatusType;
  color: string;
}

// ===== الدمج =====

// المواقف اليومية المثبَّتة: تاريخ ← معرّف الموظف ← قيمة الموقف
export type OverridesMap = Record<string, Record<string, string>>;

export interface MergeFieldChange {
  field: string;
  fieldNameAr: string;
  oldVal: string;
  newVal: string;
  // القيمة بنوعها الحقيقي للحقول غير النصية (انظر TYPED_MERGE_FIELDS). newVal نصّ للعرض
  // وحده هنا؛ التطبيق يسند هذه، وإلا صار الاستثناء المنطقي نصّ "false" وهو قيمة صادقة.
  newValTyped?: number | boolean | WorkPoint[] | EmployeeDocument[] | RestPoint[] | Record<string, { action: 'exclude' | 'include'; reason: string; at?: string; by?: string }>;
  wasEmpty: boolean;
  cosmeticOnly: boolean;
}

export interface MergeContradictingDay {
  date: string;
  value: string;
}

export interface MergePeriodItem {
  key: string;
  jobNumber: string;
  name?: string;
  empId: Employee['id'];
  incoming: StatusPeriod;
  local: StatusPeriod | null;
  overlaps: StatusPeriod[];
  legacy: string | null;
  days: MergeContradictingDay[];
  gainOnly: boolean;
  kind?: string;
  deletedLocally?: boolean;
}

export interface MergeLocalOnlyPeriod {
  key: string;
  jobNumber: string;
  name?: string;
  period: StatusPeriod;
}

export interface MergePeriodsResult {
  items: MergePeriodItem[];
  localOnly: MergeLocalOnlyPeriod[];
}

export interface MergeUpdatedEmployee {
  name?: string;
  jobNumber: string;
  changes: MergeFieldChange[];
  existingObject: Employee;
  incomingObject: Employee;
}

export interface MergeDeletedElsewhere {
  jobNumber: string;
  name: string;
  at: string;
}

export interface MergeResult {
  added: Employee[];
  updated: MergeUpdatedEmployee[];
  periods: MergePeriodItem[];
  localOnlyPeriods: MergeLocalOnlyPeriod[];
  deletedElsewhere: MergeDeletedElsewhere[];
  previouslyDeleted: Record<string, unknown>;
  ambiguousJobs: string[];
  totalIncoming: number;
}

export interface MergeAttendanceItem {
  key: string;
  date: string;
  jobNumber: string;
  empId: Employee['id'];
  name?: string;
  emp: Employee;
  incoming: Record<string, unknown>;
  local: Record<string, unknown>;
  period?: StatusPeriod | null;
  kind?: string;
  deletedLocally?: boolean;
}

export interface MergeHolidayItem {
  key: string;
  date: string;
}

// رمز مضاف في دليل الرموز بالملف وليس لدى الجهاز (key = `code::<id>`)
export interface MergeCodeItem {
  key: string;
  code: { id: string; letter: string; meaning: string };
}

export interface MergeSettingItem {
  key: string;
  kind: string;
  local: unknown;
  incoming: unknown;
  values: Record<string, string>;
}

export interface MergeAttendanceResult {
  items: MergeAttendanceItem[];
  holidays: MergeHolidayItem[];
  codes: MergeCodeItem[];
  settings: MergeSettingItem[];
  orphans: number;
  ambiguous: number;
  invalid: number;
  forNewEmployees: number;
}

// حالة الحضور على الجهاز كما تمرّرها الواجهة إلى analyzeMergeAttendance
export interface LocalAttendanceState {
  overrides?: unknown;
  hourly?: unknown;
  overtime?: unknown;
  tombstones?: Record<string, unknown> | null;
  holidays?: string[] | null;
  timeFormCodeEdits?: unknown;
  anchorDate?: string;
  threeShiftAnchorSquad?: string;
  twoShiftAnchorSquad?: string;
  dataEntryOperator?: string;
}

// شواهد الحذف: موظفون وفترات حُذفوا على أحد الجهازين
export interface Tombstones {
  employees?: Record<string, { name?: string; at?: string } | undefined>;
  periods?: Record<string, unknown>;
  [key: string]: unknown;
}
