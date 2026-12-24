import React, { useLayoutEffect, useRef, useState } from 'react';
import { Button } from '../../ui/Button';
import { Segmented } from '../../ui/Segmented';
import { MonthPicker, monthLabelAr } from '../../ui/MonthPicker';
import { DateField } from '../../ui/DatePicker';
import { daysInMonth, localDateStr } from '../../core/dates';
import { unitNames } from '../../domain/org';

const FIELD = 'border rounded-xl px-2 py-1.5 h-10 sm:h-auto text-xs font-bold text-[color:var(--ink)] outline-none cursor-pointer focus-visible:ring-2 focus-visible:ring-[color:var(--action)]';
const FIELD_IDLE = 'border-[color:var(--border-strong)] bg-[var(--surface)]';
// القائمة المفعَّلة تتلوّن، فلا يُنسى أن المعروض مُصفّى
const FIELD_ACTIVE = 'border-[color:var(--action)] bg-[var(--action-tint)]';
const TOUCH = 'h-10 sm:h-auto whitespace-nowrap flex-shrink-0';

const addMonths = (ym, n) => {
    const [y, m] = ym.split('-').map(Number);
    return localDateStr(new Date(y, m - 1 + n, 1)).slice(0, 7);
};

// شريط «ضبط الوقت» الثابت: ما يُعرض ومخرجه (الصف الأول)، والفترة ثم التصفية (الصف الثاني).
// الحالة كلها من ctx عدا «فُتحت الفترة الحرة».
export const PeriodToolbar = ({ ctx }) => {
    const { org, periodView, setPeriodView, timeFormKind, setTimeFormKind, showTimeForm, timeFormData, setShowCodesGuide, printTimeForm, exportTimeFormExcel, openPeriodReport, downloadPeriodReport, periodReportData, periodStartDate, periodEndDate, setPeriodStartDate, setPeriodEndDate, setPeriodPreset, selectTimeFormMonth, periodUnitFilter, setPeriodUnitFilter, periodWorkTypeFilter, setPeriodWorkTypeFilter } = ctx;
    const [freeOpen, setFreeOpen] = useState(false);
    const viewsRef = useRef(null);
    // على الهاتف يُمرَّر المبدّل أفقياً، فالمختار يُوسَّط فيه (تمرير الغلاف وحده لا الصفحة)، ويُعاد توسيطه عند تدوير الهاتف
    useLayoutEffect(() => {
        const box = viewsRef.current;
        if (!box) return undefined;
        const center = () => {
            const on = box.querySelector('[aria-pressed="true"]');
            if (!on || box.scrollWidth <= box.clientWidth) return;
            const b = box.getBoundingClientRect(), r = on.getBoundingClientRect();
            box.scrollBy({ left: (r.left + r.right) / 2 - (b.left + b.right) / 2 });
        };
        center();
        if (typeof ResizeObserver === 'undefined') return undefined;
        const observer = new ResizeObserver(center);
        observer.observe(box);
        return () => observer.disconnect();
    }, [periodView, timeFormKind]);

    const isForm = periodView === 'timeForm';
    const shownCount = !isForm ? periodReportData.employees.length
        : (timeFormKind === 'contracts' ? timeFormData.contractRows : timeFormData.staffRows).length;
    const startYm = (periodStartDate || '').slice(0, 7);
    const isFullMonth = /^\d{4}-\d{2}$/.test(startYm)
        && periodStartDate === `${startYm}-01`
        && periodEndDate === `${startYm}-${String(daysInMonth(startYm)).padStart(2, '0')}`;
    const free = freeOpen || !isFullMonth;
    const filtered = periodUnitFilter !== 'all' || periodWorkTypeFilter !== 'all';

    const onView = (v) => {
        if (v === 'summary') { setPeriodView('summary'); return; }
        setTimeFormKind(v);
        if (!isForm) showTimeForm();
    };
    // التاريخ المكتوب أو المختار يُبقي الوضع الحر، فلا ينقلب الحقلان إلى «شهر» أثناء التعديل
    const pickStart = (v) => { setFreeOpen(true); setPeriodStartDate(v); };
    const pickEnd = (v) => { setFreeOpen(true); setPeriodEndDate(v); };
    const preset = (p) => { setFreeOpen(true); setPeriodPreset(p); };
    const fullMonth = () => {
        setFreeOpen(false);
        selectTimeFormMonth((periodStartDate || localDateStr()).slice(0, 7));
    };

    return (
        <div className="px-3 py-2 space-y-1.5">
            <div className="flex items-center gap-2">
                <div ref={viewsRef} className="flex-1 min-w-0 overflow-x-auto">
                    <Segmented
                        ariaLabel="المعروض"
                        equal={false}
                        stackBelow="none"
                        value={isForm ? timeFormKind : 'summary'}
                        options={[
                            { value: 'summary', icon: '📊', label: 'الإجمالي' },
                            { value: 'staff', icon: '📋', label: `استمارة الملاك (${timeFormData.staffRows.length})` },
                            { value: 'contracts', icon: '📄', label: `استمارة العقود (${timeFormData.contractRows.length})` }
                        ]}
                        onChange={onView}
                    />
                </div>
                <div className="flex items-center gap-1.5 flex-shrink-0 ms-auto">
                    {isForm && (
                        <Button variant="ghost" size="sm" onClick={() => setShowCodesGuide(true)} className={TOUCH} title="دليل الرموز">
                            <span aria-hidden="true">📖</span>
                            <span className="sr-only sm:not-sr-only">دليل الرموز</span>
                        </Button>
                    )}
                    <Button variant="secondary" size="sm" onClick={isForm ? exportTimeFormExcel : downloadPeriodReport} disabled={shownCount === 0} className={TOUCH}
                        title="ملف Excel للمعروض مباشرة">
                        <span aria-hidden="true">📥</span>
                        <span className="sr-only sm:not-sr-only">تصدير Excel</span>
                    </Button>
                    <Button variant="primary" size="sm" onClick={isForm ? printTimeForm : openPeriodReport} disabled={shownCount === 0} className={TOUCH}
                        title={isForm ? 'طباعة الاستمارة المعروضة' : 'تظهر الورقة أولاً ويمكنك تعديلها، ثم تطبعها أو ترسلها بواتساب'}>
                        <span aria-hidden="true">🖨️</span>
                        <span className="sr-only sm:not-sr-only">طباعة</span>
                    </Button>
                </div>
            </div>

            <div className="flex flex-nowrap sm:flex-wrap items-center gap-1.5 overflow-x-auto sm:overflow-visible">
                {!free ? (
                    <>
                        <Button variant="secondary" size="sm" onClick={() => selectTimeFormMonth(addMonths(startYm, -1))} className={TOUCH}
                            aria-label={`الشهر السابق: ${monthLabelAr(addMonths(startYm, -1))}`} title="الشهر السابق">
                            <span aria-hidden="true">›</span>
                        </Button>
                        <MonthPicker value={startYm} onChange={selectTimeFormMonth} ariaLabel="الشهر"
                            className={`${FIELD} ${FIELD_IDLE} flex-shrink-0 justify-center`} />
                        <Button variant="secondary" size="sm" onClick={() => selectTimeFormMonth(addMonths(startYm, 1))} className={TOUCH}
                            aria-label={`الشهر التالي: ${monthLabelAr(addMonths(startYm, 1))}`} title="الشهر التالي">
                            <span aria-hidden="true">‹</span>
                        </Button>
                        <Button variant="ghost" size="sm" onClick={() => setFreeOpen(true)} className={TOUCH} title="اختيار فترة بين تاريخين">
                            📆 من – إلى
                        </Button>
                    </>
                ) : (
                    <>
                        <span className="text-xs font-bold text-[color:var(--ink-2)] flex-shrink-0">من</span>
                        <div className="flex-shrink-0">
                            <DateField clearable value={periodStartDate} onChange={pickStart} ariaLabel="من تاريخ"
                                className={`${FIELD} ${FIELD_IDLE} w-[7.5rem] font-mono`} />
                        </div>
                        <span className="text-xs font-bold text-[color:var(--ink-2)] flex-shrink-0">إلى</span>
                        <div className="flex-shrink-0">
                            <DateField clearable value={periodEndDate} onChange={pickEnd} ariaLabel="إلى تاريخ"
                                className={`${FIELD} ${FIELD_IDLE} w-[7.5rem] font-mono`} />
                        </div>
                        <Button variant="ghost" size="sm" onClick={() => preset('last7')} className={TOUCH}>آخر 7 أيام</Button>
                        <Button variant="ghost" size="sm" onClick={() => preset('last30')} className={TOUCH}>آخر 30 يوماً</Button>
                        <Button variant="secondary" size="sm" onClick={fullMonth} className={TOUCH}>🗓️ شهر كامل</Button>
                    </>
                )}

                <select value={periodUnitFilter} onChange={(e) => setPeriodUnitFilter(e.target.value)} aria-label="تصفية حسب الوحدة"
                    className={`${FIELD} flex-shrink-0 ${periodUnitFilter !== 'all' ? FIELD_ACTIVE : FIELD_IDLE}`}>
                    <option value="all">🏢 جميع الوحدات</option>
                    {unitNames(org).map(u => (
                        <option key={u} value={u}>📍 {u}</option>
                    ))}
                </select>
                <select value={periodWorkTypeFilter} onChange={(e) => setPeriodWorkTypeFilter(e.target.value)} aria-label="تصفية حسب طبيعة الدوام"
                    className={`${FIELD} flex-shrink-0 ${periodWorkTypeFilter !== 'all' ? FIELD_ACTIVE : FIELD_IDLE}`}>
                    <option value="all">👥 كل الدوام</option>
                    <option value="صباحي">☀️ الصباحي</option>
                    <option value="مناوب">🔄 المناوبين</option>
                </select>
                {filtered && (
                    <Button variant="ghost" size="sm" onClick={() => { setPeriodUnitFilter('all'); setPeriodWorkTypeFilter('all'); }} className={TOUCH}>
                        ✕ مسح التصفية
                    </Button>
                )}

                <span className="ms-auto flex-shrink-0 whitespace-nowrap text-xs font-black text-[color:var(--ink-2)]">{shownCount} منتسباً</span>
            </div>
        </div>
    );
};
