import React from 'react';
import { Button } from './Button';

export const MoreMenu = ({ items, ariaLabel = 'إجراءات أخرى', variant = 'ghost' }) => {
    const [open, setOpen] = React.useState(false);
    const rootRef = React.useRef(null);
    const menuRef = React.useRef(null);
    const entries = items.filter(Boolean);
    const hasItems = entries.length > 0;
    const firstDanger = entries.findIndex(item => item.danger);

    React.useEffect(() => {
        if (!hasItems) setOpen(false);
    }, [hasItems]);

    React.useLayoutEffect(() => {
        if (!open || !hasItems) return;
        const positionMenu = () => {
            const menu = menuRef.current;
            const left = rootRef.current.getBoundingClientRect().left;
            const maxLeft = document.documentElement.clientWidth - menu.offsetWidth;
            menu.style.left = `${Math.max(0, Math.min(left, maxLeft)) - left}px`;
        };
        positionMenu();
        window.addEventListener('resize', positionMenu);
        return () => window.removeEventListener('resize', positionMenu);
    }, [open, hasItems]);

    React.useEffect(() => {
        if (!open || !hasItems) return;
        const onOutside = (event) => {
            if (!rootRef.current?.contains(event.target)) setOpen(false);
        };
        const onKeyDown = (event) => {
            if (event.key !== 'Escape') return;
            setOpen(false);
            rootRef.current?.querySelector('button')?.focus();
        };
        document.addEventListener('mousedown', onOutside);
        document.addEventListener('touchstart', onOutside, true);
        document.addEventListener('focusin', onOutside, true);
        document.addEventListener('keydown', onKeyDown);
        return () => {
            document.removeEventListener('mousedown', onOutside);
            document.removeEventListener('touchstart', onOutside, true);
            document.removeEventListener('focusin', onOutside, true);
            document.removeEventListener('keydown', onKeyDown);
        };
    }, [open, hasItems]);

    if (!hasItems) return null;

    return (
        <div ref={rootRef} className="relative">
            <Button variant={variant} size="sm" onClick={() => setOpen(value => !value)}
                aria-haspopup="menu" aria-expanded={open} aria-label={ariaLabel} title={ariaLabel}>⋯</Button>
            {open && (
                <div ref={menuRef} role="menu" aria-label={ariaLabel} className="absolute top-full left-0 mt-1 z-50 min-w-[14rem] bg-[var(--surface-raised)] border border-[color:var(--border-strong)] rounded-xl shadow-xl py-1 text-right">
                    {entries.map((item, index) => (
                        <React.Fragment key={item.key}>
                            {firstDanger > 0 && index === firstDanger && (
                                <div role="separator" className="border-t border-[color:var(--border)] my-1" />
                            )}
                            <button type="button" role="menuitem" onClick={() => { setOpen(false); item.onClick(); }}
                                className={`w-full text-right px-3 py-2 text-xs font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[color:var(--action)] ${item.danger ? 'text-[color:var(--danger)] hover:bg-[var(--danger-tint)]' : 'text-[color:var(--ink)] hover:bg-[var(--action-tint)]'}`}>
                                {item.label}
                            </button>
                        </React.Fragment>
                    ))}
                </div>
            )}
        </div>
    );
};
