import React from 'react';
import { getThreeName } from '../../core/arabic';
import { WATER_EXCLUDE_REASONS, WATER_INCLUDE_REASONS, waterAdjustOf } from '../../domain/water';
import { Button } from '../../ui/Button';

// التعديل اليدوي لقائمة ماء شهر معيّن (أسامة 2026-12-16): مكوّنات الصف واللوحة المطوية.
// الحالة والكتابة في StaffSystem (setWaterAdjust)؛ هنا رسم فقط. لا شيء منها يظهر في الطباعة أو التصدير.

const SELECT_CLASS = 'border border-[color:var(--border-strong)] bg-[var(--surface)] text-[color:var(--ink)] rounded-lg px-2 py-1 text-xs font-bold outline-none focus:border-[color:var(--action)]';

// اختيار السبب مع تأكيد: يُستعمل للاستبعاد (من الصف) وللإعادة (من اللوحة)
const ReasonPicker = ({ action, monthStr, onConfirm, onCancel }) => {
    const reasons = action === 'exclude' ? WATER_EXCLUDE_REASONS : WATER_INCLUDE_REASONS;
    const [reason, setReason] = React.useState(reasons[0]);
    return (
        <span className="inline-flex items-center gap-1 flex-wrap">
            <select value={reason} onChange={(e) => setReason(e.target.value)} className={SELECT_CLASS} aria-label={action === 'exclude' ? 'سبب الاستبعاد' : 'سبب الإعادة'}>
                {reasons.map(r => <option key={r} value={r}>{r}</option>)}
            </select>
            <Button variant="primary" size="sm" onClick={() => onConfirm(reason)} title={(action === 'exclude' ? 'تأكيد الاستبعاد من ماء ' : 'تأكيد الإعادة إلى ماء ') + monthStr}>تأكيد</Button>
            <Button variant="ghost" size="sm" onClick={onCancel} title="إغلاق" aria-label="إغلاق">✕</Button>
        </span>
    );
};

// خلية الإجراء في صف قائمة الماء: زر استبعاد، أو شارة «مضاف يدوياً» مع إلغاء
export const WaterRowAdjust = ({ emp, waterMonth, setWaterAdjust }) => {
    const [picking, setPicking] = React.useState(false);
    const adj = waterAdjustOf(emp, waterMonth);
    if (adj && adj.action === 'include') {
        return (
            <span className="inline-flex items-center gap-1 flex-wrap">
                <span className="text-[10px] font-bold whitespace-nowrap bg-[var(--action-tint)] text-[color:var(--action-ink)] border border-[color:var(--border)] px-1.5 py-0.5 rounded-md">➕ مضاف يدوياً: {adj.reason}</span>
                <Button variant="ghost" size="sm" onClick={() => setWaterAdjust(emp.id, waterMonth, null)} title="إلغاء الإضافة اليدوية" aria-label="إلغاء الإضافة اليدوية">↺ إلغاء</Button>
            </span>
        );
    }
    if (picking) {
        return <ReasonPicker action="exclude" monthStr={waterMonth} onCancel={() => setPicking(false)} onConfirm={(reason) => { if (setWaterAdjust(emp.id, waterMonth, { action: 'exclude', reason })) setPicking(false); }} />;
    }
    return (
        <Button variant="secondary" size="sm" onClick={() => setPicking(true)} title={`استبعاد من ماء ${waterMonth}`} aria-label={`استبعاد من ماء ${waterMonth}`}>➖ استبعاد</Button>
    );
};

const ExcludedRow = ({ emp, waterMonth, setWaterAdjust, autoWaterExclusionReason }) => {
    const [picking, setPicking] = React.useState(false);
    const adj = waterAdjustOf(emp, waterMonth);
    const manual = !!(adj && adj.action === 'exclude');
    const reasonText = manual ? `يدوي: ${adj.reason}` : `تلقائي: ${autoWaterExclusionReason(emp, waterMonth) || '—'}`;
    return (
        <li className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2 border-b border-[color:var(--border)] last:border-b-0 text-xs">
            <span className="font-bold text-[color:var(--ink)]">{getThreeName(emp.name)}</span>
            <span className="font-mono text-[color:var(--ink-2)]">{emp.jobNumber}</span>
            <span className={`px-2 py-0.5 rounded-md font-bold border border-[color:var(--border)] ${manual ? 'bg-[var(--warn-tint)] text-[color:var(--warn)]' : 'bg-[var(--surface-muted)] text-[color:var(--ink-2)]'}`}>{reasonText}</span>
            <span className="ms-auto">
                {manual ? (
                    <Button variant="ghost" size="sm" onClick={() => setWaterAdjust(emp.id, waterMonth, null)} title="إلغاء الاستبعاد اليدوي" aria-label="إلغاء الاستبعاد اليدوي">↺ إلغاء الاستبعاد</Button>
                ) : picking ? (
                    <ReasonPicker action="include" monthStr={waterMonth} onCancel={() => setPicking(false)} onConfirm={(reason) => { if (setWaterAdjust(emp.id, waterMonth, { action: 'include', reason })) setPicking(false); }} />
                ) : (
                    <Button variant="secondary" size="sm" onClick={() => setPicking(true)} title={`إعادة إلى ماء ${waterMonth}`} aria-label={`إعادة إلى ماء ${waterMonth}`}>➕ إعادة إلى القائمة</Button>
                )}
            </span>
        </li>
    );
};

// اللوحة المطوية: المستبعَدون من قائمة الشهر ضمن المجموعة المعروضة (صباحي / مناوبين / الكل)
export const WaterAdjustPanel = ({ ctx }) => {
    const { view, waterMonth, staffWater, excludedWaterIds, setWaterAdjust, autoWaterExclusionReason } = ctx;
    const [open, setOpen] = React.useState(false);
    const excluded = (staffWater || []).filter(s =>
        excludedWaterIds.has(s.id) &&
        (view === 'maaMorning' ? s.workType === 'صباحي' : view === 'maaShift' ? s.workType === 'مناوب' : true)
    );
    return (
        <div className="mx-6 mb-3 bg-[var(--surface)] border border-[color:var(--border)] rounded-xl no-print">
            <button
                type="button"
                aria-expanded={open}
                onClick={() => setOpen(!open)}
                className="w-full flex items-center justify-between px-3 py-2 text-xs font-black text-[color:var(--ink)] rounded-xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--action)]"
            >
                <span>🚫 المستبعَدون من ماء {waterMonth} ({excluded.length})</span>
                <span aria-hidden="true">{open ? '🔼' : '🔽'}</span>
            </button>
            {open && (
                <div className="border-t border-[color:var(--border)]">
                    <div className="px-3 py-2 text-[11px] font-bold text-[color:var(--ink-2)]">التعديل اليدوي يخص هذا الشهر وحده، ويدخل في الاستمارة عند إعادة طباعتها.</div>
                    {excluded.length === 0 ? (
                        <div className="px-3 py-3 text-xs text-[color:var(--ink-2)]">لا مستبعَدون في هذه المجموعة.</div>
                    ) : (
                        <ul>
                            {excluded.map(e => <ExcludedRow key={e.id} emp={e} waterMonth={waterMonth} setWaterAdjust={setWaterAdjust} autoWaterExclusionReason={autoWaterExclusionReason} />)}
                        </ul>
                    )}
                </div>
            )}
        </div>
    );
};
