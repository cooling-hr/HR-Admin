import React from 'react';
import { getThreeName } from '../../core/arabic';
import { courseDateLabel, pendingAttendance, setAttendance } from '../../domain/courses';

const SHOWN = 3;

// «مرشح واحد ينتظر»، «مرشحان ينتظران»، «3 مرشحين ينتظرون»، «11 مرشحاً ينتظرون»
export const pendingTitle = (n) => {
    const rest = n % 100;
    const who = n === 1 ? 'مرشح واحد ينتظر' : n === 2 ? 'مرشحان ينتظران'
        : `${n} ${rest >= 3 && rest <= 10 ? 'مرشحين' : rest >= 11 ? 'مرشحاً' : 'مرشح'} ينتظرون`;
    return `${who} تأكيد المشاركة`;
};

// مجموعة لكل دورة، الأقدم أولاً وبلا تاريخ آخراً
const groupsOf = (pending) => {
    const groups = new Map();
    for (const p of pending) {
        const e = p.entry;
        const key = e.courseId ? `${e.month}|${e.courseId}` : `${e.name}|${e.from}|${e.to}`;
        if (!groups.has(key)) groups.set(key, { key, name: e.name, from: e.from, to: e.to, people: [] });
        groups.get(key).people.push(p);
    }
    return [...groups.values()].sort((a, b) => (a.to || '9999').localeCompare(b.to || '9999') || a.name.localeCompare(b.name));
};

const itemsOf = (people) => people.map(p => ({ empId: p.empId, entryId: p.entry.id }));

// تأكيد المشاركة لكل الشهور: ما انتهت أيامه ولم يُسجَّل
export const ConfirmAttendance = ({ ctx }) => {
    const { courses, staffToday, today, write } = ctx;
    const [all, setAll] = React.useState(false);
    const [last, setLast] = React.useState(null);
    const rootRef = React.useRef(null);
    const groups = groupsOf(pendingAttendance(courses.data, today, staffToday));
    if (!groups.length && !last) return null;

    const focus = (selector) => setTimeout(() => (rootRef.current?.querySelector(selector) || document.querySelector('[data-new-course]'))?.focus(), 60);
    const record = (people, status, text) => {
        const items = itemsOf(people);
        if (!write(d => setAttendance(d, items, status))) return;
        setLast({ items, text });
        focus('[data-last]');
    };
    const undo = () => {
        if (!write(d => setAttendance(d, last.items, 'nominated'))) return;
        setLast(null);
        focus('[data-all]');
    };

    return (
        <section ref={rootRef} className="dy-card cr-confirm" aria-label="تأكيد المشاركة" data-keep-focus="">
            {groups.length > 0 && <h2>تأكيد المشاركة</h2>}
            {(all ? groups : groups.slice(0, SHOWN)).map(g => (
                <div key={g.key} className="cr-line">
                    <b>{g.name}</b>
                    <span className="cr-note">{g.from || g.to ? <bdi>{courseDateLabel(g.from, g.to)}</bdi> : 'بلا تاريخ'}</span>
                    <button type="button" className="tb-btn" data-all="" aria-label={`شارك الكل في ${g.name}`}
                        onClick={() => record(g.people, 'attended', `سُجّلت مشاركة ${g.people.length} في «${g.name}»`)}>شارك الكل</button>
                    <span className="cr-break" />
                    {g.people.map(p => (
                        <span key={p.entry.id + p.empId} className="cr-item">
                            <span>{getThreeName(p.name)}</span>
                            <button type="button" className="cr-link" aria-label={`لم يشارك ${getThreeName(p.name)} في ${g.name}`}
                                onClick={() => record([p], 'absent', `سُجّل أن ${getThreeName(p.name)} لم يشارك في «${g.name}»`)}>لم يشارك</button>
                        </span>
                    ))}
                </div>
            ))}
            {groups.length > SHOWN && (
                <p className="cr-line"><button type="button" className="cr-link" aria-expanded={all} onClick={() => setAll(!all)}>{all ? 'أقل' : <>عرض الكل (<bdi>{groups.length}</bdi>)</>}</button></p>
            )}
            <div role="status">
                {last && (
                    <p className="cr-line">
                        <span>{last.text}</span>
                        <button type="button" className="cr-link" data-last="" onClick={undo}>تراجع</button>
                    </p>
                )}
            </div>
        </section>
    );
};
