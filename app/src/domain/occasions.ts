// مناسبة اليوم لزخرفة شاشة الترحيب (المواصفة 2026-12-24 §12 هـ). للعرض وحده: لا تدخل في حساب أيام الدوام ولا الماء.
import { FIXED_LEGAL_HOLIDAYS, HIJRI_HOLIDAYS, HijriHoliday, addDays, diffDays, hijriParts } from './holidays';

export type OccasionKey = 'winter' | 'fitr' | 'adha' | 'mawlid' | 'hijri-new-year' | 'ghadir' | 'ashura' | 'baath' | 'army' | 'nowruz' | 'labour';

export interface Occasion { key: OccasionKey; title: string; mourning?: boolean }

const FIXED: Record<string, Occasion> = {
    '01-06': { key: 'army', title: 'عيد الجيش العراقي' },
    '03-16': { key: 'baath', title: 'ذكرى جرائم البعث بحق الشعب العراقي', mourning: true },
    '03-21': { key: 'nowruz', title: 'عيد نوروز — كل عام وأنتم بخير' },
    '05-01': { key: 'labour', title: 'عيد العمال العالمي' },
};

const HIJRI: Record<string, Occasion> = {
    'fitr': { key: 'fitr', title: 'عيد فطر مبارك — كل عام وأنتم بخير' },
    'adha': { key: 'adha', title: 'عيد أضحى مبارك — كل عام وأنتم بخير' },
    'mawlid': { key: 'mawlid', title: 'ذكرى المولد النبوي الشريف' },
    'hijri-new-year': { key: 'hijri-new-year', title: 'رأس السنة الهجرية' },
    'ghadir': { key: 'ghadir', title: 'يوم الغدير' },
    'ashura': { key: 'ashura', title: 'عاشوراء — ذكرى استشهاد الإمام الحسين (ع)', mourning: true },
};

// عند اجتماع مناسبتين: الحداد أولاً، ثم العيدان، ثم الدينية، ثم الوطنية، ثم الميلاد
const PRIORITY: OccasionKey[] = ['ashura', 'baath', 'fitr', 'adha', 'mawlid', 'ghadir', 'hijri-new-year', 'army', 'nowruz', 'labour', 'winter'];

const isFixedDay = (d: string) => FIXED_LEGAL_HOLIDAYS.some(h => h.md === d.slice(5, 10));

// المناسبة الهجرية لا تظهر إلا بتاريخ مثبّت في دليل العطل (خلال ±3 أيام من التقدير)، لا بالتقدير وحده
function confirmedStart(listed: Set<string>, estimate: string, h: HijriHoliday): string | null {
    let start: string | null = null;
    for (const k of [0, -1, 1, -2, 2, -3, 3]) {
        const d = addDays(estimate, k);
        if (listed.has(d) && !isFixedDay(d)) { start = d; break; }
    }
    if (start && h.days > 1) {
        while (listed.has(addDays(start, -1)) && !isFixedDay(addDays(start, -1)) && diffDays(addDays(start, -1), estimate) <= 3) {
            start = addDays(start, -1);
        }
        // عيد يبدأ في عطلة ثابتة (الفطر يوم نوروز): ما بعدها أقصر من أيام العيد، فهي يومه الأول
        let run = 0;
        while (listed.has(addDays(start, run))) run++;
        const before = addDays(start, -1);
        if (run < h.days && listed.has(before) && Math.abs(diffDays(estimate, before)) <= 3) start = before;
    }
    return start;
}

export function occasionFor(todayStr: string, holidays: unknown): Occasion | null {
    const md = todayStr.slice(5, 10);
    const found: Occasion[] = [];
    if (FIXED[md]) found.push(FIXED[md]);
    if (md >= '12-24' || md <= '01-02') found.push({ key: 'winter', title: 'ميلاد مجيد وعام جديد سعيد' });

    const listed = new Set<string>(Array.isArray(holidays) ? holidays : []);
    for (let i = -7; i <= 5; i++) {
        const estimate = addDays(todayStr, i);
        const hp = hijriParts(estimate);
        if (!hp) continue;
        HIJRI_HOLIDAYS.forEach(h => {
            if (h.month !== hp.month || h.day !== hp.day) return;
            const start = confirmedStart(listed, estimate, h);
            if (!start) return;
            // العيدان من ليلة العيد (اليوم السابق) حتى آخر أيامهما، وغيرهما في يومه وحده
            const from = h.days > 1 ? addDays(start, -1) : start;
            if (todayStr >= from && todayStr <= addDays(start, h.days - 1)) found.push(HIJRI[h.key]);
        });
    }

    found.sort((a, b) => PRIORITY.indexOf(a.key) - PRIORITY.indexOf(b.key));
    return found[0] || null;
}
