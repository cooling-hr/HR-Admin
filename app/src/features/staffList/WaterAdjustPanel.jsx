import React from 'react';
import { getThreeName } from '../../core/arabic';
import { WATER_EXCLUDE_REASONS, WATER_INCLUDE_REASONS, waterAdjustOf } from '../../domain/water';
import { Button } from '../../ui/Button';

// التعديل اليدوي لقائمة ماء شهر معيّن (أسامة 2026-12-16): مكوّنات صف القائمة وصف المستبعَد.
// الحالة والكتابة في StaffSystem (setWaterAdjust)؛ هنا رسم فقط. لا شيء منها يظهر في الطباعة أو التصدير.
// حالة «اختيار السبب» محلية في الصف، فمواضع الاستدعاء تضم waterMonth إلى المفتاح أو تصفّرها عند تغيّره:
// وإلا كُتب السبب المختار لشهر على الشهر الذي انتقل إليه المستخدم (Codex وAntigravity على 933a690).

const SELECT_CLASS = 'border border-[color:var(--border-strong)] bg-[var(--surface)] text-[color:var(--ink)] rounded-lg px-2 py-1 text-xs font-bold outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[color:var(--action)]';

// اختيار السبب مع تأكيد: يُستعمل للاستبعاد (من الصف) وللإعادة (من تبويب «المستبعَدون»). لا سبب افتراضياً: يُختار عمداً.
const ReasonPicker = ({ action, monthStr, empName, onConfirm, onCancel }) => {
    const reasons = action === 'exclude' ? WATER_EXCLUDE_REASONS : WATER_INCLUDE_REASONS;
    const [reason, setReason] = React.useState('');
    const verb = action === 'exclude' ? 'استبعاد' : 'إعادة';
    return (
        <span className="inline-flex items-center gap-1 flex-wrap">
            <select value={reason} onChange={(e) => setReason(e.target.value)} className={SELECT_CLASS} aria-label={`سبب ${verb} ${empName}`}>
                <option value="" disabled>— اختر السبب —</option>
                {reasons.map(r => <option key={r} value={r}>{r}</option>)}
            </select>
            <Button variant="primary" size="sm" disabled={!reason} onClick={() => onConfirm(reason)} aria-label={`تأكيد ${verb} ${empName} ${action === 'exclude' ? 'من' : 'إلى'} ماء ${monthStr}`} title={`تأكيد ${verb} ${empName} ${action === 'exclude' ? 'من' : 'إلى'} ماء ${monthStr}`}>تأكيد</Button>
            <Button variant="ghost" size="sm" onClick={onCancel} title="إغلاق" aria-label={`إغلاق اختيار سبب ${verb} ${empName}`}><span aria-hidden="true">✕</span></Button>
        </span>
    );
};

const usePickingForMonth = (waterMonth) => {
    const [picking, setPicking] = React.useState(false);
    React.useEffect(() => { setPicking(false); }, [waterMonth]);
    return [picking, setPicking];
};

// خلية الإجراء في صف قائمة الماء: زر استبعاد، أو شارة «مضاف يدوياً» مع إلغاء. بلا صلاحية: الشارة وحدها.
export const WaterRowAdjust = ({ emp, waterMonth, setWaterAdjust, canAdjust = true, autoWaterExclusionReason }) => {
    const [picking, setPicking] = usePickingForMonth(waterMonth);
    const adj = waterAdjustOf(emp, waterMonth);
    const name = getThreeName(emp.name);
    if (adj && adj.action === 'include') {
        const auto = autoWaterExclusionReason ? autoWaterExclusionReason(emp, waterMonth) : null;
        return (
            <span className="inline-flex items-center gap-1 flex-wrap">
                <span className="text-[10px] font-bold whitespace-nowrap bg-[var(--action-tint)] text-[color:var(--action-ink)] border border-[color:var(--border)] px-1.5 py-0.5 rounded-md" title={auto ? `كان مستبعَداً تلقائياً: ${auto}` : undefined}><span aria-hidden="true">➕ </span>مضاف يدوياً: {adj.reason}</span>
                {canAdjust && <Button variant="ghost" size="sm" onClick={() => setWaterAdjust(emp.id, waterMonth, null)} title={`إلغاء إضافة ${name} اليدوية`} aria-label={`إلغاء إضافة ${name} اليدوية إلى ماء ${waterMonth}`}><span aria-hidden="true">↺ </span>إلغاء</Button>}
            </span>
        );
    }
    if (!canAdjust) return null;
    if (picking) {
        return <ReasonPicker action="exclude" monthStr={waterMonth} empName={name} onCancel={() => setPicking(false)} onConfirm={(reason) => { if (setWaterAdjust(emp.id, waterMonth, { action: 'exclude', reason })) setPicking(false); }} />;
    }
    return (
        <Button variant="secondary" size="sm" onClick={() => setPicking(true)} title={`استبعاد ${name} من ماء ${waterMonth}`} aria-label={`استبعاد ${name} من ماء ${waterMonth}`}><span aria-hidden="true">➖ </span>استبعاد</Button>
    );
};

export const ExcludedRow = ({ emp, waterMonth, setWaterAdjust, autoWaterExclusionReason, canAdjust }) => {
    const [picking, setPicking] = usePickingForMonth(waterMonth);
    const adj = waterAdjustOf(emp, waterMonth);
    const manual = !!(adj && adj.action === 'exclude');
    const reasonText = manual ? `يدوي: ${adj.reason}` : `تلقائي: ${autoWaterExclusionReason(emp, waterMonth) || '—'}`;
    const name = getThreeName(emp.name);
    return (
        <li className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2 border-b border-[color:var(--border)] last:border-b-0 text-xs">
            <span className="font-bold text-[color:var(--ink)]">{name}</span>
            <span className="font-mono text-[color:var(--ink-2)]">{emp.jobNumber}</span>
            <span className={`px-2 py-0.5 rounded-md font-bold border border-[color:var(--border)] ${manual ? 'bg-[var(--warn-tint)] text-[color:var(--warn)]' : 'bg-[var(--surface-muted)] text-[color:var(--ink-2)]'}`}>{reasonText}</span>
            {canAdjust && (
                <span className="ms-auto">
                    {manual ? (
                        <Button variant="ghost" size="sm" onClick={() => setWaterAdjust(emp.id, waterMonth, null)} title={`إلغاء استبعاد ${name} اليدوي`} aria-label={`إلغاء استبعاد ${name} اليدوي من ماء ${waterMonth}`}><span aria-hidden="true">↺ </span>إلغاء الاستبعاد</Button>
                    ) : picking ? (
                        <ReasonPicker action="include" monthStr={waterMonth} empName={name} onCancel={() => setPicking(false)} onConfirm={(reason) => { if (setWaterAdjust(emp.id, waterMonth, { action: 'include', reason })) setPicking(false); }} />
                    ) : (
                        <Button variant="secondary" size="sm" onClick={() => setPicking(true)} title={`إعادة ${name} إلى ماء ${waterMonth}`} aria-label={`إعادة ${name} إلى ماء ${waterMonth}`}><span aria-hidden="true">➕ </span>إعادة إلى القائمة</Button>
                    )}
                </span>
            )}
        </li>
    );
};
