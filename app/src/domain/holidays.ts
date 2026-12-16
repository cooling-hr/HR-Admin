// العطل الرسمية بحسب قانون العطلات الرسمية العراقي رقم 12 لسنة 2024
// (الوقائع العراقية 4777 في 2024-05-27، المادة 1/أولاً).
// دوال نقية: التواريخ نصوص YYYY-MM-DD والحساب بـ Date.UTC لا بالمنطقة الزمنية.

export const FIXED_LEGAL_HOLIDAYS: { md: string; name: string }[] = [
    { md: '01-01', name: 'رأس السنة الميلادية' },
    { md: '01-06', name: 'عيد الجيش العراقي' },
    { md: '03-16', name: 'ذكرى جرائم البعث بحق الشعب العراقي' },
    { md: '03-21', name: 'عيد نوروز' },
    { md: '05-01', name: 'عيد العمال العالمي' },
];

// ما قبل هذا التاريخ حُسب وطُبع بالعطل المسجلة يدوياً، فلا تغيير بأثر رجعي.
export const FIXED_HOLIDAYS_FROM = '2027-01-01';

export function fixedHolidayName(dateStr: string): string {
    if (!dateStr || dateStr < FIXED_HOLIDAYS_FROM) return '';
    const md = String(dateStr).slice(5, 10);
    const hit = FIXED_LEGAL_HOLIDAYS.find(h => h.md === md);
    return hit ? hit.name : '';
}

// اتحاد القائمة مع التواريخ الثابتة من 2027 حتى سنة (اليوم + 2)، مرتّباً بلا تكرار.
export function withFixedHolidays(list: any, todayStr: string): string[] {
    const set = new Set<string>(Array.isArray(list) ? list : []);
    const lastYear = Number(String(todayStr).slice(0, 4)) + 2;
    for (let y = Number(FIXED_HOLIDAYS_FROM.slice(0, 4)); y <= lastYear; y++) {
        FIXED_LEGAL_HOLIDAYS.forEach(h => set.add(`${y}-${h.md}`));
    }
    return Array.from(set).sort();
}

export interface HijriHoliday { key: string; month: number; day: number; days: number; name: string }

export const HIJRI_HOLIDAYS: HijriHoliday[] = [
    { key: 'hijri-new-year', month: 1, day: 1, days: 1, name: 'رأس السنة الهجرية' },
    { key: 'ashura', month: 1, day: 10, days: 1, name: 'عاشوراء — ذكرى استشهاد الإمام الحسين (ع)' },
    { key: 'mawlid', month: 3, day: 12, days: 1, name: 'المولد النبوي الشريف' },
    { key: 'fitr', month: 10, day: 1, days: 3, name: 'عيد الفطر المبارك' },
    { key: 'adha', month: 12, day: 10, days: 4, name: 'عيد الأضحى المبارك' },
    { key: 'ghadir', month: 12, day: 18, days: 1, name: 'يوم الغدير' },
];

let hijriFormatter: Intl.DateTimeFormat | null = null;

export function hijriParts(dateStr: string): { year: number; month: number; day: number } | null {
    try {
        if (!hijriFormatter) {
            hijriFormatter = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', { day: 'numeric', month: 'numeric', year: 'numeric', timeZone: 'UTC' });
        }
        const parts = hijriFormatter.formatToParts(new Date(dateStr + 'T00:00:00Z'));
        const get = (t: string) => Number((parts.find(p => p.type === t) || { value: '' }).value);
        const year = get('year'), month = get('month'), day = get('day');
        if (!year || !month || !day) return null;
        return { year, month, day };
    } catch (e) {
        return null;
    }
}

function utcMs(dateStr: string): number {
    const [y, m, d] = String(dateStr).split('-').map(Number);
    return Date.UTC(y, (m || 1) - 1, d || 1);
}

function fmtUtc(ms: number): string {
    const dt = new Date(ms);
    return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`;
}

export function addDays(dateStr: string, n: number): string {
    return fmtUtc(utcMs(dateStr) + n * 86400000);
}

export function diffDays(a: string, b: string): number {
    return Math.round((utcMs(b) - utcMs(a)) / 86400000);
}

export interface PendingHijriHoliday { key: string; name: string; days: number; estimate: string; end: string }

// عطل هجرية يقترب موعدها (أو بدأت قبل أيام) ولم يُسجَّل لها تاريخ بعد.
export function pendingHijriHolidays(holidays: any, todayStr: string, leadDays = 21): PendingHijriHoliday[] {
    const list: string[] = Array.isArray(holidays) ? holidays : [];
    const out: PendingHijriHoliday[] = [];
    for (let i = -6; i <= leadDays; i++) {
        const date = addDays(todayStr, i);
        const hp = hijriParts(date);
        if (!hp) continue;
        HIJRI_HOLIDAYS.forEach(h => {
            if (h.month !== hp.month || h.day !== hp.day) return;
            // العطل الثابتة لا تُعدّ جواباً: الفطر قد يقع بجانب نوروز (2026-03-20) فيُخفي التنبيه
            const answered = list.some(d => {
                if (fixedHolidayName(d)) return false;
                const k = diffDays(date, d);
                return k >= -3 && k <= 3;
            });
            const end = addDays(date, h.days - 1);
            if (answered || todayStr > end) return;
            out.push({ key: h.key, name: h.name, days: h.days, estimate: date, end });
        });
    }
    return out.sort((a, b) => a.estimate.localeCompare(b.estimate));
}

export const ARABIC_WEEKDAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];

export function weekdayName(dateStr: string): string {
    return ARABIC_WEEKDAYS[new Date(utcMs(dateStr)).getUTCDay()] || '';
}

export interface HolidayRange { start: string; end: string; name: string; inDays: number }

// عطل الأيام القادمة [اليوم، اليوم+days] مجمّعة في نطاقات متتالية.
export function upcomingHolidayRanges(holidays: any, todayStr: string, days = 7): HolidayRange[] {
    const limit = addDays(todayStr, days);
    const dates = Array.from(new Set<string>(Array.isArray(holidays) ? holidays : []))
        .filter(d => d >= todayStr && d <= limit).sort();
    const ranges: HolidayRange[] = [];
    dates.forEach(d => {
        const last = ranges[ranges.length - 1];
        if (last && addDays(last.end, 1) === d) { last.end = d; return; }
        ranges.push({ start: d, end: d, name: fixedHolidayName(d), inDays: diffDays(todayStr, d) });
    });
    return ranges;
}
