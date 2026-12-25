import React from 'react';
import ReactDOM from 'react-dom';
import { peopleCountLabel } from '../../domain/dailyBoard';

// شريط التحديد في قوائم الماء والسلامة: أزرار الشاشة نفسها للمحددين، وبلا onClear حين يغلق محتواه نفسه. على body كي لا يقع تحت عنصر متحرك
export const ListBulkBar = ({ count, onClear, children }) => ReactDOM.createPortal(
    <div className="dy dy-bulk no-print" dir="rtl" role="toolbar" aria-label={`إجراء على ${peopleCountLabel(count)}`}>
        <b>{peopleCountLabel(count)}</b>
        {children}
        {onClear && <button type="button" className="dy-x" aria-label="إلغاء التحديد" onClick={onClear}>✕</button>}
    </div>,
    document.body
);
