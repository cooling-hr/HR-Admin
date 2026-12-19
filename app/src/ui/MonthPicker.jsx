import React, { useId, useRef, useState } from 'react';
import { ARABIC_MONTH_NAMES as MONTHS, localDateStr } from '../core/dates';
import { PickerFooter, PickerPopover, arrowCls, cellFocusCls, cellStateCls, usePickerShell } from './pickerShell';

// منتقي الشهر (بدل <input type="month">): منتقي Chrome للشهر يعرض السنوات قائمة تُمرَّر، فتغيير السنة
// فيه صعب (أسامة 2026-12-16، شاشة الماء). هنا السنة بسهمين كمنتقي التاريخ في الموقف اليومي، وتحتها
// الأشهر الاثنا عشر بأسمائها العربية. القيمة والناتج بصيغة YYYY-MM كالحقل الأصلي.
// الموضع والإغلاق والأسهم والتذييل من الغلاف المشترك pickerShell (يشاركه منتقي التاريخ DatePicker).
const POP_W = 300;   // «تشرين الثاني» و«كانون الأول» في سطر واحد بالأعمدة الثلاثة

const parseYm = (v) => {
    const m = /^(\d{4})-(\d{2})$/.exec(v || '');
    return m ? { y: +m[1], mo: +m[2] - 1 } : null;
};
const ym = (y, mo) => `${y}-${String(mo + 1).padStart(2, '0')}`;

export const monthLabelAr = (v) => {
    const p = parseYm(v);
    return p ? `${MONTHS[p.mo]} ${p.y}` : '';
};

// clearable: يُظهر زر «مسح» يرسل '' (حقل العمل الإضافي كان يقبل المسح، وعنوان كشفه يتعامل مع الفارغ).
export const MonthPicker = ({ value, onChange, id, ariaLabel, title, className = '', clearable = false }) => {
    const sel = parseYm(value);
    const today = parseYm(localDateStr().slice(0, 7));
    const [open, setOpen] = useState(false);
    const [viewYear, setViewYear] = useState((sel || today).y);
    const popId = useId();
    const btnRef = useRef(null);

    const toggle = () => {
        if (!open) setViewYear((sel || today).y);
        setOpen(o => !o);
    };
    const close = (refocus) => {
        setOpen(false);
        if (refocus) btnRef.current?.focus();
    };

    // التركيز على الشهر المختار (أو الأول) ليعمل Tab وEnter من لوحة المفاتيح
    const { popRef, pos } = usePickerShell({
        open,
        anchorRef: btnRef,
        onClose: close,
        width: POP_W,
        initialFocus: (pop) => pop?.querySelector('[data-selected="1"]') || pop?.querySelector('[data-month]'),
    });

    const pick = (y, mo) => {
        onChange(ym(y, mo));
        close(true);
    };

    // الأسهم في الشبكة كمنتقي المتصفح، باتجاه RTL: اليسار الشهر التالي، والأسفل بعد ثلاثة أشهر؛
    // تجاوز طرف السنة ينقل السنة المعروضة
    const onGridKey = (e) => {
        const step = { ArrowLeft: 1, ArrowRight: -1, ArrowDown: 3, ArrowUp: -3 }[e.key];
        const cur = e.target?.dataset?.month;
        if (!step || cur === undefined) return;
        e.preventDefault();
        const abs = viewYear * 12 + Number(cur) + step;
        const y = Math.floor(abs / 12);
        const mo = abs - y * 12;
        setViewYear(y);
        setTimeout(() => popRef.current?.querySelector(`[data-month="${mo}"]`)?.focus(), 0);
    };

    const popover = open && (
        <PickerPopover popRef={popRef} id={popId} pos={pos} label={ariaLabel ? `${ariaLabel}: اختيار الشهر` : 'اختيار الشهر'}>
            <div className="flex items-center justify-between mb-2">
                <button type="button" className={arrowCls} onClick={() => setViewYear(y => y - 1)} aria-label={`السنة السابقة ${viewYear - 1}`} title="السنة السابقة"><span aria-hidden="true">›</span><span className="text-xs font-bold font-mono text-[color:var(--ink-2)]">{viewYear - 1}</span></button>
                <span className="text-lg font-black font-mono" aria-live="polite">{viewYear}</span>
                <button type="button" className={arrowCls} onClick={() => setViewYear(y => y + 1)} aria-label={`السنة التالية ${viewYear + 1}`} title="السنة التالية"><span className="text-xs font-bold font-mono text-[color:var(--ink-2)]">{viewYear + 1}</span><span aria-hidden="true">‹</span></button>
            </div>
            <div className="grid grid-cols-3 gap-1.5" onKeyDown={onGridKey}>
                {MONTHS.map((name, mo) => {
                    const isSel = sel && sel.y === viewYear && sel.mo === mo;
                    const isNow = today.y === viewYear && today.mo === mo;
                    return (
                        <button
                            key={mo}
                            type="button"
                            data-month={mo}
                            data-selected={isSel ? '1' : undefined}
                            aria-pressed={isSel ? 'true' : 'false'}
                            aria-label={`${name} ${viewYear}${isNow ? ' (الشهر الحالي)' : ''}`}
                            aria-current={isNow ? 'date' : undefined}
                            onClick={() => pick(viewYear, mo)}
                            className={`min-h-[40px] py-2 px-1 whitespace-nowrap rounded-lg text-xs font-bold leading-tight cursor-pointer ${cellFocusCls} ${cellStateCls(isSel, isNow)}`}
                        >
                            {name}
                        </button>
                    );
                })}
            </div>
            <PickerFooter
                nowLabel="هذا الشهر"
                onNow={() => pick(today.y, today.mo)}
                showClear={clearable && !!value}
                onClear={() => { onChange(''); close(true); }}
                onClose={() => close(true)}
            />
        </PickerPopover>
    );

    return (
        <>
            <button
                ref={btnRef}
                id={id}
                type="button"
                onClick={toggle}
                aria-haspopup="dialog"
                aria-controls={open ? popId : undefined}
                aria-expanded={open ? 'true' : 'false'}
                aria-label={ariaLabel ? `${ariaLabel}: ${monthLabelAr(value) || 'غير محدد'}` : undefined}
                title={title || 'اضغط لاختيار الشهر'}
                className={`inline-flex items-center gap-2 whitespace-nowrap cursor-pointer ${className}`}
            >
                <span>{monthLabelAr(value) || 'اختر الشهر'}</span>
                <span aria-hidden="true">📅</span>
            </button>
            {popover}
        </>
    );
};
