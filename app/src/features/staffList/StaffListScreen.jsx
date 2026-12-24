import React from 'react';
import { getThreeName } from '../../core/arabic';
import { localDateStr } from '../../core/dates';
import { getMissingFields } from '../../domain/employees';
import { STATUS_BUTTON_GROUPS, STATUS_BUTTON_VALUES, statusButtonLabelWithIcon, statusButtonLabel, statusStyle, getActivePeriod, periodsOf } from '../../domain/periods';
import { getSafetyStatus } from '../../domain/safety';
import { isThreeShiftOn } from '../../domain/workHistory';
import { Icon } from '../../ui/Icon';
import { DateField } from '../../ui/DatePicker';
import { Button } from '../../ui/Button';
import { PageHeader } from '../../ui/PageHeader';
import { FilterPills } from '../../ui/FilterPills';
import { MonthPicker } from '../../ui/MonthPicker';
import { WaterRowAdjust } from './WaterAdjustPanel';
import { WaterMonthBar, WATER_EXCLUSION_NOTE } from '../water/WaterMonthBar';

// الجدول المشترك لتبويبات الملاك (الكل، الصباحي، المناوبين، العقود، التقييم، الماء، السلامة):
// جدول واحد تتبدّل أعمدته وفلاتره بشرط view. الحالة والمنطق في StaffSystem؛ هذا المكوّن
// يرسم فقط ويستلم ما يحتاجه عبر ctx صريح.
export const StaffListScreen = ({ ctx }) => {
    const { applySafetyDate, authorizeEmployeeDelete, autoWaterExclusionReason, setWaterAdjust, bulkSafetyDate, canEdit, changeStatus, current, currentUserName, exportStandardExcel, logAuditEvent, openEditModal, periodSpanJsx, preparePreview, safetyFilter, safetyGroupCounts, safetyUndo, selectedSafetyIds, setBulkSafetyDate, setPeriodHistoryEmpId, setSafetyFilter, setSafetyUndo, setSelectedSafetyIds, setShowPrintForm, setStaff, setWaterMonth, setEvalMonth, evalMonth, evaluationInfo, staff, staffRaw, stats, undoSafetyDate, updateTombstones, view, waterMonth } = ctx;
    return (
        <div className="space-y-4">
            {/* البحث في الشريط العلوي (AppNav + ui/SearchBox)، لا هنا: يبقى ظاهراً مع التمرير كبحث الوحدات. */}

            <div className="bg-[var(--surface)] border border-[color:var(--border)] rounded-xl shadow-sm overflow-hidden">
                <div className="px-6 pt-6">
                <PageHeader
                    accent={{ evaluation: 'amber', maa: 'sky', maaMorning: 'sky', maaShift: 'sky', safety: 'orange' }[view] || 'blue'}
                    icon={{ all: 'users', morning: 'users', shift: 'users', contract: 'users', evaluation: 'star', maa: 'droplet', maaMorning: 'droplet', maaShift: 'droplet', safety: 'shield-check' }[view]}
                    title={{ all: 'الملاك', morning: 'الملاك', shift: 'الملاك', contract: 'الملاك', evaluation: 'التقييم', maa: 'الماء', maaMorning: 'الماء', maaShift: 'الماء', safety: 'تجهيزات السلامة' }[view]}
                    description={
                        (view === 'maa' && 'استبعاد من كان في دورة أو إيفاد الشهر السابق، ومن بلغت إجازته أو غيابه نصف أيام العمل الفعلية في الشهر فأكثر، ومن استُثني دائماً') ||
                        (view === 'evaluation' && 'حذف من لم يحضر في الشهر بسبب إجازة طويلة، وتأشير من له إجازة طويلة فيه') ||
                        (view === 'morning' && 'الاسم الثلاثي فقط') ||
                        (view === 'contract' && `عقود 315: ${stats.contract315} · عقود المحافظة: ${stats.contractGov}${stats.contractUnclassified ? ` · غير مصنّف: ${stats.contractUnclassified}` : ''}`) ||
                        (view === 'shift' && 'مرتب حسب الوحدات') ||
                        undefined
                    }
                    meta={<span className="text-xs font-bold px-2 py-0.5 rounded-full bg-[var(--surface-muted)] text-[color:var(--ink-2)]">{current.length} موظف</span>}
                    actions={
                        <>
                            <Button variant={view === 'safety' ? 'secondary' : 'primary'} onClick={preparePreview}>
                                <Icon name="eye" className="w-4 h-4" /> <span>معاينة وتصدير</span>
                            </Button>
                            {view === 'all' && (
                                <Button variant="secondary" onClick={exportStandardExcel}>
                                    <Icon name="file-spreadsheet" className="w-4 h-4" /> <span>تصدير جدول قياسي Excel</span>
                                </Button>
                            )}
                            {view === 'all' && (
                                <Button variant="secondary" onClick={() => setShowPrintForm(true)} title="استمارة ورقية فارغة للتعبئة اليدوية">
                                    <span aria-hidden="true">🖨️</span> <span>طباعة استمارة موظف</span>
                                </Button>
                            )}
                        </>
                    }
                />
                </div>

                {view === 'safety' && (
                    <div className="mx-6 mb-4 max-w-full overflow-x-auto no-print">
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
                    </div>
                )}

                {view === 'evaluation' && (
                    <div className="mx-6 mb-3 p-3 bg-[var(--surface-muted)] border border-[color:var(--border)] rounded-xl flex flex-wrap items-center gap-3 no-print">
                        <label htmlFor="eval-month-input" className="text-xs font-black text-[color:var(--ink)]">⭐ شهر التقييم:</label>
                        <MonthPicker
                            id="eval-month-input"
                            value={evalMonth}
                            onChange={setEvalMonth}
                            ariaLabel="شهر التقييم"
                            className="border border-[color:var(--border-strong)] bg-[var(--surface)] text-[color:var(--ink)] rounded-lg px-3 py-1.5 text-xs font-bold outline-none focus-visible:border-[color:var(--action)] focus-visible:ring-2 focus-visible:ring-[color:var(--action)]"
                        />
                        <span className="text-[11px] text-[color:var(--ink-2)] font-bold">
                            يُحذف من غطّت إجازته الطويلة كل أيام الدوام في الشهر، ومن حضر ولو يوماً يظهر واسمه مؤشَّر.
                        </span>
                    </div>
                )}

                {(view === 'maa' || view === 'maaMorning' || view === 'maaShift') && (
                    <WaterMonthBar waterMonth={waterMonth} setWaterMonth={setWaterMonth} note={WATER_EXCLUSION_NOTE} />
                )}

                {view === 'safety' && (
                    <div className="mx-6 bg-[var(--surface)] border border-[color:var(--border)] p-4 rounded-xl mb-6 flex flex-wrap gap-4 items-center justify-between no-print">
                        <div className="flex items-center gap-3">
                            <div className="text-3xl">📅</div>
                            <div>
                                <h4 className="font-bold text-[color:var(--ink)] text-sm">التحديث الجماعي لتاريخ التجهيز</h4>
                                <p className="text-xs text-[color:var(--ink-2)] mt-0.5">
                                    حدد الموظفين من الجدول بالأسفل، ثم اختر التاريخ واضغط تطبيق.
                                </p>
                            </div>
                        </div>
                        <div className="flex items-center gap-2 flex-wrap">
                            <div className="flex items-center gap-1.5 bg-[var(--surface)] border border-[color:var(--border-strong)] focus-within:border-[color:var(--action)] rounded-lg px-2 py-1.5">
                                <label htmlFor="bulk-safety-date" className="text-sm text-[color:var(--ink-2)]">التاريخ:</label>
                                <DateField 
                                    id="bulk-safety-date" clearable
                                    placeholder="YYYY-MM-DD"
                                    value={bulkSafetyDate}
                                    onChange={setBulkSafetyDate}
                                    className="w-32 outline-none font-bold text-[color:var(--ink)] text-sm bg-transparent"
                                />
                                <Button variant="ghost" size="sm" onClick={() => setBulkSafetyDate(localDateStr())}>
                                    اليوم
                                </Button>
                            </div>
                            <Button
                                variant="primary"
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
                        </div>
                        {safetyUndo && (
                            <div className="w-full flex flex-wrap items-center justify-between gap-2 bg-[var(--surface-muted)] border border-[color:var(--border)] rounded-lg px-3 py-2 text-sm">
                                <span className="font-bold text-[color:var(--ink)]">
                                    آخر تعديل: {safetyUndo.applied ? `تاريخ التجهيز ${safetyUndo.applied}` : 'مسح تاريخ التجهيز'} لـ ({safetyUndo.count}) موظف
                                </span>
                                <div className="flex items-center gap-2">
                                    <Button variant="secondary" size="sm" onClick={undoSafetyDate}>
                                        ↩️ تراجع
                                    </Button>
                                    <Button variant="ghost" size="sm" onClick={() => setSafetyUndo(null)} aria-label="إخفاء">
                                        ✕
                                    </Button>
                                </div>
                            </div>
                        )}
                    </div>
                )}

                <div className="overflow-x-auto">
                    {view === 'safety' ? (
                        // جدول خاص لتجهيزات السلامة - 8 أعمدة مطور بالكامل للـ V5 - 8 أعمدة مطور بالكامل للـ V5
                        <table className="w-full">
                            <thead className="bg-[var(--surface-muted)] text-[color:var(--ink-2)] text-xs font-bold">
                                <tr>
                                    <th className="px-4 py-3 text-right w-12 no-print">
                                        <input type="checkbox" 
                                            checked={current.length > 0 && current.every(s => selectedSafetyIds.includes(s.id))}
                                            onChange={(e) => {
                                                if (e.target.checked) {
                                                    setSelectedSafetyIds(current.map(s => s.id));
                                                } else {
                                                    setSelectedSafetyIds([]);
                                                }
                                            }}
                                            className="accent-indigo-600 w-4 h-4 cursor-pointer" />
                                    </th>
                                    <th className="px-4 py-3 text-right">ت</th>
                                    <th className="px-4 py-3 text-right">الرقم الوظيفي</th>
                                    <th className="px-4 py-3 text-right">الأسم الثلاثي</th>
                                    <th className="px-4 py-3 text-right">العنوان الوظيفي</th>
                                    <th className="px-4 py-3 text-right">قياس البدله</th>
                                    <th className="px-4 py-3 text-right">قياس حذاء السلامة</th>
                                    <th className="px-4 py-3 text-right">تاريخ آخر تجهيز</th>
                                    <th className="px-4 py-3 text-right">حالة التجديد والفعالية</th>
                                </tr>
                            </thead>
                            <tbody>
                                {current.map((s, i) => {
                                    const safetyStatus = getSafetyStatus(s.lastSafetyDelivery);
                                    const isRowSelected = selectedSafetyIds.includes(s.id);
                                    return (
                                        <tr key={s.id} className={`border-b border-[color:var(--border)] hover:bg-[var(--surface-muted)] transition ${isRowSelected ? 'bg-[var(--action-tint)]' : ''}`}>
                                            <td className="px-4 py-3 no-print">
                                                <input type="checkbox"
                                                    checked={isRowSelected}
                                                    onChange={(e) => {
                                                        if (e.target.checked) {
                                                            setSelectedSafetyIds([...selectedSafetyIds, s.id]);
                                                        } else {
                                                            setSelectedSafetyIds(selectedSafetyIds.filter(id => id !== s.id));
                                                        }
                                                    }}
                                                    className="accent-indigo-600 w-4 h-4 cursor-pointer" />
                                            </td>
                                            <td className="px-4 py-3">{i + 1}</td>
                                            <td className="px-4 py-3 font-mono text-[color:var(--ink)] font-semibold">{s.jobNumber}</td>
                                            <td className="px-4 py-3">
                                                <span className="font-bold text-[color:var(--ink)]">{getThreeName(s.name)}</span>
                                            </td>
                                            <td className="px-4 py-3 text-[color:var(--ink-2)]">{s.jobTitle}</td>
                                            <td className="px-4 py-3 text-center">
                                                <span className="px-2 py-1 bg-[var(--surface-muted)] text-[color:var(--ink)] rounded font-bold">
                                                    {s.uniformSize || '—'}
                                                </span>
                                            </td>
                                            <td className="px-4 py-3 text-center">
                                                <span className="px-2 py-1 bg-[var(--surface-muted)] text-[color:var(--ink)] rounded font-bold">
                                                    {s.shoeSafetySize || '—'}
                                                </span>
                                            </td>
                                            <td className="px-4 py-3 font-semibold text-[color:var(--ink-2)]">
                                                {s.lastSafetyDelivery || '—'}
                                            </td>
                                            <td className="px-4 py-3">
                                                <span className={`px-2.5 py-1 border rounded-lg text-xs font-black shadow-sm ${safetyStatus.color}`}>
                                                    {safetyStatus.label}
                                                </span>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    ) : (
                        // الجدول العام لبقية التبويبات
                    <table className="w-full">
                        <thead className="bg-[var(--surface-muted)] text-[color:var(--ink-2)] text-xs font-bold">
                            <tr>
                                <th className="px-4 py-3 text-right">ت</th>
                                <th className="px-4 py-3 text-right">الاسم</th>
                                <th className="px-4 py-3 text-right">الرقم</th>
                                <th className="px-4 py-3 text-right">الوظيفة</th>
                                {view === 'safety' && (
                                    <>
                                        <th className="px-4 py-3 text-right">قياس البدله</th>
                                        <th className="px-4 py-3 text-right">قياس حذاء السلامة</th>
                                    </>
                                )}
                                {view === 'maa' && (
                                    <th className="px-4 py-3 text-right">نوع المناوبة</th>
                                )}

                                {view === 'shift' && (
                                    <th className="px-4 py-3 text-right">نوع المناوبة</th>
                                )}
                                {view !== 'safety' && (
                                    <th className="px-4 py-3 text-right">الحالة</th>
                                )}
                                {view.startsWith('maa') && (
                                    <th className="px-4 py-3 text-right no-print">تعديل القائمة</th>
                                )}
                            </tr>
                        </thead>
                        <tbody>
                            {view === 'maa' ? (
                                <>
                                {/* الصباحي */}
                                {current.filter(s => s.workType === 'صباحي').length > 0 && (
                                    <>
                                    <tr className="bg-[var(--surface-muted)]">
                                        <td colSpan="7" className="px-4 py-2 font-bold text-center text-[color:var(--ink)]">
                                            ━━━ صباحي ━━━
                                        </td>
                                    </tr>
                                    {current.filter(s => s.workType === 'صباحي').map((s, idx) => {
                                        const globalIndex = current.indexOf(s);


        return (
                                        <tr key={s.id} className="border-b border-[color:var(--border)] hover:bg-[var(--surface-muted)]">
                                            <td className="px-4 py-3">{globalIndex + 1}</td>
                                            <td className="px-4 py-3">
                                                <span className="font-bold text-[color:var(--action-ink)]">{getThreeName(s.name)}</span>
                                            </td>
                                            <td className="px-4 py-3">{s.jobNumber}</td>
                                            <td className="px-4 py-3">{s.jobTitle}</td>
                                            <td className="px-4 py-3"></td>
                                            <td className="px-4 py-3">
                                                <span className="px-3 py-1 rounded-full text-sm font-bold bg-green-100 text-green-800">
                                                    {s.status}
                                                </span>
                                            </td>
                                            <td className="px-4 py-3 no-print"><WaterRowAdjust emp={s} waterMonth={waterMonth} setWaterAdjust={setWaterAdjust} canAdjust={canEdit('staffMaster')} autoWaterExclusionReason={autoWaterExclusionReason} /></td>
                                        </tr>
                                        );
                                    })}
                                    </>
                                )}

                                {/* المناوبين */}
                                {current.filter(s => s.workType === 'مناوب').length > 0 && (
                                    <>
                                    <tr className="bg-[var(--surface-muted)]">
                                        <td colSpan="7" className="px-4 py-2 font-bold text-center text-[color:var(--ink)]">
                                            ━━━ مناوبين ━━━
                                        </td>
                                    </tr>
                                    {current.filter(s => s.workType === 'مناوب').map((s, idx) => {
                                        const globalIndex = current.indexOf(s);
                                        const shiftType = isThreeShiftOn(s, waterMonth + '-01') ? 'ثلاثية' : 'ثنائية';


        return (
                                        <tr key={s.id} className="border-b border-[color:var(--border)] hover:bg-[var(--surface-muted)]">
                                            <td className="px-4 py-3">{globalIndex + 1}</td>
                                            <td className="px-4 py-3">
                                                <span className="font-bold text-[color:var(--action-ink)]">{getThreeName(s.name)}</span>
                                            </td>
                                            <td className="px-4 py-3">{s.jobNumber}</td>
                                            <td className="px-4 py-3">{s.jobTitle}</td>
                                            <td className="px-4 py-3">
                                                <span className={`px-3 py-1 rounded-full text-sm font-bold ${
                                                    shiftType === 'ثلاثية' ? 'bg-purple-100 text-purple-700' : 'bg-orange-100 text-orange-700'
                                                }`}>
                                                    {shiftType}
                                                </span>
                                            </td>
                                            <td className="px-4 py-3">
                                                <span className="px-3 py-1 rounded-full text-sm font-bold bg-green-100 text-green-800">
                                                    {s.status}
                                                </span>
                                            </td>
                                            <td className="px-4 py-3 no-print"><WaterRowAdjust emp={s} waterMonth={waterMonth} setWaterAdjust={setWaterAdjust} canAdjust={canEdit('staffMaster')} autoWaterExclusionReason={autoWaterExclusionReason} /></td>
                                        </tr>
                                        );
                                    })}
                                    </>
                                )}
                                </>
                            ) : (
                                current.map((s, i) => {
                                // حساب نوع المناوبة
                                const shiftType = s.workType === 'مناوب' ? 
                                    (isThreeShiftOn(s, view.startsWith('maa') ? waterMonth + '-01' : localDateStr()) ? 'ثلاثية' : 'ثنائية') 
                                    : '';


        return (
                                <tr key={s.id} className="border-b border-[color:var(--border)] hover:bg-[var(--surface-muted)]">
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
                                                        <span className="text-[10px] text-red-600 font-bold self-start bg-red-50 border border-red-100 px-1 py-0.2 rounded-md">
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
                                    {view === 'safety' && (
                                        <>
                                            <td className="px-4 py-3 text-center">
                                                <span className="px-2 py-1 bg-[var(--surface-muted)] text-[color:var(--ink)] rounded font-semibold">
                                                    {s.uniformSize || '-'}
                                                </span>
                                            </td>
                                            <td className="px-4 py-3 text-center">
                                                <span className="px-2 py-1 bg-[var(--surface-muted)] text-[color:var(--ink)] rounded font-semibold">
                                                    {s.shoeSafetySize || '-'}
                                                </span>
                                            </td>
                                        </>
                                    )}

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
                                    {view !== 'safety' && (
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
                                                    className="mt-1 mx-auto block text-[11px] font-bold text-slate-500 hover:text-indigo-700 hover:underline cursor-pointer"
                                                >
                                                    📅 {periodSpanJsx(activeNow)}
                                                </button>
                                            );
                                        })()}
                                    </td>
                                    )}
                                    {view.startsWith('maa') && (
                                        <td className="px-4 py-3 no-print"><WaterRowAdjust emp={s} waterMonth={waterMonth} setWaterAdjust={setWaterAdjust} canAdjust={canEdit('staffMaster')} autoWaterExclusionReason={autoWaterExclusionReason} /></td>
                                    )}
                                </tr>
                            );
                            })
                            )}
                        </tbody>
                    </table>
                    )}
                </div>
            </div>
        </div>
    );
};
