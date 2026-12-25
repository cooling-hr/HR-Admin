import React from 'react';
import { Button } from '../../ui/Button';
import { FilterPills } from '../../ui/FilterPills';
import { MonthStepper } from '../../ui/MonthStepper';
import { OutputButtons } from '../../ui/OutputButtons';
import { TOUCH } from '../../ui/toolbarStyles';

// شريط تبويبات الملاك والتقييم الثابت: أدوات التبويب ومخرجا المعروض
export const StaffToolbar = ({ ctx }) => {
    const { staffFilter, setStaffFilter, openNewEmployee, stats, view, current, setShowPrintForm, exportStandardExcel, openStaffPreview, downloadStaffExcel, evalMonth, setEvalMonth } = ctx;
    const isStaff = ['all', 'morning', 'shift', 'contract'].includes(view);
    const count = <span className="flex-shrink-0 whitespace-nowrap text-xs font-black text-[color:var(--ink-2)]">{current.length} موظفاً</span>;

    return (
        <div className="px-3 py-2 space-y-1.5">
            {/* حبّات الملاك وزر الإضافة أول الشريط، وتلتف بقية الأدوات تحتها حين يضيق السطر */}
            <div className="flex flex-wrap items-center gap-2">
                {isStaff && (
                    <div className="flex items-center gap-2 min-w-0 max-w-full">
                        {/* على الهاتف الحبّات تنزلق، وزر الإضافة ثابت */}
                        <div className="min-w-0 overflow-x-auto p-0.5">
                            <FilterPills
                                ariaLabel="تصفية الملاك"
                                value={staffFilter}
                                onChange={setStaffFilter}
                                options={[
                                    { value: 'all', label: `الكل (${stats.total})` },
                                    { value: 'morning', label: `صباحي (${stats.morning})` },
                                    { value: 'shift', label: `مناوب (${stats.shift})` },
                                    { value: 'contract', label: `عقود (${stats.contract})` }
                                ]}
                            />
                        </div>
                        <Button size="sm" onClick={openNewEmployee} className="flex-shrink-0">
                            <span aria-hidden="true" className="text-green-600 text-base leading-none font-black">+</span>
                            <span>إضافة<span className="sr-only sm:not-sr-only"> موظف</span></span>
                        </Button>
                    </div>
                )}
                <div className="flex-1 min-w-[min(18rem,100%)] flex items-center gap-2">
                <div className="flex-1 min-w-0 overflow-x-auto p-0.5">
                    {/* مع محدّد الشهر ينزل العدد تحته على الهاتف بدل أن يُقصّ */}
                    <div className={`flex items-center gap-1.5 ${view === 'evaluation' ? 'flex-wrap' : ''}`}>
                        {view === 'evaluation' && <MonthStepper value={evalMonth} onChange={setEvalMonth} ariaLabel="شهر التقييم" />}
                        {count}
                        {view === 'all' && (
                            <>
                                <Button variant="ghost" size="sm" onClick={() => setShowPrintForm(true)} className={TOUCH} title="استمارة ورقية فارغة للتعبئة اليدوية">
                                    📄 استمارة موظف فارغة
                                </Button>
                                <Button variant="ghost" size="sm" onClick={exportStandardExcel} className={TOUCH} title="كل المنتسبين بالأعمدة السبعة عشر المعتمدة، بلا أثر للتصفية">
                                    📑 جدول قياسي
                                </Button>
                            </>
                        )}
                    </div>
                </div>
                <OutputButtons onExcel={downloadStaffExcel} onPrint={openStaffPreview} disabled={current.length === 0} />
                </div>
            </div>
        </div>
    );
};
