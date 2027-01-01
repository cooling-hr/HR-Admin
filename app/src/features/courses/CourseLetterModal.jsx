import React from 'react';
import ReactDOM from 'react-dom';
import { fixPhoneNumber } from '../../core/arabic';
import { getArabicMonthLabel, localDateStr } from '../../core/dates';
import { safeStorage } from '../../core/safeStorage';
import { approvedNominees, approveMonth, courseDateLabel, monthRecord, proposeMonth } from '../../domain/courses';
import { Button } from '../../ui/Button';
import { buildWordDoc, COLUMN_SHARE, downloadWord } from './letterWord';

const PREPARER_KEY = 'coursesPreparer';

const phoneOf = (emp) => fixPhoneNumber(emp?.mobile).replace(/\s/g, '');

// أسطر الكتاب: قبل الاعتماد من الاقتراح، وبعده من القيود. الشكل واحد كي تتطابق الأسطر
const letterRows = (record, data, month, people, staff, today) => {
    if (record.approvedAt) {
        const rows = approvedNominees(data, month, staff, today);
        return record.courses.flatMap(course => rows[course.id].filter(r => !r.vacated).map(r => ({
            key: `${r.empId}|${course.id}`, course, emp: r.emp, name: r.name, jobNumber: r.jobNumber,
            title: r.entry.title, courseName: r.entry.name, from: r.entry.from, to: r.entry.to, change: r.entry.gradeDate,
        })));
    }
    const proposal = proposeMonth(record, people);
    return record.courses.flatMap(course => proposal[course.id].seated.map(({ person }) => ({
        key: `${person.emp.id}|${course.id}`, course, emp: person.emp, name: person.emp.name, jobNumber: person.emp.jobNumber,
        title: person.emp.jobTitle, courseName: course.name, from: course.from, to: course.to, change: person.gradeDate,
    })));
};

// خلية تُعدَّل قبل الطباعة ولا تغيّر السجل. تعديلها في edits فيبقى عند تبديل الأعمدة أو الدورة
const Cell = ({ id, value, edits, nowrap }) => {
    const ref = React.useRef(null);
    React.useLayoutEffect(() => { ref.current.textContent = edits.has(id) ? edits.get(id) : value; }, [id, value, edits]);
    return (
        <td ref={ref} className={nowrap ? 'border border-black cr-edit cr-nowrap' : 'border border-black cr-edit'} contentEditable="plaintext-only" suppressContentEditableWarning
            onInput={(e) => edits.set(id, e.currentTarget.innerText.replace(/\n+$/, ''))} />
    );
};

// الكتاب الرسمي. على body كي تُطبع ورقته وحدها
export const CourseLetterModal = ({ ctx }) => {
    const { courses, month, people, staffToday, org, BOC_LOGO_DATA_URI, currentUserName, close } = ctx;
    const [email, setEmail] = React.useState(false);
    const [only, setOnly] = React.useState('');
    // اسم الحساب قد يتبعه دوره بين قوسين، ولا يُطبع في كتاب رسمي
    // لكل حساب اسمه. المفتاح القديم بلا حساب كان للمدير
    const preparerKey = courses.uid ? `${PREPARER_KEY}_${courses.uid}` : PREPARER_KEY;
    const [preparer, setPreparer] = React.useState(() => safeStorage.getItem(preparerKey) ?? (courses.isAdmin ? safeStorage.getItem(PREPARER_KEY) : null)
        ?? String(currentUserName || '').replace(/\s*\([^)]*\)\s*$/, ''));
    const [edits] = React.useState(() => new Map());
    const paperRef = React.useRef(null);
    const boxRef = React.useRef(null);
    const busy = React.useRef(false);
    const [waiting, setWaiting] = React.useState(false);
    const today = localDateStr();
    const record = monthRecord(courses.data, month);
    const approved = !!record.approvedAt;
    const all = letterRows(record, courses.data, month, people, staffToday, today);
    const withRows = record.courses.filter(c => all.some(r => r.course.id === c.id));
    const chosen = withRows.some(c => c.id === only) ? only : '';
    const rows = chosen ? all.filter(r => r.course.id === chosen) : all;
    const vacated = approved
        ? Object.values(approvedNominees(courses.data, month, staffToday, today)).flat().filter(r => r.vacated && (!chosen || r.entry.courseId === chosen))
        : [];
    const online = rows.some(r => r.course.online);

    const columns = [
        { key: 'name', head: 'الاسم', value: r => r.name },
        { key: 'job', head: 'الرقم الوظيفي', value: r => r.jobNumber, nowrap: true },
        { key: 'title', head: 'العنوان الوظيفي', value: r => r.title },
        { key: 'course', head: 'اسم الدورة', value: r => r.courseName },
        { key: 'date', head: 'تاريخ الدورة', value: r => courseDateLabel(r.from, r.to) },
        { key: 'place', head: 'المكان', value: r => r.course.place },
        online && { key: 'phone', head: 'رقم الهاتف', value: r => r.course.online ? phoneOf(r.emp) || '—' : '', blank: true, nowrap: true },
        email && { key: 'email', head: 'البريد الإلكتروني', value: r => String(r.emp?.email || '') },
        { key: 'change', head: 'آخر تغيير', value: r => r.change, nowrap: true },
    ].filter(Boolean);
    const headers = ['ت', ...columns.map(c => c.head)];
    const share = COLUMN_SHARE(headers);
    const label = getArabicMonthLabel(month);
    const subject = `م/ دورات شهر ${label}`;
    const intro = `ندرج لكم في الجدول أدناه أسماء مرشحي ${org.section} للدورات شهر ${label}.`;
    const [y, m, d] = today.split('-').map(Number);
    const signed = preparer.trim() ? `${preparer.trim()} ${d}/${m}/${y}` : '';

    const closeRef = React.useRef(close);
    closeRef.current = close;
    React.useEffect(() => {
        const onKey = (e) => { if (e.key === 'Escape' && !e.defaultPrevented) { e.preventDefault(); closeRef.current(); } };
        window.addEventListener('keydown', onKey);
        document.body.classList.add('printing-courses');
        // الخلفية خاملة ما دامت النافذة مفتوحة: لا يصلها Tab ولا يتبدل الشهر تحت الكتاب
        const root = document.getElementById('root');
        root.inert = true;
        boxRef.current.focus();
        return () => {
            root.inert = false;
            window.removeEventListener('keydown', onKey);
            document.body.classList.remove('printing-courses');
        };
    }, []);

    const print = () => window.print();
    // من الورقة المعروضة حرفياً، فيدخل Word ما عُدّل بيده
    const word = () => {
        const body = [...paperRef.current.querySelectorAll('tbody tr')].map(tr => [...tr.cells].map(td => td.innerText.replace(/\n+$/, '')));
        downloadWord(`ترشيح_الدورات_${month}.doc`, buildWordDoc({ org, logo: BOC_LOGO_DATA_URI, subject, intro, headers, rows: body, preparer: signed }));
    };
    // لا يخرج كتاب قبل وصول الحفظ
    const issue = async (then) => {
        busy.current = true;
        setWaiting(true);
        const saved = await courses.saveNow();
        setWaiting(false);
        if (!saved) {
            busy.current = false;
            if (paperRef.current) alert('لم يصل الحفظ، فلا يخرج الكتاب. تحقق من الاتصال ومن شريط التنبيه، ثم أعد المحاولة.');
            return;
        }
        // بعد رسم الأزرار الجديدة؛ نص الورقة نفسه في الحالتين
        // أُغلقت النافذة قبلها: لا طباعة، وإلا طُبعت شاشة النظام
        setTimeout(() => { busy.current = false; if (paperRef.current) then(); }, 60);
    };
    const output = (then) => { if (!busy.current) issue(then); };
    // يُعتمد ما في الورقة: الاقتراح من لقطة المنتسبين لحظة فتحها
    const approve = (then) => {
        if (busy.current) return;
        if (courses.whyNot()) { alert(courses.whyNot()); return; }
        if (courses.saveState === 'conflict') { alert('لم تُعتمد القائمة: تغيّرت بيانات الدورات من جهاز آخر. أغلق النافذة واختر من شريط التعارض.'); return; }
        if (!courses.update(data => approveMonth(data, month, people, localDateStr()))) {
            alert('لم تُعتمد القائمة: بيانات الدورات لم تكتمل قراءتها بعد.');
            return;
        }
        issue(then);
    };

    return ReactDOM.createPortal(
        <div className="preview-overlay cr-letter" dir="rtl">
            <div ref={boxRef} role="dialog" aria-modal="true" aria-label={`الكتاب الرسمي، ${label}`} tabIndex={-1} className="preview-container cr-letter-box">
                <div className="preview-header cr-letter-head no-print">
                    <div>
                        <h2 className="text-base font-black">الكتاب الرسمي، {label}</h2>
                        <p className="text-xs mt-1 text-[color:var(--ink-2)]">{approved ? 'القائمة معتمدة. ' : ''}عدّل أي خلية قبل الطباعة، ولا يتغير السجل.</p>
                        {vacated.length > 0 && <p className="cr-warn" role="status">ليس في الكتاب (نُقل ومقعده شاغر): {vacated.map(r => r.name).join('، ')}</p>}
                    </div>
                    <div className="cr-letter-tools">
                        <label><span>مُعِدّ الورقة</span>
                            <input type="text" className="cr-in" value={preparer} onChange={(e) => { setPreparer(e.target.value); safeStorage.setItem(preparerKey, e.target.value); }} />
                        </label>
                        <label className="cr-check"><input type="checkbox" checked={email} onChange={(e) => setEmail(e.target.checked)} />البريد الإلكتروني</label>
                        {approved && withRows.length > 1 && (
                            <label><span>الدورات</span>
                                <select className="cr-in" value={chosen} onChange={(e) => setOnly(e.target.value)}>
                                    <option value="">الكل</option>
                                    {withRows.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                                </select>
                            </label>
                        )}
                    </div>
                    <div className="cr-letter-acts">
                        {approved ? (
                            <>
                                <Button variant="primary" onClick={() => output(print)} disabled={waiting || !rows.length}>طباعة</Button>
                                <Button variant="secondary" onClick={() => output(word)} disabled={waiting || !rows.length}>Word</Button>
                            </>
                        ) : (
                            <>
                                <Button variant="primary" onClick={() => approve(print)} disabled={waiting || !rows.length}>اعتماد وطباعة</Button>
                                <Button variant="secondary" onClick={() => approve(word)} disabled={waiting || !rows.length}>اعتماد وتنزيل Word</Button>
                            </>
                        )}
                        <span role="status" className="text-xs font-bold text-[color:var(--ink-2)]">{waiting ? 'يُحفظ قبل إخراج الكتاب…' : ''}</span>
                        <Button variant="ghost" onClick={close}>✕ إغلاق</Button>
                    </div>
                </div>

                <div ref={paperRef} className="preview-body paper-sheet bg-white text-black" dir="rtl">
                    <div className="cr-doc">
                        <div className="cr-doc-head border-b border-black">
                            <div className="cr-doc-org">
                                <img src={BOC_LOGO_DATA_URI} alt="B.O.C" />
                                <div>
                                    <div>جمهورية العراق &nbsp; <bdi>Republic of Iraq</bdi></div>
                                    <div>{org.ministry} &nbsp; <bdi>Ministry Of Oil</bdi></div>
                                    <div>{org.companyLegal}</div>
                                    <div><bdi>Basra Oil Company (state co)</bdi></div>
                                    <div>{org.section}</div>
                                </div>
                            </div>
                            <div className="cr-doc-ref">
                                <div>رمز التشكيل: <bdi>BOC-ED-07-01</bdi></div>
                                <div>العدد: ........................</div>
                                <div>التاريخ: ........................</div>
                            </div>
                        </div>
                        <p className="cr-doc-to">إلى/ {org.department}</p>
                        <p className="cr-doc-subject">{subject}</p>
                        <p className="cr-doc-intro">{intro}</p>
                        <table className="cr-doc-table border-collapse border border-black">
                            <thead>
                                <tr className="bg-slate-200">
                                    {headers.map((h, i) => <th key={h} className="border border-black" style={{ width: share[i] + '%' }}>{h}</th>)}
                                </tr>
                            </thead>
                            <tbody>
                                {rows.map((r, i) => (
                                    <tr key={r.key}>
                                        <td className="border border-black">{i + 1}</td>
                                        {columns.map(c => {
                                            const value = String(c.value(r) || '');
                                            return <Cell key={c.key} id={`${r.key}|${c.key}`} value={value || (c.blank ? '' : '—')} nowrap={c.nowrap} edits={edits} />;
                                        })}
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                        <div className="cr-doc-closing">
                            <p className="cr-doc-thanks">مع التقدير</p>
                            <p className="cr-doc-sign">مسؤول {org.terms.the}</p>
                            <p className="cr-doc-copy">نسخة منه إلى:</p>
                            <p>الإضبارة الداخلية للحفظ</p>
                            {signed && <p>{signed}</p>}
                        </div>
                    </div>
                </div>
            </div>
        </div>,
        document.body
    );
};
