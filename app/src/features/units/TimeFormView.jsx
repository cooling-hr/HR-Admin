import React from 'react';
import { FreezePane } from '../../ui/FreezePane';
import { UNKNOWN_CODE, resolveCodeTable } from '../../domain/timeForm';
import { dailyStatusCategory } from '../../domain/dailyCounts';
import { localDateStr, getArabicDayName } from '../../core/dates';
import { getTripleName } from '../../core/arabic';

// لون خانة الرمز حسب فئة الموقف اليومي نفسها (dailyStatusCategory)، بأصناف كاملة لا تُركَّب
const CODE_CLASS_BY_CATEGORY = {
    present: 'bg-emerald-100 text-emerald-800', leave: 'bg-rose-100 text-rose-800', course: 'bg-indigo-100 text-indigo-800',
    mission: 'bg-purple-100 text-purple-800', detached: 'bg-teal-100 text-teal-800', rest: 'bg-slate-100 text-slate-500',
    excused: 'bg-sky-100 text-sky-800', absent: 'bg-red-100 text-red-800', suspended: 'bg-red-200 text-red-800', other: 'bg-slate-100 text-slate-700'
};
const UNKNOWN_CLASS = 'bg-red-200 text-red-800 ring-2 ring-red-500';
const CELL = 'border border-slate-300 text-center';
// حدّ أسفل صفّي كل موظف، فلا تُنسب ساعات موظف إلى رموز الذي يليه عند التمرير
const ROW_END = 'border-b-2 border-b-slate-500';
// اسم اليوم بلا «ال» وبحرفين: الأحد والأربعاء كانا يظهران معاً «الأ»
// حدود الخانة الثابتة في border-collapse يرسمها الجدول فلا تتحرك معها عند التمرير، فيُرسم خطّها
// الأيمن (جهة الأيام، والجدول من اليسار إلى اليمين) والسفلي بظلّ داخلي يتحرك معها
const STICKY_HEAD_EDGE = 'shadow-[inset_-1px_0_0_0_#94a3b8,inset_0_-1px_0_0_#94a3b8]';
// رأس الأيام يثبت مع التمرير (--freeze-top من FreezePane)، وركن الاسم فوق خانات الرأس وخانات الأسماء
const HEAD = 'sticky top-[var(--freeze-top)] z-[12]';
const HEAD_EDGE = 'shadow-[inset_0_-1px_0_0_#94a3b8]';
const STICKY_ROW_EDGE = 'shadow-[inset_-1px_0_0_0_#94a3b8,inset_0_-2px_0_0_#64748b]';

// استمارة ضبط الوقت على الشاشة: صفّان لكل موظف (الرموز ثم الساعات الإضافية)، استمارة الملاك أو العقود
export const TimeFormView = ({ ctx }) => {
    const { timeFormData, timeFormKind, timeFormCodeEdits, searchActive } = ctx;
    const todayStr = localDateStr();
    const isContracts = timeFormKind === 'contracts';
    const rows = isContracts ? timeFormData.contractRows : timeFormData.staffRows;
    const unknown = (isContracts ? timeFormData.warnings.contracts : timeFormData.warnings.staff).unknown;
    const unknownTotal = unknown.reduce((sum, u) => sum + u.days.length, 0);
    const { ym, daysInMonth } = timeFormData;
    const days = Array.from({ length: 31 }, (_, i) => i + 1);

    return (
        <div className="py-3 space-y-3">
            {!timeFormData.coversMonth && (
                <div className="mx-3 bg-amber-50 border border-amber-200 text-amber-900 rounded-xl px-4 py-2 text-xs font-bold no-print">
                    الفترة المختارة لا تغطي الشهر كاملاً، فالأيام خارجها معلَّمة بـ«–».
                </div>
            )}

            {unknown.length > 0 && (
                <div className="mx-3 bg-red-100 text-red-800 border border-red-200 rounded-xl px-4 py-2 text-xs font-bold no-print">
                    ⚠️ {unknownTotal} خانة بلا رمز ({UNKNOWN_CODE})، صحّح موقفها قبل الطباعة:{' '}
                    {unknown.map((u, i) => (
                        <span key={i} className="inline-block ml-3">{getTripleName(u.name)} (الأيام {u.days.join('، ')})</span>
                    ))}
                </div>
            )}

            {/* الجدول من اليسار إلى اليمين (طلب أسامة 2026-11-17): التسلسل والرقم والاسم عند اليسار والأيام 1..31 نحو اليمين */}
            <FreezePane dir="ltr">
                <table className="border-collapse text-xs">
                    <thead data-freeze-head="">
                        <tr className="bg-slate-100 text-slate-800 font-black">
                            <th className={`${CELL} ${HEAD} ${HEAD_EDGE} bg-slate-100 px-1 py-1`}>ت</th>
                            <th className={`${CELL} ${HEAD} ${HEAD_EDGE} bg-slate-100 px-1 py-1 w-14 leading-tight`}>الرقم الوظيفي</th>
                            <th className={`${CELL} px-2 py-1 min-w-[150px] sticky left-0 top-[var(--freeze-top)] z-[15] bg-slate-100 ${STICKY_HEAD_EDGE}`}>الاسم الثلاثي</th>
                            <th className={`${CELL} ${HEAD} ${HEAD_EDGE} bg-slate-100 px-1 py-1 w-10 leading-tight`}>نوع الحركة</th>
                            {days.map(day => {
                                const out = day > daysInMonth;
                                const dateStr = `${ym}-${String(day).padStart(2, '0')}`;
                                const isToday = dateStr === todayStr;
                                return (
                                    <th key={day} title={out ? undefined : getArabicDayName(dateStr)} aria-current={isToday ? 'date' : undefined}
                                        className={`${CELL} ${HEAD} ${HEAD_EDGE} px-0 py-1 min-w-[26px] ${isToday ? 'bg-[var(--action)] text-white' : out ? 'bg-slate-200' : 'bg-slate-100'}`}>
                                        <div className="font-mono">{day}</div>
                                    </th>
                                );
                            })}
                            <th className={`${CELL} ${HEAD} ${HEAD_EDGE} bg-slate-100 px-1 py-1 w-10 leading-tight`}>مجموع الساعات</th>
                        </tr>
                    </thead>
                    {/* صفّا كل موظف في tbody واحد، فيتلوّن اسمه عند المرور على أيٍّ منهما */}
                        {rows.map((row, idx) => (
                            <tbody key={row.employee.id || idx} className="group">
                                <tr data-search-hit={searchActive ? '' : undefined}>
                                    <td rowSpan={2} className={`${CELL} ${ROW_END} px-1 font-mono`}>{idx + 1}</td>
                                    <td rowSpan={2} className={`${CELL} ${ROW_END} px-1 font-mono`}>{row.employee.jobNumber}</td>
                                    <td rowSpan={2} className={`${CELL} ${ROW_END} px-2 text-right font-bold whitespace-nowrap sticky left-0 z-10 bg-white group-hover:bg-indigo-50 dark:group-hover:!bg-slate-700 ${STICKY_ROW_EDGE}`}>{getTripleName(row.employee.name)}</td>
                                    <td rowSpan={2} className={`${CELL} ${ROW_END} px-1`}></td>
                                    {row.cells.map(cell => {
                                        if (!cell.inMonth) return <td key={cell.day} className={`${CELL} bg-slate-200`}></td>;
                                        if (cell.outOfPeriod) return <td key={cell.day} title="خارج الفترة المختارة" className={`${CELL} bg-slate-100 text-slate-400`}>–</td>;
                                        if (cell.isFuture) return <td key={cell.day} title="يوم قادم" className={`${CELL} text-slate-400 font-black`}>·</td>;
                                        if (cell.code === '') return <td key={cell.day} title={cell.status} className={CELL}></td>;
                                        const cls = cell.code === UNKNOWN_CODE ? UNKNOWN_CLASS : CODE_CLASS_BY_CATEGORY[dailyStatusCategory(cell.status)];
                                        return (
                                            <td key={cell.day} title={cell.status} className={`${CELL} px-0 py-0.5`}>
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
                                        return <td key={cell.day} className={`${CELL} ${ROW_END} font-mono text-[10px]`} style={{ backgroundColor: '#ccffff', color: '#0f172a' }}>{cell.hours ?? ''}</td>;
                                    })}
                                </tr>
                            </tbody>
                        ))}
                </table>
            </FreezePane>
            {rows.length === 0 && (
                <div className="p-8 text-center text-slate-400 font-bold text-sm">لا يوجد منتسبون ضمن الفلاتر المحددة</div>
            )}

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
