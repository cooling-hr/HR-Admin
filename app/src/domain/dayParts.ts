// موقفان في يوم واحد (2026-12-26): أي اثنين من الأربعة، في نص واحد بسجل المواقف اليومية، بلا مفتاح مزامنة جديد.
// «دوام إضافي + إجازة زمنية (بداية الدوام)»: الأول «الرئيسي» بترتيب الأولوية، وتوقيت الثاني بين القوسين.
// خانة التوقيت (hourlyLeaveTimings) تحمل نوع الواجب إن كان «مكلف بواجب» أحدهما، وإلا توقيت الرئيسي، وإلا فارغة.
import { isOvertimeStatus } from './dailyCounts.js';
import { DUTY_STATUS, HOURLY_LEAVE_TIMINGS, LEGACY_COMMITTEE_STATUS, TIMED_DAY_STATUSES } from './hourlyLeave.js';

const OVERTIME_STATUS = 'دوام إضافي';
const SEPARATOR = ' + ';

// بترتيب الأولوية
export const COMBINABLE_STATUSES: string[] = [OVERTIME_STATUS, DUTY_STATUS, 'ورقة عمل', 'إجازة زمنية'];

export interface DayPart { kind: string; timing: string }

const validTiming = (value: unknown): string =>
    typeof value === 'string' && HOURLY_LEAVE_TIMINGS.includes(value) ? value : '';

// النص المركب فقط: طرفان مختلفان من الأربعة بترتيبهما. غير ذلك (معنى رمز مخصص فيه +) موقف واحد
const splitComposite = (raw: unknown): { main: string; second: string; timing: string } | null => {
    if (typeof raw !== 'string') return null;
    const pieces = raw.split(SEPARATOR);
    if (pieces.length !== 2) return null;
    const [main, tail] = pieces;
    let second = tail;
    let timing = '';
    const open = tail.indexOf(' (');
    if (open > 0 && tail.endsWith(')')) {
        second = tail.slice(0, open);
        timing = tail.slice(open + 2, -1);
        if (!validTiming(timing) || !TIMED_DAY_STATUSES.includes(second)) return null;
    }
    const a = COMBINABLE_STATUSES.indexOf(main);
    const b = COMBINABLE_STATUSES.indexOf(second);
    return a >= 0 && b > a ? { main, second, timing } : null;
};

// توقيت طرف تحمله الخانة
const slotTiming = (kind: string, slot: unknown): string =>
    kind === DUTY_STATUS ? (typeof slot === 'string' ? slot : '')
        : TIMED_DAY_STATUSES.includes(kind) ? validTiming(slot) : '';

export const readDayParts = (raw: unknown, slot?: unknown): DayPart[] => {
    const both = splitComposite(raw);
    if (both) {
        return [
            { kind: both.main, timing: slotTiming(both.main, slot) },
            { kind: both.second, timing: both.second === DUTY_STATUS ? slotTiming(both.second, slot) : both.timing },
        ];
    }
    if (typeof raw !== 'string' || !raw) return [];
    if (raw === LEGACY_COMMITTEE_STATUS) return [{ kind: DUTY_STATUS, timing: LEGACY_COMMITTEE_STATUS }];
    if (isOvertimeStatus(raw)) return [{ kind: OVERTIME_STATUS, timing: '' }];
    return COMBINABLE_STATUSES.includes(raw) ? [{ kind: raw, timing: slotTiming(raw, slot) }] : [];
};

export const writeDayParts = (parts: DayPart[]): { status: string; slot: string } => {
    const [main, second] = [...parts].sort((a, b) => COMBINABLE_STATUSES.indexOf(a.kind) - COMBINABLE_STATUSES.indexOf(b.kind));
    const duty = [main, second].find(p => p && p.kind === DUTY_STATUS);
    const slot = duty ? duty.timing : slotTiming(main.kind, main.timing);
    if (!second) return { status: main.kind, slot };
    const timing = TIMED_DAY_STATUSES.includes(second.kind) ? validTiming(second.timing) : '';
    return { status: main.kind + SEPARATOR + second.kind + (timing ? ` (${timing})` : ''), slot };
};

// الموقف الرئيسي للعدّ والرموز؛ غير المركب يعود كما هو
export const mainStatusOf = <T>(raw: T): T | string => splitComposite(raw)?.main ?? raw;

export const extraPartOf = (raw: unknown, slot?: unknown): DayPart | null => readDayParts(raw, slot)[1] || null;
