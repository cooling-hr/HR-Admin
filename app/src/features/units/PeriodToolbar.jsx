import React, { useLayoutEffect, useRef, useState } from 'react';
import { MonthStepper } from '../../ui/MonthStepper';
import { MoreMenu } from '../../ui/MoreMenu';
import { DateField } from '../../ui/DatePicker';
import { daysInMonth, localDateStr } from '../../core/dates';
import { unitNames } from '../../domain/org';

// شريط «ضبط الوقت» الثابت، سطر واحد: الشهر، والمعروض، والتصفية، ثم العدد والمخرجان.
// الفترة الحرة و«مسح التصفية» وحدهما في سطر ثانٍ عند الحاجة.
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
        // الاستمارة تنتقل إلى شهر كامل، فيعود محدّد الشهر
        if (!isForm) { setFreeOpen(false); showTimeForm(); }
    };
    // التاريخ المكتوب أو المختار يُبقي الوضع الحر، فلا ينقلب الحقلان إلى «شهر» أثناء التعديل
    const pickStart = (v) => { setFreeOpen(true); setPeriodStartDate(v); };
    const pickEnd = (v) => { setFreeOpen(true); setPeriodEndDate(v); };
    const preset = (p) => { setFreeOpen(true); setPeriodPreset(p); };
    const fullMonth = () => {
        setFreeOpen(false);
        selectTimeFormMonth((periodStartDate || localDateStr()).slice(0, 7));
    };

    const count = (rows) => `${rows.length} منتسباً`;
    const views = [
        { value: 'summary', label: 'الإجمالي' },
        { value: 'staff', label: 'استمارة الملاك', title: count(timeFormData.staffRows) },
        { value: 'contracts', label: 'استمارة العقود', title: count(timeFormData.contractRows) }
    ];
    const view = isForm ? timeFormKind : 'summary';

    return (
        <div className="tb-bar">
            {!free && <MonthStepper value={startYm} onChange={selectTimeFormMonth} ariaLabel="الشهر" />}
            <div ref={viewsRef} className="tb-views">
                <div className="tb-sw" role="group" aria-label="المعروض">
                    {views.map(v => (
                        <button key={v.value} type="button" title={v.title} aria-pressed={view === v.value ? 'true' : 'false'} onClick={() => onView(v.value)}>
                            {v.label}
                        </button>
                    ))}
                </div>
            </div>
            <select value={periodUnitFilter} onChange={(e) => setPeriodUnitFilter(e.target.value)} aria-label="تصفية حسب الوحدة"
                className={periodUnitFilter !== 'all' ? 'tb-pick on' : 'tb-pick'}>
                <option value="all">🏢 جميع الوحدات</option>
                {unitNames(org).map(u => (
                    <option key={u} value={u}>📍 {u}</option>
                ))}
            </select>
            <select value={periodWorkTypeFilter} onChange={(e) => setPeriodWorkTypeFilter(e.target.value)} aria-label="تصفية حسب طبيعة الدوام"
                className={periodWorkTypeFilter !== 'all' ? 'tb-pick on' : 'tb-pick'}>
                <option value="all">👥 كل الدوام</option>
                <option value="صباحي">☀️ الصباحي</option>
                <option value="مناوب">🔄 المناوبين</option>
            </select>
            <div className="tb-more">
                <MoreMenu items={[
                    !free && { key: 'range', label: '📆 من – إلى', onClick: () => setFreeOpen(true) },
                    isForm && { key: 'codes', label: '📖 دليل الرموز', onClick: () => setShowCodesGuide(true) }
                ]} />
            </div>

            <span className="tb-n tb-sp">{shownCount} منتسباً</span>
            <button type="button" className="tb-btn" disabled={shownCount === 0} onClick={isForm ? exportTimeFormExcel : downloadPeriodReport}
                aria-label="تصدير Excel" title="ملف Excel للمعروض مباشرة">
                <span aria-hidden="true">📥</span><span className="tb-l">Excel</span>
            </button>
            <button type="button" className="tb-btn" disabled={shownCount === 0} onClick={isForm ? printTimeForm : openPeriodReport}
                title={isForm ? 'طباعة الاستمارة المعروضة' : 'تظهر الورقة أولاً ويمكنك تعديلها، ثم تطبعها أو ترسلها بواتساب'}>
                <span aria-hidden="true">🖨️</span><span className="tb-l">طباعة</span>
            </button>

            {(free || filtered) && (
                <div className="tb-row">
                    {free && (
                        <>
                            <span className="tb-n">من</span>
                            <DateField clearable value={periodStartDate} onChange={pickStart} ariaLabel="من تاريخ"
                                className="tb-pick w-[8rem] font-mono" />
                            <span className="tb-n">إلى</span>
                            <DateField clearable value={periodEndDate} onChange={pickEnd} ariaLabel="إلى تاريخ"
                                className="tb-pick w-[8rem] font-mono" />
                            <button type="button" className="tb-btn" onClick={() => preset('last7')}>آخر 7 أيام</button>
                            <button type="button" className="tb-btn" onClick={() => preset('last30')}>آخر 30 يوماً</button>
                            <button type="button" className="tb-btn" onClick={fullMonth}>🗓️ شهر كامل</button>
                        </>
                    )}
                    {filtered && (
                        <button type="button" className="tb-btn" onClick={() => { setPeriodUnitFilter('all'); setPeriodWorkTypeFilter('all'); }}>
                            ✕ مسح التصفية
                        </button>
                    )}
                </div>
            )}
        </div>
    );
};
