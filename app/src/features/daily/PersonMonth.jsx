import React from 'react';
import { dayLabelAr } from '../../ui/DateStepper';
import { getTripleName } from '../../core/arabic';
import { ARABIC_MONTH_NAMES, localDateStr, periodSpanAr } from '../../core/dates';
import { dailyStatusCategory, isOvertimeStatus } from '../../domain/dailyCounts';
import { getActivePeriod, periodsOf, statusButtonLabelWithIcon } from '../../domain/periods';
import { UNKNOWN_CODE, resolveCodeTable } from '../../domain/timeForm';
import { workOn } from '../../domain/workHistory';
import { PlaceLinks } from '../../ui/PlaceLinks';
import { statusChip } from './statuses';

// ما تحت اسم المنتسب: شهر يوم الموقف بأعداده وحروف الاستمارة، ثم فتراته. يقرأ السجل الخام لأن الحذف والتعديل بمرجع الفترة الحي
export const PersonMonth = ({ ctx }) => {
    const { emp, rawEmp, dateStr, setDailyReportDate, timeCellOf, timeFormCodeEdits, openEmployeeIn, openPeriodEdit, deletePeriodFromHistory, openMultiDayPeriod, setPeriodHistoryEmpId, canEdit, endLegacyStatus } = ctx;
    const name = getTripleName(emp.name);
    const today = localDateStr();
    const [year, month] = dateStr.split('-').map(Number);
    const ym = dateStr.slice(0, 7);
    const table = resolveCodeTable(timeFormCodeEdits);
    const days = Array.from({ length: new Date(year, month, 0).getDate() }, (_, i) => {
        const date = `${ym}-${String(i + 1).padStart(2, '0')}`;
        return { day: i + 1, date, ...timeCellOf(rawEmp, date, table) };
    });
    const counts = {};
    days.filter(d => d.date <= today).forEach(d => {
        const category = dailyStatusCategory(d.status);
        const label = category === 'present' && !isOvertimeStatus(d.status) ? 'في الدوام'
            : category === 'rest' && workOn(rawEmp, d.date).workType !== 'مناوب' ? 'عطلة' : statusChip(d.status).text;
        counts[label] = (counts[label] || 0) + 1;
    });
    const all = periodsOf(rawEmp);
    // الجارية والقادمة وما انتهى في هذا الشهر
    const shown = all.filter(p => p && (!p.to || p.to >= `${ym}-01`)).sort((a, b) => (a.from < b.from ? -1 : 1));
    const manage = canEdit('staffMaster');
    const active = getActivePeriod(rawEmp, today);
    const legacy = active?.legacy ? active : null;

    return (
        <div className="dy-rec" role="region" aria-label={`سجل ${name}`}>
            <div className="dy-rh">
                <b>{ARABIC_MONTH_NAMES[month - 1]} {year}</b>
                <span>{Object.entries(counts).map(([label, n]) => `${label} ${n}`).join('، ')}</span>
                <span className="dy-sp" />
                <PlaceLinks places={['file', 'water', 'safety']} emp={emp} openEmployeeIn={openEmployeeIn} />
            </div>
            <div className="dy-strip" dir="ltr">
                {days.map(d => {
                    const future = d.date > today;
                    const code = d.code === UNKNOWN_CODE && future ? '.' : d.code;
                    return (
                        <button key={d.day} type="button" data-day={d.date} aria-current={d.date === dateStr ? 'date' : undefined}
                            className={`${future ? 'nx' : ''}${code && code !== '.' ? ` c dy-t-${statusChip(d.status).tone}` : ''}`}
                            title={`اعرض موقف ${dayLabelAr(d.date)}`} aria-label={`${dayLabelAr(d.date)}: ${d.status}`}
                            onClick={() => setDailyReportDate(d.date)}>
                            {d.day}<b>{code && code !== '.' ? code : '\u00a0'}</b>
                        </button>
                    );
                })}
            </div>
            <div className="dy-pers">
                {legacy && (
                    <div className="dy-per">
                        <span>{statusButtonLabelWithIcon(legacy.type)}، من سجل قديم بلا تواريخ</span>
                        {manage && <button type="button" onClick={() => endLegacyStatus(rawEmp.id)}>إنهاء</button>}
                    </div>
                )}
                {shown.map((p, i) => (
                    <div key={p.id || `${p.type}${p.from}${i}`} className="dy-per">
                        <span>{statusButtonLabelWithIcon(p.type)}، {periodSpanAr(p.from, p.to, year)}{p.note ? `، 📝 ${p.note}` : ''}</span>
                        {manage && <button type="button" aria-label={`تعديل ${p.type} من ${p.from}`} onClick={() => openPeriodEdit(rawEmp, p)}>تعديل</button>}
                        {manage && <button type="button" aria-label={`حذف ${p.type} من ${p.from}`} onClick={() => deletePeriodFromHistory(rawEmp, p)}>حذف</button>}
                    </div>
                ))}
                <div className="dy-per">
                    {manage && <button type="button" onClick={() => openMultiDayPeriod(emp, dateStr)}><span aria-hidden="true">➕</span> فترة جديدة</button>}
                    {all.length > 0 && <button type="button" onClick={() => setPeriodHistoryEmpId(emp.id)}>كل الفترات ({all.length})</button>}
                </div>
            </div>
        </div>
    );
};
