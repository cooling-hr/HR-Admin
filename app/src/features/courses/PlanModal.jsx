import React from 'react';
import ReactDOM from 'react-dom';
import { getThreeName } from '../../core/arabic';
import { courseDateLabel, planRows, saveCourses, setPlan, uniqueCourses } from '../../domain/courses';
import { Button } from '../../ui/Button';
import { ModalHeader } from '../../ui/ModalHeader';
import { monthLabelAr } from '../../ui/MonthPicker';
import { newCourseId, placeLabel } from './pasteCourses';
import { readPlanFile } from './planFile';

const NAMES_SHOWN = 3;
const monthsOf = (courses) => [...new Set(courses.map(c => c.from.slice(0, 7)))].sort();

// دورات الشهر من الخطة السنوية، ومنها تُستورد الخطة. على body كي لا تحبسها حركة التبويب
export const PlanModal = ({ ctx }) => {
    const { month, data, people, write, close } = ctx;
    const [picked, setPicked] = React.useState(() => new Set());
    const [file, setFile] = React.useState(null);
    const [busy, setBusy] = React.useState(false);
    const [error, setError] = React.useState('');
    const [all, setAll] = React.useState(false);
    const input = React.useRef(null);
    const done = React.useRef(false);

    const closeRef = React.useRef(close);
    closeRef.current = close;
    React.useEffect(() => {
        const onKey = (e) => { if (e.key === 'Escape' && !e.defaultPrevented) { e.preventDefault(); closeRef.current(); } };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, []);

    const rows = React.useMemo(() => planRows(data, month, people), [data, month, people]);
    const needed = rows.filter(r => r.added || r.inside.length || r.outside.length);
    const idle = rows.filter(r => !needed.includes(r));
    // المؤشَّرة تبقى ظاهرة ولو طُويت القائمة، وإلا أضاف «أضف» ما لا يُرى
    const shown = all ? [...needed, ...idle] : [...needed, ...idle.filter(r => picked.has(r.course.id))];
    const chosen = rows.filter(r => !r.added && picked.has(r.course.id));
    const undated = people.filter(p => !p.manualKind && p.grade !== 1 && !p.gradeDate).length;

    const read = async (e) => {
        const chosenFile = e.target.files?.[0];
        e.target.value = '';
        if (!chosenFile) return;
        setBusy(true);
        setError('');
        try {
            const result = await readPlanFile(chosenFile);
            if (result) {
                const unique = uniqueCourses(result.rows);
                setFile({ ...result, rows: unique, repeated: result.rows.length - unique.length, name: chosenFile.name });
            }
        } catch (x) {
            setError('تعذّرت قراءة الملف. اختر ملف Excel.');
        }
        setBusy(false);
    };
    const importPlan = () => {
        if (!write(d => setPlan(d, file.rows))) return;
        setFile(null);
        setPicked(new Set());
    };
    // بترتيب العرض: الأكثر حاجة أولاً، فيأخذ أولَ المقاعد. نقرة ثانية قبل الإغلاق لا تضيف ثانية
    const add = () => {
        if (done.current) return;
        done.current = write(d => saveCourses(d, month, chosen.map(r => ({ ...r.course, id: newCourseId() }))));
        if (done.current) close();
    };
    const toggle = (id) => setPicked(prev => {
        const next = new Set(prev);
        if (next.has(id)) next.delete(id); else next.add(id);
        return next;
    });

    const names = (list) => {
        const first = list.slice(0, NAMES_SHOWN).map(p => getThreeName(p.emp.name)).join('، ');
        return list.length > NAMES_SHOWN ? `${first} وغيرهم` : first;
    };
    const row = ({ course, added, inside, outside }) => (
        <li key={course.id}>
            <label className={added ? 'added' : undefined}>
                <input type="checkbox" checked={added || picked.has(course.id)} disabled={added} onChange={() => toggle(course.id)} />
                <span className="cr-plan-what">
                    <b>{course.name}</b>
                    <span><bdi>{courseDateLabel(course.from, course.to)}</bdi> · {course.cat} · {placeLabel(course)}{course.grades && ` · الدرجات ${course.grades.replace('-', ' إلى ')}`}{course.seats > 1 && ` · المقاعد ${course.seats}`}</span>
                    {added ? <span className="cr-plan-need done"><span aria-hidden="true">✔ </span>مضافة إلى الشهر</span> : (
                        <>
                            <span className="cr-plan-need">المستحقون <bdi>{inside.length}</bdi>{inside.length > 0 && `: ${names(inside)}`}</span>
                            {outside.length > 0 && <span>ومن خارج الدرجات <bdi>{outside.length}</bdi>: {names(outside)}</span>}
                        </>
                    )}
                </span>
            </label>
        </li>
    );

    const pick = <Button variant={data.plan.length ? 'secondary' : 'primary'} onClick={() => input.current?.click()} disabled={busy}>{busy ? 'يُقرأ الملف…' : data.plan.length ? 'استبدال الخطة' : 'اختر ملف الخطة'}</Button>;
    const title = file ? 'استيراد الخطة السنوية' : `من الخطة: ${monthLabelAr(month)}`;

    return ReactDOM.createPortal(
        <div className="fixed inset-0 bg-slate-950/75 flex items-center justify-center z-[120] p-3 no-print" dir="rtl">
            <div role="dialog" aria-modal="true" aria-label={title} className="bg-[var(--surface)] rounded-xl max-w-2xl w-full shadow-xl border border-[color:var(--border)] max-h-[92vh] flex flex-col overflow-hidden">
                <ModalHeader icon="📘" title={title} onClose={close} />
                <input ref={input} type="file" accept=".xlsx,.xls" hidden onChange={read} />
                <div className="cr-form cr-plan p-4 overflow-y-auto flex-1 min-h-0">
                    {error && <p className="cr-errors" role="alert">{error}</p>}
                    {file ? (
                        <>
                            <p role="status">في «<bdi>{file.name}</bdi>»: <b><bdi>{file.rows.length}</bdi></b> دورة{file.rows.length > 0 && <>، في {monthsOf(file.rows).map(monthLabelAr).join('، ')}</>}.</p>
                            {file.repeated > 0 && <p className="cr-note">أسطر مكررة تُستورد مرة واحدة: <bdi>{file.repeated}</bdi>.</p>}
                            {data.plan.length > 0 && <p className="cr-warn">تحل محل الخطة المحفوظة (<bdi>{data.plan.length}</bdi> دورة). دورات الأشهر المضافة لا تتغير.</p>}
                            {file.errors.length > 0 && <p className="cr-errors">لن تُستورد (<bdi>{file.errors.length}</bdi>):</p>}
                            {file.errors.length > 0 && (
                                <ul className="cr-errors" role="alert" aria-label="أسطر لن تُستورد">
                                    {file.errors.map(x => <li key={x.key}>{x.text}</li>)}
                                </ul>
                            )}
                        </>
                    ) : !data.plan.length ? (
                        <>
                            <p><b>لم تُستورد الخطة السنوية بعد.</b></p>
                            <p className="cr-note">ملف Excel في صف رؤوسه: اسم الدورة، من، إلى، المكان، المقاعد، الدرجات المستهدفة، تخصص الدورة. ما بعد «إلى» اختياري، ورقة واحدة أو ورقة لكل شهر. يُستورد مرة واحدة.</p>
                        </>
                    ) : !rows.length ? (
                        <p className="cr-note">لا دورات تبدأ في {monthLabelAr(month)}. في الخطة: {monthsOf(data.plan).map(monthLabelAr).join('، ')}.</p>
                    ) : (
                        <>
                            {undated > 0 && <p className="cr-warn">بلا تاريخ آخر تغيير: <bdi>{undated}</bdi>، ولا يُحسبون مستحقين. أدخل تواريخهم من «مسار الترقية».</p>}
                            {!needed.length && <p className="cr-note">لا دورة في هذا الشهر لها مستحق.</p>}
                            <ul className="cr-plan-list" aria-label="دورات الخطة">{shown.map(row)}</ul>
                            {idle.length > 0 && <button type="button" className="cr-link" aria-expanded={all} onClick={() => setAll(v => !v)}>{all ? 'إخفاء' : 'عرض'} الدورات التي لا مستحق لها (<bdi>{idle.length}</bdi>)</button>}
                        </>
                    )}
                </div>
                <div className="flex flex-wrap justify-end gap-2 px-4 py-3 border-t border-[color:var(--border)] flex-shrink-0">
                    {file ? (
                        <>
                            <Button variant="secondary" autoFocus onClick={() => setFile(null)}>إلغاء</Button>
                            <Button variant="primary" onClick={importPlan} disabled={!file.rows.length}>استورد</Button>
                        </>
                    ) : (
                        <>
                            <span className="me-auto">{pick}</span>
                            <Button variant="secondary" autoFocus onClick={close}>إغلاق</Button>
                            {rows.length > 0 && <Button variant="primary" onClick={add} disabled={!chosen.length}>أضف <bdi>{chosen.length}</bdi></Button>}
                        </>
                    )}
                </div>
            </div>
        </div>,
        document.body
    );
};
