import React from 'react';
import { getThreeName, matchesStaffSearch, normalizeJobNumber } from '../../core/arabic';
import { localDateStr } from '../../core/dates';
import {
    addPick, coursePeople, coursesOverlap, monthRecord, nominationReason, proposeMonth, removeCourse, removePick, restorePick,
    saveCourses, seatsOf, seatStatus, updateMonth,
} from '../../domain/courses';
import { monthLabelAr } from '../../ui/MonthPicker';
import { MonthStepper } from '../../ui/MonthStepper';
import { StickyBar } from '../../ui/StickyBar';
import { useEscapeSteps } from '../../ui/useEscapeSteps';
import { CourseCard } from './CourseCard';
import { CourseForm } from './CourseForm';
import { CoursesGate, SaveState } from './CoursesGate';
import { outsideReason } from './PathScreen';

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
    const { courses, staffToday, month, setMonth, search, openEmployeeIn, deniedNote } = ctx;
    const [form, setForm] = React.useState(null);
    const [adding, setAdding] = React.useState(null);
    const openerRef = React.useRef(null);
    const today = localDateStr();
    const record = monthRecord(courses.data, month);
    const people = React.useMemo(() => coursePeople(staffToday, courses.data, today), [staffToday, courses.data, today]);
    const proposal = React.useMemo(() => proposeMonth(record, people), [record, people]);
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
        if (!ok) alert('لم يُحفظ شيء: بيانات الدورات لم تكتمل قراءتها بعد.');
        return ok;
    };

    const openForm = (course, tab, fallback) => {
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
    const saveForm = (list) => {
        if (!write(d => saveCourses(d, month, list))) return false;
        closeForm();
        return true;
    };
    const editCourse = (course) => openForm(course, 'one', `#crc-${course.id} [aria-haspopup]`);
    const deleteCourse = (course) => {
        if (!confirm(`حذف دورة «${course.name}» من ${monthLabelAr(month)}؟\nيُحذف معها ما أضفته ورفعته فيها.`)) return;
        if (write(d => removeCourse(d, month, course.id))) focusLater('[data-new-course]');
    };

    const two = (name, list) => `${name} سيأخذ دورتين هذا الشهر: «${list.map(c => c.name).join('» و«')}».`;
    const otherSeats = (course, person) => seatsOf(record, proposal, String(person.emp.id)).filter(o => o.id !== course.id);
    const manualIn = (course, person) => proposal[course.id].seated.some(n => n.manual && n.person.emp.id === person.emp.id);
    // يثبّته في الدورة. مقعده اليدوي المتقاطع يمنع، والمقترح المتقاطع ينتقل منه،
    // وما لا يتقاطع يُثبَّت معها، وإلا سقط منه لأن اليدوي يسبق الاقتراح
    const pin = (course, person, question) => {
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
        if (!write(d => addPick(d, month, [course.id, ...kept.map(o => o.id)], person.emp))) return;
        setAdding(null);
        focusLater(`#crc-${course.id} [data-up="${person.emp.id}"]`, `#crc-${course.id} h2`);
    };
    // الدورة الأخرى يقولها pin، والرفع السابق تلغيه الإضافة، فلا يُسأل إلا عن الأهلية والحد الأدنى
    const add = (course, person, askReason) => {
        const reason = nominationReason(person, course, false);
        const low = record.minPct > 0 && person.pct != null && person.pct < record.minPct;
        const why = !reason.ok ? reason.text : low ? `نسبته ${person.pct}% دون الحد الأدنى ${record.minPct}%` : '';
        pin(course, person, askReason && why ? `${getThreeName(person.emp.name)}: ${why}.` : '');
    };
    const remove = (course, person) => {
        if (!write(d => removePick(d, month, course.id, person.emp))) return;
        focusLater(`#crc-${course.id} [data-undo="${person.emp.id}"]`, `#crc-${course.id} h2`);
    };
    const restore = (course, person) => {
        // له مقعد يدوي في غيرها: التراجع إضافة ثانية. والمقعد المقترح يعود به الاقتراح من نفسه
        if (otherSeats(course, person).some(o => manualIn(o, person))) { pin(course, person, ''); return; }
        if (!write(d => restorePick(d, month, course.id, person.emp))) return;
        focusLater(`#crc-${course.id} [data-up="${person.emp.id}"]`, `#crc-${course.id} h2`);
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
                    {person && <button type="button" className="cr-link" aria-label={`مسار ${name}`} onClick={() => openEmployeeIn('courses', emp)}>مساره</button>}
                </p>
                {!person ? <p>لا يُرشَّح: {outsideReason(emp)}</p>
                    : !record.courses.length ? <p className="cr-note">لا دورات في {monthLabelAr(month)}.</p>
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
                            <button type="button" className="tb-btn" data-new-course="" data-keep-focus="" onClick={() => openForm(null, 'one')}><span aria-hidden="true">➕ </span>دورة</button>
                            <label className="cr-min">
                                <span>الحد الأدنى للنسبة</span>
                                <select className="cr-in" value={record.minPct}
                                    onChange={(e) => { const minPct = Number(e.target.value); write(d => updateMonth(d, month, m => ({ ...m, minPct }))); }}>
                                    {[...new Set([...MIN_PCTS, record.minPct])].sort((a, b) => a - b).map(v => <option key={v} value={v}>{v ? `${v}%` : 'بلا حد'}</option>)}
                                </select>
                            </label>
                        </>
                    )}
                    <span className="tb-sp" />
                    <SaveState courses={courses} />
                </div>
            </StickyBar>
            <CoursesGate ctx={{ courses, deniedNote }}>
                {/* الحاوية باقية قبل الجواب كي يعلنه قارئ الشاشة عند ظهوره */}
                <div className="cr-live" role="status">{query && (
                    <section className="dy-card cr-asked" aria-label="لماذا" data-search-hit="">
                        {matched.slice(0, MAX_WHY).map(whyOf)}
                        {matched.length > MAX_WHY && <p className="cr-note">و <bdi>{matched.length - MAX_WHY}</bdi> غيرهم، أكمل الاسم أو الرقم</p>}
                        {!matched.length && <p className="cr-note">لا منتسب يطابق «{query}».</p>}
                    </section>
                )}</div>
                {record.courses.length ? record.courses.map(course => (
                    <CourseCard key={course.id} ctx={{ course, month, record, proposal, byId, staffToday, adding, setAdding, onAdd: add, onRemove: remove, onRestore: restore, onEdit: editCourse, onDelete: deleteCourse }} />
                )) : (
                    <div className="dy-card cr-fail">
                        <p><b>لا دورات في {monthLabelAr(month)}</b></p>
                        <p>أضف دورة أو الصق أسطرها من Excel، فيظهر المرشحون لكل دورة فوراً.</p>
                        <span className="cr-empty-acts">
                            <button type="button" className="tb-btn" onClick={() => openForm(null, 'one', '[data-new-course]')}><span aria-hidden="true">➕ </span>دورة</button>
                            <button type="button" className="tb-btn" onClick={() => openForm(null, 'paste', '[data-new-course]')}>لصق من Excel</button>
                        </span>
                    </div>
                )}
            </CoursesGate>
            {form && ready && <CourseForm ctx={{ month, course: form.course, startTab: form.tab, save: saveForm, close: closeForm }} />}
        </div>
    );
};
