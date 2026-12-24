import React from 'react';
import { FreezePane } from '../../ui/FreezePane';
import { UNKNOWN_CODE, resolveCodeTable, timeFormTitle } from '../../domain/timeForm';
import { dailyStatusCategory } from '../../domain/dailyCounts';
import { localDateStr, getArabicDayName, getArabicMonthLabel } from '../../core/dates';
import { getTripleName } from '../../core/arabic';
import { EmptySearch } from '../../ui/EmptySearch';

// لون خانة الرمز حسب فئة الموقف اليومي نفسها (dailyStatusCategory)، بأصناف كاملة لا تُركَّب
const CODE_CLASS_BY_CATEGORY = {
    present: 'bg-emerald-100 text-emerald-800', leave: 'bg-rose-100 text-rose-800', course: 'bg-brand-100 text-brand-800',
    mission: 'bg-purple-100 text-purple-800', detached: 'bg-teal-100 text-teal-800', rest: 'bg-slate-100 text-slate-500',
    excused: 'bg-sky-100 text-sky-800', absent: 'bg-red-100 text-red-800', suspended: 'bg-red-200 text-red-800', other: 'bg-slate-100 text-slate-700'
};
const UNKNOWN_CLASS = 'bg-red-200 text-red-800 ring-2 ring-red-500';
// كل خانة تحمل حدّيها الأيمن والسفلي بنفسها (border-separate بلا تباعد): الحدود المدموجة يرسمها الجدول
// فلا تتحرك مع الخانات المثبَّتة، وتظهر حدود الصفوف المارّة تحت الرأس من بين خاناته
const CELL = 'border-r border-b border-slate-300 text-center';
// حدّ أسفل صفّي كل موظف، فلا تُنسب ساعات موظف إلى رموز الذي يليه عند التمرير
const ROW_END = 'border-b-2 border-b-slate-500';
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
    // معالج واحد للجدول كله: الخانة المنقضية تحمل data-day، وtbody الموظف يحمل data-emp
    const openDayCell = (e) => {
        const cell = e.target.closest('[data-day]');
        if (!cell) return;
        const empId = cell.closest('[data-emp]').dataset.emp;
        const row = rows.find(r => String(r.employee.id) === empId);
        if (row) openDailyFor(cell.dataset.day, row.employee);
    };

    return (
        <div className="py-3 space-y-3">
            {!timeFormData.coversMonth && (
                <div className="mx-3 bg-amber-50 border border-amber-200 text-amber-900 rounded-xl px-4 py-2 text-xs font-bold no-print">
                    الفترة المختارة لا تغطي الشهر كاملاً، فالأيام خارجها معلَّمة بـ«–».
                </div>
            )}

            {unknown.length > 0 && (
                <div className="mx-3 bg-red-100 text-red-800 border border-red-200 rounded-xl px-4 py-2 text-xs font-bold max-h-24 overflow-y-auto no-print">
                    ⚠️ {unknownTotal} خانة بلا رمز ({UNKNOWN_CODE})، صحّح موقفها قبل الطباعة:{' '}
                    {unknown.map((u, i) => (
                        <span key={i} className="inline-block ml-3">{getTripleName(u.name)} (الأيام {u.days.map(day => (
                            <button key={day} type="button" onClick={() => openDailyFor(dayDate(day), u.employee)}
                                title={EDIT_DAY_HINT} aria-label={`تعديل موقف ${getTripleName(u.name)} يوم ${day}`}
                                className="mx-0.5 px-1.5 rounded border border-red-300 font-black underline cursor-pointer">{day}</button>
                        ))})</span>
                    ))}
                </div>
            )}

            {/* الجدول من اليسار إلى اليمين (طلب أسامة 2026-11-17): التسلسل والرقم والاسم عند اليسار والأيام 1..31 نحو اليمين */}
            <FreezePane dir="ltr" label={formLabel}>
                <table aria-label={formLabel} onClick={openDayCell} className="w-full border-separate border-spacing-0 text-xs">
                    <thead data-freeze-head="">
                        <tr className="bg-slate-100 text-slate-800 font-black">
                            <th scope="col" className={`${CELL} ${HEAD} bg-slate-100 px-1 py-1`}>ت</th>
                            <th scope="col" className={`${CELL} ${HEAD} bg-slate-100 px-1 py-1 w-14 leading-tight`}>الرقم الوظيفي</th>
                            <th scope="col" className={`${CELL} px-2 py-1 min-w-[7rem] sm:min-w-[150px] sticky left-0 top-[var(--freeze-top)] z-[15] bg-slate-100`}>الاسم الثلاثي</th>
                            <th scope="col" className={`${CELL} ${HEAD} bg-slate-100 px-1 py-1 w-10 leading-tight`}>نوع الحركة</th>
                            {days.map(day => {
                                const out = day > daysInMonth;
                                const dateStr = `${ym}-${String(day).padStart(2, '0')}`;
                                const isToday = dateStr === todayStr;
                                return (
                                    <th key={day} scope="col" title={out ? undefined : getArabicDayName(dateStr)} aria-current={isToday ? 'date' : undefined}
                                        className={`${CELL} ${HEAD} px-0 py-1 min-w-[26px] ${isToday ? 'bg-[var(--action)] text-[color:var(--on-action)]' : out ? 'bg-slate-200' : 'bg-slate-100'}`}>
                                        <div className="font-mono">{day}</div>
                                    </th>
                                );
                            })}
                            <th scope="col" className={`${CELL} ${HEAD} bg-slate-100 px-1 py-1 w-10 leading-tight`}>مجموع الساعات</th>
                        </tr>
                    </thead>
                    {/* صفّا كل موظف في tbody واحد، فيتلوّن اسمه عند المرور على أيٍّ منهما */}
                        {rows.map((row, idx) => (
                            <tbody key={row.employee.id || idx} data-emp={row.employee.id} className="group">
                                <tr data-search-hit={searchActive ? '' : undefined}>
                                    <td rowSpan={2} className={`${CELL} ${ROW_END} px-1 font-mono`}>{idx + 1}</td>
                                    <td rowSpan={2} className={`${CELL} ${ROW_END} px-1 font-mono`}>{row.employee.jobNumber}</td>
                                    <td rowSpan={2} className={`${CELL} ${ROW_END} px-2 text-right font-bold leading-tight sm:whitespace-nowrap sticky left-0 z-10 bg-white group-hover:bg-brand-50 dark:group-hover:!bg-slate-700`}>{getTripleName(row.employee.name)}</td>
                                    <td rowSpan={2} className={`${CELL} ${ROW_END} px-1`}></td>
                                    {row.cells.map(cell => {
                                        if (!cell.inMonth) return <td key={cell.day} className={`${CELL} bg-slate-200`}></td>;
                                        if (cell.outOfPeriod) return <td key={cell.day} title="خارج الفترة المختارة" className={`${CELL} bg-slate-100 text-slate-400`}>–</td>;
                                        if (cell.isFuture) return <td key={cell.day} title="يوم قادم" className={`${CELL} text-slate-400 font-black`}>·</td>;
                                        const title = `${cell.status} — ${EDIT_DAY_HINT}`;
                                        if (cell.code === '') return <td key={cell.day} data-day={dayDate(cell.day)} title={title} className={`${CELL} cursor-pointer`}></td>;
                                        const cls = cell.code === UNKNOWN_CODE ? UNKNOWN_CLASS : CODE_CLASS_BY_CATEGORY[dailyStatusCategory(cell.status)];
                                        return (
                                            <td key={cell.day} data-day={dayDate(cell.day)} title={title} className={`${CELL} px-0 py-0.5 cursor-pointer`}>
                                                <span className={`inline-flex items-center justify-center w-6 h-5 rounded font-black text-[10px] ${cls}`}>{cell.code}</span>
                                            </td>
                                        );
                                    })}
                                    <td rowSpan={2} className={`${CELL} ${ROW_END} px-1 font-mono font-black`}>{row.totalHours || ''}</td>
                                </tr>
                                <tr>
                                    {row.cells.map(cell => {
                                        if (!cell.inMonth) return <td key={cell.day} className={`${CELL} ${ROW_END} bg-slate-200`}></td>;
                                        // اليوم خارج الفترة رمادي في الصفّين، لا سماوي كيوم محسوب
                                        if (cell.outOfPeriod) return <td key={cell.day} className={`${CELL} ${ROW_END} bg-slate-100`}></td>;
                                        const day = cell.isFuture ? undefined : dayDate(cell.day);
                                        return <td key={cell.day} data-day={day} title={day && EDIT_DAY_HINT} className={`${CELL} ${ROW_END} font-mono text-[10px] ${day ? 'cursor-pointer' : ''}`} style={{ backgroundColor: '#ccffff', color: '#0f172a' }}>{cell.hours ?? ''}</td>;
                                    })}
                                </tr>
                            </tbody>
                        ))}
                </table>
            </FreezePane>
            {rows.length === 0 && (searchActive ? (
                <EmptySearch query={periodSearchQuery} screen="استمارة ضبط الوقت" onClear={() => setPeriodSearchQuery('')} />
            ) : (
                <div className="p-8 text-center text-slate-400 font-bold text-sm">لا يوجد منتسبون ضمن الفلاتر المحددة</div>
            ))}

            <div className="px-3 flex flex-wrap gap-x-3 gap-y-1.5 items-center no-print">
                <span className="text-[11px] font-black text-slate-500">مفتاح الرموز:</span>
                {resolveCodeTable(timeFormCodeEdits).list.map(c => (
                    <span key={c.id} className="flex items-center gap-1">
                        <span className="inline-flex items-center justify-center w-6 h-5 rounded font-black text-[10px] bg-slate-100 text-slate-700">{c.letter}</span>
                        <span className="text-[10px] font-bold text-slate-500">{c.meaning}</span>
                    </span>
                ))}
            </div>
        </div>
    );
};
