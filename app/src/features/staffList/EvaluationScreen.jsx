import React from 'react';
import { localDateStr } from '../../core/dates';
import { getMissingFields } from '../../domain/employees';
import { statusButtonLabelWithIcon, statusButtonLabel, statusStyle, getActivePeriod, periodsOf } from '../../domain/periods';
import { EmptySearch } from '../../ui/EmptySearch';
import { MonthStepper } from '../../ui/MonthStepper';
import { OutputButtons } from '../../ui/OutputButtons';
import { PageHeader } from '../../ui/PageHeader';
import { StickyBar } from '../../ui/StickyBar';
import { FreezePane } from '../../ui/FreezePane';
import { HEAD_CELL } from '../../ui/toolbarStyles';

// تبويب التقييم. الحالة والمنطق في StaffSystem؛ هذا المكوّن يرسم فقط ويستلم ما يحتاجه عبر ctx صريح.
export const EvaluationScreen = ({ ctx }) => {
    const { current, openEditModal, periodSpanJsx, openStaffPreview, downloadStaffExcel, setPeriodHistoryEmpId, setEvalMonth, evalMonth, evaluationInfo, search, setSearch } = ctx;
    const emptySearch = !!search && current.length === 0;
    return (
        <div className="space-y-4">
            {/* البحث في الشريط العلوي (TopBar + features/shell/GlobalSearch)، لا هنا: يبقى ظاهراً مع التمرير كبحث الوحدات. */}

            {/* بلا overflow-hidden: وإلا تعطّل ثبات الشريط ورأس الجدول */}
            <div className="bg-[var(--surface)] border border-[color:var(--border)] rounded-xl shadow-sm pb-2">
                <div className="px-4 pt-3">
                <PageHeader
                    compact
                    accent="amber"
                    icon="star"
                    title="التقييم"
                    description="يُحذف من غطّت إجازته الطويلة كل أيام الدوام في الشهر، ومن حضر ولو يوماً يظهر واسمه مؤشَّر."
                />
                </div>

                <StickyBar>
                    <div className="px-3 py-2 flex items-center gap-2">
                        {/* مع محدّد الشهر ينزل العدد تحته على الهاتف بدل أن يُقصّ */}
                        <div className="flex-1 min-w-0 flex flex-wrap items-center gap-1.5 p-0.5">
                            <MonthStepper value={evalMonth} onChange={setEvalMonth} ariaLabel="شهر التقييم" />
                            <span className="flex-shrink-0 whitespace-nowrap text-xs font-black text-[color:var(--ink-2)]">{current.length} موظفاً</span>
                        </div>
                        <OutputButtons onExcel={downloadStaffExcel} onPrint={openStaffPreview} disabled={current.length === 0} />
                    </div>
                </StickyBar>

                {emptySearch ? (
                    <EmptySearch query={search} screen="التقييم" onClear={() => setSearch('')} />
                ) : (
                <FreezePane label="جدول المنتسبين">
                    <table className="w-full">
                        <thead data-freeze-head="" className="bg-[var(--surface-muted)] text-[color:var(--ink-2)] text-xs font-bold">
                            <tr>
                                <th className={`${HEAD_CELL} px-4 py-3 text-right`}>ت</th>
                                <th className={`${HEAD_CELL} px-4 py-3 text-right`}>الاسم</th>
                                <th className={`${HEAD_CELL} px-4 py-3 text-right`}>الرقم</th>
                                <th className={`${HEAD_CELL} px-4 py-3 text-right`}>الوظيفة</th>
                                <th className={`${HEAD_CELL} px-4 py-3 text-right`}>الحالة</th>
                            </tr>
                        </thead>
                        <tbody>
                            {current.map((s, i) => {
                                const missing = getMissingFields(s);
                                const info = evaluationInfo.get(s.id);
                                // الحالة المعروضة من الفترة السارية اليوم لا من emp.status الخام وحده
                                const activeNow = getActivePeriod(s, localDateStr());
                                const resolvedStatus = (activeNow || {}).type || s.status || 'نشط';
                                return (
                                    <tr key={s.id} data-search-hit={search ? '' : undefined} className="border-b border-[color:var(--border)] hover:bg-[var(--surface-muted)]">
                                        <td className="px-4 py-3">{i + 1}</td>
                                        <td className="px-4 py-3">
                                            <div className="flex flex-col gap-0.5">
                                                <div className="flex items-center gap-2">
                                                    <button
                                                        type="button"
                                                        onClick={() => openEditModal(s)}
                                                        className="font-bold text-[color:var(--action-ink)] hover:underline cursor-pointer flex-1 text-right rounded-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--action)]"
                                                    >
                                                        {s.name}
                                                    </button>
                                                </div>
                                                {missing.length > 0 && (
                                                    <span className="text-[10px] text-red-700 font-bold self-start bg-red-50 border border-red-100 px-1 py-0.2 rounded-md">
                                                        ⚠️ نواقص: {missing.join('، ')}
                                                    </span>
                                                )}
                                                {info && info.marked && (
                                                    <span title={info.types.map(statusButtonLabel).join('، ')} className="text-[10px] font-bold self-start whitespace-nowrap bg-amber-50 text-amber-800 border border-amber-300 px-1 py-0.5 rounded-md">
                                                        ⚠️ إجازة {info.leaveDays} يوماً
                                                    </span>
                                                )}
                                            </div>
                                        </td>
                                        <td className="px-4 py-3">{s.jobNumber}</td>
                                        <td className="px-4 py-3">{s.jobTitle}</td>
                                        <td className="px-4 py-3">
                                            <span className={`px-3 py-1 rounded-full text-sm font-bold ${statusStyle(resolvedStatus).badge}`}>
                                                {statusButtonLabelWithIcon(resolvedStatus)}
                                            </span>
                                            {/* مدى الفترة السارية تحت الشارة، والنقر يفتح السجل كاملاً. المنتهية لا تُبقي أثراً (قرار المستخدم) */}
                                            {periodsOf(s).length > 0 && activeNow && !activeNow.legacy && (
                                                <button
                                                    type="button"
                                                    onClick={() => setPeriodHistoryEmpId(s.id)}
                                                    title="عرض سجل الفترات المؤرخة لهذا المنتسب"
                                                    className="mt-1 mx-auto block text-[11px] font-bold text-[color:var(--ink-2)] hover:text-brand-700 hover:underline cursor-pointer"
                                                >
                                                    📅 {periodSpanJsx(activeNow)}
                                                </button>
                                            )}
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </FreezePane>
                )}
            </div>
        </div>
    );
};
