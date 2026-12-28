import React from 'react';
import { getThreeName, matchesStaffSearch } from '../../core/arabic';
import { clashText, coursesOverlap, nominationReason, seatsOf, seatStatus } from '../../domain/courses';
import { MoreMenu } from '../../ui/MoreMenu';
import { placeLabel } from './pasteCourses';
import { outsideReason } from './PathScreen';

const SHOWN = 3;
const MAX_FOUND = 8;

// '10–21/1'، وبين شهرين «من 28/1 إلى 8/2»، ومع السنة إن خالفت سنة الشهر المعروض
const dayText = (from, to, month) => {
    if (!from || !to) return 'بلا تاريخ';
    const part = (d) => {
        const [y, m, day] = d.split('-').map(Number);
        return { day, rest: `${m}${String(y) === month.slice(0, 4) ? '' : '/' + y}` };
    };
    const a = part(from), b = part(to);
    if (from === to) return <bdi>{a.day}/{a.rest}</bdi>;
    return from.slice(0, 7) === to.slice(0, 7) ? <bdi>{a.day}–{b.day}/{b.rest}</bdi> : <>من <bdi>{a.day}/{a.rest}</bdi> إلى <bdi>{b.day}/{b.rest}</bdi></>;
};

// بطاقة دورة: الجالسون، ثم الانتظار، ثم المستبعدون للتعارض، ثم من رُفع، ثم الإضافة بالبحث. ترسم فقط
export const CourseCard = ({ ctx }) => {
    const { course, month, record, proposal, byId, staffToday, adding, setAdding, onAdd, onRemove, onRestore, onEdit, onDelete } = ctx;
    // rows قيود الشهر المعتمد، وبلا اعتماد غير معرَّفة
    const { rows, today, onRemoveRow, onFill, onAttend } = ctx;
    const [query, setQuery] = React.useState('');
    const [allWaiting, setAllWaiting] = React.useState(false);
    const [allConflicts, setAllConflicts] = React.useState(false);
    const addRef = React.useRef(null);
    const { seated, waiting, conflicts } = proposal[course.id];
    const open = adding === course.id;
    React.useEffect(() => { if (!open) setQuery(''); }, [open]);
    const removed = (record.picks[course.id]?.removed || []).map(id => byId.get(id)).filter(Boolean);

    const found = open && query.trim() ? staffToday.filter(s => matchesStaffSearch(s, query)) : [];
    const closeAdd = () => { setAdding(null); setTimeout(() => addRef.current?.focus(), 30); };

    const clashNote = (id) => {
        const others = seatsOf(record, proposal, id).filter(o => o.id !== course.id && coursesOverlap(o, course));
        return others.length > 0 && <span className="cr-warn"><span aria-hidden="true">⚠ </span>تتقاطع أيامها مع دورة «{others.map(o => o.name).join('»، «')}»</span>;
    };

    const seatRow = (n, i) => {
        const p = n.person;
        const id = String(p.emp.id);
        const name = getThreeName(p.emp.name);
        const status = n.manual ? seatStatus(record, proposal, p, course).text : n.reason;
        return (
            <li key={id} className="cr-seat">
                <span className="cr-n">{i + 1}</span>
                <span className="cr-who"><b>{name}</b><span>{p.emp.jobTitle}</span></span>
                <span className="cr-pct">{n.manual ? 'يدوي' : <bdi>{p.pct}%</bdi>}</span>
                <span className="cr-why">{status}{clashNote(id)}</span>
                <button type="button" className="tb-btn" data-up={id} aria-label={`رفع ${name}`} onClick={() => onRemove(course, p)}>رفع</button>
            </li>
        );
    };

    // المنقول قبل البدء مقعده محفوظ له حتى يحل غيره محله أو يُزال، فلا يُعدّ شاغراً مرتين
    const taken = rows ? rows.filter(r => !r.vacated).length : seated.length;
    const free = rows && course.from >= today ? Math.min(course.seats - rows.length, waiting.length) : 0;
    const vacancies = free > 0 ? waiting.slice(0, free) : [];

    // صف معتمد: من القيد لا من الاقتراح، وقد يكون صاحبه نُقل أو صار بلا مسار ترقية
    const approvedRow = (row, i) => {
        const id = row.empId;
        const name = getThreeName(row.name);
        const person = byId.get(id);
        const { entry, emp } = row;
        const warnings = [];
        if (emp && entry.status === 'nominated') {
            const clash = clashText(emp, course);
            if (clash) warnings.push(`تتعارض الدورة مع ${clash}`);
            if (!person) warnings.push('صار عنوانه بلا مسار ترقية');
            else if (person.grade !== entry.grade) warnings.push('تغيّرت درجته بعد الاعتماد');
        }
        return (
            <li key={id} className="cr-seat">
                <span className="cr-n">{i + 1}</span>
                <span className="cr-who"><b>{name}</b><span>{entry.title}</span></span>
                <span className="cr-pct">{person && person.pct != null ? <bdi>{person.pct}%</bdi> : '—'}</span>
                <span className="cr-why">
                    {entry.status === 'attended' ? <span className="cr-slot done"><span aria-hidden="true">✔ </span>شارك</span>
                        : entry.status === 'absent' ? <span className="cr-slot nominated">لم يشارك</span> : emp ? 'مرشح معتمد' : null}
                    {!emp && <span>{row.vacated ? 'نُقل، مقعده شاغر' : 'نُقل'}</span>}
                    {warnings.map(w => <span key={w} className="cr-warn"><span aria-hidden="true">⚠ </span>{w}</span>)}
                    {emp && clashNote(id)}
                </span>
                {row.vacated ? (
                    <span className="cr-acts">
                        {waiting[0] && <button type="button" className="tb-btn" aria-label={`أحلّ ${getThreeName(waiting[0].person.emp.name)} محله (${name})`} onClick={() => onFill(course, [waiting[0].person], id)}>أحلّ {getThreeName(waiting[0].person.emp.name)} محله</button>}
                        <button type="button" className="tb-btn" data-up={id} aria-label={`أزل ${name}`} onClick={() => onRemoveRow(course, id)}>أزله</button>
                    </span>
                ) : entry.status === 'nominated' ? (
                    <button type="button" className="tb-btn" data-up={id} aria-label={`رفع ${name}`} onClick={() => onRemoveRow(course, id)}>رفع</button>
                ) : (
                    <button type="button" className="tb-btn" data-up={id} aria-label={`تراجع عن تسجيل ${name}`} onClick={() => onAttend(course, row, 'nominated')}>تراجع</button>
                )}
            </li>
        );
    };

    const result = (emp) => {
        const person = byId.get(String(emp.id));
        const name = getThreeName(emp.name);
        let why, button = false;
        if (!person) why = outsideReason(emp).startsWith('عقد') ? 'عقد أو حرفي' : 'بلا عنوان وظيفي';
        else {
            const seats = seatsOf(record, proposal, String(emp.id));
            const crossing = seats.filter(o => o.id !== course.id && coursesOverlap(o, course));
            const clash = crossing.find(o => proposal[o.id].seated.some(n => n.manual && n.person === person));
            if (seats.some(o => o.id === course.id)) why = 'في هذه الدورة';
            else if (clash) why = `في دورة «${clash.name}» وأيامها متقاطعة`;
            else {
                const status = seatStatus(record, proposal, person, course);
                // من له مقعد في دورة أخرى: دورته، ومعها سببه من حيث الأهلية
                const reason = nominationReason(person, course, false);
                const seat = crossing.length ? `مقترح في دورة «${crossing[0].name}» المتقاطعة، والإضافة تنقله منها` : seats.length ? `له هذا الشهر: «${seats.map(o => o.name).join('»، «')}»` : '';
                why = seat && status.state === 'other' ? [seat, reason.ok ? '' : reason.text].filter(Boolean).join('، ') : status.text;
                button = true;
            }
        }
        return (
            <li key={emp.id}>
                <b>{name}</b>
                <span>{emp.jobTitle}</span>
                <span className="cr-why">{why}</span>
                {button && <button type="button" className="tb-btn" aria-label={`أضف ${name}`} onClick={() => onAdd(course, person, true)}>أضف</button>}
            </li>
        );
    };

    const more = (all, setAll, total) => total > SHOWN && (
        <button type="button" className="cr-link" aria-expanded={all} onClick={() => setAll(!all)}>{all ? 'أقل' : <>عرض الكل (<bdi>{total}</bdi>)</>}</button>
    );

    return (
        <section id={'crc-' + course.id} className="dy-card cr-card" aria-label={course.name} data-keep-focus="">
            <header>
                <h2 tabIndex={-1}>{course.name}</h2>
                <span className="cr-days">{dayText(course.from, course.to, month)}</span>
                <span>{placeLabel(course)}</span>
                <span className="cr-note">{course.cat}</span>
                {course.grades && <span className="cr-note">الدرجات {course.grades.replace('-', ' إلى ')}</span>}
                <span className="dy-sp" />
                <span className="cr-seats">
                    {course.seats <= 10 && <span aria-hidden="true" className="cr-dots">{'●'.repeat(Math.min(taken, course.seats)) + '○'.repeat(Math.max(0, course.seats - taken))}</span>}
                    المقاعد <bdi>{taken}</bdi> من <bdi>{course.seats}</bdi>
                </span>
                <span className="tb-more">
                    <MoreMenu ariaLabel={`إجراءات دورة ${course.name}`} items={[
                        { key: 'edit', label: 'تعديل الدورة', onClick: () => onEdit(course) },
                        { key: 'del', label: 'حذف الدورة', danger: true, onClick: () => onDelete(course) },
                    ]} />
                </span>
            </header>
            {(rows || seated).length ? <ol className="cr-seated">{rows ? rows.map(approvedRow) : seated.map(seatRow)}</ol> : <p className="cr-line cr-note">لا مرشح لهذه الدورة.</p>}
            {vacancies.length > 0 && (
                <div className="cr-line cr-vacant">
                    <b>{vacancies.length === 1 ? 'مقعد شاغر:' : <>مقاعد شاغرة (<bdi>{vacancies.length}</bdi>):</>}</b>
                    {vacancies.map(n => <span key={n.person.emp.id} className="cr-wait">{getThreeName(n.person.emp.name)} <bdi>{n.person.pct}%</bdi></span>)}
                    <button type="button" className="tb-btn" onClick={() => onFill(course, vacancies.map(n => n.person))}>{vacancies.length === 1 ? 'أضفه من الانتظار' : 'أضفهم من الانتظار'}</button>
                </div>
            )}
            {waiting.length > 0 && (
                <div className="cr-line">
                    <b>الانتظار (<bdi>{waiting.length}</bdi>)</b>
                    {(allWaiting ? waiting : waiting.slice(0, SHOWN)).map(n => (
                        <span key={n.person.emp.id} className="cr-wait">{getThreeName(n.person.emp.name)} <bdi>{n.person.pct}%</bdi></span>
                    ))}
                    {more(allWaiting, setAllWaiting, waiting.length)}
                </div>
            )}
            {conflicts.length > 0 && (
                <div className="cr-line cr-conf">
                    <b><span aria-hidden="true">⚠ </span>مستبعد للتعارض (<bdi>{conflicts.length}</bdi>)</b>
                    {(allConflicts ? conflicts : conflicts.slice(0, SHOWN)).map(n => (
                        <span key={n.person.emp.id} className="cr-item">
                            <span>{getThreeName(n.person.emp.name)}</span>
                            <span className="cr-note">{n.reason}</span>
                            <button type="button" className="cr-link" aria-label={`رشّح ${getThreeName(n.person.emp.name)} رغم ذلك`} onClick={() => onAdd(course, n.person, false)}>رشّحه رغم ذلك</button>
                        </span>
                    ))}
                    {more(allConflicts, setAllConflicts, conflicts.length)}
                </div>
            )}
            {removed.length > 0 && (
                <div className="cr-line">
                    <b>رفعتَ:</b>
                    {removed.map(p => (
                        <span key={p.emp.id} className="cr-item">
                            <span>{getThreeName(p.emp.name)}</span>
                            <button type="button" className="cr-link" data-undo={p.emp.id} aria-label={`تراجع عن رفع ${getThreeName(p.emp.name)}`} onClick={() => onRestore(course, p)}>تراجع</button>
                        </span>
                    ))}
                </div>
            )}
            <div className="cr-add">
                <button ref={addRef} type="button" className="tb-btn" data-add="" aria-expanded={open} onClick={() => setAdding(open ? null : course.id)}>
                    <span aria-hidden="true">➕ </span>أضف اسماً
                </button>
                {open && (
                    <>
                        <input type="text" className="cr-in cr-name" autoFocus placeholder="اسم أو رقم وظيفي" aria-label={`ابحث لإضافته إلى ${course.name}`} value={query}
                            onChange={(e) => setQuery(e.target.value)}
                            onKeyDown={(e) => { if (e.key === 'Escape') { e.preventDefault(); closeAdd(); } }} />
                        {query.trim() && (
                            <ul className="cr-found" aria-label="نتائج الإضافة">
                                {found.slice(0, MAX_FOUND).map(result)}
                                {!found.length && <li className="cr-note">لا منتسب بهذا النص.</li>}
                                {found.length > MAX_FOUND && <li className="cr-note">و <bdi>{found.length - MAX_FOUND}</bdi> غيرهم، أكمل الاسم أو الرقم</li>}
                            </ul>
                        )}
                    </>
                )}
            </div>
        </section>
    );
};
