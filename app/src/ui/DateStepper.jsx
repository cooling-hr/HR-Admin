import React from 'react';
import { DateField } from './DatePicker';
import { ARABIC_MONTH_NAMES, getArabicDayName, localDateStr } from '../core/dates';

const addDays = (value, n) => {
    const [y, m, d] = value.split('-').map(Number);
    return localDateStr(new Date(y, m - 1, d + n));
};

// «الخميس 24 كانون الأول»، والسنة حين تخالف السنة الحالية
export const dayLabelAr = (value) => {
    const [y, m, d] = value.split('-').map(Number);
    return `${getArabicDayName(value)} ${d} ${ARABIC_MONTH_NAMES[m - 1]}${String(y) === localDateStr().slice(0, 4) ? '' : ' ' + y}`;
};

// السابق ثم زر التاريخ ثم التالي في حبّة واحدة: صفراء لليوم، وورقية لغيره (styles/bars.css)
export const DateStepper = ({ value, onChange }) => (
    <div className={value === localDateStr() ? 'tb-step' : 'tb-step off'}>
        <button type="button" onClick={() => onChange(addDays(value, -1))} aria-label={`اليوم السابق: ${dayLabelAr(addDays(value, -1))}`} title="اليوم السابق">
            <span aria-hidden="true">›</span>
        </button>
        <DateField value={value} onChange={onChange} ariaLabel="تاريخ الموقف" title="اضغط لاختيار اليوم" className="tb-dl"
            trigger={<>{dayLabelAr(value)} <span aria-hidden="true">📅</span></>} />
        <button type="button" onClick={() => onChange(addDays(value, 1))} aria-label={`اليوم التالي: ${dayLabelAr(addDays(value, 1))}`} title="اليوم التالي">
            <span aria-hidden="true">‹</span>
        </button>
    </div>
);
