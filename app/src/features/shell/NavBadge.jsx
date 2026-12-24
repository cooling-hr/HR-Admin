import React from 'react';

// شارة العدد على تبويب أو سطر في الرئيسية. الترشيح غير المحفوظ يُكتب بشكل مختلف كي لا يُظن عدداً عادياً.
// معنى العدد لمن لا يراه من شكله (تلميح، وقارئ الشاشة)
const NOTES = { overtime: 'أسماء كشف الشهر الحالي', nominate: 'مختارون لم يُحفظوا' };

export const NavBadge = ({ tabId, count, onDark = false }) => {
    // تقفز عند تغيّر العدد وحده لا عند أول رسم
    const prevCount = React.useRef(count);
    const [pop, setPop] = React.useState(0);
    React.useEffect(() => {
        if (prevCount.current === count) return;
        if (prevCount.current !== undefined) setPop(p => p + 1);
        prevCount.current = count;
    }, [count]);
    const popClass = pop > 0 ? 'badge-pop' : '';
    if (count == null) return null;
    const note = NOTES[tabId];
    const spoken = note ? <span className="sr-only"> {note}</span> : null;
    if (tabId === 'nominate') {
        return (
            <span key={pop} title={note} className={`${popClass} flex-shrink-0 rounded-full px-2 py-0.5 text-[11px] font-black leading-tight whitespace-nowrap bg-amber-100 text-amber-900 dark:!bg-amber-900/40 dark:!text-amber-200`}><span aria-hidden="true">⏳</span> {count}{spoken}</span>
        );
    }
    return (
        <span key={pop} title={note} className={`${popClass} flex-shrink-0 rounded-full px-2 py-0.5 text-[11px] font-black leading-tight ${onDark ? 'bg-white/25 text-white' : 'bg-[var(--action-tint)] text-[color:var(--action-ink)]'}`}>{count}{spoken}</span>
    );
};
