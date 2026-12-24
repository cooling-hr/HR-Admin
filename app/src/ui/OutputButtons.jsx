import React from 'react';
import { Button } from './Button';
import { TOUCH } from './toolbarStyles';

// مخرجا المعروض (Excel ثم طباعة) بشكل واحد في كل الأشرطة، وعلى الهاتف أيقونتان.
// excelDisabled وexcelIcon لتصدير جارٍ لا يعطّل الطباعة.
export const OutputButtons = ({ onExcel, onPrint, disabled, excelDisabled, excelIcon = '📥', excelTitle = 'ملف Excel للمعروض مباشرة', printTitle = 'تظهر الورقة أولاً ثم تطبعها', excelLabel = 'تصدير Excel', printLabel = 'طباعة', children }) => (
    <div className="flex items-center gap-1.5 flex-shrink-0 ms-auto">
        {children}
        <Button variant="secondary" size="sm" onClick={onExcel} disabled={disabled || excelDisabled} className={TOUCH} title={excelTitle}>
            <span aria-hidden="true">{excelIcon}</span>
            <span className="sr-only sm:not-sr-only">{excelLabel}</span>
        </Button>
        <Button variant="primary" size="sm" onClick={onPrint} disabled={disabled} className={TOUCH} title={printTitle}>
            <span aria-hidden="true">🖨️</span>
            <span className="sr-only sm:not-sr-only">{printLabel}</span>
        </Button>
    </div>
);
