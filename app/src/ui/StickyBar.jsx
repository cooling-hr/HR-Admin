import React, { useCallback, useRef } from 'react';

// شريط أدوات يلتصق تحت شريط التنقل بلا فراغ. ينشر ارتفاعه الحيّ في --bar-h على <html> (كـ --nav-h في StaffSystem)
// ليلتصق تحته رأس الجدول (FreezePane)، ويعيده 0px عند إزالته. لا يوضع داخل سلف overflow-hidden فيتعطل sticky.
export const StickyBar = ({ className = '', children }) => {
    const observerRef = useRef(null);
    const measure = useCallback((el) => {
        if (observerRef.current) {
            observerRef.current.disconnect();
            observerRef.current = null;
        }
        const root = document.documentElement;
        if (!el) {
            root.style.setProperty('--bar-h', '0px');
            return;
        }
        const publish = () => root.style.setProperty('--bar-h', Math.round(el.getBoundingClientRect().height) + 'px');
        publish();
        if (typeof ResizeObserver !== 'undefined') {
            observerRef.current = new ResizeObserver(publish);
            observerRef.current.observe(el);
        }
    }, []);
    return (
        <div ref={measure} data-sticky-bar="" className={`sticky z-20 -mx-px no-print bg-[var(--surface)] border-b border-[color:var(--border)] ${className}`} style={{ top: 'var(--nav-h, 62px)' }}>
            {children}
        </div>
    );
};
