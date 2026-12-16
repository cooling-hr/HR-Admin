import type { PeriodType } from './types.js';

// 4 قناني/يوم من أيار حتى أيلول، وقنينتان من تشرين الأول حتى نيسان
export const getWaterSeasonalRate = (monthStr: string): number => {
    const m = parseInt(monthStr.split('-')[1], 10);
    return (m >= 5 && m <= 9) ? 4 : 2;
};

// الدورة والإيفاد يُخصمان من قائمة الشهر التالي لا من شهرهما: قائمة الشهر تُرفع قبل بدايته،
// فدورة تقع فيه لا تُحذف منها بعد إرسالها (قرار أسامة 2026-10-18)
export const WATER_NEXT_MONTH_TYPES: PeriodType[] = ['في دورة', 'إيفاد', 'إيفاد خارج العراق'];

export const previousMonthStr = (monthStr: string): string => {
    const [y, m] = monthStr.split('-').map(Number);
    return m === 1 ? (y - 1) + '-12' : y + '-' + String(m - 1).padStart(2, '0');
};

// تُعدّ من الموقف اليومي النهائي، فتشمل الفترات والتعديلات اليومية معاً. المواقف الطويلة الجديدة
// (2026-10-22) منها كلها عدا إيفاد خارج العراق (في القائمة السابقة)، فيختفي أصحابها من قائمة الماء
// متى غطّى موقفهم نصف الشهر (المواصفة 6.2 و6.4). و«إجازة خارج العراق» تأتي من التعديل اليومي أيضاً.
export const WATER_LEAVE_TALLY_TYPES: PeriodType[] = [
    'إجازة اعتيادية', 'إجازة بدون راتب', 'إجازة طويلة', 'إجازة أمومة', 'غياب', 'سحب يد',
    'إجازة خارج العراق', 'إجازة دراسية', 'إجازة أربع أو خمس سنوات', 'إجازة ولادة',
    'أيام العدة', 'أيام بقسم آخر', 'خارج الخدمة', 'إصابة عمل',
];

export const isShiftOnDutyStatus = (status?: string | null): boolean => status === 'دوام 24 ساعة' || status === 'دوام صباحي (12 ساعة)' || status === 'دوام مسائي (12 ساعة)';

// ===== تعديل قائمة ماء شهر معيّن يدوياً (أسامة 2026-12-16) =====
// موافقة الماء تُنظَّم قبل نهاية الشهر السابق بنحو أسبوعين؛ من نُقل أو أُجيز بعدها يحتاج استبعاداً أو
// إعادة يدوية لقائمة ذلك الشهر وحده. التعديل يتقدّم على الحساب التلقائي وعلى «مستثنى دائماً»،
// ويُخزَّن في سجل الموظف فيُزامَن مع بقية حقوله: waterAdjust: { 'YYYY-MM': { action, reason, at, by } }
export type WaterAdjustAction = 'exclude' | 'include';
export interface WaterAdjust { action: WaterAdjustAction; reason: string; at?: string; by?: string }

export const WATER_EXCLUDE_REASONS: string[] = ['نُقل من الشعبة', 'إجازة', 'أخرى'];
export const WATER_INCLUDE_REASONS: string[] = ['نُقل إلى الشعبة', 'عاد من الإجازة', 'أخرى'];

// تعديل الموظف لشهر معيّن، أو null إن لم يُعدَّل (أو كان المدخل غير صالح)
export const waterAdjustOf = (emp: { waterAdjust?: Record<string, WaterAdjust> } | null | undefined, monthStr: string): WaterAdjust | null => {
    const a = emp && emp.waterAdjust && typeof emp.waterAdjust === 'object' ? emp.waterAdjust[monthStr] : null;
    return a && (a.action === 'exclude' || a.action === 'include') ? a : null;
};
