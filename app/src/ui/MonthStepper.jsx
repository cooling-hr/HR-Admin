import React from 'react';
import { Button } from './Button';
import { MonthPicker, monthLabelAr } from './MonthPicker';
import { FIELD, FIELD_IDLE, TOUCH } from './toolbarStyles';
import { localDateStr } from '../core/dates';

const addMonths = (ym, n) => {
    const [y, m] = ym.split('-').map(Number);
    return localDateStr(new Date(y, m - 1 + n, 1)).slice(0, 7);
};

// السابق ثم المنتقي ثم التالي، بلا غلاف: المسافة بينها من صف الشريط
export const MonthStepper = ({ value, onChange, ariaLabel, title }) => (
    <>
        <Button variant="secondary" size="sm" onClick={() => onChange(addMonths(value, -1))} className={TOUCH}
            aria-label={`الشهر السابق: ${monthLabelAr(addMonths(value, -1))}`} title="الشهر السابق">
            <span aria-hidden="true">›</span>
        </Button>
        <MonthPicker value={value} onChange={onChange} ariaLabel={ariaLabel} title={title}
            className={`${FIELD} ${FIELD_IDLE} flex-shrink-0 justify-center`} />
        <Button variant="secondary" size="sm" onClick={() => onChange(addMonths(value, 1))} className={TOUCH}
            aria-label={`الشهر التالي: ${monthLabelAr(addMonths(value, 1))}`} title="الشهر التالي">
            <span aria-hidden="true">‹</span>
        </Button>
    </>
);
