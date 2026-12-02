// استراحة ذوي الاحتياجات الخاصة الثابتة (طلب أسامة 2026-12-02): يوم من الأسبوع يُثبَّت للموظف اعتباراً من تاريخ
// التحديد، ويستمر في كل الأشهر حتى يُلغى أو يُغيَّر. كان التثبيت يكتب مواقف يومية إلى آخر الشهر وحده، فينقطع في الشهر التالي.
// السجل مؤرَّخ كسجل طبيعة العمل: كل نقطة «من تاريخ كذا: يوم كذا» أو «من تاريخ كذا: لا تثبيت» (weekday = null)،
// فتغيير اليوم أو إلغاؤه لا يمسّ ما قبله. القاعدة لا تُكتب مواقفَ يومية: getEmployeeDailyStatus يقرؤها بعد التعديل
// اليومي، وتُطبَّق فقط إن كان الموقف الطبيعي حضوراً، فالعطلة والإجازة والفترة المؤرَّخة تبقى كما هي ولو أُدخلت لاحقاً.

export const SPECIAL_NEEDS_REST = 'استراحة ذوي الاحتياجات الخاصة';

export interface RestPoint {
    from: string;           // YYYY-MM-DD
    weekday: number | null; // 0 الأحد … 6 السبت؛ null = أُلغي التثبيت من هذا التاريخ
}

const ISO = /^\d{4}-\d{2}-\d{2}$/;
const WEEKDAY_NAMES = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];

export const weekdayName = (w: number): string => WEEKDAY_NAMES[w] || '';

export const weekdayOf = (date: string): number => {
    const p = date.split('-');
    return new Date(+p[0], +p[1] - 1, +p[2]).getDay();
};

const isValidPoint = (p: unknown): p is RestPoint => {
    if (!p || typeof p !== 'object') return false;
    const r = p as RestPoint;
    return typeof r.from === 'string' && ISO.test(r.from)
        && (r.weekday === null || (Number.isInteger(r.weekday) && r.weekday >= 0 && r.weekday <= 6));
};

// النقاط الصالحة مرتّبة بالتاريخ (ملف مُحرَّر يدوياً أو بيانات قديمة لا تُسقط الحساب)
export const restPointsOf = (emp: { specialNeedsRest?: unknown } | null | undefined): RestPoint[] =>
    (Array.isArray(emp?.specialNeedsRest) ? emp!.specialNeedsRest as unknown[] : [])
        .filter(isValidPoint)
        .map(p => ({ from: p.from, weekday: p.weekday }))
        .sort((a, b) => (a.from < b.from ? -1 : a.from > b.from ? 1 : 0));

// اليوم المثبَّت الساري في تاريخ معيّن، أو null
export const restWeekdayOn = (emp: { specialNeedsRest?: unknown } | null | undefined, date: string): number | null => {
    let w: number | null = null;
    for (const p of restPointsOf(emp)) {
        if (p.from <= date) w = p.weekday; else break;
    }
    return w;
};

// هل هذا التاريخ يوم الاستراحة المثبَّت (قبل فحص الموقف الطبيعي)
export const isFixedRestDay = (emp: { specialNeedsRest?: unknown } | null | undefined, date: string): boolean => {
    if (!emp || !Array.isArray(emp.specialNeedsRest) || !emp.specialNeedsRest.length || !date || !ISO.test(date)) return false;
    const w = restWeekdayOn(emp, date);
    return w !== null && w === weekdayOf(date);
};

// قرار جديد من تاريخ معيّن يحلّ محل ما بعده من نقاط؛ وإن لم يغيّر الساري قبله فلا نقطة جديدة
export const setRestFrom = (emp: { specialNeedsRest?: unknown }, from: string, weekday: number | null): RestPoint[] => {
    const all = restPointsOf(emp);
    const before = all.filter(p => p.from < from);
    const prev = before.length ? before[before.length - 1].weekday : null;
    // الإلغاء من أول تاريخ في السجل يُكتب نقطة صريحة لا سجلاً فارغاً: الدمج يتجاهل الفارغ، فلا يصل الإلغاء
    // إلى نسخة ما زالت تحمل التثبيت (ملاحظة Codex على ff940ee)
    if (weekday === null && before.length === 0 && all.length > 0) return [{ from, weekday: null }];
    return prev === weekday ? before : [...before, { from, weekday }];
};

// للدمج: نص JSON ثابت، فارغ إن لا سجل
export const restHistoryKey = (v: unknown): string => {
    const pts = restPointsOf({ specialNeedsRest: v });
    return pts.length ? JSON.stringify(pts) : '';
};

// وصف عربي للدمج: «كل أربعاء من 2026-12-02، ثم أُلغي من 2027-01-10»
export const describeRestHistory = (v: unknown): string =>
    restPointsOf({ specialNeedsRest: v })
        .map(p => (p.weekday === null ? 'أُلغي من ' : 'كل ' + weekdayName(p.weekday) + ' من ') + p.from)
        .join('، ثم ');
