import type { PeriodType } from './types.js';
import { ARABIC_MONTH_NAMES } from '../core/dates.js';

// 4 قناني/يوم من أيار حتى أيلول، وقنينتان من تشرين الأول حتى نيسان
export const getWaterSeasonalRate = (monthStr: string): number => {
    const m = parseInt(monthStr.split('-')[1], 10);
    return (m >= 5 && m <= 9) ? 4 : 2;
};

// الدورة والإيفاد يُخصمان من قائمة الشهر التالي لا من شهرهما: قائمة الشهر تُرفع قبل بدايته،
// فدورة تقع فيه لا تُحذف منها بعد إرسالها (قرار أسامة 2026-10-18)
export const WATER_NEXT_MONTH_TYPES: PeriodType[] = ['في دورة', 'إيفاد', 'إيفاد خارج العراق'];

// شرح الاستبعاد التلقائي، تعرضه ترويسة قائمة الماء والمستبعَدين
export const WATER_EXCLUSION_NOTE = 'يُستبعد من كان في دورة أو إيفاد في الشهر السابق مهما قصر، ومن بلغت أيام إجازته أو غيابه نصف أيام العمل الفعلية في الشهر فأكثر، ومن استُثني دائماً.';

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

// ===== نقل التعديل اليدوي في دمج ملف JSON (2026-12-19) =====
// كان الدمج (domain/merge.ts) لا يعرف هذا الحقل، فاستيراد ملف الأوفلاين في السحابية يُسقط تعديلات الماء بصمت.
const WATER_MONTH_KEY = /^\d{4}-(0[1-9]|1[0-2])$/;

// التعديلات الصالحة وحدها (شهر صحيح وaction معروف)، بمفاتيح مرتّبة؛ {} إن لا شيء
export const validWaterAdjusts = (v: unknown): Record<string, WaterAdjust> => {
    const out: Record<string, WaterAdjust> = {};
    if (!v || typeof v !== 'object' || Array.isArray(v)) return out;
    const src = v as Record<string, unknown>;
    Object.keys(src).sort().forEach(m => {
        const a = src[m] as Partial<WaterAdjust> | null;
        if (!WATER_MONTH_KEY.test(m) || !a || typeof a !== 'object') return;
        if (a.action !== 'exclude' && a.action !== 'include') return;
        out[m] = {
            action: a.action,
            reason: typeof a.reason === 'string' ? a.reason : '',
            ...(typeof a.at === 'string' ? { at: a.at } : {}),
            ...(typeof a.by === 'string' ? { by: a.by } : {}),
        };
    });
    return out;
};

// أشهر الملف تُضاف إلى أشهرك؛ وشهر عُدِّل في الجهتين بإجراء أو سبب مختلف يأخذ تعديل الملف ويُعدّ تعارضاً
// (يُعرض في نافذة الدمج بلا تأشير، فلا يُبدَّل تعديلك إلا باختيارك). الوقت والمستخدم لا يجعلان التعديل مختلفاً.
export const mergeWaterAdjusts = (local: unknown, incoming: unknown): { merged: Record<string, WaterAdjust>; changed: Record<string, WaterAdjust>; added: number; conflicts: number } => {
    const loc = validWaterAdjusts(local);
    const inc = validWaterAdjusts(incoming);
    const merged: Record<string, WaterAdjust> = { ...loc };
    const changed: Record<string, WaterAdjust> = {};
    let added = 0;
    let conflicts = 0;
    Object.keys(inc).forEach(m => {
        const l = loc[m];
        if (!l) { merged[m] = inc[m]; changed[m] = inc[m]; added++; }
        else if (l.action !== inc[m].action || l.reason !== inc[m].reason) { merged[m] = inc[m]; changed[m] = inc[m]; conflicts++; }
    });
    return { merged: validWaterAdjusts(merged), changed, added, conflicts };
};

// «كانون الثاني 2027: استبعاد (نُقل من الشعبة)، …» — للعرض في نافذة الدمج
export const describeWaterAdjusts = (v: unknown): string => {
    const m = validWaterAdjusts(v);
    return Object.keys(m).map(k => {
        const [y, mo] = k.split('-');
        const a = m[k];
        return `${ARABIC_MONTH_NAMES[Number(mo) - 1]} ${y}: ${a.action === 'exclude' ? 'استبعاد' : 'إعادة'}${a.reason ? ` (${a.reason})` : ''}`;
    }).join('، ');
};
