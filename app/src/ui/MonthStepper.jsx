import React from 'react';
import { MonthPicker, monthLabelAr } from './MonthPicker';
import { localDateStr } from '../core/dates';

const addMonths = (ym, n) => {
    const [y, m] = ym.split('-').map(Number);
    return localDateStr(new Date(y, m - 1 + n, 1)).slice(0, 7);
};

// السابق ثم المنتقي ثم التالي في حبّة واحدة: صفراء للشهر الحالي، وورقية لغيره (styles/bars.css)
export const MonthStepper = ({ value, onChange, ariaLabel, title }) => (
    <div className={value === localDateStr().slice(0, 7) ? 'tb-step' : 'tb-step off'}>
        <button type="button" onClick={() => onChange(addMonths(value, -1))}
            aria-label={`الشهر السابق: ${monthLabelAr(addMonths(value, -1))}`} title="الشهر السابق">
            <span aria-hidden="true">›</span>
        </button>
        <MonthPicker value={value} onChange={onChange} ariaLabel={ariaLabel} title={title} className="tb-dl" />
        <button type="button" onClick={() => onChange(addMonths(value, 1))}
            aria-label={`الشهر التالي: ${monthLabelAr(addMonths(value, 1))}`} title="الشهر التالي">
            <span aria-hidden="true">‹</span>
        </button>
    </div>
);
