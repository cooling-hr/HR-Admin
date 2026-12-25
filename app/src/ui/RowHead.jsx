import React from 'react';

// أول صف المنتسب في صفوف الموقف اليومي والماء والسلامة: مربع التحديد، ثم الاسم وما تحته
export const RowHead = ({ id, name, sub, shownIds, view, checked, open, selectable = true }) => {
    // Shift: ما بين آخر صف محدد وهذا الصف بترتيب الظهور على الشاشة
    const select = (e) => {
        const last = view.selected[view.selected.length - 1];
        // المعرّفات من البيانات لا من DOM: معرّف المضاف يدوياً رقم، ونصه لا يطابق أحداً
        const from = shownIds.indexOf(last);
        if (!e.shiftKey || from < 0) { view.toggleSelected(id); return; }
        const to = shownIds.indexOf(id);
        const between = shownIds.slice(Math.min(from, to), Math.max(from, to) + 1);
        // الصف المنقور آخر القائمة ليبدأ منه المدى التالي
        view.setSelected(prev => [...new Set([...prev, ...between])].filter(x => x !== id).concat(id));
    };

    return (
        <>
            {selectable
                ? <button type="button" className="dy-ck" aria-pressed={checked} aria-label={`تحديد ${name}`} onClick={select}>{checked ? '✓' : ''}</button>
                : <span />}
            <div className="dy-who">
                <button type="button" className="dy-nm" aria-expanded={open}
                    onClick={() => view.setOpenId(open ? null : id)}>{name}</button>
                <small>{sub}</small>
            </div>
        </>
    );
};

// مربع رأس البطاقة: كل المعروضين
export const CheckAll = ({ shownIds, view }) => {
    if (!shownIds.length) return null;
    const all = shownIds.every(id => view.selected.includes(id));
    return (
        <button type="button" className="dy-ck" aria-pressed={all} aria-label="تحديد كل المعروضين" title="تحديد كل المعروضين"
            onClick={() => view.setSelected(prev => (all ? prev.filter(id => !shownIds.includes(id)) : [...new Set([...prev, ...shownIds])]))}>{all ? '✓' : ''}</button>
    );
};
