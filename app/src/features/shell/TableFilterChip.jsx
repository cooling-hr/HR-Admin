import React from 'react';
import { focusMainSearch } from '../../ui/SearchBox';

// «البحث: … ✕» فوق الجدول ما دام مصفّى، كي لا يُظن الباقون مفقودين. الزر كله يمسح.
export const TableFilterChip = ({ ctx }) => {
    const { clearTableFilter, tableFilter } = ctx;
    return (
        <div className="tf-chip no-print mb-3 flex">
            <button type="button" onClick={() => { clearTableFilter(); focusMainSearch(); }} title="مسح البحث" aria-label={`مسح البحث: ${tableFilter.label}`}
                className="press flex items-center gap-2 max-w-full rounded-full px-3 py-1.5 text-xs md:text-sm font-black cursor-pointer bg-[var(--warn-tint)] text-[color:var(--ink)] border border-[color:var(--warn)]">
                <span aria-hidden="true">🔍</span>
                <span className="truncate">البحث: {tableFilter.label}</span>
                <span aria-hidden="true">✕</span>
            </button>
        </div>
    );
};
