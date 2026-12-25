import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import ReactDOM from 'react-dom';

// غلاف مشترك لمنتقي الشهر ومنتقي التاريخ: الموضع، والإغلاق بالنقر خارجه وTouch وEscape وخروج التركيز،
// والتتبع مع التمرير وتغيير الحجم، وأصناف الأسهم والبنود والتذييل. المنتقيان يشتركان في الشكل والسلوك.
// النافذة في بوابة (portal) على body بموضع ثابت، فلا يقصّها صندوق overflow ولا يحبسها سياق تكديس.

export const arrowCls = 'h-9 px-2.5 flex gap-1 items-center justify-center rounded-lg text-lg font-black text-[color:var(--ink)] hover:bg-[var(--surface-muted)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[color:var(--action)] cursor-pointer';

export const footBtnCls = 'text-xs font-bold hover:underline min-h-[36px] px-3 py-1.5 rounded cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-[color:var(--action)]';

export const cellFocusCls = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[color:var(--action)]';

// صنف خلية الشبكة (شهر أو يوم أو سنة) بحسب حالتها
export const cellStateCls = (isSel, isNow) => (
    isSel
        ? 'bg-[var(--action)] text-[color:var(--on-action)]'
        : isNow
            ? 'border border-[color:var(--action-ink)] text-[color:var(--action-ink)] hover:bg-[var(--action-tint)]'
            : 'text-[color:var(--ink)] hover:bg-[var(--surface-muted)]'
);

// open: هل النافذة مفتوحة. anchorRef: عنصر الزر أو الحقل (يُحاذى به وما بداخله يُعدّ داخل المنتقي).
// onClose(refocus): يغلق ويعيد التركيز إن طُلب. initialFocus(pop): العنصر الذي يأخذ التركيز عند الفتح.
// relayoutKey: قيمة تتغير حين يتغير ارتفاع المحتوى فيُعاد الموضع.
export const usePickerShell = ({ open, anchorRef, onClose, width = 300, initialFocus, relayoutKey }) => {
    const [pos, setPos] = useState({ top: 0, left: 0, width, maxHeight: undefined });
    const popRef = useRef(null);
    const closeRef = useRef(onClose);
    closeRef.current = onClose;
    const focusRef = useRef(initialFocus);
    focusRef.current = initialFocus;

    const place = () => {
        const r = anchorRef.current?.getBoundingClientRect();
        if (!r) return;
        const vw = document.documentElement.clientWidth;
        const vh = window.innerHeight;
        // العرض لا يتجاوز الشاشة الضيقة، والمحاذاة على الحافة اليمنى للمرساة (الواجهة من اليمين)
        const w = Math.min(width, vw - 16);
        const left = Math.min(Math.max(8, r.right - w), vw - w - 8);
        // أسفل المرساة إن اتسع، وإلا الجهة الأوسع؛ وما لا يتسع يُمرَّر داخل النافذة
        const popH = popRef.current?.scrollHeight || 320;
        const below = vh - r.bottom - 14;
        const above = r.top - 14;
        const downward = popH <= below || below >= above;
        const maxHeight = Math.max(120, downward ? below : above);
        const top = downward ? r.bottom + 6 : Math.max(8, r.top - 6 - Math.min(popH, maxHeight));
        setPos({ top, left, width: w, maxHeight });
    };

    useLayoutEffect(() => { if (open) place(); }, [open, relayoutKey]);

    useEffect(() => {
        if (!open) return undefined;
        const inside = (el) => !!el && (popRef.current?.contains(el) || anchorRef.current?.contains(el));
        const onDown = (e) => { if (!inside(e.target)) closeRef.current(false); };
        // Escape يخص المنتقي فقط حين يكون التركيز فيه، فلا يبتلع Escape نافذة أخرى مفتوحة
        const onKey = (e) => {
            if (e.key === 'Escape' && inside(document.activeElement)) { e.stopPropagation(); closeRef.current(true); }
        };
        // خروج التركيز من المرساة والنافذة (Tab مثلاً) يغلقها، فلا تبقى معلّقة بلا تركيز
        const onFocusIn = (e) => { if (!inside(e.target)) closeRef.current(false); };
        const onMove = () => place();
        document.addEventListener('mousedown', onDown, true);
        document.addEventListener('touchstart', onDown, true);
        document.addEventListener('keydown', onKey, true);
        document.addEventListener('focusin', onFocusIn, true);
        window.addEventListener('scroll', onMove, true);
        window.addEventListener('resize', onMove);
        const t = setTimeout(() => { focusRef.current?.(popRef.current)?.focus(); }, 0);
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

    return { popRef, pos };
};

export const PickerPopover = ({ popRef, id, label, pos, children }) => ReactDOM.createPortal(
    <div
        ref={popRef}
        id={id}
        role="dialog"
        aria-label={label}
        dir="rtl"
        className="no-print fixed z-[9999] bg-[var(--surface-raised)] text-[color:var(--ink)] border border-[color:var(--border-strong)] rounded-xl shadow-2xl p-3"
        style={{ top: pos.top, left: pos.left, width: pos.width, maxHeight: pos.maxHeight, overflowY: 'auto' }}
    >
        {children}
    </div>,
    document.body
);

// تذييل المنتقي: زر أول (اليوم/هذا الشهر)، ومسح اختياري، وإغلاق
export const PickerFooter = ({ nowLabel, onNow, nowDisabled, showClear, clearLabel = 'مسح', onClear, onClose }) => (
    <div className="flex justify-between items-center mt-2 pt-2 border-t border-[color:var(--border)]">
        <button type="button" onClick={onNow} disabled={nowDisabled}
            className={`${footBtnCls} text-[color:var(--action-ink)] disabled:opacity-40 disabled:no-underline disabled:cursor-not-allowed`}>
            {nowLabel}
        </button>
        {showClear && (
            <button type="button" onClick={onClear} className={`${footBtnCls} text-[color:var(--danger)]`}>
                {clearLabel}
            </button>
        )}
        <button type="button" onClick={onClose} className={`${footBtnCls} text-[color:var(--ink-2)]`}>
            إغلاق
        </button>
    </div>
);
