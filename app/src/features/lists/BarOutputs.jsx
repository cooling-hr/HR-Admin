import React from 'react';
import { peopleCountLabel } from '../../domain/dailyBoard';

// Excel وطباعة في شريط القائمة. الورقة لكل الوحدات مهما كانت المختارة، والتلميح يقول ذلك بعدده
export const BarOutputs = ({ count, onExcel, onPrint }) => {
    const scope = count ? `لكل الوحدات (${peopleCountLabel(count)})` : 'لا أحد في القائمة';
    return (
        <>
            <button type="button" className="tb-btn" onClick={onExcel} disabled={!count} title={`ملف Excel ${scope}`} aria-label="تصدير Excel">
                <span aria-hidden="true">📥</span><span className="tb-l">Excel</span>
            </button>
            <button type="button" className="tb-btn" onClick={onPrint} disabled={!count} title={`الورقة ${scope}، تظهر أولاً ثم تطبعها`} aria-label="طباعة">
                <span aria-hidden="true">🖨️</span><span className="tb-l">طباعة</span>
            </button>
        </>
    );
};
