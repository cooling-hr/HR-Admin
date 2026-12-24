import React from 'react';

// شارة العدد على تبويب أو سطر في الرئيسية. الترشيح غير المحفوظ يُكتب بشكل مختلف كي لا يُظن عدداً عادياً.
export const NavBadge = ({ tabId, count, onDark = false }) => {
    if (count == null) return null;
    if (tabId === 'nominate') {
        return (
            <span title="مختارون لم يُحفظوا" className="flex-shrink-0 rounded-full px-2 py-0.5 text-[11px] font-black leading-tight whitespace-nowrap bg-amber-100 text-amber-900 dark:!bg-amber-900/40 dark:!text-amber-200">⏳ {count}</span>
        );
    }
    return (
        <span className={`flex-shrink-0 rounded-full px-2 py-0.5 text-[11px] font-black leading-tight ${onDark ? 'bg-white/25 text-white' : 'bg-[var(--action-tint)] text-[color:var(--action-ink)]'}`}>{count}</span>
    );
};
