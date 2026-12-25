import React from 'react';
import { RowHead } from '../../ui/RowHead';

// صف المنتسب في قوائم الماء والسلامة: الاسم وما تحته، والشارة، والأزرار (أو اختيار السبب مكانها)،
// وتحته ما يخصه حين يُفتح. يرسم فقط.
export const ListRow = ({ id, name, sub, shownIds, view, selectable, searchHit, state, actions, actionsLabel, picker, record }) => {
    const open = view.openId === id;
    const checked = selectable && view.selected.includes(id);
    return (
        <>
            <div id={'listRow-' + id} data-search-hit={searchHit ? '' : undefined} className={`dy-row${open ? ' op' : ''}${checked ? ' sel' : ''}`}>
                <RowHead id={id} name={name} sub={sub} shownIds={shownIds} view={view} checked={checked} open={open} selectable={selectable} />
                <div className="dy-state">{state}</div>
                {picker
                    ? <div className="dy-pick">{picker}</div>
                    : actions ? <div className="dy-acts" role="group" aria-label={`${actionsLabel} — ${name}`}>{actions}</div> : <span />}
            </div>
            {open && <div className="dy-rec" role="region" aria-label={`سجل ${name}`}>{record}</div>}
        </>
    );
};
