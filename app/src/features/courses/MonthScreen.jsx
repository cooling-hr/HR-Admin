import React from 'react';
import { getThreeName, matchesStaffSearch, normalizeJobNumber } from '../../core/arabic';
import { localDateStr } from '../../core/dates';
import {
    addApproved, addPick, allPeople, approvedNominees, approvedProposal, clashText, coursesOverlap, hasEntries, monthRecord, nominationReason,
    proposeMonth, removeApproved, removeCourse, removePick, restorePick, saveCourses, seatsOf, seatStatus, setAttendance,
    unapproveMonth, updateMonth,
} from '../../domain/courses';
import { monthLabelAr } from '../../ui/MonthPicker';
import { MoreMenu } from '../../ui/MoreMenu';
import { MonthStepper } from '../../ui/MonthStepper';
import { StickyBar } from '../../ui/StickyBar';
import { useEscapeSteps } from '../../ui/useEscapeSteps';
import { CourseCard } from './CourseCard';
import { CourseForm } from './CourseForm';
import { ConfirmAttendance } from './ConfirmAttendance';
import { CourseLetterModal } from './CourseLetterModal';
import { PlanModal } from './PlanModal';
import { CoursesGate, SaveState } from './CoursesGate';

const MIN_PCTS = [0, 50, 60, 70, 80, 90];
const MAX_WHY = 5;

// من يجيب عنهم «لماذا؟»: الرقم الوظيفي المطابق تماماً يعني صاحبه وحده. والبحث العلوي يعدّهم بها
export const askedPeople = (staff, text) => {
    const query = text.trim();
    if (!query) return [];
    const number = normalizeJobNumber(query);
    const exact = number ? staff.filter(s => normalizeJobNumber(s.jobNumber) === number) : [];
    return exact.length ? exact : staff.filter(s => matchesStaffSearch(s, query));
};

const focusLater = (...selectors) => setTimeout(() => {
    for (const selector of selectors) {
        const el = document.querySelector(selector);
        if (el) { el.focus(); return; }
    }
}, 60);

// «ترشيح الشهر»: الاقتراح يُحسب من الملاك الحي، وما يغيّره المستخدم وحده يُحفظ مع الشهر
export const MonthScreen = ({ ctx }) => {
    const { courses, staffToday, month, setMonth, search, openEmployeeIn, deniedNote, org, BOC_LOGO_DATA_URI, currentUserName } = ctx;
    const [form, setForm] = React.useState(null);
    const [adding, setAdding] = React.useState(null);
    const [plan, setPlanOpen] = React.useState(false);
    const openerRef = React.useRef(null);
    // لقطة المنتسبين لحظة فتح الكتاب، وnull والنافذة مغلقة
    const [letter, setLetter] = React.useState(null);
    const today = localDateStr();
    const record = monthRecord(courses.data, month);
    const people = React.useMemo(() => allPeople(staffToday, courses.data, today), [staffToday, courses.data, today]);
    const approved = !!record.approvedAt;
    const proposal = React.useMemo(() => approved ? approvedProposal(courses.data, month, people, staffToday, today) : proposeMonth(record, people),
        [approved, courses.data, month, record, people, staffToday, today]);
    const rows = React.useMemo(() => approved ? approvedNominees(courses.data, month, staffToday, today) : null,
        [approved, courses.data, month, staffToday, today]);
    const listed = record.courses.some(c => approved ? rows[c.id].some(r => !r.vacated) : proposal[c.id].seated.length > 0);
    const byId = React.useMemo(() => new Map(people.map(p => [String(p.emp.id), p])), [people]);
    const ready = courses.status === 'ready';

    useEscapeSteps(() => {
        if (adding == null) return false;
        setAdding(null);
        focusLater(`#crc-${adding} [data-add]`);
        return true;
    });

    const write = (fn) => {
        const ok = courses.update(fn);
        if (!ok) alert(courses.whyNot() || 'لم يُحفظ شيء: بيانات الدورات لم تكتمل قراءتها بعد.');
        return ok;
    };
    // قبل فتح نموذج أو سؤال: لا يُملأ ما لن يُحفظ
    const may = () => {
        const why = courses.whyNot();
        if (why) alert(why);
        return !why;
    };
    React.useEffect(() => {
        if (!courses.stale || !(form || plan || letter)) return;
        setForm(null);
        setPlanOpen(false);
        setLetter(null);
        alert('تغيّرت بيانات الدورات منذ تركت التعديل، فأُغلقت النافذة. افتحها من جديد.');
    }, [courses.stale]);

    const openForm = (course, tab, fallback) => {
        if (!may()) return;
        openerRef.current = { el: document.activeElement, fallback };
        setForm({ course, tab });
    };
    const closeForm = () => {
        setForm(null);
        const { el, fallback } = openerRef.current || {};
        setTimeout(() => {
            if (el?.isConnected && el !== document.body) el.focus();
            else focusLater(fallback, '[data-new-course]');
        }, 30);
    };
    const openPlan = () => {
        if (!may()) return;
        openerRef.current = { el: document.activeElement, fallback: '[data-plan]' };
        setPlanOpen(true);
    };
    const closePlan = () => {
        setPlanOpen(false);
        const { el } = openerRef.current || {};
        setTimeout(() => { if (el?.isConnected && el !== document.body) el.focus(); else focusLater('[data-plan]'); }, 30);
    };
    const saveForm = (list) => {
        if (!write(d => saveCourses(d, month, list))) return false;
        closeForm();
        return true;
    };
    const editCourse = (course) => openForm(course, 'one', `#crc-${course.id} [aria-haspopup]`);
    const deleteCourse = (course) => {
        if (hasEntries(courses.data, month, course.id)) {
            alert(`لا تُحذف دورة «${course.name}» وفيها أسماء معتمدة.\nارفع أسماءها أو ألغِ الاعتماد من «⋯» أعلى الشاشة.`);
            return;
        }
        if (!may()) return;
        if (!confirm(`حذف دورة «${course.name}» من ${monthLabelAr(month)}؟\nيُحذف معها ما أضفته ورفعته فيها.`)) return;
        if (write(d => removeCourse(d, month, course.id))) focusLater('[data-new-course]');
    };

    const two = (name, list) => `${name} سيأخذ دورتين هذا الشهر: «${list.map(c => c.name).join('» و«')}».`;
    const otherSeats = (course, person) => seatsOf(record, proposal, String(person.emp.id)).filter(o => o.id !== course.id);
    const manualIn = (course, person) => proposal[course.id].seated.some(n => n.manual && n.person.emp.id === person.emp.id);
    // بعد الاعتماد تُكتب القيود لا الاختيارات وحدها
    const put = (course, persons, replaceId) => write(d => addApproved(d, month, course.id, persons, replaceId));
    // يثبّته في الدورة. مقعده اليدوي المتقاطع يمنع، والمقترح المتقاطع ينتقل منه،
    // وما لا يتقاطع يُثبَّت معها، وإلا سقط منه لأن اليدوي يسبق الاقتراح
    const pin = (course, person, question) => {
        if (!may()) return;
        const name = getThreeName(person.emp.name);
        const others = otherSeats(course, person);
        const crossing = others.filter(o => coursesOverlap(o, course));
        const clash = crossing.find(o => manualIn(o, person));
        if (clash) { alert(`${name} في دورة «${clash.name}» وأيامها تتقاطع مع هذه الدورة.\nارفعه منها أولاً.`); return; }
        const kept = others.filter(o => !crossing.includes(o));
        const parts = [
            question,
            crossing.length ? `${name} مقترح في دورة «${crossing[0].name}» وأيامها تتقاطع مع هذه الدورة، فينتقل منها إلى هنا.` : '',
            kept.length ? two(name, [...kept, course]) : '',
        ].filter(Boolean);
        if (parts.length && !confirm(`${parts.join('\n')}\nهل تتابع؟`)) return;
        if (!(approved ? put(course, [person]) : write(d => addPick(d, month, [course.id, ...kept.map(o => o.id)], person.emp)))) return;
        setAdding(null);
        focusLater(`#crc-${course.id} [data-up="${person.emp.id}"]`, `#crc-${course.id} h2`);
    };
    // الدورة الأخرى يقولها pin، والرفع السابق تلغيه الإضافة، فلا يُسأل إلا عن الأهلية والحد الأدنى
    const add = (course, person, askReason) => {
        const reason = nominationReason(person, course, false);
        const low = record.minPct > 0 && person.pct != null && person.pct < record.minPct;
        // من لا مسار له يدوي دائماً، فلا يُسأل عنه إلا لتعارض أيامه
        const why = person.manualKind ? clashText(person.emp, course)
            : !reason.ok ? reason.text : low ? `نسبته ${person.pct}% دون الحد الأدنى ${record.minPct}%` : '';
        pin(course, person, askReason && why ? `${getThreeName(person.emp.name)}: ${why}.` : '');
    };
    const remove = (course, person) => {
        if (!write(d => approved ? removeApproved(d, month, course.id, String(person.emp.id)) : removePick(d, month, course.id, person.emp))) return;
        focusLater(`#crc-${course.id} [data-undo="${person.emp.id}"]`, `#crc-${course.id} h2`);
    };
    const restore = (course, person) => {
        // له مقعد يدوي في غيرها: التراجع إضافة ثانية. والمقعد المقترح يعود به الاقتراح من نفسه
        if (approved || otherSeats(course, person).some(o => manualIn(o, person))) { pin(course, person, ''); return; }
        if (!write(d => restorePick(d, month, course.id, person.emp))) return;
        focusLater(`#crc-${course.id} [data-up="${person.emp.id}"]`, `#crc-${course.id} h2`);
    };

    // صفوف المعتمدين تُرفع بمعرّفها: قد يكون صاحبها نُقل أو صار بلا مسار
    const removeRow = (course, empId) => {
        if (!write(d => removeApproved(d, month, course.id, empId))) return;
        focusLater(`#crc-${course.id} [data-undo="${empId}"]`, `#crc-${course.id} h2`);
    };
    const fill = (course, persons, replaceId) => {
        if (!put(course, persons, replaceId)) return;
        focusLater(`#crc-${course.id} [data-up="${persons[0].emp.id}"]`, `#crc-${course.id} h2`);
    };
    const attend = (course, row, status) => {
        if (!write(d => setAttendance(d, [{ empId: row.empId, entryId: row.entry.id }], status))) return;
        focusLater(`#crc-${course.id} [data-up="${row.empId}"]`, `#crc-${course.id} h2`);
    };

    const unapprove = () => {
        if (!may()) return;
        if (!unapproveMonth(courses.data, month)) { alert('لا يُلغى الاعتماد: تأكدت مشاركة أو غياب بعض الأسماء.'); return; }
        if (!confirm(`إلغاء اعتماد قائمة ${monthLabelAr(month)}؟\nيُعاد حساب الاقتراح من الملاك الحالي.`)) return;
        if (write(d => unapproveMonth(d, month))) focusLater('[data-letter]', '[data-new-course]');
    };

    const letterOpener = React.useRef(null);
    // المعتمد يُطبع بلا دور، وغيره لا يُفتح لمن لا يقدر على اعتماده
    const openLetter = () => { if (!approved && !may()) return; letterOpener.current = document.activeElement; setLetter(people); };
    const closeLetter = () => {
        setLetter(null);
        setTimeout(() => { if (letterOpener.current?.isConnected) letterOpener.current.focus(); else focusLater('[data-letter]', '[data-new-course]'); }, 30);
    };

    // «لماذا؟»: نص البحث العلوي
    const query = search.trim();
    const matched = askedPeople(staffToday, query);

    const whyOf = (emp) => {
        const person = byId.get(String(emp.id));
        const name = getThreeName(emp.name);
        return (
            <div key={emp.id} className="cr-why-person">
                <p>
                    <b>{name}</b> <span className="cr-note">{emp.jobTitle}</span>{' '}
                    <button type="button" className="cr-link" aria-label={`مسار ${name}`} onClick={() => openEmployeeIn('courses', emp)}>مساره</button>
                </p>
                {!record.courses.length ? <p className="cr-note">لا دورات في {monthLabelAr(month)}.</p>
                        : (
                            <ul>
                                {record.courses.map(c => <li key={c.id}><span>«{c.name}»</span> {seatStatus(record, proposal, person, c).text}</li>)}
                            </ul>
                        )}
            </div>
        );
    };

    return (
        <div className="tb-page dy dy-courses">
            <StickyBar className="tb-sticky">
                <div className="tb-bar">
                    <MonthStepper value={month} onChange={(m) => { setAdding(null); setMonth(m); }} ariaLabel="شهر الترشيح" title="شهر الترشيح" />
                    {ready && (
                        <>
                            {listed && <button type="button" className="tb-btn" data-letter="" data-keep-focus="" onClick={openLetter}><span aria-hidden="true">📄 </span>الكتاب الرسمي</button>}
                            {approved && <span className="cr-approved"><span aria-hidden="true">✔ </span>معتمد <bdi>{record.approvedAt}</bdi></span>}
                            <button type="button" className="tb-btn" data-new-course="" data-keep-focus="" onClick={() => openForm(null, 'one')}><span aria-hidden="true">➕ </span>دورة</button>
                            <button type="button" className="tb-btn" data-plan="" data-keep-focus="" onClick={openPlan}><span aria-hidden="true">📘 </span>من الخطة</button>
                            {!approved && <label className="cr-min">
                                <span>الحد الأدنى للنسبة</span>
                                <select className="cr-in" value={record.minPct}
                                    onChange={(e) => { const minPct = Number(e.target.value); write(d => updateMonth(d, month, m => ({ ...m, minPct }))); }}>
                                    {[...new Set([...MIN_PCTS, record.minPct])].sort((a, b) => a - b).map(v => <option key={v} value={v}>{v ? `${v}%` : 'بلا حد'}</option>)}
                                </select>
                            </label>}
                            {approved && (
                                <span className="tb-more">
                                    <MoreMenu ariaLabel="إجراءات الشهر" items={[{ key: 'unapprove', label: 'إلغاء الاعتماد', danger: true, onClick: unapprove }]} />
                                </span>
                            )}
                        </>
                    )}
                    <span className="tb-sp" />
                    <SaveState courses={courses} />
                </div>
            </StickyBar>
            <CoursesGate ctx={{ courses, deniedNote }}>
                <ConfirmAttendance ctx={{ courses, staffToday, today, write }} />
                {/* الحاوية باقية قبل الجواب كي يعلنه قارئ الشاشة عند ظهوره */}
                <div className="cr-live" role="status">{query && (
                    <section className="dy-card cr-asked" aria-label="لماذا" data-search-hit="">
                        {matched.slice(0, MAX_WHY).map(whyOf)}
                        {matched.length > MAX_WHY && <p className="cr-note">و <bdi>{matched.length - MAX_WHY}</bdi> غيرهم، أكمل الاسم أو الرقم</p>}
                        {!matched.length && <p className="cr-note">لا منتسب يطابق «{query}».</p>}
                    </section>
                )}</div>
                {record.courses.length ? record.courses.map(course => (
                    <CourseCard key={course.id} ctx={{
                        course, month, record, proposal, byId, staffToday, adding, setAdding, onAdd: add, onRemove: remove, onRestore: restore, onEdit: editCourse, onDelete: deleteCourse,
                        rows: rows?.[course.id], today, onRemoveRow: removeRow, onFill: fill, onAttend: attend,
                    }} />
                )) : (
                    <div className="dy-card cr-fail">
                        <p><b>لا دورات في {monthLabelAr(month)}</b></p>
                        <p>اخترها من الخطة السنوية، أو أضف دورة، أو الصق أسطرها من Excel، فيظهر المرشحون لكل دورة فوراً.</p>
                        <span className="cr-empty-acts">
                            <button type="button" className="tb-btn" onClick={openPlan}><span aria-hidden="true">📘 </span>من الخطة</button>
                            <button type="button" className="tb-btn" onClick={() => openForm(null, 'one', '[data-new-course]')}><span aria-hidden="true">➕ </span>دورة</button>
                            <button type="button" className="tb-btn" onClick={() => openForm(null, 'paste', '[data-new-course]')}>لصق من Excel</button>
                        </span>
                    </div>
                )}
            </CoursesGate>
            {letter && ready && <CourseLetterModal ctx={{ courses, month, people: letter, staffToday, org, BOC_LOGO_DATA_URI, currentUserName, close: closeLetter }} />}
            {plan && ready && <PlanModal ctx={{ month, data: courses.data, people, write, close: closePlan }} />}
            {form && ready && <CourseForm ctx={{ month, course: form.course, startTab: form.tab, save: saveForm, close: closeForm }} />}
        </div>
    );
};
