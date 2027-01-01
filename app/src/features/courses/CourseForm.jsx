import React from 'react';
import ReactDOM from 'react-dom';
import { courseCategory } from '../../domain/courses';
import { Button } from '../../ui/Button';
import { DateField } from '../../ui/DatePicker';
import { ModalHeader } from '../../ui/ModalHeader';
import { monthLabelAr } from '../../ui/MonthPicker';
import { newCourseId, parsePastedCourses, placeLabel } from './pasteCourses';

export const CATS = ['تخصصية', 'إدارية', 'إدارية متقدمة', 'حاسبة', 'لغة', 'HSE'];

// إضافة دورة أو تعديلها، أو لصق عدة أسطر. على body كي لا تحبسها حركة التبويب. save يرجع false إن لم يُكتب شيء
export const CourseForm = ({ ctx }) => {
    const { month, course, startTab, save, close } = ctx;
    const [tab, setTab] = React.useState(startTab);
    const [form, setForm] = React.useState(() => ({
        name: course?.name || '',
        // فئة غيّرها المستخدم بيده تثبت، وإلا تتبع الاسم
        cat: course && course.cat !== courseCategory(course.name) ? course.cat : '',
        from: course?.from || '', to: course?.to || '', place: course?.place || '', online: !!course?.online,
        seats: String(course?.seats || 1), grades: course?.grades || '',
    }));
    const [text, setText] = React.useState('');
    const [review, setReview] = React.useState(null);
    const [error, setError] = React.useState('');
    const saved = React.useRef(false);
    const set = (patch) => { setForm(f => ({ ...f, ...patch })); setError(''); };
    const cat = form.cat || courseCategory(form.name);
    const outside = (from) => !!from && from.slice(0, 7) !== month;

    const closeRef = React.useRef(close);
    closeRef.current = close;
    React.useEffect(() => {
        const onKey = (e) => { if (e.key === 'Escape' && !e.defaultPrevented) { e.preventDefault(); closeRef.current(); } };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, []);

    // نقرة ثانية على «حفظ» قبل إغلاق النافذة لا تضيف ثانية
    const commit = (courses) => {
        if (saved.current) return;
        saved.current = true;
        if (!save(courses)) saved.current = false;
    };
    const submit = (e) => {
        e.preventDefault();
        const name = form.name.trim();
        const seats = Number(form.seats);
        if (!name) return setError('اكتب اسم الدورة.');
        if (!form.from || !form.to) return setError('أدخل تاريخ البداية والنهاية.');
        if (form.to < form.from) return setError('تاريخ النهاية يسبق البداية.');
        if (!Number.isInteger(seats) || seats < 1) return setError('المقاعد عدد صحيح من 1.');
        commit([{ id: course?.id || newCourseId(), name, cat, from: form.from, to: form.to, place: form.place.trim(), online: form.online, seats, grades: form.grades }]);
    };
    const check = () => {
        const result = parsePastedCourses(text, month);
        setReview(result);
        setError(result.rows.length || result.errors.length ? '' : 'لا أسطر فيها دورات.');
        // «مراجعة» يزول ويحل محله «أضف»
        if (result.rows.length) setTimeout(() => document.getElementById('cr-paste-add')?.focus(), 30);
    };
    const setRowCat = (id, value) => setReview(r => ({ ...r, rows: r.rows.map(x => x.id === id ? { ...x, cat: value } : x) }));
    const title = course ? 'تعديل الدورة' : `دورة في ${monthLabelAr(month)}`;

    return ReactDOM.createPortal(
        <div className="fixed inset-0 bg-slate-950/75 flex items-center justify-center z-[120] p-3 no-print" dir="rtl">
            <div role="dialog" aria-modal="true" aria-label={title} className="bg-[var(--surface)] rounded-xl max-w-xl w-full shadow-xl border border-[color:var(--border)] max-h-[92vh] flex flex-col overflow-hidden">
                <ModalHeader icon="🎓" title={title} onClose={close} />
                <div className="cr-form p-4 overflow-y-auto flex-1 min-h-0">
                    {!course && (
                        <div className="dy-sw cr-tabs" role="group" aria-label="طريقة الإضافة">
                            {[['one', 'دورة'], ['paste', 'لصق من Excel']].map(([key, label]) => (
                                <button key={key} type="button" aria-pressed={tab === key} onClick={() => { setTab(key); setError(''); }}>{label}</button>
                            ))}
                        </div>
                    )}
                    {tab === 'one' ? (
                        <form id="cr-course-form" className="cr-grid" onSubmit={submit} noValidate>
                            <label className="wide"><span>اسم الدورة</span>
                                <input type="text" className="cr-in" autoFocus value={form.name} onChange={(e) => set({ name: e.target.value })} />
                            </label>
                            <label><span>من</span><DateField value={form.from} ariaLabel="من تاريخ" className="cr-in" onChange={(from) => set({ from })} /></label>
                            <label><span>إلى</span><DateField value={form.to} min={form.from || undefined} ariaLabel="إلى تاريخ" className="cr-in" onChange={(to) => set({ to })} /></label>
                            {outside(form.from) && <p className="cr-warn wide" role="status">تبدأ في {monthLabelAr(form.from.slice(0, 7))}، وستُسجَّل مع الشهر المعروض {monthLabelAr(month)}.</p>}
                            <label><span>المكان</span><input type="text" className="cr-in" value={form.place} onChange={(e) => set({ place: e.target.value })} /></label>
                            <label><span>طريقة الحضور</span>
                                <select className="cr-in" value={form.online ? 'online' : 'in'} onChange={(e) => set({ online: e.target.value === 'online' })}>
                                    <option value="in">حضورية</option>
                                    <option value="online">عن بعد</option>
                                </select>
                            </label>
                            <label><span>المقاعد</span><input type="number" min="1" step="1" inputMode="numeric" className="cr-in" value={form.seats} onChange={(e) => set({ seats: e.target.value })} /></label>
                            <label><span>الدرجات المستهدفة</span>
                                <select className="cr-in" value={form.grades} onChange={(e) => set({ grades: e.target.value })}>
                                    <option value="">كل الدرجات</option>
                                    {[...new Set(['5-8', '2-4', course?.grades, form.grades].filter(Boolean))].map(g => <option key={g} value={g}>{g.replace('-', ' إلى ')}</option>)}
                                </select>
                            </label>
                            <label><span>الفئة</span>
                                <select className="cr-in" value={cat} onChange={(e) => set({ cat: e.target.value })}>
                                    {CATS.map(c => <option key={c}>{c}</option>)}
                                </select>
                            </label>
                        </form>
                    ) : (
                        <>
                            <p className="cr-note">كل سطر: الاسم، من، إلى، المكان، المقاعد، الدرجات المستهدفة، تخصص الدورة. ما بعد «إلى» اختياري. يكفي نسخ الأعمدة من Excel ولصقها.</p>
                            <textarea className="cr-in cr-paste" rows={6} autoFocus aria-label="أسطر الدورات" value={text}
                                onChange={(e) => { setText(e.target.value); setReview(null); setError(''); }} />
                            {review?.errors.length > 0 && (
                                <ul className="cr-errors" role="alert" aria-label="أسطر لن تُضاف">
                                    {review.errors.map(x => <li key={x.line}>السطر {x.line}: {x.text}</li>)}
                                </ul>
                            )}
                            {review?.rows.length > 0 && (
                                <ul className="cr-list" aria-label="دورات للمراجعة">
                                    {review.rows.map(r => (
                                        <li key={r.id}>
                                            <b>{r.name}</b>
                                            <span>من <bdi>{r.from}</bdi> إلى <bdi>{r.to}</bdi></span>
                                            <span>{placeLabel(r)}</span>
                                            <span>المقاعد {r.seats}</span>
                                            {r.grades && <span>الدرجات {r.grades.replace('-', ' إلى ')}</span>}
                                            <select className="cr-in" aria-label={`فئة ${r.name}`} value={r.cat} onChange={(e) => setRowCat(r.id, e.target.value)}>
                                                {CATS.map(c => <option key={c}>{c}</option>)}
                                            </select>
                                            {outside(r.from) && <span className="cr-warn">تبدأ خارج الشهر المعروض</span>}
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </>
                    )}
                    {error && <p className="cr-errors" role="alert">{error}</p>}
                </div>
                <div className="flex justify-end gap-2 px-4 py-3 border-t border-[color:var(--border)] flex-shrink-0">
                    <Button variant="secondary" onClick={close}>إلغاء</Button>
                    {tab === 'one' && <Button variant="primary" type="submit" form="cr-course-form">حفظ</Button>}
                    {tab === 'paste' && !review?.rows.length && <Button variant="primary" onClick={check} disabled={!text.trim()}>مراجعة</Button>}
                    {tab === 'paste' && review?.rows.length > 0 && <Button id="cr-paste-add" variant="primary" onClick={() => commit(review.rows)}>أضف <bdi>{review.rows.length}</bdi></Button>}
                </div>
            </div>
        </div>,
        document.body
    );
};
