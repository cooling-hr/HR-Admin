import React from 'react';

// حبّات التصفية وقبلها كلمة «تصفية:»، شكلها غير شكل التبويبات كي لا تُقرأ وظيفة مستقلة.
export const FilterPills = ({ ariaLabel, options, value, onChange }) => (
    <div role="group" aria-label={ariaLabel} className="flex flex-nowrap sm:flex-wrap items-center gap-1.5">
        <span className="hidden sm:inline text-xs font-bold text-[color:var(--ink-2)]">تصفية:</span>
        {options.map(o => {
            const on = o.value === value;
            return (
                <button key={o.value} type="button" aria-pressed={on} title={o.title} onClick={() => onChange(o.value)}
                    className={`flex-shrink-0 whitespace-nowrap min-h-[40px] sm:min-h-0 rounded-full border px-3 py-1 text-xs font-bold cursor-pointer transition-colors ${on
                        ? 'bg-[var(--ink)] text-[color:var(--surface)] border-[color:var(--ink)]'
                        : 'bg-[var(--surface)] text-[color:var(--ink)] border-[color:var(--border)] hover:bg-[var(--surface-muted)]'}`}>
                    {o.label}
                </button>
            );
        })}
    </div>
);
