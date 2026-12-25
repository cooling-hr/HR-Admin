import React from 'react';
import { getThreeName } from '../../core/arabic';
import { localDateStr } from '../../core/dates';
import { getMissingFields } from '../../domain/employees';
import { STATUS_BUTTON_GROUPS, STATUS_BUTTON_VALUES, statusButtonLabelWithIcon, statusButtonLabel, statusStyle, getActivePeriod, periodsOf } from '../../domain/periods';
import { isThreeShiftOn } from '../../domain/workHistory';
import { Button } from '../../ui/Button';
import { EmptySearch } from '../../ui/EmptySearch';
import { PageHeader } from '../../ui/PageHeader';
import { StickyBar } from '../../ui/StickyBar';
import { FreezePane } from '../../ui/FreezePane';
import { HEAD_CELL } from '../../ui/toolbarStyles';
import { StaffToolbar } from './StaffToolbar';

// الجدول المشترك لتبويبات الملاك (الكل، الصباحي، المناوبين، العقود، التقييم):
// جدول واحد تتبدّل أعمدته وفلاتره بشرط view. الحالة والمنطق في StaffSystem؛ هذا المكوّن
// يرسم فقط ويستلم ما يحتاجه عبر ctx صريح.
export const StaffListScreen = ({ ctx }) => {
    const { staffFilter, setStaffFilter, openNewEmployee, authorizeEmployeeDelete, changeStatus, current, currentUserName, exportStandardExcel, logAuditEvent, openEditModal, periodSpanJsx, openStaffPreview, downloadStaffExcel, setPeriodHistoryEmpId, setShowPrintForm, setStaff, setEvalMonth, evalMonth, evaluationInfo, staff, staffRaw, stats, updateTombstones, view, search, setSearch } = ctx;
    const emptySearch = !!search && current.length === 0;
    const screenName = { evaluation: 'التقييم', morning: 'الملاك الصباحي', shift: 'المناوبين', contract: 'العقود' }[view] || 'الملاك';
    return (
        <div className="space-y-4">
            {/* البحث في الشريط العلوي (TopBar + features/shell/GlobalSearch)، لا هنا: يبقى ظاهراً مع التمرير كبحث الوحدات. */}

            {/* بلا overflow-hidden: وإلا تعطّل ثبات الشريط ورأس الجدول */}
            <div className="bg-[var(--surface)] border border-[color:var(--border)] rounded-xl shadow-sm pb-2">
                <div className="px-4 pt-3">
                <PageHeader
                    compact
                    accent={view === 'evaluation' ? 'amber' : 'blue'}
                    icon={view === 'evaluation' ? 'star' : 'users'}
                    title={view === 'evaluation' ? 'التقييم' : 'الملاك'}
                    description={
                        (view === 'evaluation' && 'يُحذف من غطّت إجازته الطويلة كل أيام الدوام في الشهر، ومن حضر ولو يوماً يظهر واسمه مؤشَّر.') ||
                        (view === 'morning' && 'الاسم الثلاثي فقط') ||
                        (view === 'contract' && `عقود 315: ${stats.contract315} · عقود المحافظة: ${stats.contractGov}${stats.contractUnclassified ? ` · غير مصنّف: ${stats.contractUnclassified}` : ''}`) ||
                        (view === 'shift' && 'مرتب حسب الوحدات') ||
                        undefined
                    }
                />
                </div>

                <StickyBar>
                    <StaffToolbar ctx={{ staffFilter, setStaffFilter, openNewEmployee, stats, view, current, setShowPrintForm, exportStandardExcel, openStaffPreview, downloadStaffExcel, evalMonth, setEvalMonth }} />
                </StickyBar>

                {emptySearch ? (
                    <EmptySearch query={search} screen={screenName} onClear={() => setSearch('')} />
                ) : (
                <FreezePane label="جدول المنتسبين">
                    <table className="w-full">
                        <thead data-freeze-head="" className="bg-[var(--surface-muted)] text-[color:var(--ink-2)] text-xs font-bold">
                            <tr>
                                <th className={`${HEAD_CELL} px-4 py-3 text-right`}>ت</th>
                                <th className={`${HEAD_CELL} px-4 py-3 text-right`}>الاسم</th>
                                <th className={`${HEAD_CELL} px-4 py-3 text-right`}>الرقم</th>
                                <th className={`${HEAD_CELL} px-4 py-3 text-right`}>الوظيفة</th>
                                {view === 'shift' && (
                                    <th className={`${HEAD_CELL} px-4 py-3 text-right`}>نوع المناوبة</th>
                                )}
                                <th className={`${HEAD_CELL} px-4 py-3 text-right`}>الحالة</th>
                            </tr>
                        </thead>
                        <tbody>
                            {current.map((s, i) => {
                                // حساب نوع المناوبة
                                const shiftType = s.workType === 'مناوب' ? 
                                    (isThreeShiftOn(s, localDateStr()) ? 'ثلاثية' : 'ثنائية') 
                                    : '';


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
                                                {view === 'all' && (
                                                    <Button
                                                        variant="danger"
                                                        size="sm"
                                                        onClick={() => {
                                                            if (!authorizeEmployeeDelete()) return;
                                                            const firstName = s.name.split(' ')[0];
                                                            if (confirm(`⚠️ هل أنت متأكد من حذف الموظف؟\n\nالموظف: ${s.name}\nالرقم الوظيفي: ${s.jobNumber}\n\n⚠️ هذه العملية لا يمكن التراجع عنها!`)) {
                                                                const userInput = prompt(`⚠️⚠️ تأكيد نهائي ⚠️⚠️\n\nأنت على وشك حذف: ${s.name}\n\nاكتب اسم الموظف الأول (${firstName}) للتأكيد:`);
                                                                if (userInput === firstName) {
                                                                    // القيد بعد التأكيد النهائي لا قبله: السجل غير قابل للتصحيح
                                                                    logAuditEvent('delete_employee:' + (s.jobNumber || s.id), currentUserName);
                                                                    updateTombstones({ addEmployees: [{ job: s.jobNumber, name: s.name }] });
                                                                    setStaff(staffRaw.filter(emp => emp.id !== s.id));
                                                                    alert('✅ تم حذف الموظف من النظام');
                                                                } else {
                                                                    alert('❌ تم إلغاء عملية الحذف\n\nالاسم المدخل غير مطابق.');
                                                                }
                                                            }
                                                        }}
                                                        title="حذف الموظف"
                                                        aria-label="حذف الموظف"
                                                    >
                                                        🗑️
                                                    </Button>
                                                )}
                                            </div>
                                            {(() => {
                                                const missing = getMissingFields(s);
                                                if (missing.length > 0) {
                                                    return (
                                                        <span className="text-[10px] text-red-700 font-bold self-start bg-red-50 border border-red-100 px-1 py-0.2 rounded-md">
                                                            ⚠️ نواقص: {missing.join('، ')}
                                                        </span>
                                                    );
                                                }
                                                return null;
                                            })()}
                                            {view === 'evaluation' && (() => {
                                                const info = evaluationInfo.get(s.id);
                                                if (!info || !info.marked) return null;
                                                return (
                                                    <span title={info.types.map(statusButtonLabel).join('، ')} className="text-[10px] font-bold self-start whitespace-nowrap bg-amber-50 text-amber-800 border border-amber-300 px-1 py-0.5 rounded-md">
                                                        ⚠️ إجازة {info.leaveDays} يوماً
                                                    </span>
                                                );
                                            })()}
                                        </div>
                                    </td>
                                    <td className="px-4 py-3">{s.jobNumber}</td>
                                    <td className="px-4 py-3">{s.jobTitle}</td>
                                    {view === 'shift' && (
                                        <td className="px-4 py-3 text-center">
                                            <span className={`px-3 py-1 rounded-full text-sm font-bold ${
                                                shiftType === 'ثلاثية' ? 'bg-purple-100 text-purple-700' : 
                                                shiftType === 'ثنائية' ? 'bg-orange-100 text-orange-700' : 
                                                'bg-[var(--surface-muted)] text-[color:var(--ink-2)]'
                                            }`}>
                                                {shiftType || 'غير محدد'}
                                            </span>
                                        </td>
                                    )}
                                    <td className="px-4 py-3">
                                        {(() => {
                                            // الحالة المعروضة يجب أن تعكس الفترة الفعلية السارية اليوم، لا حقل
                                            // emp.status الخام وحده — دمج قاعدة بيانات خارجية (Excel) قد يُحدِّث
                                            // هذا الحقل مباشرة بمعزل عن الفترات المؤرَّخة، فيُظهر حالة قديمة/خاطئة
                                            // بينما الفترة الحقيقية (وكل ما يعتمد عليها: الموقف اليومي، الماء)
                                            // ما تزال صحيحة تماماً.
                                            const resolvedStatus = (getActivePeriod(s, localDateStr()) || {}).type || s.status || 'نشط';
                                            return view === 'all' ? (
                                                <select value={resolvedStatus} onChange={(e) => changeStatus(s.id, e.target.value)}
                                                    className={`px-3 py-1 rounded-full text-sm font-bold border-2 cursor-pointer ${statusStyle(resolvedStatus).badge}`}>
                                                    {!STATUS_BUTTON_VALUES.includes(resolvedStatus) && (
                                                        <option value={resolvedStatus} className={statusStyle(resolvedStatus).option}>{statusButtonLabelWithIcon(resolvedStatus)}</option>
                                                    )}
                                                    {STATUS_BUTTON_GROUPS.map((g, gi) => {
                                                        const opts = g.options.map(o => <option key={o.value} value={o.value} className={statusStyle(o.value).option}>{statusStyle(o.value).icon} {o.label}</option>);
                                                        return g.label ? <optgroup key={gi} label={g.label}>{opts}</optgroup> : <React.Fragment key={gi}>{opts}</React.Fragment>;
                                                    })}
                                                </select>
                                            ) : (
                                                <span className={`px-3 py-1 rounded-full text-sm font-bold ${statusStyle(resolvedStatus).badge}`}>
                                                    {statusButtonLabelWithIcon(resolvedStatus)}
                                                </span>
                                            );
                                        })()}
                                        {(() => {
                                            // مدى الفترة السارية تحت الشارة: يُقرأ بلا نقرة، والنقر يفتح السجل كاملاً
                                            const periodList = periodsOf(s);
                                            if (periodList.length === 0) return null;
                                            const activeNow = getActivePeriod(s, localDateStr());
                                            // الرابط لا يظهر إلا لفترة سارية اليوم: الفترة المنتهية لا تُبقي أثراً تحت الحالة (قرار المستخدم)
                                            if (!activeNow || activeNow.legacy) return null;
                                            return (
                                                <button
                                                    type="button"
                                                    onClick={() => setPeriodHistoryEmpId(s.id)}
                                                    title="عرض سجل الفترات المؤرخة لهذا المنتسب"
                                                    className="mt-1 mx-auto block text-[11px] font-bold text-[color:var(--ink-2)] hover:text-brand-700 hover:underline cursor-pointer"
                                                >
                                                    📅 {periodSpanJsx(activeNow)}
                                                </button>
                                            );
                                        })()}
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
