import React from 'react';
import ReactDOM from 'react-dom';
import { StatusMenu } from './StatusMenu';
import { QUICK_DAILY_STATUSES, dailyStatusGroups } from './statuses';
import { BULK_STATUSES, peopleCountLabel } from '../../domain/dailyBoard';
import { resolveCodeTable } from '../../domain/timeForm';

// شريط التحديد: موقف واحد للمحددين. بلا «أكثر من يوم»، فالتداخل مع فترات كلٍّ يُسأل عنه وحده.
// على body كي لا يقع تحت عنصر متحرك
export const BulkBar = ({ ctx }) => {
    const { dailyView, dateStr, setManyDailyStatus, timeFormCodeEdits } = ctx;
    const ids = dailyView.selected;
    const count = peopleCountLabel(ids.length);
    const extra = resolveCodeTable(timeFormCodeEdits).extraByMeaning;
    const groups = dailyStatusGroups(timeFormCodeEdits)
        .map(g => ({ ...g, options: g.options.filter(o => BULK_STATUSES.includes(o.value) || extra[o.value]) }))
        .filter(g => g.options.length);
    // الشريط يزول والتركيز داخله: من يعمل بلوحة المفاتيح يعود إلى آخر صف حدده، أو أول صف إن لم يبق
    const refocus = () => {
        const last = ids[ids.length - 1];
        setTimeout(() => {
            const box = document.getElementById('dailyRow-' + last)?.querySelector('.dy-ck') || document.querySelector('.dy-row .dy-ck');
            box?.focus({ preventScroll: true });
        });
    };
    const apply = (status, byKeyboard) => setManyDailyStatus(ids, dateStr, status, (done) => {
        dailyView.markTouched(done);
        dailyView.clearSelected();
        if (byKeyboard) refocus();
    });
    const clear = (e) => {
        dailyView.clearSelected();
        if (e.detail === 0) refocus();
    };
    return ReactDOM.createPortal(
        <div className="dy dy-bulk no-print" dir="rtl" role="toolbar" aria-label={`تسجيل موقف ${count}`}>
            <b>{count}</b>
            {QUICK_DAILY_STATUSES.map(q => (
                <button key={q.value} type="button" onClick={(e) => apply(q.value, e.detail === 0)}><span aria-hidden="true">{q.icon}</span> {q.label}</button>
            ))}
            <StatusMenu ctx={{ name: count, value: null, defaultLabel: 'لكل منتسب', unknownValue: null, groups, onPick: apply }} />
            <button type="button" className="dy-x" aria-label="إلغاء التحديد" onClick={clear}>✕</button>
        </div>,
        document.body
    );
};
