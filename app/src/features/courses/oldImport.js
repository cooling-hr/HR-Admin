// النقل من نظام ترشيح الدورات القديم (ملف النسخة الاحتياطية version 2). دالة صافية: لا تعدّل المدخلات
import { normalizeArabicText, normalizeJobNumber } from '../../core/arabic';
import { addMonthsClamped, ISO_DAY } from '../../core/dates';
import { courseCategory, coursePeople, gradeOfTitle } from '../../domain/courses';

const text = v => (typeof v === 'string' || typeof v === 'number') ? String(v).trim() : '';
const jobOf = v => normalizeJobNumber(v).trim();
const realDay = v => ISO_DAY.test(v) && new Date(v + 'T00:00:00Z').toJSON()?.slice(0, 10) === v;

export const readOldBackup = (json, staff, data, today) => {
    if (!json || Number(json.version) !== 2 || !Array.isArray(json.emps)) throw new Error('صيغة غير معروفة');
    const byJob = new Map();
    for (const e of staff) {
        const job = jobOf(e.jobNumber);
        if (job) byJob.set(job, [...(byJob.get(job) || []), e]);
    }
    // رقم مكرر داخل الملف: لا يُعرف أي السجلين لصاحبه
    const inFile = new Map();
    for (const e of json.emps) { const job = jobOf(e?.empNo); inFile.set(job, (inFile.get(job) || 0) + 1); }
    const people = { ...data.people };
    const unmatched = [];
    const skipped = new Map();
    const unclear = new Map();
    const touched = new Map();
    let matched = 0;

    for (const old of json.emps) {
        if (!old || typeof old !== 'object') continue;
        const job = jobOf(old.empNo);
        const found = byJob.get(job);
        if (found?.length !== 1 || inFile.get(job) !== 1) { unmatched.push({ name: text(old.name), jobNumber: text(old.empNo) }); continue; }
        matched++;
        const emp = found[0];
        const id = String(emp.id);
        const before = people[id] || { jobNumber: text(emp.jobNumber), name: text(emp.name), gradeDate: '', gradeOfDate: 0, courses: [] };
        const record = { ...before, courses: [...before.courses] };

        let grade = Number(old.grade);
        if (!Number.isInteger(grade) || grade < 1 || grade > 7) grade = 0;
        const byTitle = gradeOfTitle(emp.jobTitle);
        // عنوانه لم يتغير ودرجته القديمة تخالفه: تصحيح يدوي، إلا «رئيس» و«معاون» فخطأ القاعدة القديمة
        if (grade && byTitle && grade !== byTitle && normalizeArabicText(old.title) === normalizeArabicText(emp.jobTitle)) {
            if (/^(رئيس|معاون) /.test(text(emp.jobTitle))) grade = byTitle;
            else if (normalizeArabicText(record.gradeOverride?.title) !== normalizeArabicText(emp.jobTitle)) {
                // ما أُدخل في القسم على درجة العنوان يغلب تصحيح القديم، وإلا بدا صاحبه مترقّياً
                const settled = (record.gradeDate && record.gradeOfDate !== grade) || record.courses.some(e => e.grade === byTitle);
                if (settled) grade = byTitle;
                else record.gradeOverride = { title: text(emp.jobTitle), grade };
            }
        }

        const date = text(old.date);
        if (grade && !record.gradeDate && realDay(date) && date <= today) {
            // القديم يملأ التاريخ بتاريخ التعيين آلياً، وصاحب الخامسة قد يكون ترقّى بعده
            const hire = [text(old.hire), text(emp.hireDate)].find(h => h === date);
            if (realDay(emp.hireDate || '') && date < emp.hireDate) unclear.set(id, emp.name);
            else if (grade === 5 && hire && addMonthsClamped(hire, 48) <= today) skipped.set(id, emp.name);
            else { record.gradeDate = date; record.gradeOfDate = grade; }
        }

        const listed = (names, status) => (Array.isArray(names) ? names : []).map(n => [text(n), status]).filter(([n]) => n);
        const incoming = [...listed(old.completedCourses, 'attended'), ...listed(old.nominatedCourses, 'nominated')];
        // بلا درجة لا يُعرف لأي درجة دوراته وتاريخه: يُعرض للمراجعة ولا يُخمَّن
        if (!grade && (incoming.length || date)) unclear.set(id, emp.name);
        for (const [name, status] of grade ? incoming : []) {
            const key = normalizeArabicText(name);
            const entryId = `old_${grade}_${key}`;
            const at = record.courses.findIndex(e => e.id === entryId || (e.grade === grade && normalizeArabicText(e.name) === key));
            if (at < 0) record.courses.push({ id: entryId, name, cat: courseCategory(name), from: '', to: '', grade, status });
            // ترشيح من شهر معتمد (courseId) لا تؤكده إلا شاشته
            else if (status === 'attended' && record.courses[at].status === 'nominated' && !record.courses[at].courseId) record.courses[at] = { ...record.courses[at], status };
        }

        if (!people[id] && !record.gradeDate && !record.courses.length && !record.gradeOverride) continue;
        people[id] = record;
        touched.set(id, emp);
    }

    const next = { ...data, people };
    // نسبة كاملة بلا دورة في درجته: قد يكون ترقّى وبقي تاريخ درجته السابقة
    const review = coursePeople([...touched.values()], next, today)
        .filter(p => p.pct === 100 && !p.record.courses.some(e => e.grade === p.grade && e.status !== 'absent'))
        .map(p => p.emp.name);
    return { data: next, matched, unmatched, skippedDates: [...skipped.values()], review: [...review, ...unclear.values()] };
};
