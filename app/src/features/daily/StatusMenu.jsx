import React from 'react';
import ReactDOM from 'react-dom';
import { refocusMainSearch } from '../../ui/SearchBox';

const WIDTH = 280;
const isPhone = () => typeof window.matchMedia === 'function' && window.matchMedia('(max-width: 767px)').matches;
// أول حرف عربي في البند، بعد أيقونته
const firstLetter = (label) => label.replace(/^[^\u0621-\u064A]+/, '')[0];

// «موقف آخر ▾»: كل المواقف بمجموعاتها. القائمة في بوابة على body بموضع ثابت من الزر، فلا يقصّها إطار ولا تنكسر
// بحركة الصف؛ وعلى الهاتف من أسفل الشاشة. الأسهم تنقل التركيز وحده، والتسجيل بالنقر أو Enter.
export const StatusMenu = ({ ctx }) => {
    const { name, value, defaultLabel, unknownValue, groups, onPick, reopenSame, extraValue, recordedCount = 0 } = ctx;
    const [open, setOpen] = React.useState(false);
    const [style, setStyle] = React.useState(undefined);
    const buttonRef = React.useRef(null);
    const menuRef = React.useRef(null);

    const close = (refocus) => {
        setOpen(false);
        if (refocus) buttonRef.current?.focus({ preventScroll: true });
    };

    React.useLayoutEffect(() => {
        if (!open) return undefined;
        const place = () => {
            const menu = menuRef.current;
            if (!menu) return;
            if (isPhone()) { setStyle(undefined); return; }
            const r = buttonRef.current.getBoundingClientRect();
            const vw = document.documentElement.clientWidth;
            const vh = window.innerHeight;
            const height = menu.scrollHeight + 2;
            const below = vh - r.bottom - 12;
            const above = r.top - 12;
            const down = height <= below || below >= above;
            const maxHeight = Math.max(160, down ? below : above);
            setStyle({
                top: down ? r.bottom + 4 : Math.max(8, r.top - 4 - Math.min(height, maxHeight)),
                left: Math.max(8, Math.min(r.left, vw - WIDTH - 8)),
                width: WIDTH,
                maxHeight,
            });
        };
        place();
        const onMove = (e) => { if (!menuRef.current?.contains(e.target)) place(); };
        window.addEventListener('scroll', onMove, true);
        window.addEventListener('resize', place);
        return () => {
            window.removeEventListener('scroll', onMove, true);
            window.removeEventListener('resize', place);
        };
    }, [open]);

    React.useEffect(() => {
        if (!open) return undefined;
        const menu = menuRef.current;
        (menu.querySelector('[aria-checked="true"]') || menu.querySelector('[role^="menuitem"]'))?.focus({ preventScroll: true });
        const current = document.activeElement;
        if (menu.contains(current)) current.scrollIntoView({ block: 'nearest' });
        const onOutside = (e) => {
            if (!menuRef.current?.contains(e.target) && !buttonRef.current?.contains(e.target)) setOpen(false);
        };
        document.addEventListener('mousedown', onOutside, true);
        document.addEventListener('touchstart', onOutside, true);
        document.addEventListener('focusin', onOutside, true);
        return () => {
            document.removeEventListener('mousedown', onOutside, true);
            document.removeEventListener('touchstart', onOutside, true);
            document.removeEventListener('focusin', onOutside, true);
        };
    }, [open]);

    const onKeyDown = (e) => {
        const items = [...menuRef.current.querySelectorAll('[role^="menuitem"]')];
        const at = items.indexOf(document.activeElement);
        let next = null;
        if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(true); return; }
        if (e.key === 'Tab') { e.preventDefault(); close(true); return; }
        if (e.key === 'ArrowDown') next = items[(at + 1) % items.length];
        else if (e.key === 'ArrowUp') next = items[(at - 1 + items.length) % items.length];
        else if (e.key === 'Home') next = items[0];
        else if (e.key === 'End') next = items[items.length - 1];
        else if (e.key.length === 1 && e.key !== ' ' && !e.ctrlKey && !e.altKey && !e.metaKey) {
            const order = [...items.slice(at + 1), ...items.slice(0, at + 1)];
            next = order.find(el => el.dataset.letter === e.key);
        } else return;
        e.preventDefault();
        next?.focus();
    };

    // اختيار المعلَّم أصلاً لا يكتب شيئاً، كقائمة الاختيار. إلا reopenSame (من الأربعة وتعديل لليوم): يفتح نافذته
    // ليُعدَّل أو يُجعل وحده
    const pick = (e, picked) => {
        const byPointer = e.detail > 0;
        close(true);
        if (picked === value && !reopenSame) return;
        onPick(picked, !byPointer);
        if (byPointer) refocusMainSearch();
    };

    // لليوم موقف مسجَّل: «الافتراضي» هو إلغاؤه، فيُسمّى به (سأل أسامة 2026-12-26 كيف يُلغى موقف أُدخل خطأً)
    const defaultItem = recordedCount
        ? { value: 'default', cancels: true, label: `↩️ ${recordedCount > 1 ? 'إلغاء الموقفين' : 'إلغاء الموقف'} (الافتراضي: ${defaultLabel})` }
        : { value: 'default', label: `⚙️ الافتراضي (${defaultLabel})` };

    const item = (option) => (
        <button key={option.value} type="button" tabIndex={-1}
            role={option.cancels ? 'menuitem' : 'menuitemradio'} aria-checked={option.cancels ? undefined : option.value === value || (!!extraValue && option.value === extraValue)}
            className={option.cancels ? 'dy-menu-cancel' : undefined}
            data-letter={firstLetter(option.label)} onClick={(e) => pick(e, option.value)}>
            {option.label}
        </button>
    );

    return (
        <>
            <button ref={buttonRef} type="button" className="dy-other" aria-haspopup="menu" aria-expanded={open}
                aria-label={`موقف آخر — ${name}`} onClick={() => setOpen(o => !o)}>
                موقف آخر <span aria-hidden="true">▾</span>
            </button>
            {open && ReactDOM.createPortal(
                <div ref={menuRef} role="menu" dir="rtl" aria-label={`الموقف اليومي — ${name}`} className="dy dy-menu no-print"
                    style={style} onKeyDown={onKeyDown}>
                    {item(defaultItem)}
                    {unknownValue && item({ value: unknownValue, label: unknownValue })}
                    {groups.map(group => (
                        <div key={group.label} role="group" aria-label={group.label}>
                            <div className="dy-menu-h" aria-hidden="true">{group.label}</div>
                            {group.options.map(item)}
                        </div>
                    ))}
                </div>,
                document.body
            )}
        </>
    );
};
