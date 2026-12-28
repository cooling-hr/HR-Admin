import React from 'react';
import { localDateStr } from '../../core/dates';
import { contractTypeOf, getMissingFields } from '../../domain/employees';
import { activeWorkPoint, describeWorkHistory, isThreeShiftOn } from '../../domain/workHistory';
import { PlaceLinks } from '../../ui/PlaceLinks';

const filled = (v) => v !== undefined && v !== null && String(v).trim() !== '';
const num = (v) => (filled(v) ? <bdi dir="ltr">{v}</bdi> : '');

const Section = ({ title, rows }) => (
    <section>
        <h2>{title}</h2>
        <dl>
            {rows.filter(Boolean).map(([label, value]) => (
                <React.Fragment key={label}><dt>{label}</dt><dd>{value}</dd></React.Fragment>
            ))}
        </dl>
    </section>
);

// ملف المنتسب: بيانات ثابتة وحالة يومه في طبيعة العمل. emp المشتق لليوم، وrawEmp للسجل.
// ما يطلبه getMissingFields وهو فارغ «ناقص»، وغيره من الفارغ «لا يوجد»
export const StaffFile = ({ ctx }) => {
    const { emp, rawEmp, manage, fileRef, openEditModal, openDocuments, openEmployeeIn, onDelete, onBack, onClose } = ctx;
    const [showDocs, setShowDocs] = React.useState(false);
    const today = localDateStr();
    const missing = getMissingFields(emp);
    const lack = <span className="pf-lack">ناقص</span>;
    const val = (value, field) => (filled(value) ? value : missing.includes(field) ? lack : 'لا يوجد');
    const contract = contractTypeOf(emp);
    const shift = emp.workType === 'مناوب';
    const until = activeWorkPoint(rawEmp, today)?.until;
    const history = describeWorkHistory(rawEmp);
    const docs = rawEmp.documents || [];
    const docsText = docs.length === 1 ? 'ملف واحد' : docs.length === 2 ? 'ملفان' : `${docs.length} ${docs.length <= 10 ? 'ملفات' : 'ملفاً'}`;
    const nature = !filled(emp.workType) ? lack : !shift ? emp.workType : (
        <>
            مناوب، {filled(emp.squad) ? `الوجبة ${emp.squad}` : <>الوجبة {lack}</>}، {isThreeShiftOn(emp, today) ? 'ثلاثية' : 'ثنائية'}
            {until ? <>، حتى {num(until)}</> : null}
        </>
    );

    return (
        <article ref={fileRef} tabIndex={-1} className="dy-card pf-file" aria-label={`ملف ${emp.name || 'بلا اسم'}`}>
            <button type="button" className="tb-btn pf-back" onClick={onBack}><span aria-hidden="true">›</span> القائمة</button>
            <header>
                {emp.photo && <img className="pf-photo" src={emp.photo} alt="" />}
                <div className="pf-name">
                    <h1>{emp.name || '—'}</h1>
                    <p>{filled(emp.jobNumber) ? num(emp.jobNumber) : <>الرقم الوظيفي {lack}</>}، {filled(emp.jobTitle) ? emp.jobTitle : <>العنوان الوظيفي {lack}</>}</p>
                </div>
                {manage && <button type="button" className="tb-btn pf-go" onClick={() => openEditModal(emp)}><span aria-hidden="true">✏️</span> تعديل</button>}
                <button type="button" className="tb-btn" onClick={() => openEmployeeIn('card', emp)}><span aria-hidden="true">🪪</span> بطاقة A4</button>
                <button type="button" className="tb-btn pf-close" onClick={onClose} title="إغلاق الملف (Esc)"><span aria-hidden="true">✕</span> إغلاق</button>
            </header>
            <div className="pf-two">
                <Section title="العمل" rows={[
                    ['القسم والشعبة', [emp.department, emp.section].filter(filled).join('، ') || 'لا يوجد'],
                    ['الوحدة', val(emp.unit, 'الوحدة')],
                    ['الموقع', val(emp.location)],
                    ['طبيعة العمل', nature],
                    contract && ['نوع العقد', contract],
                    ['تاريخ التعيين', val(num(emp.hireDate), 'تاريخ التعيين')],
                    ['هاتف العمل', val(num(emp.workPhone))],
                    filled(emp.workNumber) && ['رقم العمل', num(emp.workNumber)],
                    filled(emp.vacationDays) && ['أيام الإجازة', num(emp.vacationDays)],
                    history && ['سجل طبيعة العمل', history],
                    filled(emp.globalPriorityRank) && ['أولوية عامة', num(emp.globalPriorityRank)],
                    filled(emp.unitPriorityRank) && ['أولوية ضمن الوحدة', num(emp.unitPriorityRank)],
                    emp.safetyRosterExempt && ['السلامة', 'مستثنى من قائمة معدات السلامة'],
                ]} />
                <Section title="الاتصال" rows={[
                    ['النقال', val(num(emp.mobile), 'النقال')],
                    ['هاتف ذويه', val(num(emp.relativePhone))],
                    ['السكن', val(emp.address)],
                    ['البريد', val(num(emp.email))],
                ]} />
                <Section title="الدراسة" rows={[
                    ['التحصيل', val(emp.education, 'التحصيل الدراسي')],
                    ['الاختصاص', val(emp.specialization)],
                    ['سنة التخرج', val(num(emp.graduationYear))],
                ]} />
                <Section title="شخصي" rows={[
                    ['الجنس', val(emp.gender, 'الجنس')],
                    ['التولد', val(num(emp.birthDate), 'التولد')],
                    ['التوطين', val(emp.bank, 'التوطين')],
                    ['الصورة', emp.photo ? 'محفوظة' : 'لا يوجد'],
                    ['الوثائق', (
                        <span className="pf-docs">
                            {docs.length ? <button type="button" aria-expanded={showDocs} aria-label={`الوثائق: ${docsText}`} onClick={() => setShowDocs(v => !v)}>{docsText}</button> : <span>لا يوجد</span>}
                            {manage && <button type="button" aria-label="إضافة أو حذف في الوثائق" onClick={() => openDocuments(emp)}>إضافة أو حذف</button>}
                            {showDocs && docs.length > 0 && (
                                <ul>
                                    {docs.map(d => (
                                        <li key={d.id}><a href={d.data} download={d.name}><span aria-hidden="true">📥</span> {d.name}</a></li>
                                    ))}
                                </ul>
                            )}
                        </span>
                    )],
                ]} />
            </div>
            <footer>
                <span>انتقل إلى</span>
                <PlaceLinks places={['daily', 'water', 'safety']} emp={emp} openEmployeeIn={openEmployeeIn} />
                <span className="dy-sp" />
                {manage && <button type="button" className="tb-btn pf-del" onClick={() => onDelete(emp)}>حذف المنتسب</button>}
            </footer>
        </article>
    );
};
