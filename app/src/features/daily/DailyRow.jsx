import React from 'react';
import { getTripleName } from '../../core/arabic';
import { EARLY_LEAVE_KINDS } from '../../domain/hourlyLeave';
import { SPECIAL_NEEDS_REST, isFixedRestDay } from '../../domain/specialNeedsRest';
import { workOn } from '../../domain/workHistory';
import { refocusMainSearch } from '../../ui/SearchBox';
import { StatusMenu } from './StatusMenu';
import { QUICK_DAILY_STATUSES, isPlainDuty, statusChip } from './statuses';

// صف المنتسب في الموقف اليومي: مربع التحديد، والاسم، والموقف، وأزرار التسجيل. يرسم فقط.
export const DailyRow = ({ ctx }) => {
    const { emp, dateStr, groups, knownValues, notReturned, searchHit, dailyView, dailyStatusOverrides, getEmployeeDailyStatus, getEmployeeDefaultNaturalStatus, setEmployeeDailyStatusOverride, openMultiDayPeriod, canEdit } = ctx;
    const name = getTripleName(emp.name);
    const status = getEmployeeDailyStatus(emp, dateStr);
    const isOverride = !!(dailyStatusOverrides[dateStr] && dailyStatusOverrides[dateStr][emp.id]);
    // طبيعة العمل والوجبة بتاريخ الموقف لا بتاريخ اليوم
    const work = workOn(emp, dateStr);
    // يوم الاستراحة المثبَّتة بقاعدة لا بتعديل يومي: يُعلَّم في القائمة ليبقى «الافتراضي» قابلاً للاختيار (إلغاء التثبيت)
    const fixedRest = !isOverride && status === SPECIAL_NEEDS_REST && isFixedRestDay(emp, dateStr);
    // إذن الخروج المبكر الثابت (حضانة أو رعاية): يُعلَّم باسمه للسبب نفسه
    const earlyKind = (!isOverride && (status === 'دوام صباحي' || status === 'حضور فعلي')) ? EARLY_LEAVE_KINDS.find(k => k.isOn(emp, dateStr)) : null;
    const menuValue = isOverride ? ((status.includes('تعذر') || status.includes('توقف موقع')) ? 'تعذر حضور' : status)
        : (fixedRest ? SPECIAL_NEEDS_REST : (earlyKind ? earlyKind.option : 'default'));
    const chip = notReturned ? { icon: '↩️', text: 'لم يباشر', tone: 'amber' }
        : earlyKind ? { icon: earlyKind.option.includes('حضانة') ? '👶' : '♿', text: earlyKind.option.includes('حضانة') ? 'حضانة' : 'رعاية', tone: 'blue' }
            : isPlainDuty(status) ? null : statusChip(status);
    const open = dailyView.openId === emp.id;
    const checked = dailyView.selected.includes(emp.id);

    const record = (value) => {
        // يبقى الصف ظاهراً ولو أخرجه الموقف الجديد من الفلتر
        dailyView.markTouched(emp.id);
        setEmployeeDailyStatusOverride(emp.id, dateStr, value);
    };

    return (
        <div id={'dailyRow-' + emp.id} data-search-hit={searchHit ? '' : undefined}
            className={`dy-row${open ? ' op' : ''}${checked ? ' sel' : ''}${isOverride ? ` mod dy-t-${statusChip(status).tone}` : ''}`}>
            {isOverride && <span className="sr-only">معدَّل</span>}
            <button type="button" className="dy-ck" aria-pressed={checked} aria-label={`تحديد ${name}`}
                onClick={() => dailyView.toggleSelected(emp.id)}>{checked ? '✓' : ''}</button>
            <div className="dy-who">
                <button type="button" className="dy-nm" aria-expanded={open}
                    onClick={() => dailyView.setOpenId(open ? null : emp.id)}>{name}</button>
                <small>{emp.jobTitle}{work.workType === 'مناوب' ? `${emp.jobTitle ? '، ' : ''}مناوب ${work.squad || ''}` : ''}</small>
            </div>
            <div className="dy-state">
                {chip
                    ? <span className={`dy-chip dy-t-${chip.tone}`} title={status}><span aria-hidden="true">{chip.icon}</span> {chip.text}</span>
                    : <span className="dy-on">في الدوام</span>}
            </div>
            <div className="dy-acts" role="group" aria-label={`تسجيل الموقف — ${name}`}>
                {QUICK_DAILY_STATUSES.map(q => {
                    const active = status === q.value;
                    // الضغط على الزر المفعَّل لا يعيد الافتراضي (القائمة لذلك)، والزمنية وورقة العمل
                    // يفتح نافذة توقيتها للتعديل. والحالة الآتية من فترة مؤرَّخة لا تُكرَّر تعديلاً لليوم
                    const reopensTiming = q.value === 'إجازة زمنية' || q.value === 'ورقة عمل';
                    const inert = active && !(isOverride && reopensTiming);
                    return (
                        <button key={q.value} type="button" aria-pressed={active} aria-disabled={inert}
                            className={active ? `dy-t-${statusChip(q.value).tone}` : undefined}
                            aria-label={`${active && reopensTiming && isOverride ? `تعديل توقيت ${q.value}` : q.value} — ${name}`}
                            title={active ? (reopensTiming && isOverride ? `تعديل توقيت ${q.value}` : `الموقف الحالي: ${q.value}`) : `تسجيل ${q.value} لهذا اليوم`}
                            onClick={(e) => {
                                if (inert) return;
                                record(q.value);
                                if (e.detail > 0) refocusMainSearch();
                            }}>
                            <span className="dy-ic" aria-hidden="true">{q.icon}</span> {q.label}
                        </button>
                    );
                })}
                {canEdit('staffMaster') && (
                    <button type="button" aria-label={`تسجيل فترة أكثر من يوم — ${name}`}
                        title="تسجيل إجازة أو دورة أو غيرها لأكثر من يوم ابتداءً من تاريخ الموقف"
                        onClick={() => { dailyView.markTouched(emp.id); openMultiDayPeriod(emp, dateStr); }}>
                        <span className="dy-ic" aria-hidden="true">📅</span> أكثر من يوم
                    </button>
                )}
                <StatusMenu ctx={{ name, value: menuValue, groups, onPick: record,
                    defaultLabel: getEmployeeDefaultNaturalStatus(emp, dateStr),
                    unknownValue: isOverride && !knownValues.has(menuValue) ? menuValue : null }} />
            </div>
        </div>
    );
};
