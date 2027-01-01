// قواعد قسم الدورات: الدرجة والفئة والاختصاص ومسار الترقية واقتراح الشهر.
// دوال صافية: لا React ولا قراءة للساعة (today معامل)، ولا تعديل للمدخلات في مكانها.
// المصدر: نظام ترشيح الدورات v9.6 وجدول «الدورات المطلوبة للترقية» فيه.

import { normalizeJobNumber } from '../core/arabic.js';
import { addMonthsClamped, getDaysBetweenDates } from '../core/dates.js';
import { isContractEmployee } from './employees.js';
import { getActivePeriod, periodEndOf, periodsOf } from './periods.js';
import { sortByJobNumber } from './sorting.js';
import { workOn } from './workHistory.js';
import type { Employee, StatusPeriod } from './types.js';

export type CourseCat = 'تخصصية' | 'إدارية' | 'إدارية متقدمة' | 'حاسبة' | 'لغة' | 'HSE';
export type EntryStatus = 'nominated' | 'attended' | 'absent';
export interface CourseEntry { id: string; courseId?: string; month?: string; name: string; cat: CourseCat; from: string; to: string; grade: number; status: EntryStatus; title?: string; gradeDate?: string; seat?: number; as?: CourseCat }
export interface PersonRecord { jobNumber: string; name: string; gradeDate: string; gradeOfDate: number; gradeOverride?: { title: string; grade: number }; courses: CourseEntry[] }
export interface MonthCourse { id: string; name: string; cat: CourseCat; from: string; to: string; place: string; online: boolean; seats: number; grades: string }
export interface MonthRecord { courses: MonthCourse[]; picks: Record<string, { added: string[]; removed: string[] }>; minPct: number; approvedAt: string }
// plan: دورات الخطة السنوية المستوردة، تُنسخ منها إلى الأشهر
export interface CoursesData { rev: number; people: Record<string, PersonRecord>; months: Record<string, MonthRecord>; plan: MonthCourse[] }
export interface CoursePerson { emp: Employee; record: PersonRecord | null; grade: number; gradeDate: string; promoted: boolean; pct: number | null; due: string; slots: Slot[]; manualKind?: ManualKind }
export type ManualKind = 'عقد' | 'حرفي' | 'بلا عنوان وظيفي';
export interface Slot { label: string; cats: CourseCat[]; state: 'done' | 'nominated' | 'missing'; entry?: CourseEntry }
export interface Nominee { person: CoursePerson; manual: boolean; reason: string }

export const EMPTY_COURSES: CoursesData = { rev: 0, people: {}, months: {}, plan: [] };

// سنوات البقاء في الدرجة قبل الترقية
export const YEARS_REQUIRED: Record<number, number> = { 7: 4, 6: 4, 5: 5, 4: 5, 3: 5, 2: 5 };

// تطبيع النظام القديم نفسه، لا normalizeArabic: ذاك يوحّد «ئ» أيضاً فتسقط أنماط مثل «رئيس» و«بيئه»
const norm = (s?: unknown): string => String(s || '')
    .replace(/[\u0623\u0625\u0622]/g, '\u0627')
    .replace(/\u0629/g, '\u0647')
    .replace(/\u0649/g, '\u064A')
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .replace(/\s+/g, ' ').trim().toLowerCase();

// ===== الدرجة =====

export const isContractTitle = (title?: string): boolean => norm(title) === 'عقود' || isContractEmployee({ id: '', jobTitle: title });

// 0 = عقد أو حرفي أو بلا عنوان
export const gradeOfTitle = (title?: string): number => {
    let t = norm(title);
    if (!t || isContractTitle(title) || /حرفي/.test(t)) return 0;
    // «رئيس» و«معاون» المكتوبتان كاملتين تُقرآن كاختصاريهما، وإلا عُدّ «رئيس مهندسين» من السادسة
    t = t.replace(/^معاون /, 'م. ').replace(/^(م[. ]\s*)?رئيس /, '$1ر. ');

    if (/^ر[. ]/.test(t) && /اقدم/.test(t) && /اول/.test(t)) return 1;
    if (/^ر[. ]/.test(t) && /اقدم/.test(t)) return 2;
    if (/^مدير.*اقدم/.test(t)) return 2;
    if (/مدير.*اقدم/.test(t) && !/^م[. ]/.test(t)) return 2;
    if (/^م[. ]\s*ر[. ]/.test(t)) return 4;
    if (/^م[. ]\s*مدير/.test(t)) return 4;
    if (/^ر[. ]/.test(t)) return 3;
    if (/مدير/.test(t)) return 3;
    if (/اقدم/.test(t)) return 5;
    if (!/^م[. ]/.test(t)) return 6;
    return 7;
};

// ===== الفئة والاختصاص =====

// حاسوب اختصاصي: يُعدّ تخصصياً
const IT_SPECIALIST = /صيانه.*حاس|شبكات.*حاس|برمج|قواعد.*بيانات|sql|مبرمج|\bit\b|امن.*معلومات|امن.*حاس|شبكات.*اتصال/i;

// ترتيب الفحوص مقصود: أول نمط ينطبق يحسم
export const courseCategory = (name: string): CourseCat => {
    const n = norm(name);
    if (/HSE|سلامه|بيئه|صحه|اطفاء|حرايق|اسعاف/i.test(n)) return 'HSE';
    if (/انكليز|english|لغه/i.test(n)) return 'لغة';
    if (/متقدم|قياد[هي]|تفاوض|TOT/i.test(n)) return 'إدارية متقدمة';
    // حاسوب اختصاصي يُعدّ تخصصياً لا حاسبة عامة
    if (IT_SPECIALIST.test(n)) return 'تخصصية';
    if (/حاسب|حاسو|كمبيوتر|microsoft|office|word|excel|power.?point|powerpoint|اوفيس|ويندوز|windows/i.test(n)) return 'حاسبة';
    if (/قانون|عقود|مشتريات|مخازن|رواتب|حسابات|مالي|تدقيق|سكرتاري|ذاتيه|ارشيف|اعلام/i.test(n)) return 'تخصصية';
    // تشغيل المعدات وصيانتها عمل فني ولو بدأ اسم الدورة بـ«إدارة»
    if (/(تشغيل|تاهيل|تصليح|اصلاح|تركيب).*صيان[هت]|صيان[هت].*(معدات|اجهز[هت]|مضخ|مكائن|محرك|منظوم)/.test(n)) return 'تخصصية';
    if (/إدار|ادار|وقت|تخطيط|تنظيم|ناجح|استقلال/i.test(n)) return 'إدارية';
    return 'تخصصية';
};

// عمود «تخصص الدورة» في خطة التدريب أصدق من الاسم. وما لا يُعرف منه يُقرأ من الاسم
export const categoryFromSpec = (spec: string, name: string): CourseCat => {
    const s = norm(spec);
    const byName = courseCategory(name);
    if (/حاسب|حاسو/.test(s)) return IT_SPECIALIST.test(norm(name)) ? 'تخصصية' : 'حاسبة';
    if (/سلام|hse/.test(s)) return 'HSE';
    if (/لغه|انكليز/.test(s)) return 'لغة';
    if (/ادار/.test(s)) return byName === 'إدارية متقدمة' ? byName : 'إدارية';
    if (/ميكانيك|هندس|كهرب|استخ|لحام|مدني|طاقه|فحص|مضخ|ماليه|قانون/.test(s)) return 'تخصصية';
    return byName;
};

// «للدرجات 5 - 8» أو «8-5» أو «6» تصير «5-8» أو «6-6». وما ليس كذلك ''
export const gradeRange = (text: string): string => {
    // تُحذف كلمة «الدرجات» وحدها ثم لا يبقى إلا الرقمان: Excel يقلب «5-8» إلى «5-Aug» أو «8-May»، وأولها رقم
    const bare = String(text || '').replace(/(لل|ال)?درج(ة|ات)/g, '').trim();
    const hit = bare.match(/^([1-9])(?:\s*(?:[-–—]|إلى|الى)\s*([1-9]))?$/);
    if (!hit) return '';
    const [a, b] = [Number(hit[1]), Number(hit[2] || hit[1])];
    return `${Math.min(a, b)}-${Math.max(a, b)}`;
};

// بلا درجات معلنة كل الدرجات ضمنها. ليست شرطاً ملزماً: من خارجها يأتي بعد من ضمنها (أسامة 2026-12-28)
export const inTarget = (c: MonthCourse, grade: number): boolean => {
    const range = gradeRange(c.grades);
    return !range || (grade >= Number(range[0]) && grade <= Number(range[2]));
};

const specializationOf = (emp: Employee): string => String(emp.specialization || '').trim();

export const specialtyMatches = (courseName: string, emp: Employee): boolean => {
    const cn = norm(courseName);
    const es = norm(specializationOf(emp) || emp.jobTitle);

    // المجموعات الخمس: كهرباء، حاسبات، ميكانيك، كيمياء ونفط، إداري
    const isElectricCourse = /plc|كهرب|الكترو|سيطره|محرك|مولد|حمايه|ضغط.*عالي|توزيع.*كهرب|الات.*دقيقه|اجهزه.*قياس/i.test(cn);
    const isElectricEmp = /كهرب|الكترو|سيطره|plc|الات.*دقيقه|اجهزه.*قياس/i.test(es);
    const isComputerCourse = IT_SPECIALIST.test(cn);
    const isComputerEmp = /حاسوب|حاسب|مبرمج|برمج|اي.*تي|\bit\b|معلومات|شبكات|اتصالات/i.test(es);
    const isMechCourse = /تبريد|تكييف|ميكانيك|مضخ|توربين|انابيب|لحام|ضاغط|غاز|هيدروليك|صمامات|مكائن|معدات|تشغيل/i.test(cn);
    const isMechEmp = /ميكانيك|تبريد|تكييف|انابيب|لحام|مضخ|غاز|مكائن|معدات|تشغيل/i.test(es);
    const isChemCourse = /كيميا|نفط|حفر|مكامن|انتاج.*نفط|تكرير|مختبر|سوائل|غازات|مياه|تحليل|معالجه|تصفيه|جيولوج|جيوفيز/i.test(cn);
    const isChemEmp = /كيميا|نفط|حفر|مكامن|انتاج|تكرير|جيولوجي|مختبر|تصفيه|معالجه/i.test(es);
    const isAdminCourse = /اداره.*مواد|اداره.*مخازن|اداره.*مخزن|عقود|عقد|مشتريات|قانون|حسابات|محاسب|مالي|تدقيق|مدقق|سكرتاري|سكرتير|رواتب|ذاتيه|ارشيف|ارشفه|اعلام|خدمات|مكتب|سلوك|اتصال|وثائق|صندوق/i.test(cn)
        || (courseCategory(courseName) === 'تخصصية' && /اداره|اداري|قانون|مالي|حسابات|محاسب|موارد|ملاحظ/i.test(cn));
    const isAdminEmp = /اداره|اداري|قانون|حسابات|محاسب|مالي|تدقيق|مدقق|مخازن|مخزن|مشتريات|اعلام|ترجمه|مترجم|احصاء|مكتب|سكرتار|سكرتير|ذاتيه|مكاتب|خدمات|كاتب|موارد|ملاحظ|صندوق|مخطط|متابعه/i.test(es);

    if ((isElectricCourse && isElectricEmp) || (isComputerCourse && isComputerEmp) || (isMechCourse && isMechEmp)
        || (isChemCourse && isChemEmp) || (isAdminCourse && isAdminEmp)) return true;
    // دورة لا تنتمي لمجموعة تُعدّ عامة فتُقبل
    return !(isElectricCourse || isComputerCourse || isMechCourse || isChemCourse || isAdminCourse);
};

// ===== المتطلبات ومسار الترقية =====

// «أو» في الجدول وحدها تعني بديلاً
export const requiredSlots = (grade: number): Array<{ label: string; cats: CourseCat[] }> => {
    const one = (cat: CourseCat) => ({ label: cat, cats: [cat] });
    const any = (...cats: CourseCat[]) => ({ label: cats.join(' أو '), cats });
    if (grade === 7) return [one('تخصصية'), one('إدارية'), one('حاسبة'), one('HSE')];
    if (grade === 6 || grade === 5) return [one('تخصصية'), any('إدارية', 'لغة', 'حاسبة'), one('HSE')];
    if (grade === 4) return [one('تخصصية'), one('حاسبة'), any('لغة', 'إدارية')];
    if (grade === 3) return [one('تخصصية'), any('إدارية متقدمة', 'لغة')];
    if (grade === 2) return [one('تخصصية'), one('إدارية متقدمة')];
    return [];
};

const ISO = /^\d{4}-\d{2}-\d{2}$/;

// التصحيح اليدوي يخص العنوان الذي أُدخل له، فيسقط بتغيّره
const gradeOfPerson = (emp: Employee, record: PersonRecord | null): number => {
    const o = record?.gradeOverride;
    return o && norm(o.title) === norm(emp.jobTitle) ? o.grade : gradeOfTitle(emp.jobTitle);
};

const slotsFor = (grade: number, record: PersonRecord | null): Slot[] => {
    const counted = (record?.courses || []).filter(e => e.grade === grade && e.status !== 'absent');
    return requiredSlots(grade).map(({ label, cats }): Slot => {
        // «as» استثناء بقرار المدير: الدورة تُحتسب في خانة غير خانة فئتها
        const mine = counted.filter(e => cats.includes(e.as || e.cat));
        const entry = mine.find(e => e.status === 'attended') || mine[0];
        if (!entry) return { label, cats, state: 'missing' };
        return { label, cats, state: entry.status === 'attended' ? 'done' : 'nominated', entry };
    });
};

export const coursePeople = (staff: Employee[], data: CoursesData, today: string): CoursePerson[] => {
    const out: CoursePerson[] = [];
    for (const emp of staff) {
        const record = data.people[String(emp.id)] || null;
        const grade = gradeOfPerson(emp, record);
        if (!grade) continue;
        const years = YEARS_REQUIRED[grade];
        // تاريخ محفوظ لدرجة أخرى يعني ترقية: لا يُستعمل، ولا يقوم تاريخ التعيين مقامه
        const promoted = !!record?.gradeDate && record.gradeOfDate !== grade;
        let gradeDate = promoted ? '' : (record?.gradeDate || '');
        const hire = emp.hireDate || '';
        // من لم تبلغ خدمته مدة درجته لم يتغير عنوانه منذ تعيينه. إلا الخامسة: من خدم أربع سنوات قد يكون بلغها من السادسة
        // حديثاً، فيبقى بلا تاريخ حتى يُدخل (قرار أسامة 2026-12-27)، وإلا تصدّر الترشيح خطأً
        const hireYears = grade === 5 ? YEARS_REQUIRED[6] : years;
        if (!gradeDate && !promoted && years && ISO.test(hire) && addMonthsClamped(hire, hireYears * 12) > today) gradeDate = hire;
        let due = '';
        let pct: number | null = null;
        if (gradeDate && years) {
            due = addMonthsClamped(gradeDate, years * 12);
            const share = getDaysBetweenDates(today, gradeDate) / getDaysBetweenDates(due, gradeDate);
            pct = Math.round(Math.min(1, Math.max(0, share)) * 100);
        }
        out.push({ emp, record, grade, gradeDate, promoted, pct, due, slots: slotsFor(grade, record) });
    }
    return out;
};

// العقد والحرفي ومن بلا عنوان: لا مسار ولا اقتراح، ويُشركون بإضافة يدوية وحدها (قرار أسامة 2026-12-28)
export const manualPeople = (staff: Employee[], data: CoursesData): CoursePerson[] => staff.flatMap(emp => {
    const record = data.people[String(emp.id)] || null;
    if (gradeOfPerson(emp, record)) return [];
    const manualKind: ManualKind = isContractTitle(emp.jobTitle) ? 'عقد' : norm(emp.jobTitle) ? 'حرفي' : 'بلا عنوان وظيفي';
    return [{ emp, record, grade: 0, gradeDate: '', promoted: false, pct: null, due: '', slots: [], manualKind }];
});

export const allPeople = (staff: Employee[], data: CoursesData, today: string): CoursePerson[] =>
    [...coursePeople(staff, data, today), ...manualPeople(staff, data)];

// ===== سبب الترشيح والتعارض =====

// أول فترة تتقاطع مع أيام الدورة. الحالة القديمة بلا فترات يقرؤها getActivePeriod
const conflictOf = (emp: Employee, c: MonthCourse): StatusPeriod | null => {
    const from = c.from || c.to;
    const to = c.to || c.from;
    if (!from) return null;
    const hit = periodsOf(emp)
        .filter(p => p && p.from && p.from <= to && periodEndOf(p) >= from)
        .sort((a, b) => a.from.localeCompare(b.from))[0];
    return hit || getActivePeriod(emp, from);
};

// تعارض المعتمد مع فترة سُجّلت بعد الاعتماد: يُنبَّه عليه ولا يخرج
export const clashText = (emp: Employee, c: MonthCourse): string => {
    const p = conflictOf(emp, c);
    return p ? conflictText(p) : '';
};

const conflictText = (p: StatusPeriod): string => {
    // تاريخ الحالة القديمة المشتقة وهمي (1900) فلا يُعرض
    if (p.legacy) return p.type;
    return p.to ? `${p.type} ${p.from} – ${p.to}` : `${p.type} منذ ${p.from}`;
};

const OUT_OF_TARGET = '⚠ خارج الدرجات المستهدفة';

const CAT_WITH_AL: Record<CourseCat, string> = {
    'تخصصية': 'التخصصية', 'إدارية': 'الإدارية', 'إدارية متقدمة': 'الإدارية المتقدمة', 'حاسبة': 'الحاسبة', 'لغة': 'اللغة', 'HSE': 'HSE',
};

export const nominationReason = (p: CoursePerson, c: MonthCourse, seatedElsewhere: boolean): { ok: boolean; text: string } => {
    const no = (text: string) => ({ ok: false, text });
    if (p.manualKind) return no(`${p.manualKind}: يُضاف يدوياً فقط`);
    if (p.grade === 1) return no('الدرجة الأولى، لا ترقية بعدها');
    if (p.promoted) return no('ترقية جديدة: أدخل تاريخها');
    if (!p.gradeDate) return no('بلا تاريخ آخر تغيير');
    const slot = p.slots.find(s => s.cats.includes(c.cat));
    if (!slot) return no('درجته لا تتطلب هذه الفئة');
    if (slot.state === 'done') return no('أكمل هذه الفئة');
    if (slot.state === 'nominated') return no('مرشح لها سابقاً، بانتظار تأكيد المشاركة');
    if (c.cat === 'تخصصية' && !specialtyMatches(c.name, p.emp)) return no('اختصاصه لا يطابق');
    if (seatedElsewhere) return no('مرشح لدورة أخرى هذا الشهر');
    const clash = conflictOf(p.emp, c);
    if (clash) return no(conflictText(clash));
    let text = `تنقصه ${CAT_WITH_AL[c.cat]}`;
    const spec = specializationOf(p.emp);
    if (c.cat === 'تخصصية' && spec) text += `، واختصاصه ${spec}`;
    const workType = c.from ? workOn(p.emp, c.from).workType : p.emp.workType;
    if (workType === 'مناوب') text += '، مناوب';
    if (!inTarget(c, p.grade)) text += `، ${OUT_OF_TARGET}`;
    return { ok: true, text };
};

// ===== أولوية المكان =====

// ترتيب أسامة (2027-01-01): باب الزبير والمكينة والمركز الثقافي، ثم البرجسية، ثم غيرها، وآخرها هيآت التشغيل إذ يندر الترشيح لها.
// «ت.الزبير» هيأة تشغيل لا «باب الزبير». الأنماط بعد norm (ة = ه)
const PLACE_RANKS: Array<[RegExp, number]> = [
    [/باب الزبير|المكينه|المركز الثقافي/, 0],
    [/البرجسيه/, 1],
    [/^ت\s*[./]|تشغيل|رميله|غ\s*\.\s*ق|غرب القرنه|مجنون/, 3],
];
export const placeRank = (c: MonthCourse): number => {
    const place = norm(c.place);
    return PLACE_RANKS.find(([pattern]) => pattern.test(place))?.[1] ?? 2;
};

// ===== اقتراح الشهر =====

export const proposeMonth = (month: MonthRecord, people: CoursePerson[]): Record<string, { seated: Nominee[]; waiting: Nominee[]; conflicts: Nominee[] }> => {
    const result: Record<string, { seated: Nominee[]; waiting: Nominee[]; conflicts: Nominee[] }> = {};
    const byId = new Map(people.map(p => [String(p.emp.id), p]));
    const seatedIds = new Set<string>();

    // المضافون يدوياً أولاً ولو تجاوزوا المقاعد؛ ومن رُفع بعد إضافته لا يبقى
    for (const c of month.courses) {
        const pick = month.picks[c.id];
        const seated: Nominee[] = [];
        for (const id of pick?.added || []) {
            const person = byId.get(id);
            if (!person || pick.removed.includes(id)) continue;
            seated.push({ person, manual: true, reason: 'أضفته أنت' });
            seatedIds.add(id);
        }
        result[c.id] = { seated, waiting: [], conflicts: [] };
    }

    // الترتيب: النسبة، ثم الأقدمية في الدرجة، ثم الرقم الوظيفي (فرز مستقر فوق sortByJobNumber)
    const jobOrder = new Map(sortByJobNumber(people.map(p => p.emp)).map((e, i) => [String(e.id), i]));
    const ordered = [...people].sort((a, b) =>
        (b.pct ?? -1) - (a.pct ?? -1)
        || a.gradeDate.localeCompare(b.gradeDate)
        || jobOrder.get(String(a.emp.id))! - jobOrder.get(String(b.emp.id))!);

    // من يصلح لأكثر من دورة يُجلس في الأولى مكاناً داخل الجولة الواحدة: الدرجات المستهدفة تسبق المكان
    const byPlace = [...month.courses].sort((a, b) => placeRank(a) - placeRank(b));

    // جولتان: من ضمن الدرجات المستهدفة للدورة، ثم من خارجها لما بقي من مقاعد
    for (const wanted of [true, false]) {
        for (const person of ordered) {
            const id = String(person.emp.id);
            if (seatedIds.has(id) || (month.minPct > 0 && (person.pct ?? 0) < month.minPct)) continue;
            const waitFor: Array<{ courseId: string; nominee: Nominee }> = [];
            const clashes: Array<{ courseId: string; nominee: Nominee }> = [];
            let seatedNow = false;
            for (const c of byPlace) {
                if (inTarget(c, person.grade) !== wanted || month.picks[c.id]?.removed.includes(id)) continue;
                const r = nominationReason(person, c, false);
                const nominee = { person, manual: false, reason: r.text };
                if (r.ok) {
                    if (result[c.id].seated.length < c.seats) {
                        result[c.id].seated.push(nominee);
                        seatedIds.add(id);
                        seatedNow = true;
                        break;
                    }
                    waitFor.push({ courseId: c.id, nominee });
                } else {
                    const clash = conflictOf(person.emp, c);
                    if (clash && r.text === conflictText(clash)) clashes.push({ courseId: c.id, nominee });
                }
            }
            // من جلس لا ينتظر في غيرها ولا يُعرض متعارضاً
            if (seatedNow) {
                for (const slot of Object.values(result)) {
                    slot.waiting = slot.waiting.filter(n => String(n.person.emp.id) !== id);
                    slot.conflicts = slot.conflicts.filter(n => String(n.person.emp.id) !== id);
                }
                continue;
            }
            waitFor.forEach(w => result[w.courseId].waiting.push(w.nominee));
            clashes.forEach(w => result[w.courseId].conflicts.push(w.nominee));
        }
    }
    return result;
};

// ===== إلحاق السجل بصاحبه =====

// استيراد الملاك يولّد معرّفات جديدة، فيُلحق السجل اليتيم بصاحبه برقمه الوظيفي. غير المطابق (منقول) يبقى.
export const relinkPeople = (data: CoursesData, staff: Employee[]): CoursesData => {
    const jobOf = (v?: string): string => normalizeJobNumber(v).trim();
    const staffIds = new Set(staff.map(e => String(e.id)));
    // رقم يحمله موظفان أو سجلان يتيمان لا يُنقل به: لا يُعرف صاحبه
    const byJob = new Map<string, string[]>();
    for (const e of staff) {
        const job = jobOf(e.jobNumber);
        if (job) byJob.set(job, [...(byJob.get(job) || []), String(e.id)]);
    }
    const orphans = Object.entries(data.people).filter(([id]) => !staffIds.has(id));
    const moved = new Map<string, string>();
    for (const [oldId, record] of orphans) {
        const job = jobOf(record.jobNumber);
        const matches = byJob.get(job);
        if (!job || matches?.length !== 1 || data.people[matches[0]]) continue;
        if (orphans.filter(([, r]) => jobOf(r.jobNumber) === job).length === 1) moved.set(oldId, matches[0]);
    }
    if (!moved.size) return data;

    const swap = (ids: string[]): string[] => [...new Set(ids.map(id => moved.get(id) || id))];
    return {
        ...data,
        people: Object.fromEntries(Object.entries(data.people).map(([id, r]) => [moved.get(id) || id, r])),
        months: Object.fromEntries(Object.entries(data.months).map(([key, m]) => [key, {
            ...m,
            picks: Object.fromEntries(Object.entries(m.picks).map(([c, p]) => [c, { added: swap(p.added), removed: swap(p.removed) }])),
        }])),
    };
};

// ===== الكتابة على السجل =====

// سجل المنتسب أو سجل جديد برقمه واسمه، ثم تغييره. يُعاد كائن البيانات كله لأن update تأخذه
export const updatePerson = (data: CoursesData, emp: Employee, change: (record: PersonRecord) => PersonRecord): CoursesData => {
    const id = String(emp.id);
    const record = data.people[id] || { jobNumber: String(emp.jobNumber || ''), name: String(emp.name || ''), gradeDate: '', gradeOfDate: 0, courses: [] };
    return { ...data, people: { ...data.people, [id]: change(record) } };
};

// استثناء النوع: الدورة تبقى بفئتها وتُحتسب في خانة أخرى. '' يلغي الاستثناء
export const countAs = (data: CoursesData, emp: Employee, entryId: string, cat: CourseCat | ''): CoursesData =>
    updatePerson(data, emp, record => ({
        ...record,
        courses: record.courses.map(e => {
            if (e.id !== entryId) return e;
            const { as: _previous, ...rest } = e;
            return cat ? { ...rest, as: cat } : rest;
        }),
    }));

// grade = 0 يعني «حسب العنوان». التصحيح ليس ترقية: تاريخ الدرجة ودوراتها تنتقل معه، إلا لمترقٍّ لم يُدخل تاريخه
export const correctGrade = (data: CoursesData, emp: Employee, grade: number): CoursesData =>
    updatePerson(data, emp, record => {
        const before = gradeOfPerson(emp, record);
        const byTitle = gradeOfTitle(emp.jobTitle);
        const after = grade || byTitle;
        const { gradeOverride, ...next }: PersonRecord = record;
        const out: PersonRecord = after === byTitle ? next : { ...next, gradeOverride: { title: String(emp.jobTitle || ''), grade: after } };
        if ((record.gradeDate && record.gradeOfDate !== before) || !before || !after) return out;
        return {
            ...out,
            gradeOfDate: record.gradeDate ? after : record.gradeOfDate,
            courses: record.courses.map(e => e.grade === before ? { ...e, grade: after } : e),
        };
    });

// ===== تنقية ما يُقرأ من التخزين =====
// Firebase تحذف الكائنات والمصفوفات الفارغة، وقد تعيد المفاتيح الرقمية مصفوفة فيها فراغات

type Raw = Record<string, unknown>;
const isObj = (v: unknown): v is Raw => !!v && typeof v === 'object';
const entriesOf = (v: unknown): Array<[string, Raw]> => isObj(v) ? Object.entries(v).filter((e): e is [string, Raw] => isObj(e[1])) : [];
const listOf = (v: unknown): Raw[] => entriesOf(v).map(e => e[1]);
const str = (v: unknown): string => (typeof v === 'string' || typeof v === 'number') ? String(v) : '';
const num = (v: unknown): number => Number(v) || 0;
const idsOf = (v: unknown): string[] => isObj(v) ? Object.values(v).map(str).filter(Boolean) : [];

const CATS: CourseCat[] = ['تخصصية', 'إدارية', 'إدارية متقدمة', 'حاسبة', 'لغة', 'HSE'];
const catOf = (v: unknown, name: string): CourseCat => CATS.includes(v as CourseCat) ? v as CourseCat : courseCategory(name);

// قيد بلا حالة يُعدّ مرشحاً لا منجزاً
const entryOf = (e: Raw, fallbackId: string): CourseEntry => ({
    id: str(e.id) || fallbackId,
    ...(e.courseId ? { courseId: str(e.courseId) } : {}),
    ...(e.month ? { month: str(e.month) } : {}),
    name: str(e.name), cat: catOf(e.cat, str(e.name)), from: str(e.from), to: str(e.to), grade: num(e.grade),
    // لقطة الاعتماد: بإسقاطها تضيع بعد إعادة التحميل ويتبدل الكتاب
    ...(e.title !== undefined ? { title: str(e.title) } : {}),
    ...(e.gradeDate !== undefined ? { gradeDate: str(e.gradeDate) } : {}),
    ...(e.seat !== undefined ? { seat: num(e.seat) } : {}),
    ...(CATS.includes(e.as as CourseCat) ? { as: e.as as CourseCat } : {}),
    status: e.status === 'attended' || e.status === 'absent' ? e.status : 'nominated',
});

const personOf = (p: Raw, key: string): PersonRecord => {
    const o = p.gradeOverride;
    return {
        jobNumber: str(p.jobNumber), name: str(p.name), gradeDate: str(p.gradeDate), gradeOfDate: num(p.gradeOfDate),
        ...(isObj(o) && str(o.title) && num(o.grade) ? { gradeOverride: { title: str(o.title), grade: num(o.grade) } } : {}),
        courses: listOf(p.courses).map((e, i) => entryOf(e, `${key}_${i}`)),
    };
};

const courseOf = (c: Raw, fallbackId: string): MonthCourse => ({
    id: str(c.id) || fallbackId, name: str(c.name), cat: catOf(c.cat, str(c.name)), from: str(c.from), to: str(c.to),
    place: str(c.place), online: !!c.online, seats: num(c.seats), grades: str(c.grades),
});

const monthOf = (m: Raw, key: string): MonthRecord => ({
    courses: listOf(m.courses).map((c, i) => courseOf(c, `${key}_${i}`)),
    picks: Object.fromEntries(entriesOf(m.picks).map(([id, p]) => [id, { added: idsOf(p.added), removed: idsOf(p.removed) }])),
    minPct: num(m.minPct),
    approvedAt: str(m.approvedAt),
});

export const sanitizeCoursesData = (raw: unknown): CoursesData => {
    const d: Raw = isObj(raw) ? raw : {};
    return {
        rev: num(d.rev),
        people: Object.fromEntries(entriesOf(d.people).map(([k, p]) => [k, personOf(p, k)])),
        months: Object.fromEntries(entriesOf(d.months).map(([k, m]) => [k, monthOf(m, k)])),
        plan: listOf(d.plan).map((c, i) => courseOf(c, `plan_${i}`)),
    };
};

// ===== ترشيح الشهر: ما يكتبه المستخدم فوق الاقتراح =====

export type Proposal = ReturnType<typeof proposeMonth>;

export const EMPTY_MONTH: MonthRecord = { courses: [], picks: {}, minPct: 0, approvedAt: '' };

export const monthRecord = (data: CoursesData, key: string): MonthRecord => data.months[key] || EMPTY_MONTH;

export const updateMonth = (data: CoursesData, key: string, change: (month: MonthRecord) => MonthRecord): CoursesData =>
    ({ ...data, months: { ...data.months, [key]: change(monthRecord(data, key)) } });

// تغيير قيود المنتسبين كلهم، والكائن نفسه لمن لم تتغير قيوده
const mapEntries = (data: CoursesData, change: (entries: CourseEntry[], empId: string) => CourseEntry[]): CoursesData => ({
    ...data,
    people: Object.fromEntries(Object.entries(data.people).map(([id, r]) => [id, { ...r, courses: change(r.courses, id) }])),
});

export const hasEntries = (data: CoursesData, key: string, courseId: string): boolean =>
    Object.values(data.people).some(r => r.courses.some(e => e.month === key && e.courseId === courseId));

// الدورة ذات المعرّف القائم تُستبدل في موضعها، وغيرها يُلحق بالآخر. وقيودها المعتمدة تتبع اسمها وتاريخيها
export const saveCourses = (data: CoursesData, key: string, courses: MonthCourse[]): CoursesData => {
    const next = updateMonth(data, key, month => ({
        ...month,
        courses: [
            ...month.courses.map(c => courses.find(x => x.id === c.id) || c),
            ...courses.filter(x => !month.courses.some(c => c.id === x.id)),
        ],
    }));
    return mapEntries(next, entries => entries.map(e => {
        const c = e.month === key ? courses.find(x => x.id === e.courseId) : undefined;
        return c ? { ...e, name: c.name, cat: c.cat, from: c.from, to: c.to } : e;
    }));
};

// دورة فيها قيد معتمد لا تُحذف، وإلا بقي قيد بلا دورة
export const removeCourse = (data: CoursesData, key: string, courseId: string): CoursesData =>
    hasEntries(data, key, courseId) ? data : updateMonth(data, key, month => {
        const { [courseId]: _dropped, ...picks } = month.picks;
        return { ...month, courses: month.courses.filter(c => c.id !== courseId), picks };
    });

const changePick = (month: MonthRecord, courseId: string, change: (pick: { added: string[]; removed: string[] }) => { added: string[]; removed: string[] }): MonthRecord =>
    ({ ...month, picks: { ...month.picks, [courseId]: change(month.picks[courseId] || { added: [], removed: [] }) } });

// من لا سجل له يُنشأ له سجل برقمه واسمه، وإلا لم يلحقه relinkPeople بعد استيراد يغيّر المعرّفات
const withRecord = (data: CoursesData, emp: Employee): CoursesData => updatePerson(data, emp, record => record);

// الإضافة تلغي الرفع. أكثر من معرّف حين يُثبَّت المنتسب في دورتين
export const addPick = (data: CoursesData, key: string, courseIds: string[], emp: Employee): CoursesData => {
    const id = String(emp.id);
    return updateMonth(withRecord(data, emp), key, month => courseIds.reduce((m, courseId) => changePick(m, courseId, p => ({
        added: p.added.includes(id) ? p.added : [...p.added, id],
        removed: p.removed.filter(x => x !== id),
    })), month));
};

// المضاف يدوياً يبقى في added (الاقتراح يتخطاه)، فالتراجع يعيده يدوياً كما كان
export const removePick = (data: CoursesData, key: string, courseId: string, emp: Employee): CoursesData => {
    const id = String(emp.id);
    return updateMonth(withRecord(data, emp), key, month => changePick(month, courseId, p => ({
        added: p.added, removed: p.removed.includes(id) ? p.removed : [...p.removed, id],
    })));
};

export const restorePick = (data: CoursesData, key: string, courseId: string, emp: Employee): CoursesData => {
    const id = String(emp.id);
    return updateMonth(data, key, month => changePick(month, courseId, p => ({ added: p.added, removed: p.removed.filter(x => x !== id) })));
};

export const coursesOverlap = (a: MonthCourse, b: MonthCourse): boolean => {
    const aFrom = a.from || a.to, aTo = a.to || a.from, bFrom = b.from || b.to, bTo = b.to || b.from;
    return !!aFrom && !!bFrom && aFrom <= bTo && bFrom <= aTo;
};

// دورات الشهر التي له فيها مقعد، يدوياً أو اقتراحاً
export const seatsOf = (month: MonthRecord, proposal: Proposal, empId: string): MonthCourse[] =>
    month.courses.filter(c => proposal[c.id]?.seated.some(n => String(n.person.emp.id) === empId));

// «لماذا» لمنتسب في دورة: مقعده، ثم رفعه، ثم انتظاره، ثم سبب عدم أهليته، ثم الحد الأدنى للمؤهل
export const seatStatus = (month: MonthRecord, proposal: Proposal, person: CoursePerson, c: MonthCourse): { state: 'seated' | 'removed' | 'waiting' | 'low' | 'other'; ok: boolean; text: string } => {
    const id = String(person.emp.id);
    const mine = (n: Nominee) => String(n.person.emp.id) === id;
    const seat = proposal[c.id]?.seated.find(mine);
    if (seat) {
        // المعتمد مقعده ثابت كاليدوي، وسببه «مرشح معتمد»
        if (!seat.manual || month.approvedAt) return { state: 'seated', ok: true, text: `له مقعد: ${seat.reason}` };
        if (person.manualKind) {
            const clash = clashText(person.emp, c);
            return { state: 'seated', ok: true, text: clash ? `أضفته أنت، ${person.manualKind}، مع أنه: ${clash}` : `أضفته أنت، ${person.manualKind}` };
        }
        const r = nominationReason(person, c, false);
        return { state: 'seated', ok: true, text: r.ok ? ['أضفته أنت', inTarget(c, person.grade) ? '' : OUT_OF_TARGET].filter(Boolean).join('، ') : `أضفته أنت، مع أنه: ${r.text}` };
    }
    if (month.picks[c.id]?.removed.includes(id)) return { state: 'removed', ok: false, text: 'رفعته أنت' };
    const place = proposal[c.id]?.waiting.findIndex(mine) ?? -1;
    if (place >= 0) return { state: 'waiting', ok: true, text: `ترتيبه ${place + 1} في الانتظار` };
    const r = nominationReason(person, c, seatsOf(month, proposal, id).length > 0);
    if (r.ok && month.minPct > 0 && person.pct != null && person.pct < month.minPct) return { state: 'low', ok: false, text: `نسبته ${person.pct}% دون الحد الأدنى ${month.minPct}%` };
    return { state: 'other', ...r };
};

// ===== الاعتماد وما بعده =====
// القائمة المعتمدة هي قيود المنتسبين لا الاقتراح، فلا يبدّلها تغيّر لاحق في الملاك

export interface ApprovedRow { empId: string; name: string; jobNumber: string; emp: Employee | null; entry: CourseEntry; vacated: boolean }

const nextSeat = (data: CoursesData, key: string, courseId: string): number =>
    Object.values(data.people).reduce((max, r) => r.courses.reduce((m, e) => e.month === key && e.courseId === courseId ? Math.max(m, (e.seat ?? 0) + 1) : m, max), 0);

// لقطة المنتسب في قيده، واسمه ورقمه من الملاك يوم الاعتماد
const writeEntry = (data: CoursesData, key: string, c: MonthCourse, p: CoursePerson, seat: number): CoursesData =>
    updatePerson(data, p.emp, record => ({
        ...record,
        jobNumber: String(p.emp.jobNumber || ''),
        name: String(p.emp.name || ''),
        courses: [
            ...record.courses.filter(e => !(e.month === key && e.courseId === c.id)),
            {
                id: `e_${c.id}`, courseId: c.id, month: key, name: c.name, cat: c.cat, from: c.from, to: c.to, grade: p.grade,
                status: 'nominated', title: String(p.emp.jobTitle || ''), gradeDate: p.gradeDate, seat,
            },
        ],
    }));

export const approveMonth = (data: CoursesData, monthKey: string, people: CoursePerson[], now: string): CoursesData => {
    const month = monthRecord(data, monthKey);
    if (month.approvedAt) return data;
    const proposal = proposeMonth(month, people);
    let next = data;
    for (const c of month.courses) proposal[c.id].seated.forEach((n, seat) => { next = writeEntry(next, monthKey, c, n.person, seat); });
    return updateMonth(next, monthKey, m => ({ ...m, approvedAt: now }));
};

export const unapproveMonth = (data: CoursesData, monthKey: string): CoursesData | null => {
    if (Object.values(data.people).some(r => r.courses.some(e => e.month === monthKey && e.status !== 'nominated'))) return null;
    const next = mapEntries(data, entries => entries.filter(e => e.month !== monthKey));
    return updateMonth(next, monthKey, m => ({ ...m, approvedAt: '' }));
};

export const approvedNominees = (data: CoursesData, monthKey: string, staff: Employee[], today: string): Record<string, ApprovedRow[]> => {
    const byId = new Map(staff.map(e => [String(e.id), e]));
    return Object.fromEntries(monthRecord(data, monthKey).courses.map(c => {
        const rows: ApprovedRow[] = [];
        for (const [empId, record] of Object.entries(data.people)) {
            const entry = record.courses.find(e => e.month === monthKey && e.courseId === c.id);
            if (!entry) continue;
            const emp = byId.get(empId) || null;
            // المنقول قبل بدء الدورة مقعده شاغر؛ وبعد بدئها، أو إن سُجّلت مشاركته، يبقى في القائمة
            rows.push({ empId, name: record.name, jobNumber: record.jobNumber, emp, entry, vacated: !emp && entry.status === 'nominated' && entry.from >= today });
        }
        return [c.id, rows.sort((a, b) => (a.entry.seat ?? 0) - (b.entry.seat ?? 0))];
    }));
};

// بشكل proposeMonth: الجالسون من القيود، والانتظار والتعارض ممن لا قيد لهم في الشهر
export const approvedProposal = (data: CoursesData, monthKey: string, people: CoursePerson[], staff: Employee[], today: string): Proposal => {
    const month = monthRecord(data, monthKey);
    const booked = new Set(Object.entries(data.people).filter(([, r]) => r.courses.some(e => e.month === monthKey)).map(([id]) => id));
    const empty: MonthRecord = {
        ...month,
        courses: month.courses.map(c => ({ ...c, seats: 0 })),
        picks: Object.fromEntries(Object.entries(month.picks).map(([id, p]) => [id, { added: [], removed: p.removed }])),
    };
    const result = proposeMonth(empty, people.filter(p => !booked.has(String(p.emp.id))));
    const byId = new Map(people.map(p => [String(p.emp.id), p]));
    const rows = approvedNominees(data, monthKey, staff, today);
    for (const c of month.courses) {
        result[c.id].seated = rows[c.id].flatMap(r => {
            const person = byId.get(r.empId);
            return person ? [{ person, manual: true, reason: 'مرشح معتمد' }] : [];
        });
    }
    return result;
};

// replaceId: المنقول الذي يحل أول الأسماء محله ويأخذ ترتيبه
export const addApproved = (data: CoursesData, monthKey: string, courseId: string, persons: CoursePerson[], replaceId?: string): CoursesData => {
    const c = monthRecord(data, monthKey).courses.find(x => x.id === courseId);
    if (!c) return data;
    const replaced = replaceId ? data.people[replaceId]?.courses.find(e => e.month === monthKey && e.courseId === courseId) : undefined;
    // المسجَّلة مشاركته لا يُرفع، فلا يحل أحد محله وإلا أخذ اثنان مقعداً واحداً
    if (replaceId && replaced?.status !== 'nominated') return data;
    let next = replaced ? removeApproved(data, monthKey, courseId, replaceId!) : data;
    persons.forEach((p, i) => {
        const seat = i === 0 && replaced?.seat !== undefined ? replaced.seat : nextSeat(next, monthKey, courseId);
        next = addPick(writeEntry(next, monthKey, c, p, seat), monthKey, [courseId], p.emp);
    });
    return next;
};

// المؤكَّدة مشاركته أو غيابه لا يُرفع. والرفع يُسجَّل في removed فلا يعود بعد إلغاء الاعتماد
export const removeApproved = (data: CoursesData, monthKey: string, courseId: string, empId: string): CoursesData => {
    const mine = (e: CourseEntry) => e.month === monthKey && e.courseId === courseId && e.status === 'nominated';
    if (!data.people[empId]?.courses.some(mine)) return data;
    const next = mapEntries(data, (entries, id) => id === empId ? entries.filter(e => !mine(e)) : entries);
    return updateMonth(next, monthKey, month => changePick(month, courseId, p => ({
        added: p.added, removed: p.removed.includes(empId) ? p.removed : [...p.removed, empId],
    })));
};

// ===== الخطة السنوية =====

// مضافة إلى الشهر: الاسم والتاريخان والمكان نفسها. المعرّف لا يصلح، فالاستيراد الثاني يولّد غيره
const sameCourse = (a: MonthCourse, b: MonthCourse): boolean =>
    norm(a.name) === norm(b.name) && a.from === b.from && a.to === b.to && norm(a.place) === norm(b.place);

// السطر المكرر في الملف (ورقة إجمالية مع أوراق الأشهر) دورة واحدة
export const uniqueCourses = (courses: MonthCourse[]): MonthCourse[] =>
    courses.filter((c, i) => courses.findIndex(x => sameCourse(x, c)) === i);

export const setPlan = (data: CoursesData, plan: MonthCourse[]): CoursesData => ({ ...data, plan: uniqueCourses(plan) });

export interface PlanRow { course: MonthCourse; added: boolean; inside: CoursePerson[]; outside: CoursePerson[] }

// دورات الخطة التي تبدأ في الشهر، بأولوية المكان ثم الأكثر مستحقين. المستحق من يقبله الترشيح ويبلغ الحد الأدنى للشهر
export const planRows = (data: CoursesData, key: string, people: CoursePerson[]): PlanRow[] => {
    const month = monthRecord(data, key);
    return data.plan.filter(c => c.from.slice(0, 7) === key).map(course => {
        const due = people
            .filter(p => nominationReason(p, course, false).ok && !(month.minPct > 0 && (p.pct ?? 0) < month.minPct))
            .sort((a, b) => (b.pct ?? -1) - (a.pct ?? -1));
        return {
            course,
            added: month.courses.some(c => sameCourse(c, course)),
            inside: due.filter(p => inTarget(course, p.grade)),
            outside: due.filter(p => !inTarget(course, p.grade)),
        };
    }).sort((a, b) => placeRank(a.course) - placeRank(b.course) || b.inside.length - a.inside.length || b.outside.length - a.outside.length
        || a.course.from.localeCompare(b.course.from) || a.course.name.localeCompare(b.course.name, 'ar'));
};

// ===== تأكيد المشاركة =====

// ما انتهت أيامه، وما بلا تاريخ (المنقول من النظام القديم)، لمن هو في الملاك وحده
export const pendingAttendance = (data: CoursesData, today: string, staff: Employee[]): Array<{ empId: string; name: string; entry: CourseEntry }> => {
    const byId = new Map(staff.map(e => [String(e.id), e]));
    return Object.entries(data.people).flatMap(([empId, record]) => {
        const emp = byId.get(empId);
        if (!emp) return [];
        return record.courses.filter(e => e.status === 'nominated' && (!e.to || e.to < today))
            .map(entry => ({ empId, name: String(emp.name || record.name), entry }));
    });
};

// status = nominated يعني التراجع
export const setAttendance = (data: CoursesData, items: Array<{ empId: string; entryId: string }>, status: EntryStatus): CoursesData =>
    mapEntries(data, (entries, id) => entries.map(e => items.some(x => x.empId === id && x.entryId === e.id) ? { ...e, status } : e));

// '10 - 21 / 1 / 2027' كما في الكتاب القديم، وبين شهرين أو سنتين يُكتب ما اختلف
export const courseDateLabel = (from: string, to: string): string => {
    const a = from || to, b = to || from;
    if (!a) return '';
    const [y1, m1, d1] = a.split('-').map(Number);
    const [y2, m2, d2] = b.split('-').map(Number);
    if (a === b) return `${d1} / ${m1} / ${y1}`;
    if (y1 !== y2) return `${d1} / ${m1} / ${y1} - ${d2} / ${m2} / ${y2}`;
    if (m1 !== m2) return `${d1} / ${m1} - ${d2} / ${m2} / ${y1}`;
    return `${d1} - ${d2} / ${m1} / ${y1}`;
};
