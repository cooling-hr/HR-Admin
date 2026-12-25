import React from 'react';
import { WATER_EXCLUDE_REASONS, WATER_INCLUDE_REASONS } from '../../domain/water';
import { Button } from '../../ui/Button';

// اختيار سبب التعديل اليدوي لقائمة ماء شهر معيّن (أسامة 2026-12-16). الحالة والكتابة في StaffSystem (setManyWaterAdjust)؛
// هنا رسم فقط. من يعرضه يصفّره عند تغيّر الشهر، وإلا كُتب السبب المختار لشهر على غيره (Codex وAntigravity على 933a690).

const SELECT_CLASS = 'border border-[color:var(--border-strong)] bg-[var(--surface)] text-[color:var(--ink)] rounded-lg px-2 py-1 text-xs font-bold outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[color:var(--action)]';

// اختيار السبب مع تأكيد: للاستبعاد وللإعادة. لا سبب افتراضياً: يُختار عمداً. Esc يغلقه
export const ReasonPicker = ({ action, monthStr, empName, onConfirm, onCancel }) => {
    const reasons = action === 'exclude' ? WATER_EXCLUDE_REASONS : WATER_INCLUDE_REASONS;
    const [reason, setReason] = React.useState('');
    const verb = action === 'exclude' ? 'استبعاد' : 'إعادة';
    const onKeyDown = (e) => {
        if (e.key !== 'Escape') return;
        e.preventDefault();
        e.stopPropagation();
        onCancel();
    };
    return (
        <span className="inline-flex items-center gap-1 flex-wrap" data-picking="" onKeyDown={onKeyDown}>
            <select autoFocus value={reason} onChange={(e) => setReason(e.target.value)} className={SELECT_CLASS} aria-label={`سبب ${verb} ${empName}`}>
                <option value="" disabled>— اختر السبب —</option>
                {reasons.map(r => <option key={r} value={r}>{r}</option>)}
            </select>
            <Button variant="primary" size="sm" disabled={!reason} onClick={() => onConfirm(reason)} aria-label={`تأكيد ${verb} ${empName} ${action === 'exclude' ? 'من' : 'إلى'} ماء ${monthStr}`} title={`تأكيد ${verb} ${empName} ${action === 'exclude' ? 'من' : 'إلى'} ماء ${monthStr}`}>تأكيد</Button>
            <Button variant="ghost" size="sm" onClick={onCancel} title="إغلاق" aria-label={`إغلاق اختيار سبب ${verb} ${empName}`}><span aria-hidden="true">✕</span></Button>
        </span>
    );
};
