import React from 'react';
import { ISO_DAY } from '../../core/dates';
import { correctGrade, countAs, courseCategory, gradeOfTitle, updatePerson } from '../../domain/courses';
import { DateField } from '../../ui/DatePicker';
import { PlaceLinks } from '../../ui/PlaceLinks';

export const GRADE_NAMES = ['', 'الأولى', 'الثانية', 'الثالثة', 'الرابعة', 'الخامسة', 'السادسة', 'السابعة'];
const CATS = ['تخصصية', 'إدارية', 'إدارية متقدمة', 'حاسبة', 'لغة', 'HSE'];
const STATUS = { attended: 'منجزة', nominated: 'مرشح', absent: 'لم يشارك' };
// تذكير بما يطلبه الجدول غير الدورات، بلا أثر في النسبة
const REMINDERS = { 3: ['تقرير فني'], 2: ['بحث', 'اجتماع أو لجان مع شركات أجنبية'] };
const EMPTY_FORM = { name: '', cat: '', from: '', to: '' };

const dateText = (e) => {
    const [from, to] = [...new Set([e.from, e.to].filter(Boolean))];
    return to ? <>من <bdi>{from}</bdi> إلى <bdi>{to}</bdi></> : from ? <bdi>{from}</bdi> : 'بلا تاريخ';
};

// تفاصيل المنتسب في صفه المفتوح. كل كتابة عبر courses.update، ولا شيء على الملاك
export const PersonPath = ({ ctx }) => {
    const { p, courses, view, openEmployeeIn, openNext, today } = ctx;
    const { emp, record } = p;
    const [form, setForm] = React.useState(EMPTY_FORM);
    const set = (patch) => setForm(f => ({ ...f, ...patch }));
    const hire = ISO_DAY.test(emp.hireDate || '') ? emp.hireDate : '';
    const byTitle = gradeOfTitle(emp.jobTitle);
    const cat = form.cat || courseCategory(form.name);
    const entries = record?.courses || [];
    // من لا مسار له بلا درجة، فدوراته كلها في قائمة واحدة
    const current = p.manualKind ? entries : entries.filter(e => e.grade === p.grade);
    const earlier = entries.filter(e => !current.includes(e)).sort((a, b) => a.grade - b.grade);

    // قبل السؤال: لا يُسأل عما لن يُحفظ
    const may = () => {
        const why = courses.whyNot();
        if (why) alert(why);
        return !why;
    };
    const write = (fn) => {
        if (!may()) return false;
        const ok = courses.update(fn);
        if (ok) view.markTouched(emp.id);
        return ok;
    };
    const counting = new Set(p.slots.map(s => s.entry?.id));
    const missing = p.slots.filter(s => s.state === 'missing');
    // يظهر لدورة لا تملأ خانة وفي المسار ناقصة، أو لاستثناء قائم كي يُلغى
    const substitute = (e) => {
        if (e.status === 'absent' || !(e.as || (missing.length && !counting.has(e.id)))) return null;
        const taken = e.as ? p.slots.find(s => s.cats.includes(e.as)) : null;
        return (
            <label>
                <span>تُحتسب</span>
                <select className="cr-in" aria-label={`تُحتسب دورة ${e.name}`} value={e.as || ''}
                    onChange={(ev) => write(d => countAs(d, emp, e.id, ev.target.value))}>
                    <option value="">بنوعها</option>
                    {e.as && <option value={e.as}>استثناءً بدل {taken?.label || e.as}</option>}
                    {missing.filter(s => s !== taken).map(s => <option key={s.label} value={s.cats[0]}>استثناءً بدل {s.label}</option>)}
                </select>
            </label>
        );
    };
    const setDate = (date) => write(d => updatePerson(d, emp, r => ({ ...r, gradeDate: date, gradeOfDate: date ? p.grade : 0 })));
    // زر مستقل: تفريغ الحقل للكتابة لا يمسح التاريخ المحفوظ
    const clearDate = () => { if (may() && confirm(`مسح تاريخ آخر تغيير (${record.gradeDate})؟`)) setDate(''); };
    const setGrade = (grade) => {
        if (!may()) return;
        const target = grade || byTitle;
        // التصحيح ينقل دورات الدرجة الحالية، فتختلط بما سُجّل للمختارة ولا يفصلهما الرجوع
        if (!p.promoted && target !== p.grade && entries.some(e => e.grade === target)
            && !confirm(`له دورات مسجَّلة بالدرجة ${GRADE_NAMES[target]}، وستُجمع مع دورات الدرجة ${GRADE_NAMES[p.grade]} ولا يفصلهما الرجوع.\nهل تتابع؟`)) return;
        write(d => correctGrade(d, emp, grade));
    };
    const add = (e) => {
        e.preventDefault();
        const name = form.name.trim();
        if (!name) { alert('اكتب اسم الدورة.'); return; }
        if (form.from && form.to && form.to < form.from) { alert('تاريخ النهاية يسبق البداية.'); return; }
        if (form.from > today || form.to > today) { alert('الدورة السابقة لا يكون تاريخها بعد اليوم.'); return; }
        const entry = { id: `c_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`, name, cat, from: form.from, to: form.to, grade: p.grade, status: 'attended' };
        if (write(d => updatePerson(d, emp, r => ({ ...r, courses: [...r.courses, entry] })))) setForm(EMPTY_FORM);
    };
    const remove = (entry) => {
        if (!may() || !confirm(`حذف دورة «${entry.name}» من سجله؟`)) return;
        write(d => updatePerson(d, emp, r => ({ ...r, courses: r.courses.filter(x => x.id !== entry.id) })));
    };

    const list = (items, withGrade) => (
        <ul className="cr-list">
            {items.map(e => (
                <li key={e.id}>
                    <b>{e.name}</b>
                    <span>{e.cat}</span>
                    <span>{dateText(e)}</span>
                    <span>{STATUS[e.status]}{withGrade && GRADE_NAMES[e.grade] ? `، الدرجة ${GRADE_NAMES[e.grade]}` : ''}</span>
                    {!withGrade && substitute(e)}
                    {/* ما جاء من ترشيح شهر يُدار من شاشته */}
                    {!e.courseId && <button type="button" className="cr-del" onClick={() => remove(e)} aria-label={`حذف دورة ${e.name}`}>حذف</button>}
                </li>
            ))}
        </ul>
    );

    return (
        <div className="cr-rec" data-keep-focus="">
            {p.manualKind ? (
                <div className="cr-fields">
                    <span className="cr-note">{p.manualKind}: يُشرك في الدورات بإضافتك من «ترشيح الشهر»، ولا يقترحه النظام.</span>
                    <span className="dy-sp" />
                    <PlaceLinks places={['file']} emp={emp} openEmployeeIn={openEmployeeIn} />
                </div>
            ) : <div className="cr-fields">
                <label>
                    <span>تاريخ آخر تغيير</span>
                    <DateField value={p.gradeDate} min={hire || undefined} max={today}
                        ariaLabel="تاريخ آخر تغيير" className="cr-in cr-date" onChange={setDate} />
                </label>
                {/* يلي الحقل مباشرة: تاريخ ثم Tab ثم Enter يفتح تاريخ من يليه */}
                {openNext && <button type="button" className="tb-btn" onClick={openNext} title="فتح المنتسب التالي على تاريخه">التالي</button>}
                {!record?.gradeDate && p.gradeDate && <span className="cr-note">من تاريخ التعيين</span>}
                {record?.gradeDate && <button type="button" className="cr-del" onClick={clearDate}>مسح التاريخ</button>}
                <label>
                    <span>الدرجة</span>
                    <select className="cr-in" value={p.grade === byTitle ? 0 : p.grade}
                        onChange={(e) => setGrade(Number(e.target.value))}>
                        <option value={0}>حسب العنوان ({GRADE_NAMES[byTitle] || 'بلا درجة'})</option>
                        {[7, 6, 5, 4, 3, 2, 1].filter(g => g !== byTitle).map(g => <option key={g} value={g}>{GRADE_NAMES[g]}</option>)}
                    </select>
                </label>
                <span className="dy-sp" />
                <PlaceLinks places={['file']} emp={emp} openEmployeeIn={openEmployeeIn} />
            </div>}
            {REMINDERS[p.grade] && <p className="cr-remind">تذكير: تتطلب ترقيته أيضاً {REMINDERS[p.grade].join('، و')}.</p>}
            <h3>{p.manualKind ? 'دوراته' : `دورات الدرجة ${GRADE_NAMES[p.grade]}`}</h3>
            {current.length ? list(current) : <p className="cr-note">{p.manualKind ? 'لا دورات مسجَّلة.' : 'لا دورات مسجَّلة لهذه الدرجة.'}</p>}
            <form className="cr-fields" onSubmit={add} aria-label="إضافة دورة سابقة">
                <input type="text" className="cr-in cr-name" placeholder="اسم دورة سابقة" aria-label="اسم الدورة" value={form.name}
                    onChange={(e) => set({ name: e.target.value })} />
                <select className="cr-in" aria-label="فئة الدورة" value={cat} onChange={(e) => set({ cat: e.target.value })}>
                    {CATS.map(c => <option key={c}>{c}</option>)}
                </select>
                <label><span>من</span><DateField value={form.from} max={today} clearable ariaLabel="من تاريخ" className="cr-in cr-date" onChange={(from) => set({ from })} /></label>
                <label><span>إلى</span><DateField value={form.to} min={form.from || undefined} max={today} clearable ariaLabel="إلى تاريخ" className="cr-in cr-date" onChange={(to) => set({ to })} /></label>
                <button type="submit" className="tb-btn">أضف دورة</button>
            </form>
            {earlier.length > 0 && (
                <details>
                    <summary>دورات الدرجات السابقة (<bdi>{earlier.length}</bdi>)</summary>
                    {list(earlier, true)}
                </details>
            )}
        </div>
    );
};
