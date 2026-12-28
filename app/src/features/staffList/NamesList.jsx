import React from 'react';
import { getThreeName } from '../../core/arabic';
import { getMissingFields } from '../../domain/employees';
import { UnitRows } from '../lists/unitList';

// عمود الأسماء. التركيز متنقل: Tab يدخل على الاسم المفتوح، والأسهم تنتقل وتفتح الملف.
// data-keep-focus: لا يعود المؤشر إلى صندوق البحث بعد النقر هنا (ui/SearchBox)
export const NamesList = ({ ctx }) => {
    const { org, groups, headings, shownIds, currentId, pick, searchHit, listRef, onShowAll } = ctx;
    const onKeyDown = (e) => {
        // بعد إغلاق الملف: الأسهم من الصف الذي عليه التركيز
        const at = shownIds.indexOf(currentId ?? shownIds.find(id => String(id) === e.target.dataset.person));
        const next = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: shownIds.length - 1 }[e.key];
        if (next === undefined || !shownIds.length || e.altKey || e.ctrlKey || e.metaKey) return;
        e.preventDefault();
        const id = shownIds[Math.max(0, Math.min(next, shownIds.length - 1))];
        pick(id, false);
        listRef.current?.querySelector(`[data-person="${CSS.escape(String(id))}"]`)?.focus();
    };
    const renderRow = (s) => {
        const missing = getMissingFields(s);
        const current = s.id === currentId;
        return (
            <button key={s.id} type="button" data-person={s.id} data-search-hit={searchHit ? '' : undefined}
                aria-current={current ? 'true' : undefined} tabIndex={current || (currentId === undefined && s.id === shownIds[0]) ? 0 : -1} onClick={() => pick(s.id, true)}>
                <span>{getThreeName(s.name)}</span>
                {missing.length > 0 && (
                    <span className="pf-warn" title={`ناقص: ${missing.join('، ')}`}>
                        <span aria-hidden="true">⚠️</span><span className="sr-only">ناقص: {missing.join('، ')}</span>
                    </span>
                )}
            </button>
        );
    };
    return (
        <nav ref={listRef} tabIndex={-1} className="dy-card pf-list" aria-label="المنتسبون" data-keep-focus="" onKeyDown={onKeyDown}>
            {shownIds.length
                ? <UnitRows org={org} groups={groups} headings={headings} renderRow={renderRow} />
                : (
                    <div role="status" className="dy-none">
                        <p>لا أحد في هذا العرض.</p>
                        {onShowAll && <button type="button" className="pf-all" onClick={onShowAll}>اعرض الجميع</button>}
                    </div>
                )}
        </nav>
    );
};
