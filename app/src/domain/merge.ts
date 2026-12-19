import { getActivePeriod, periodEndOf, periodIdentityOf, periodMergeKeyOf, periodsOf, periodsOverlap, samePeriodDates, samePeriodExtras } from './periods.js';
import { normalizeArabicText, normalizeJobNumber } from '../core/arabic.js';
import { ISO_DAY } from '../core/dates.js';
import { normalizeTimeFormCodeEdits, resolveCodeTable } from './timeForm.js';
import { describeWorkHistory, workOn } from './workHistory.js';
import { describeRestHistory, restHistoryKey } from './specialNeedsRest.js';
import { describeWaterAdjusts, mergeWaterAdjusts } from './water.js';
import { localDateStr } from '../core/dates.js';
import type { WorkPoint } from './workHistory.js';
import type { TimeFormCodeEdits } from './timeForm.js';
import type {
    Employee, EmployeeDocument, LocalAttendanceState, MergeAttendanceItem, MergeAttendanceResult,
    MergeContradictingDay, MergeFieldChange, MergeLocalOnlyPeriod, MergePeriodItem,
    MergePeriodsResult, MergeResult, MergeUpdatedEmployee, OverridesMap, StatusPeriod, Tombstones,
} from './types.js';

// ===== دوال الدمج الذكي والطباعة الفردية والدورات =====
export const FIELD_NAMES_AR: Record<string, string> = {
    name: 'الاسم الكامل',
    jobTitle: 'العنوان الوظيفي',
    department: 'القسم',
    section: 'الشعبة',
    location: 'الموقع',
    unit: 'الوحدة',
    workType: 'طبيعة العمل',
    squad: 'الوجبة',
    workPhone: 'هاتف العمل',
    birthDate: 'التولد',
    workNumber: 'رقم العمل',
    hireDate: 'تاريخ التعيين',
    education: 'التحصيل الدراسي',
    graduationYear: 'سنة التخرج',
    specialization: 'الاختصاص',
    gender: 'الجنس',
    bank: 'التوطين',
    mobile: 'النقال',
    status: 'الحالة',
    vacationDays: 'أيام الإجازة',
    uniformSize: 'قياس البدلة',
    shoeSafetySize: 'قياس حذاء السلامة',
    lastSafetyDelivery: 'تاريخ آخر تجهيز',
    email: 'البريد الإلكتروني',
    relativePhone: 'هاتف احد ذوي الموظف',
    address: 'عنوان السكن',
    // حقول الأولويات والاستثناء: بلا هذه السطور لا تنتقل بين الأوفلاين والسحابية إطلاقاً وبصمت.
    globalPriorityRank: 'أولوية الترتيب العامة',
    unitPriorityRank: 'أولوية الترتيب ضمن الوحدة',
    safetyRosterExempt: 'استثناء من قائمة معدات السلامة',
    caregiverEarlyLeaveFrom: 'إذن الخروج المبكر اليومي (اعتباراً من)',
    caregiverEarlyLeaveTo: 'إذن الخروج المبكر اليومي (حتى)',
    nurseryEarlyLeaveFrom: 'إذن الخروج المبكر لأطفال الحضانة (اعتباراً من)',
    nurseryEarlyLeaveTo: 'إذن الخروج المبكر لأطفال الحضانة (حتى)',
    // حقلان منظَّمان (مصفوفة نقاط) يُعالَجان في analyzeMerge معالجة خاصة لا كنصّ
    workHistory: 'سجل طبيعة العمل',
    specialNeedsRest: 'يوم استراحة ذوي الاحتياجات الخاصة الثابت',
    // خريطة أشهر لا نصّ: تُدمج شهراً شهراً (domain/water.ts: mergeWaterAdjusts)
    waterAdjust: 'تعديل قوائم الماء اليدوي'
};

// نصّ JSON ثابت لسجل طبيعة العمل: النقاط مرتّبة بـfrom والمفاتيح مرتّبة؛ فارغ إن لا سجل
export const workHistoryKey = (wh: unknown): string => {
    if (!Array.isArray(wh) || wh.length === 0) return '';
    const pts = wh.filter(p => p && typeof p === 'object')
        .map(p => Object.fromEntries(Object.keys(p).sort().filter(k => p[k] !== undefined).map(k => [k, p[k]])))
        .sort((a, b) => (String(a.from || '') < String(b.from || '') ? -1 : String(a.from || '') > String(b.from || '') ? 1 : 0));
    return pts.length ? JSON.stringify(pts) : '';
};

// الحقول الثلاثة أعلاه ليست نصوصاً كبقية الحقول، ومعاملتها كنصّ تُنتج أخطاء لا مجرد نوع غير مرتَّب:
// «false» نصّاً قيمة صادقة فتقلب استثناء السلامة رأساً على عقب، و«abc» من ملف مُحرَّر يدوياً يجتاز
// فحص (!= null) فيصير رتبة مثبَّتة تُنتج NaN في المقارنة فيضطرب الترتيب. لذا تُقارَن وتُطبَّق بنوعها.
export const TYPED_MERGE_FIELDS: Record<string, 'number' | 'boolean'> = {
    globalPriorityRank: 'number',
    unitPriorityRank: 'number',
    safetyRosterExempt: 'boolean'
};

// undefined تعني «لا قيمة» أو «قيمة غير صالحة»، وكلتاهما لا تُقترح ولا تُطبَّق.
// ‏0 وfalse قيمتان صادقتان هنا لا فراغ — لذا الفحص بـ== null لا بـ|| كبقية الحقول.
export const parseTypedMergeValue = (kind: 'number' | 'boolean', value: unknown): number | boolean | undefined => {
    if (value == null || value === '') return undefined;
    if (kind === 'boolean') {
        if (typeof value === 'boolean') return value;
        const s = String(value).trim().toLowerCase();
        return s === 'true' ? true : s === 'false' ? false : undefined;
    }
    const n = Number(value);
    return Number.isFinite(n) ? n : undefined;
};

export const formatTypedMergeValue = (value: number | boolean): string =>
    typeof value === 'boolean' ? (value ? 'نعم' : 'لا') : String(value);

// ===== انتقاء فروقات الدمج حقلاً حقلاً =====
//
// تحليل الدمج يُحسب هنا لا داخل نافذة العرض: كان يُعاد حسابه في كل رسم،
// ومربّعات الاختيار تحتاج تحليلاً ثابتاً تُبنى عليه.
// وموضعه بعد normalizeArabicText مقصود — analyzeMerge صارت تستدعيه للمقارنة،
// وقيمة useMemo تُنفَّذ أثناء الرسم فتقرأه قبل تعريفه لو وُضع أعلاه (TDZ).
export const mergeKeyOf = (jobNumber: string, field: string): string => `${jobNumber}::${field}`;

export const ownKey = (obj: unknown, k: PropertyKey): boolean => !!obj && typeof obj === 'object' && Object.prototype.hasOwnProperty.call(obj, k);

// الوثائق الصالحة وحدها (لها محتوى)، ومفتاح كل وثيقة معرّفها، أو اسمها وحجمها إن لم يكن لها معرّف
export const documentsOf = (docs: unknown): EmployeeDocument[] =>
    (Array.isArray(docs) ? docs : []).filter((d): d is EmployeeDocument => !!d && typeof d === 'object' && typeof (d as EmployeeDocument).data === 'string' && !!(d as EmployeeDocument).data);
const documentKeyOf = (d: EmployeeDocument): string =>
    d.id !== undefined && d.id !== null && d.id !== '' ? `id:${String(d.id)}` : `nd:${d.name || ''}|${(d.data || '').length}`;
// وثائق الملف التي ليست لدى الجهاز، بلا تكرار داخل الملف نفسه
export const missingDocumentsOf = (incoming: unknown, local: unknown): EmployeeDocument[] => {
    const have = new Set(documentsOf(local).map(documentKeyOf));
    return documentsOf(incoming).filter(d => {
        const k = documentKeyOf(d);
        if (have.has(k)) return false;
        have.add(k);
        return true;
    });
};

export const ATTENDANCE_PARTS: [string, string][] = [['status', 'dailyStatusOverrides'], ['hourly', 'hourlyLeaveRecords'], ['overtime', 'overtimeHoursRecords']];

// قيمة صالحة: الموقف نصّ غير فارغ؛ والساعات عدد موجب لا يتجاوز 24 — ملف مشوَّه لا يُكتب في بيانات الحضور
export const isValidAttendanceValue = (part: string, value: unknown): boolean => part === 'status'
    ? (typeof value === 'string' && value.trim() !== '' && value.length <= 60)
    : ((typeof value === 'number' || (typeof value === 'string' && /^\d+(\.\d+)?$/.test(value.trim()))) && Number(value) > 0 && Number(value) <= 24);

export const analyzeMergePeriods = (
    inc: Employee,
    existing: Employee,
    jobNumber: string,
    overrides?: OverridesMap | null,
    deletedPeriods: Record<string, unknown> | null = null,
): MergePeriodsResult => {
    const valid = (p?: StatusPeriod | null) => p && p.type && p.from;
    // نسخة مكرّرة حرفياً داخل الملف نفسه تُعرض وتُطبَّق مرة واحدة
    const seenInFile: Record<string, boolean> = {};
    const incList = (Array.isArray(inc.statusPeriods) ? inc.statusPeriods : []).filter(valid).filter(p => {
        const fingerprint = JSON.stringify([periodIdentityOf(p), p.type, p.from, p.to || '', p.note || '', !!p.confirmedReturn]);
        if (seenInFile[fingerprint]) return false;
        seenInFile[fingerprint] = true;
        return true;
    });
    const locList = periodsOf(existing).filter(valid);
    // حالة قديمة بلا فترات تغطي كل التواريخ: أول فترة تُضاف تُسقط الرجوع إليها في getActivePeriod
    const legacy = (periodsOf(existing).length === 0 && existing.status && existing.status !== 'نشط') ? existing.status : null;
    // أيام مثبَّتة يدوياً لهذا الموظف داخل الفترة بقيمة غير نوعها: التثبيت اليومي يسبق الفترة في العرض
    // ! على overrides: الحراسة قائمة في Object.keys(overrides || {}) أعلاه، وTypeScript لا
    // تنقل هذا التضييق إلى داخل الاستدعاءات — والعلامة تُمحى عند الترجمة فلا يتغيّر الناتج.
    const contradictingDays = (p: StatusPeriod): MergeContradictingDay[] => Object.keys(overrides || {})
        .filter(d => d >= p.from && d <= periodEndOf(p) && overrides![d] && overrides![d][existing.id] && overrides![d][existing.id] !== p.type)
        .sort()
        .map(d => ({ date: d, value: overrides![d][existing.id] }));
    // مفتاح فريد لكل سطر: ملف مشوَّه قد يحمل معرّفاً واحداً لفترتين مختلفتين
    const uniqueKeyMaker = () => {
        const used: Record<string, number> = {};
        return (p: StatusPeriod): string => {
            const k = periodMergeKeyOf(jobNumber, p);
            used[k] = (used[k] || 0) + 1;
            return used[k] === 1 ? k : `${k}#${used[k]}`;
        };
    };
    const itemKeyOf = uniqueKeyMaker();
    const items: MergePeriodItem[] = [];
    incList.forEach(ip => {
        // النظير المحلي: المعرّف نفسه، أو النوع والتواريخ نفسها بمعرّف آخر (الفترة نفسها أُدخلت في الجهازين)
        const twin = (ip.id && locList.find(lp => lp.id === ip.id)) || locList.find(lp => samePeriodDates(lp, ip)) || null;
        if (twin && samePeriodDates(twin, ip) && samePeriodExtras(twin, ip)) return;
        const base = { key: itemKeyOf(ip), jobNumber, name: existing.name, empId: existing.id,
                       incoming: ip, local: null, overlaps: [], legacy: null, days: [], gainOnly: false };
        if (twin) {
            // النوع والتواريخ نفسها، والفرق ملاحظة أو تأكيد مباشرة كان فارغاً لديك ⇒ كسب لا تعارض
            const gainOnly = samePeriodDates(twin, ip)
                && (!(twin.note || '') || (twin.note || '') === (ip.note || ''))
                && (!twin.confirmedReturn || !!ip.confirmedReturn);
            // تواريخ جديدة قد تمسّ فترات أخرى لديك: تُعرض مع الفترة وتُستبدل إن اختيرت، كأي فترة واردة
            const overlaps = gainOnly ? [] : locList.filter(lp => lp !== twin && periodsOverlap(lp, ip));
            items.push({ ...base, kind: 'changed', local: twin, gainOnly, overlaps, days: gainOnly ? [] : contradictingDays(ip) });
            return;
        }
        const overlaps = locList.filter(lp => periodsOverlap(lp, ip));
        const days = contradictingDays(ip);
        const kind = overlaps.length > 0 ? 'overlap' : legacy ? 'legacy' : days.length > 0 ? 'days' : 'new';
        items.push({ ...base, kind, overlaps, legacy, days, deletedLocally: !!deletedPeriods && Object.prototype.hasOwnProperty.call(deletedPeriods, periodIdentityOf(ip)) });
    });
    // فترات الجهاز غير الموجودة في الملف تبقى ويُنبَّه إليها. ما يُعرض منها مع فترة واردة (نظيراً أو تداخلاً) لا يُكرَّر هنا
    // مجموعة لا كائن: معرّف مثل «constructor» يطابق خاصية موروثة في الكائن فيُخفي فترة من التنبيه
    const shownWithItems = new Set();
    items.forEach(it => {
        if (it.local) shownWithItems.add(periodIdentityOf(it.local));
        it.overlaps.forEach(p => shownWithItems.add(periodIdentityOf(p)));
    });
    const localKeyOf = uniqueKeyMaker();
    const localOnly = locList
        .filter(lp => !shownWithItems.has(periodIdentityOf(lp)) && !incList.some(ip => (lp.id && ip.id === lp.id) || samePeriodDates(ip, lp)))
        .map(lp => ({ key: localKeyOf(lp), jobNumber, name: existing.name, period: lp }));
    return { items, localOnly };
};

// bundle نوعه Record<string, any>: حزمة JSON واردة من ملف خارجي تُقرأ بمفاتيح متغيّرة
// (ATTENDANCE_PARTS) وبمستويين من الفهرسة الديناميكية؛ unknown تستلزم تضييقاً في كل
// موضع وهو تعديل منطق، فأُعلنت any صريحة واحدة هنا.
export const analyzeMergeAttendance = (
    bundle: Record<string, any> | null | undefined,
    incomingList: Employee[],
    currentStaff: Employee[],
    local: LocalAttendanceState,
): MergeAttendanceResult => {
    const result: MergeAttendanceResult = { items: [], holidays: [], codes: [], settings: [], orphans: 0, ambiguous: 0, invalid: 0, forNewEmployees: 0 };
    if (!bundle || typeof bundle !== 'object' || Array.isArray(bundle)) return result;
    // موظفو الحزمة نفسها أولاً: مفاتيح قيمها معرّفاتهم
    const staffList = Array.isArray(bundle.staff) ? bundle.staff : Array.isArray(bundle.staffData) ? bundle.staffData : incomingList;
    const jobByIncomingId: Map<string, string> = new Map();
    (Array.isArray(staffList) ? staffList : []).forEach(e => {
        if (e && e.id !== undefined && e.id !== null) jobByIncomingId.set(String(e.id), normalizeJobNumber(e.jobNumber));
    });
    // رقم وظيفي مكرر لدى الجهاز: لا يُعرف لمن تذهب القيمة، فلا تُعرض ولا تُطبَّق
    const localByJob: Map<string, Employee> = new Map();
    const ambiguousJobs: Set<string> = new Set();
    currentStaff.forEach(e => {
        const k = normalizeJobNumber(e.jobNumber);
        if (!k) return;
        if (localByJob.has(k)) ambiguousJobs.add(k); else localByJob.set(k, e);
    });
    const byKey: Map<string, MergeAttendanceItem> = new Map();
    ATTENDANCE_PARTS.forEach(([part, bundleKey]) => {
        const records = bundle[bundleKey];
        if (!records || typeof records !== 'object' || Array.isArray(records)) return;
        Object.keys(records).forEach(date => {
            const row = records[date];
            if (!ISO_DAY.test(date) || !row || typeof row !== 'object' || Array.isArray(row)) return;
            Object.keys(row).forEach(incomingId => {
                const value = row[incomingId];
                if (value === undefined || value === null || value === '') return;
                if (!isValidAttendanceValue(part, value)) { result.invalid++; return; }
                const job = jobByIncomingId.get(incomingId);
                if (!job) { result.orphans++; return; }
                if (ambiguousJobs.has(job)) { result.ambiguous++; return; }
                const emp = localByJob.get(job);
                // موظف في الملف ليس لديك: قيمه تأتي معه إن اختير إضافته
                if (!emp) { result.forNewEmployees++; return; }
                const key = `${date}::${job}`;
                if (!byKey.has(key)) byKey.set(key, { key, date, jobNumber: job, empId: emp.id, name: emp.name, emp, incoming: {}, local: {} });
                // ! لأن السطر السابق يضمن وجود المفتاح؛ العلامة تُمحى عند الترجمة
                byKey.get(key)!.incoming[part] = value;
            });
        });
    });
    // any صريحة ثانية: الكائن يُفهرَس بـ part المتغيّر ثم بتاريخ ثم بمعرّف موظف
    const localRecords: Record<string, any> = { status: local.overrides, hourly: local.hourly, overtime: local.overtime };
    byKey.forEach(item => {
        let differs = false;
        let allSame = true;
        Object.keys(item.incoming).forEach(part => {
            const recs = localRecords[part];
            const lv = ownKey(recs, item.date) && ownKey(recs[item.date], item.empId) ? recs[item.date][item.empId] : undefined;
            if (lv === undefined || lv === null || lv === '') { allSame = false; return; }
            item.local[part] = lv;
            if (String(lv) !== String(item.incoming[part])) { differs = true; allSame = false; }
        });
        if (allSame) return;
        // الموقف اليومي وحده يُخفي الفترة في العرض؛ الساعات وحدها لا، فتتبع قاعدتي «ليس لديك» و«قيمة أخرى»
        const period = getActivePeriod(item.emp, item.date);
        const againstPeriod = !!period && item.incoming.status !== undefined && item.incoming.status !== period.type;
        item.period = againstPeriod ? period : null;
        item.kind = againstPeriod ? 'period' : differs ? 'different' : 'new';
        // يوم حذفه المستخدم من جهازه وعاد في الملف: لا يُؤشَّر، ويُنبَّه إليه
        item.deletedLocally = !!local.tombstones && Object.prototype.hasOwnProperty.call(local.tombstones, `${item.date}::${item.jobNumber}`)
            && Object.keys(item.incoming).some(part => item.local[part] === undefined);
        result.items.push(item);
    });
    result.items.sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : String(a.name || '').localeCompare(String(b.name || ''), 'ar'));
    const localHolidays = new Set(Array.isArray(local.holidays) ? local.holidays : []);
    const seenHolidays: Set<string> = new Set();
    (Array.isArray(bundle.officialHolidaysList) ? bundle.officialHolidaysList : []).forEach(d => {
        if (typeof d !== 'string' || !ISO_DAY.test(d) || localHolidays.has(d) || seenHolidays.has(d)) return;
        seenHolidays.add(d);
        result.holidays.push({ key: `holiday::${d}`, date: d });
    });
    result.holidays.sort((a, b) => a.date < b.date ? -1 : 1);
    // رموز دليل الرموز المضافة في الملف: تعديلات الجهاز تغلب، فلا يُعرض رمز معرّفه أو حرفه أو معناه لدى الجهاز (بلا حساسية لحالة الأحرف)
    const fold = (s: string) => s.trim().toLowerCase();
    const deviceCodes = resolveCodeTable(local.timeFormCodeEdits as TimeFormCodeEdits | null | undefined).list;
    const takenIds = new Set(deviceCodes.map(c => fold(c.id)));
    const takenLetters = new Set(deviceCodes.map(c => fold(c.letter)));
    const takenMeanings = new Set(deviceCodes.map(c => fold(c.meaning)));
    normalizeTimeFormCodeEdits(bundle.timeFormCodeEdits).custom.forEach(c => {
        if (takenIds.has(fold(c.id)) || takenLetters.has(fold(c.letter)) || takenMeanings.has(fold(c.meaning))) return;
        takenIds.add(fold(c.id)); takenLetters.add(fold(c.letter)); takenMeanings.add(fold(c.meaning));
        result.codes.push({ key: `code::${c.id}`, code: c });
    });
    const localAnchor: Record<string, string> = { shiftAnchorDate: local.anchorDate || '', threeShiftAnchorSquad: local.threeShiftAnchorSquad || '', twoShiftAnchorSquad: local.twoShiftAnchorSquad || '' };
    const anchorValues: Record<string, string> = {};
    Object.keys(localAnchor).forEach(k => {
        if (typeof bundle[k] === 'string' && bundle[k] && bundle[k] !== localAnchor[k]) anchorValues[k] = bundle[k];
    });
    if (Object.keys(anchorValues).length > 0) {
        result.settings.push({ key: 'setting::anchor', kind: 'anchor', local: localAnchor, incoming: { ...localAnchor, ...anchorValues }, values: anchorValues });
    }
    if (typeof bundle.dataEntryOperator === 'string' && bundle.dataEntryOperator && bundle.dataEntryOperator !== (local.dataEntryOperator || '')) {
        result.settings.push({ key: 'setting::operator', kind: 'operator', local: local.dataEntryOperator || '', incoming: bundle.dataEntryOperator,
                               values: { dataEntryOperator: bundle.dataEntryOperator } });
    }
    return result;
};

export const analyzeMerge = (
    incoming: Employee[],
    currentStaff: Employee[],
    overrides: OverridesMap = {},
    tombstones: Tombstones | null = null,
    incomingTombstones: Tombstones | null = null,
): MergeResult => {
    // رقم وظيفي يحمله أكثر من موظف لديك: لا يُعرف أيّهم المقصود، فلا يُقارَن ولا يُعدّ جديداً — تُنبّه إليه النافذة.
    // والفهرس بلا نموذج أولي: رقم مثل «constructor» لا يطابق خاصية موروثة
    const currentMap = Object.create(null);
    const ambiguousJobs: Set<string> = new Set();
    currentStaff.forEach(s => {
        const key = normalizeJobNumber(s.jobNumber);
        if (!key) return;
        if (key in currentMap) ambiguousJobs.add(key); else currentMap[key] = s;
    });

    const added: Employee[] = [];
    const updated: MergeUpdatedEmployee[] = [];
    const periodItems: MergePeriodItem[] = [];
    const localOnlyPeriods: MergeLocalOnlyPeriod[] = [];
    const fieldsToCompare = Object.keys(FIELD_NAMES_AR);
    // الحذف اتجاهان: ما حُذف على الجهاز الآخر وما زال لديك، وما حذفتَه أنت وما زال الملف يحمله
    const tombEmployeesOf = (t?: Tombstones | null): Record<string, { name?: string; at?: string } | undefined> => (t && typeof t === 'object' && t.employees && typeof t.employees === 'object') ? t.employees : {};
    const incTombEmployees = tombEmployeesOf(incomingTombstones);
    const localTombEmployees = tombEmployeesOf(tombstones);
    const incomingJobs: Set<string> = new Set();
    const previouslyDeleted = Object.create(null);

    incoming.forEach(inc => {
        const key = normalizeJobNumber(inc.jobNumber);
        if (!key) return;
        incomingJobs.add(key);

        if (ambiguousJobs.has(key)) return;
        const existing = currentMap[key];
        if (!existing) {
            added.push(inc);
            // موظف حذفتَه أنت والملف ما زال يحمله: يُعرض موسوماً وبلا تأشير، لا كإضافة عادية
            if (localTombEmployees[key]) previouslyDeleted[key] = localTombEmployees[key];
        } else {
            const employeeChanges: MergeFieldChange[] = [];
            fieldsToCompare.forEach(field => {
                // سجل طبيعة العمل حقل منظَّم: يُقارَن بنصّ JSON مرتَّب المفاتيح ويُطبَّق كما هو، ويُعرض ملخصاً عربياً
                if (field === 'workHistory') {
                    const incKey = workHistoryKey(inc.workHistory);
                    const extKey = workHistoryKey(existing.workHistory);
                    if (incKey === '' || incKey === extKey) return;
                    // الوصف من النقاط المنقّاة لا من المصفوفة الخام (قد تحمل عناصر فارغة)
                    const incPts = JSON.parse(incKey);
                    const incEmp = { ...inc, workHistory: incPts };
                    let oldVal = 'فارغ';
                    let wasEmpty = true;
                    if (extKey !== '') {
                        oldVal = describeWorkHistory({ ...existing, workHistory: JSON.parse(extKey) }) || 'فارغ';
                        wasEmpty = false;
                    } else {
                        // لا سجل محلياً: القيمة القديمة هي التعيين القديم (workType/squad)، ولا يُؤشَّر السجل
                        // مسبقاً إن كانت حالته الحالية تغيّر تعيين الموظف المحلي
                        const today = localDateStr();
                        const norm = (s: { workType: string; squad: string; shiftKind?: string }) =>
                            [s.workType || 'صباحي', s.squad || '', s.workType === 'مناوب' ? (s.shiftKind || '') : ''].join('|');
                        const legacy = { ...workOn(existing, today), shiftKind: existing.shiftKind };
                        oldVal = describeWorkHistory({ ...existing, workHistory: [{ from: '', workType: (existing.workType || 'صباحي') as WorkPoint['workType'], squad: existing.squad || '' }] }) || 'فارغ';
                        if (norm(workOn(incEmp, today)) !== norm(legacy)) wasEmpty = false;
                    }
                    employeeChanges.push({
                        field: field,
                        fieldNameAr: FIELD_NAMES_AR[field],
                        oldVal,
                        newVal: describeWorkHistory(incEmp),
                        newValTyped: incPts,
                        wasEmpty,
                        cosmeticOnly: false
                    });
                    return;
                }
                // يوم الاستراحة الثابت سجل مؤرَّخ كسجل طبيعة العمل: يُقارَن بنصّ JSON ثابت ويُطبَّق كما هو
                if (field === 'specialNeedsRest') {
                    const incKey = restHistoryKey(inc.specialNeedsRest);
                    const extKey = restHistoryKey(existing.specialNeedsRest);
                    if (incKey === '' || incKey === extKey) return;
                    employeeChanges.push({
                        field: field,
                        fieldNameAr: FIELD_NAMES_AR[field],
                        oldVal: extKey === '' ? 'فارغ' : describeRestHistory(existing.specialNeedsRest),
                        newVal: describeRestHistory(inc.specialNeedsRest),
                        newValTyped: JSON.parse(incKey),
                        wasEmpty: extKey === '',
                        cosmeticOnly: false
                    });
                    return;
                }
                // تعديل قوائم الماء اليدوي خريطة أشهر: أشهر الملف تُضاف إلى أشهرك ولا يُحذف منها شيء،
                // والإضافة الخالصة مؤشَّرة مسبقاً، أما شهر عُدِّل لديك بإجراء أو سبب آخر فتعارض بلا تأشير
                if (field === 'waterAdjust') {
                    const { merged, changed, added, conflicts } = mergeWaterAdjusts(existing.waterAdjust, inc.waterAdjust);
                    if (added === 0 && conflicts === 0) return;
                    employeeChanges.push({
                        field: field,
                        fieldNameAr: FIELD_NAMES_AR[field],
                        oldVal: describeWaterAdjusts(existing.waterAdjust) || 'فارغ',
                        // الإضافة الخالصة تُعرض «يُضاف:» فتذكر أشهر الملف الجديدة وحدها؛ والتعارض يُعرض استبدالاً للخريطة كلها
                        newVal: describeWaterAdjusts(conflicts === 0 ? changed : merged),
                        newValTyped: merged,
                        wasEmpty: conflicts === 0,
                        cosmeticOnly: false
                    });
                    return;
                }
                // الحقول المُنمَّطة مسار مستقل: بقية الحقول نصوص وسلوكها لا يتغيّر بحرف
                const typedKind = TYPED_MERGE_FIELDS[field];
                if (typedKind) {
                    const incTyped = parseTypedMergeValue(typedKind, inc[field]);
                    const extTyped = parseTypedMergeValue(typedKind, existing[field]);
                    if (incTyped === undefined || incTyped === extTyped) return;
                    employeeChanges.push({
                        field: field,
                        fieldNameAr: FIELD_NAMES_AR[field],
                        oldVal: extTyped === undefined ? 'فارغ' : formatTypedMergeValue(extTyped),
                        newVal: formatTypedMergeValue(incTyped),
                        newValTyped: incTyped,
                        wasEmpty: extTyped === undefined,
                        cosmeticOnly: false
                    });
                    return;
                }
                const incVal = String(inc[field] || '').trim();
                const extVal = String(existing[field] || '').trim();

                // فرق «إملائي» = يتطابقان بعد التطبيع ويختلفان حرفياً: مسافة زائدة،
                // أو "ة" مقابل "ه". لا يُسقَط — فقد يكون الملف يحمل تصحيحاً مقصوداً،
                // وإسقاطه يترك المستخدم بلا أي طريق لتطبيقه — بل يُعرَض موسوماً وبلا
                // تأشير تلقائي، فلا يُغرق القائمة بضجيج ولا يختفي.
                const isCosmetic = extVal !== '' &&
                    normalizeArabicText(incVal) === normalizeArabicText(extVal);
                if (incVal !== '' && incVal !== extVal) {
                    employeeChanges.push({
                        field: field,
                        fieldNameAr: FIELD_NAMES_AR[field],
                        oldVal: extVal || 'فارغ',
                        newVal: incVal,
                        // علامة صريحة لا استنتاج من نص "فارغ": قد تكون قيمةً حقيقية لحقل ما
                        wasEmpty: extVal === '',
                        cosmeticOnly: isCosmetic
                    });
                }
            });

            // الوثائق الرسمية: ما في الملف وليس لديك يُعرض كسباً يُلحق بوثائقك، ولا يُحذف منها شيء.
            // بلا هذا لم تكن وثائق موظف ضاعت تعود من أي نسخة احتياطية إلا بالاستبدال الكامل.
            const missingDocs = missingDocumentsOf(inc.documents, existing.documents);
            if (missingDocs.length > 0) {
                const localDocs = documentsOf(existing.documents);
                employeeChanges.push({
                    field: 'documents',
                    fieldNameAr: 'الوثائق الرسمية',
                    oldVal: localDocs.length > 0 ? `${localDocs.length} وثيقة` : 'فارغ',
                    newVal: `تُضاف ${missingDocs.length} من الملف: ${missingDocs.map(d => d.name || 'بلا اسم').join('، ')}`,
                    newValTyped: [...localDocs, ...missingDocs],
                    // إضافة خالصة لا تمحو شيئاً لديك، فتُؤشَّر افتراضاً كالحقل الفارغ
                    wasEmpty: true,
                    cosmeticOnly: false
                });
            }

            // الفترات المؤرخة تُقارَن سجلاً سجلاً بمعرّفها، لا كحقل
            const periodDiff = analyzeMergePeriods(inc, existing, key, overrides, tombstones && tombstones.periods);
            periodDiff.items.forEach(it => periodItems.push(it));
            periodDiff.localOnly.forEach(lo => localOnlyPeriods.push(lo));

            if (employeeChanges.length > 0) {
                updated.push({
                    name: existing.name,
                    jobNumber: key,
                    changes: employeeChanges,
                    existingObject: existing,
                    incomingObject: inc
                });
            }
        }
    });

    // شاهدة حذف في الملف لموظف ما زال لديك — إلا أن يكون الملف نفسه يحمله، فالقائمة أحدث من الشاهدة
    const deletedElsewhere = Object.keys(incTombEmployees)
        .map(job => String(job).trim())
        .filter(job => job && currentMap[job] && !ambiguousJobs.has(job) && !incomingJobs.has(job))
        .map(job => ({
            jobNumber: job,
            name: currentMap[job].name || (incTombEmployees[job] && incTombEmployees[job].name) || '',
            at: (incTombEmployees[job] && incTombEmployees[job].at) || ''
        }));

    return { added, updated, periods: periodItems, localOnlyPeriods, deletedElsewhere, previouslyDeleted, ambiguousJobs: Array.from(ambiguousJobs), totalIncoming: incoming.length };
};

// توقيتات الإجازات الزمنية الناقصة لديك وموجودة في الملف: يُكتب توقيت الملف حيث لا توقيت لديك وساعات اليوم لديك
// تساوي ساعاته في الملف. إضافة لا تمحو شيئاً، ومستقلة عن التأشير (الساعات المطابقة لا تظهر في القائمة أصلاً).
// تُستدعى من التطبيق (بالساعات بعد ما اختير والموظفين المضافين) ومن التحليل قبله (بالساعات الحالية) ليُعدّ ما سيُملأ،
// فلا يبقى زرّ التطبيق معطّلاً حين تكون التوقيتات الناقصة وحدها الفرق (ملاحظة Codex على ffa92e0، 2026-11-30).
export const fillMissingTimings = (
    incomingBundle: any,
    incomingFallback: any,
    currentMap: Record<string, Employee>,
    deletedJobs: Set<string>,
    newIdOfBundleId: Map<string, string>,
    finalHourly: any,
    currentTimings: any,
): { timings: Record<string, Record<string, string>> | null; count: number } => {
    const incomingTimings = incomingBundle ? incomingBundle.hourlyLeaveTimings : null;
    const incomingHourly = incomingBundle ? incomingBundle.hourlyLeaveRecords : null;
    let next: Record<string, Record<string, string>> | null = null;
    let count = 0;
    if (!incomingTimings || typeof incomingTimings !== 'object' || Array.isArray(incomingTimings)
        || !incomingHourly || typeof incomingHourly !== 'object' || Array.isArray(incomingHourly)) return { timings: null, count: 0 };
    const bundleStaff = Array.isArray(incomingBundle.staff) ? incomingBundle.staff : Array.isArray(incomingBundle.staffData) ? incomingBundle.staffData : incomingFallback;
    const jobOfBundleId = new Map<string, string>();
    const duplicateBundleIds = new Set<string>();
    (Array.isArray(bundleStaff) ? bundleStaff : []).forEach((e: any) => {
        if (!e || e.id === undefined || e.id === null) return;
        const b = String(e.id);
        if (jobOfBundleId.has(b)) duplicateBundleIds.add(b);
        jobOfBundleId.set(b, normalizeJobNumber(e.jobNumber));
    });
    const hourlyMap = finalHourly || {};
    const current = currentTimings || {};
    Object.keys(incomingTimings).forEach(date => {
        const row = incomingTimings[date];
        const hoursRow = incomingHourly[date];
        if (!ISO_DAY.test(date) || !row || typeof row !== 'object' || Array.isArray(row) || !hoursRow || typeof hoursRow !== 'object') return;
        Object.keys(row).forEach(bundleId => {
            const timing = row[bundleId];
            if (typeof timing !== 'string' || !timing.trim() || timing.length > 60 || duplicateBundleIds.has(bundleId)) return;
            const job = jobOfBundleId.get(bundleId);
            if (!job || deletedJobs.has(job)) return;
            // currentMap يستبعد الرقم الوظيفي المكرر لديك: لا يُعرف لمن يذهب التوقيت
            const empId: any = currentMap[job] ? currentMap[job].id : newIdOfBundleId.get(bundleId);
            if (empId === undefined || empId === null) return;
            const hours = ownKey(hourlyMap, date) && hourlyMap[date] ? hourlyMap[date][empId] : undefined;
            if (hours === undefined || hours === null || hours === '' || String(hours) !== String(hoursRow[bundleId])) return;
            const have: any = next || current;
            if (ownKey(have, date) && have[date] && have[date][empId]) return;
            if (!next) next = { ...current };
            next![date] = { ...(ownKey(next, date) ? next![date] : {}), [empId]: timing };
            count++;
        });
    });
    return { timings: next, count };
};
