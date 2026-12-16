import React, { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import ReactDOM from 'react-dom';
import { ARABIC_MONTH_NAMES as MONTHS, localDateStr } from '../core/dates';

// منتقي الشهر (بدل <input type="month">): منتقي Chrome للشهر يعرض السنوات قائمة تُمرَّر، فتغيير السنة
// فيه صعب (أسامة 2026-12-16، شاشة الماء). هنا السنة بسهمين كمنتقي التاريخ في الموقف اليومي، وتحتها
// الأشهر الاثنا عشر بأسمائها العربية. القيمة والناتج بصيغة YYYY-MM كالحقل الأصلي.
// النافذة في بوابة (portal) على body بموضع ثابت، فلا يقصّها صندوق overflow ولا يحبسها سياق تكديس.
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
    const [pos, setPos] = useState({ top: 0, left: 0, width: POP_W, maxHeight: undefined });
    const popId = useId();
    const btnRef = useRef(null);
    const popRef = useRef(null);

    const place = () => {
        const r = btnRef.current?.getBoundingClientRect();
        if (!r) return;
        const vw = document.documentElement.clientWidth;
        const vh = window.innerHeight;
        // العرض لا يتجاوز الشاشة الضيقة، والمحاذاة على الحافة اليمنى للزر (الواجهة من اليمين)
        const width = Math.min(POP_W, vw - 16);
        const left = Math.min(Math.max(8, r.right - width), vw - width - 8);
        // أسفل الزر إن اتسع، وإلا الجهة الأوسع؛ وما لا يتسع يُمرَّر داخل النافذة
        const popH = popRef.current?.scrollHeight || 320;
        const below = vh - r.bottom - 14;
        const above = r.top - 14;
        const downward = popH <= below || below >= above;
        const maxHeight = Math.max(120, downward ? below : above);
        const top = downward ? r.bottom + 6 : Math.max(8, r.top - 6 - Math.min(popH, maxHeight));
        setPos({ top, left, width, maxHeight });
    };

    const toggle = () => {
        if (!open) setViewYear((sel || today).y);
        setOpen(o => !o);
    };
    const close = (refocus) => {
        setOpen(false);
        if (refocus) btnRef.current?.focus();
    };

    useLayoutEffect(() => { if (open) place(); }, [open]);

    useEffect(() => {
        if (!open) return undefined;
        const onDown = (e) => {
            if (popRef.current?.contains(e.target) || btnRef.current?.contains(e.target)) return;
            close(false);
        };
        // Escape يخص المنتقي فقط حين يكون التركيز فيه، فلا يبتلع Escape نافذة أخرى مفتوحة
        const inside = (el) => !!el && (popRef.current?.contains(el) || btnRef.current?.contains(el));
        const onKey = (e) => {
            if (e.key === 'Escape' && inside(document.activeElement)) { e.stopPropagation(); close(true); }
        };
        // خروج التركيز من الزر والنافذة (Tab مثلاً) يغلقها، فلا تبقى معلّقة بلا تركيز
        const onFocusIn = (e) => { if (!inside(e.target)) close(false); };
        const onMove = () => place();
        document.addEventListener('mousedown', onDown, true);
        document.addEventListener('touchstart', onDown, true);
        document.addEventListener('keydown', onKey, true);
        document.addEventListener('focusin', onFocusIn, true);
        window.addEventListener('scroll', onMove, true);
        window.addEventListener('resize', onMove);
        // التركيز على الشهر المختار (أو الأول) ليعمل Tab وEnter من لوحة المفاتيح
        const t = setTimeout(() => {
            const pop = popRef.current;
            (pop?.querySelector('[data-selected="1"]') || pop?.querySelector('[data-month]'))?.focus();
        }, 0);
        return () => {
            clearTimeout(t);
            document.removeEventListener('mousedown', onDown, true);
            document.removeEventListener('touchstart', onDown, true);
            document.removeEventListener('keydown', onKey, true);
            document.removeEventListener('focusin', onFocusIn, true);
            window.removeEventListener('scroll', onMove, true);
            window.removeEventListener('resize', onMove);
        };
    }, [open]);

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

    const arrowCls = 'h-9 px-2.5 flex gap-1 items-center justify-center rounded-lg text-lg font-black text-[color:var(--ink)] hover:bg-[var(--surface-muted)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[color:var(--action)] cursor-pointer';

    const popover = open && ReactDOM.createPortal(
        <div
            ref={popRef}
            id={popId}
            role="dialog"
            aria-label={ariaLabel ? `${ariaLabel}: اختيار الشهر` : 'اختيار الشهر'}
            dir="rtl"
            className="no-print fixed z-[9999] bg-[var(--surface-raised)] text-[color:var(--ink)] border border-[color:var(--border-strong)] rounded-xl shadow-2xl p-3"
            style={{ top: pos.top, left: pos.left, width: pos.width, maxHeight: pos.maxHeight, overflowY: 'auto' }}
        >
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
                            className={`min-h-[40px] py-2 px-1 whitespace-nowrap rounded-lg text-xs font-bold leading-tight cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[color:var(--action)] ${
                                isSel
                                    ? 'bg-[var(--action)] text-white'
                                    : isNow
                                        ? 'border border-[color:var(--action-ink)] text-[color:var(--action-ink)] hover:bg-[var(--action-tint)]'
                                        : 'text-[color:var(--ink)] hover:bg-[var(--surface-muted)]'
                            }`}
                        >
                            {name}
                        </button>
                    );
                })}
            </div>
            <div className="flex justify-between items-center mt-2 pt-2 border-t border-[color:var(--border)]">
                <button type="button" onClick={() => pick(today.y, today.mo)}
                    className="text-xs font-bold text-[color:var(--action-ink)] hover:underline min-h-[36px] px-3 py-1.5 rounded cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-[color:var(--action)]">
                    هذا الشهر
                </button>
                {clearable && value && (
                    <button type="button" onClick={() => { onChange(''); close(true); }}
                        className="text-xs font-bold text-[color:var(--danger)] hover:underline min-h-[36px] px-3 py-1.5 rounded cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-[color:var(--action)]">
                        مسح
                    </button>
                )}
                <button type="button" onClick={() => close(true)}
                    className="text-xs font-bold text-[color:var(--ink-2)] hover:underline min-h-[36px] px-3 py-1.5 rounded cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-[color:var(--action)]">
                    إغلاق
                </button>
            </div>
        </div>,
        document.body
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
