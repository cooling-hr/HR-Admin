import React from 'react';
import { FreezePane } from '../../ui/FreezePane';
import { UNKNOWN_CODE, resolveCodeTable, timeFormTitle } from '../../domain/timeForm';
import { dailyStatusCategory } from '../../domain/dailyCounts';
import { localDateStr, getArabicDayName, getArabicMonthLabel } from '../../core/dates';
import { getTripleName } from '../../core/arabic';
import { EmptySearch } from '../../ui/EmptySearch';

// لون خانة الرمز حسب فئة الموقف اليومي نفسها (dailyStatusCategory)؛ الألوان في styles/bars.css
const CODE_CLASS_BY_CATEGORY = {
    present: 'tb-k green', leave: 'tb-k rose', course: 'tb-k amber', mission: 'tb-k blue', detached: 'tb-k orange',
    rest: 'tb-k', excused: 'tb-k blue', absent: 'tb-k away', suspended: 'tb-k away', other: 'tb-k'
};
const UNKNOWN_CLASS = 'tb-k bad';
// رأس الأيام يثبت مع التمرير (--freeze-top من FreezePane)، وركن الاسم فوق خانات الرأس وخانات الأسماء
const HEAD = 'sticky top-[var(--freeze-top)] z-[12]';

const EDIT_DAY_HINT = 'اضغط لتعديل موقف هذا اليوم';

// استمارة ضبط الوقت على الشاشة: صفّان لكل موظف (الرموز ثم الساعات الإضافية)، استمارة الملاك أو العقود
export const TimeFormView = ({ ctx }) => {
    const { org, timeFormData, timeFormKind, timeFormCodeEdits, searchActive, periodSearchQuery, setPeriodSearchQuery, openDailyFor } = ctx;
    const todayStr = localDateStr();
    const isContracts = timeFormKind === 'contracts';
    const rows = isContracts ? timeFormData.contractRows : timeFormData.staffRows;
    const unknown = (isContracts ? timeFormData.warnings.contracts : timeFormData.warnings.staff).unknown;
    const unknownTotal = unknown.reduce((sum, u) => sum + u.days.length, 0);
    const { ym, daysInMonth } = timeFormData;
    const days = Array.from({ length: 31 }, (_, i) => i + 1);
    const formLabel = `${timeFormTitle(timeFormKind, org)}، ${getArabicMonthLabel(ym)}`;
    const dayDate = (day) => `${ym}-${String(day).padStart(2, '0')}`;
    // الجمعة والسبت مظلَّلان في صف الرموز
    const isWeekend = (day) => { const [y, m] = ym.split('-').map(Number); return [5, 6].includes(new Date(y, m - 1, day).getDay()); };
    // معالج واحد للجدول كله: الخانة المنقضية تحمل data-day، وtbody الموظف يحمل data-emp
    const openDayCell = (e) => {
        const cell = e.target.closest('[data-day]');
        if (!cell) return;
        const empId = cell.closest('[data-emp]').dataset.emp;
        const row = rows.find(r => String(r.employee.id) === empId);
        if (row) openDailyFor(cell.dataset.day, row.employee);
    };

    return (
        <div className="space-y-2 pb-1">
            {!timeFormData.coversMonth && (
                <div className="mx-1 bg-[var(--warn-tint)] border border-[color:var(--warn)] text-[color:var(--ink)] rounded-xl px-4 py-2 text-xs font-bold no-print">
                    الفترة المختارة لا تغطي الشهر كاملاً، فالأيام خارجها معلَّمة بـ«–».
                </div>
            )}

            {unknown.length > 0 && (
                <div className="mx-1 bg-[var(--danger-tint)] text-[color:var(--danger)] border border-[color:var(--danger)] rounded-xl px-4 py-2 text-xs font-bold max-h-24 overflow-y-auto no-print">
                    ⚠️ {unknownTotal} خانة بلا رمز ({UNKNOWN_CODE})، صحّح موقفها قبل الطباعة:{' '}
                    {unknown.map((u, i) => (
                        <span key={i} className="inline-block ml-3">{getTripleName(u.name)} (الأيام {u.days.map(day => (
                            <button key={day} type="button" onClick={() => openDailyFor(dayDate(day), u.employee)}
                                title={EDIT_DAY_HINT} aria-label={`تعديل موقف ${getTripleName(u.name)} يوم ${day}`}
                                className="mx-0.5 px-1.5 rounded border border-[color:var(--danger)] font-black underline cursor-pointer">{day}</button>
                        ))})</span>
                    ))}
                </div>
            )}

            {/* الجدول من اليسار إلى اليمين (طلب أسامة 2026-11-17): التسلسل والرقم والاسم عند اليسار والأيام 1..31 نحو اليمين */}
            <div className="tb-frame">
                <FreezePane dir="ltr" label={formLabel}>
                    <table aria-label={`${formLabel}. صفّان لكل منتسب: رمز اليوم، وتحته ساعات الإضافي`} onClick={openDayCell} className="tb-tf">
                        <thead data-freeze-head="">
                            <tr>
                                <th scope="col" className={`${HEAD} w-8`}>ت</th>
                                <th scope="col" title="الرقم الوظيفي" className={`${HEAD} w-14`}>الرقم</th>
                                <th scope="col" title="الاسم الثلاثي" className="min-w-[7rem] sm:min-w-[150px] sticky left-0 top-[var(--freeze-top)] z-[15]">المنتسب</th>
                                <th scope="col" className={`${HEAD} w-10 text-[11px]`}>نوع الحركة</th>
                                {days.map(day => {
                                    const out = day > daysInMonth;
                                    const dateStr = dayDate(day);
                                    const isToday = dateStr === todayStr;
                                    return (
                                        <th key={day} scope="col" title={out ? undefined : getArabicDayName(dateStr)} aria-current={isToday ? 'date' : undefined}
                                            className={`${HEAD} min-w-[26px] ${isToday ? 't' : ''}`}>
                                            {day}
                                        </th>
                                    );
                                })}
                                <th scope="col" title="مجموع الساعات" className={`${HEAD} w-11`}>ساعات</th>
                            </tr>
                        </thead>
                        {/* صفّا كل موظف في tbody واحد، فيتلوّن اسمه عند المرور على أيٍّ منهما */}
                        {rows.map((row, idx) => (
                            <tbody key={row.employee.id || idx} data-emp={row.employee.id}>
                                <tr data-search-hit={searchActive ? '' : undefined}>
                                    <td rowSpan={2}>{idx + 1}</td>
                                    <td rowSpan={2}>{row.employee.jobNumber}</td>
                                    <td rowSpan={2} className="nm sm:whitespace-nowrap sticky left-0 z-10">{getTripleName(row.employee.name)}</td>
                                    <td rowSpan={2}></td>
                                    {row.cells.map(cell => {
                                        if (!cell.inMonth) return <td key={cell.day} className="off"></td>;
                                        if (cell.outOfPeriod) return <td key={cell.day} title="خارج الفترة المختارة" className="off">–</td>;
                                        const we = isWeekend(cell.day) ? 'we' : undefined;
                                        if (cell.isFuture) return <td key={cell.day} title="يوم قادم" className={we}></td>;
                                        const title = `${cell.status} — ${EDIT_DAY_HINT}`;
                                        return (
                                            <td key={cell.day} data-day={dayDate(cell.day)} title={title} className={we}>
                                                {cell.code !== '' && <span className={cell.code === UNKNOWN_CODE ? UNKNOWN_CLASS : CODE_CLASS_BY_CATEGORY[dailyStatusCategory(cell.status)]}>{cell.code}</span>}
                                            </td>
                                        );
                                    })}
                                    <td rowSpan={2} className="font-semibold">{row.totalHours || ''}</td>
                                </tr>
                                <tr className="hr">
                                    {row.cells.map(cell => {
                                        // اليوم خارج الشهر أو الفترة رمادي في الصفّين
                                        if (!cell.inMonth || cell.outOfPeriod) return <td key={cell.day} className="off"></td>;
                                        const day = cell.isFuture ? undefined : dayDate(cell.day);
                                        return <td key={cell.day} data-day={day} title={day && EDIT_DAY_HINT}>{cell.hours ?? ''}</td>;
                                    })}
                                </tr>
                            </tbody>
                        ))}
                    </table>
                </FreezePane>
            </div>
            {rows.length === 0 && (searchActive ? (
                <EmptySearch query={periodSearchQuery} screen="استمارة ضبط الوقت" onClear={() => setPeriodSearchQuery('')} />
            ) : (
                <div className="p-8 text-center text-[color:var(--ink-2)] font-bold text-sm">لا يوجد منتسبون ضمن الفلاتر المحددة</div>
            ))}

            <div className="px-3 flex flex-wrap gap-x-3 gap-y-1.5 items-center no-print">
                <span className="text-[11px] font-black text-[color:var(--ink-2)]">مفتاح الرموز:</span>
                {resolveCodeTable(timeFormCodeEdits).list.map(c => (
                    <span key={c.id} className="flex items-center gap-1">
                        <span className="tb-k">{c.letter}</span>
                        <span className="text-[11px] font-bold text-[color:var(--ink-2)]">{c.meaning}</span>
                    </span>
                ))}
            </div>
        </div>
    );
};
