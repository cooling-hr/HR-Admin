import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import ReactDOM from 'react-dom';
import { ARABIC_MONTH_NAMES as MONTHS, localDateStr } from '../core/dates';

// منتقي الشهر (بدل <input type="month">): منتقي Chrome للشهر يعرض السنوات قائمة تُمرَّر، فتغيير السنة
// فيه صعب (أسامة 2026-12-16، شاشة الماء). هنا السنة بسهمين كمنتقي التاريخ في الموقف اليومي، وتحتها
// الأشهر الاثنا عشر بأسمائها العربية. القيمة والناتج بصيغة YYYY-MM كالحقل الأصلي.
// النافذة في بوابة (portal) على body بموضع ثابت، فلا يقصّها صندوق overflow ولا يحبسها سياق تكديس.
const POP_W = 272;

const parseYm = (v) => {
    const m = /^(\d{4})-(\d{2})$/.exec(v || '');
    return m ? { y: +m[1], mo: +m[2] - 1 } : null;
};
const ym = (y, mo) => `${y}-${String(mo + 1).padStart(2, '0')}`;

export const monthLabelAr = (v) => {
    const p = parseYm(v);
    return p ? `${MONTHS[p.mo]} ${p.y}` : '';
};

export const MonthPicker = ({ value, onChange, id, ariaLabel, title, className = '' }) => {
    const sel = parseYm(value);
    const today = parseYm(localDateStr().slice(0, 7));
    const [open, setOpen] = useState(false);
    const [viewYear, setViewYear] = useState((sel || today).y);
    const [pos, setPos] = useState({ top: 0, left: 0 });
    const btnRef = useRef(null);
    const popRef = useRef(null);

    const place = () => {
        const r = btnRef.current?.getBoundingClientRect();
        if (!r) return;
        const vw = document.documentElement.clientWidth;
        const vh = window.innerHeight;
        // محاذاة الحافة اليمنى للزر (الواجهة من اليمين)، ضمن حدود الشاشة
        let left = Math.min(Math.max(8, r.right - POP_W), vw - POP_W - 8);
        const popH = popRef.current?.offsetHeight || 300;
        let top = r.bottom + 6;
        if (top + popH > vh - 8 && r.top - popH - 6 > 8) top = r.top - popH - 6;
        setPos({ top, left });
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
        const onKey = (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(true); } };
        const onMove = () => place();
        document.addEventListener('mousedown', onDown, true);
        document.addEventListener('touchstart', onDown, true);
        document.addEventListener('keydown', onKey, true);
        window.addEventListener('scroll', onMove, true);
        window.addEventListener('resize', onMove);
        // التركيز على الشهر المختار (أو الأول) ليعمل Tab وEnter من لوحة المفاتيح
        const t = setTimeout(() => popRef.current?.querySelector('[data-selected="1"], [data-month]')?.focus(), 0);
        return () => {
            clearTimeout(t);
            document.removeEventListener('mousedown', onDown, true);
            document.removeEventListener('touchstart', onDown, true);
            document.removeEventListener('keydown', onKey, true);
            window.removeEventListener('scroll', onMove, true);
            window.removeEventListener('resize', onMove);
        };
    }, [open]);

    const pick = (y, mo) => {
        onChange(ym(y, mo));
        close(true);
    };

    const arrowCls = 'h-9 px-2.5 flex gap-1 items-center justify-center rounded-lg text-lg font-black text-[color:var(--ink)] hover:bg-[var(--surface-muted)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[color:var(--action)] cursor-pointer';

    const popover = open && ReactDOM.createPortal(
        <div
            ref={popRef}
            role="dialog"
            aria-label={ariaLabel ? `${ariaLabel}: اختيار الشهر` : 'اختيار الشهر'}
            dir="rtl"
            className="no-print fixed z-[9999] bg-[var(--surface-raised)] text-[color:var(--ink)] border border-[color:var(--border-strong)] rounded-xl shadow-2xl p-3"
            style={{ top: pos.top, left: pos.left, width: POP_W }}
        >
            <div className="flex items-center justify-between mb-2">
                <button type="button" className={arrowCls} onClick={() => setViewYear(y => y - 1)} aria-label={`السنة السابقة ${viewYear - 1}`} title="السنة السابقة"><span aria-hidden="true">›</span><span className="text-xs font-bold font-mono text-[color:var(--ink-2)]">{viewYear - 1}</span></button>
                <span className="text-lg font-black font-mono" aria-live="polite">{viewYear}</span>
                <button type="button" className={arrowCls} onClick={() => setViewYear(y => y + 1)} aria-label={`السنة التالية ${viewYear + 1}`} title="السنة التالية"><span className="text-xs font-bold font-mono text-[color:var(--ink-2)]">{viewYear + 1}</span><span aria-hidden="true">‹</span></button>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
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
                            onClick={() => pick(viewYear, mo)}
                            className={`py-2 px-1 rounded-lg text-xs font-bold leading-tight cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[color:var(--action)] ${
                                isSel
                                    ? 'bg-[var(--action)] text-white'
                                    : isNow
                                        ? 'border border-[color:var(--action)] text-[color:var(--action-ink)] hover:bg-[var(--action-tint)]'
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
                    className="text-xs font-bold text-[color:var(--action-ink)] hover:underline px-2 py-1 rounded cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-[color:var(--action)]">
                    هذا الشهر
                </button>
                <button type="button" onClick={() => close(true)}
                    className="text-xs font-bold text-[color:var(--ink-2)] hover:underline px-2 py-1 rounded cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-[color:var(--action)]">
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
