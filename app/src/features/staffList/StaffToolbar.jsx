import React from 'react';
import { localDateStr } from '../../core/dates';
import { Button } from '../../ui/Button';
import { DateField } from '../../ui/DatePicker';
import { FilterPills } from '../../ui/FilterPills';
import { MonthStepper } from '../../ui/MonthStepper';
import { OutputButtons } from '../../ui/OutputButtons';
import { TOUCH } from '../../ui/toolbarStyles';

// شريط تبويبات الملاك الثابت: أدوات التبويب ومخرجا المعروض، ولتجهيزات السلامة صف ثانٍ للتحديث الجماعي
export const StaffToolbar = ({ ctx }) => {
    const { staffFilter, setStaffFilter, openNewEmployee, stats, view, current, setShowPrintForm, exportStandardExcel, openStaffPreview, downloadStaffExcel, evalMonth, setEvalMonth, waterMonth, setWaterMonth, safetyFilter, setSafetyFilter, safetyGroupCounts, applySafetyDate, bulkSafetyDate, setBulkSafetyDate, canEdit, selectedSafetyIds, setSelectedSafetyIds, safetyUndo, setSafetyUndo, undoSafetyDate } = ctx;
    const isWater = view === 'maa' || view === 'maaMorning' || view === 'maaShift';
    const isSafety = view === 'safety';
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
                    <div className={`flex items-center gap-1.5 ${isWater || view === 'evaluation' ? 'flex-wrap' : ''}`}>
                        {isSafety ? (
                            <FilterPills
                                ariaLabel="فلتر حالة التجهيز"
                                value={safetyFilter}
                                onChange={setSafetyFilter}
                                options={[
                                    { value: 'all', label: `الكل (${safetyGroupCounts.all})` },
                                    { value: 'renewal', label: `مستحقو التجديد (${safetyGroupCounts.renewal})`, title: 'جُهِّزوا سابقاً وحان تجديد البدلة أو الحذاء أو اقترب' },
                                    { value: 'never', label: `غير مجهزين سابقاً (${safetyGroupCounts.never})`, title: 'لا تاريخ تجهيز مسجَّل لهم' }
                                ]}
                            />
                        ) : (
                            <>
                                {view === 'evaluation' && <MonthStepper value={evalMonth} onChange={setEvalMonth} ariaLabel="شهر التقييم" />}
                                {isWater && <MonthStepper value={waterMonth} onChange={setWaterMonth} ariaLabel="شهر قائمة الماء" />}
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
                            </>
                        )}
                    </div>
                </div>
                <OutputButtons onExcel={downloadStaffExcel} onPrint={openStaffPreview} disabled={current.length === 0} />
                </div>
            </div>

            {isSafety && (
                <div className="flex flex-nowrap sm:flex-wrap items-center gap-1.5 overflow-x-auto sm:overflow-visible p-0.5">
                    <label htmlFor="bulk-safety-date" className="flex-shrink-0 whitespace-nowrap text-xs font-bold text-[color:var(--ink-2)]">📅 تاريخ التجهيز</label>
                    <div className="flex-shrink-0 flex items-center h-10 sm:h-auto border border-[color:var(--border-strong)] focus-within:border-[color:var(--action)] focus-within:ring-2 focus-within:ring-[color:var(--action)] bg-[var(--surface)] rounded-xl px-2 py-1.5">
                        <DateField
                            id="bulk-safety-date" clearable
                            placeholder="YYYY-MM-DD"
                            value={bulkSafetyDate}
                            onChange={setBulkSafetyDate}
                            className="w-32 outline-none font-bold text-[color:var(--ink)] text-sm bg-transparent"
                        />
                    </div>
                    <Button variant="ghost" size="sm" onClick={() => setBulkSafetyDate(localDateStr())} className={TOUCH}>
                        اليوم
                    </Button>
                    <Button
                        variant="primary"
                        size="sm"
                        className={TOUCH}
                        onClick={() => {
                            if (!canEdit('safety')) {
                                alert('⛔ عذراً، ليس لديك صلاحية تعديل بيانات وتجهيزات السلامة المهنية!\nتم منحك صلاحية العرض والاطلاع والطباعة فقط.');
                                return;
                            }
                            if (selectedSafetyIds.length === 0) {
                                alert('⚠️ يرجى تحديد موظف واحد على الأقل من الجدول أولاً!');
                                return;
                            }
                            const dateVal = bulkSafetyDate.trim();
                            if (!dateVal) {
                                alert('⚠️ يرجى إدخال أو اختيار تاريخ التجهيز أولاً!');
                                return;
                            }
                            // الصيغة وحدها تقبل تاريخاً مستحيلاً مثل 2025-02-31 — يُتحقَّق أنه يوم حقيقي في التقويم
                            const [dy, dm, dd] = dateVal.split('-').map(Number);
                            const asDate = new Date(dy, dm - 1, dd);
                            if (!/^\d{4}-\d{2}-\d{2}$/.test(dateVal) || asDate.getFullYear() !== dy || asDate.getMonth() !== dm - 1 || asDate.getDate() !== dd) {
                                alert('⚠️ يرجى إدخال التاريخ بالصيغة الصحيحة (السنة-الشهر-اليوم) مثل: 2024-08-26');
                                return;
                            }

                            if (confirm(`❓ هل أنت متأكد من تحديث تاريخ التجهيز لـ (${selectedSafetyIds.length}) موظف محدد إلى: ${dateVal}؟`)) {
                                applySafetyDate(selectedSafetyIds, dateVal);
                                setSelectedSafetyIds([]);
                                alert('✅ تم تحديث تاريخ التجهيز للموظفين المحددين بنجاح!\nيمكنك التراجع عنه من زر «تراجع» في هذا الشريط.');
                            }
                        }}
                    >
                        <span>⚙️ تطبيق على ({selectedSafetyIds.length}) موظف</span>
                    </Button>
                    <Button
                        variant="danger"
                        size="sm"
                        className={TOUCH}
                        onClick={() => {
                            if (!canEdit('safety')) {
                                alert('⛔ عذراً، ليس لديك صلاحية تعديل بيانات وتجهيزات السلامة المهنية!');
                                return;
                            }
                            if (selectedSafetyIds.length === 0) {
                                alert('⚠️ يرجى تحديد موظف واحد على الأقل من الجدول أولاً!');
                                return;
                            }
                            if (confirm(`❓ مسح تاريخ التجهيز لـ (${selectedSafetyIds.length}) موظف محدد؟\nسيعودون إلى «غير مجهز سابقاً».`)) {
                                applySafetyDate(selectedSafetyIds, '');
                                setSelectedSafetyIds([]);
                            }
                        }}
                        title="إلغاء تاريخ التجهيز المسجَّل للموظفين المحددين"
                    >
                        <span>🗑️ مسح التاريخ</span>
                    </Button>
                    {selectedSafetyIds.length > 0 && (
                        <Button variant="ghost" size="sm" onClick={() => setSelectedSafetyIds([])} className={TOUCH}>
                            ✕ إلغاء التحديد
                        </Button>
                    )}
                    {safetyUndo ? (
                        <>
                            <span className="flex-shrink-0 whitespace-nowrap text-xs font-bold text-[color:var(--ink)]">
                                آخر تعديل: {safetyUndo.applied ? `تاريخ التجهيز ${safetyUndo.applied}` : 'مسح تاريخ التجهيز'} لـ ({safetyUndo.count}) موظف
                            </span>
                            <Button variant="secondary" size="sm" onClick={undoSafetyDate} className={TOUCH}>
                                ↩️ تراجع
                            </Button>
                            <Button variant="ghost" size="sm" onClick={() => setSafetyUndo(null)} className={TOUCH} title="إخفاء الرسالة وزر التراجع، ويبقى التعديل محفوظاً" aria-label="إخفاء رسالة آخر تعديل وزر التراجع">
                                ✕
                            </Button>
                        </>
                    ) : selectedSafetyIds.length === 0 && (
                        <span className="flex-shrink-0 whitespace-nowrap text-xs text-[color:var(--ink-2)]">حدّد الموظفين من الجدول ثم اختر التاريخ</span>
                    )}
                </div>
            )}
        </div>
    );
};
