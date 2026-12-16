import React from 'react';
import { getThreeName } from '../../core/arabic';
import { WATER_EXCLUDE_REASONS, WATER_INCLUDE_REASONS, waterAdjustOf } from '../../domain/water';
import { Button } from '../../ui/Button';

// التعديل اليدوي لقائمة ماء شهر معيّن (أسامة 2026-12-16): مكوّنات الصف واللوحة المطوية.
// الحالة والكتابة في StaffSystem (setWaterAdjust)؛ هنا رسم فقط. لا شيء منها يظهر في الطباعة أو التصدير.
// حالة «اختيار السبب» محلية في الصف، فمواضع الاستدعاء تضم waterMonth إلى المفتاح أو تصفّرها عند تغيّره:
// وإلا كُتب السبب المختار لشهر على الشهر الذي انتقل إليه المستخدم (Codex وAntigravity على 933a690).

const SELECT_CLASS = 'border border-[color:var(--border-strong)] bg-[var(--surface)] text-[color:var(--ink)] rounded-lg px-2 py-1 text-xs font-bold outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[color:var(--action)]';

// اختيار السبب مع تأكيد: يُستعمل للاستبعاد (من الصف) وللإعادة (من اللوحة). لا سبب افتراضياً: يُختار عمداً.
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

const ExcludedRow = ({ emp, waterMonth, setWaterAdjust, autoWaterExclusionReason, canAdjust }) => {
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

// اللوحة المطوية: المستبعَدون من قائمة الشهر ضمن المجموعة المعروضة (صباحي / مناوبين / الكل).
// تنفتح تلقائياً حين يزيد الاستبعاد اليدوي، فيرى المستخدم أين ذهب الصف الذي اختفى من الجدول ومعه زر التراجع.
export const WaterAdjustPanel = ({ ctx }) => {
    const { view, waterMonth, staffWater, excludedWaterIds, setWaterAdjust, autoWaterExclusionReason, canAdjust = true } = ctx;
    const [open, setOpen] = React.useState(false);
    const excluded = (staffWater || []).filter(s =>
        excludedWaterIds.has(s.id) &&
        (view === 'maaMorning' ? s.workType === 'صباحي' : view === 'maaShift' ? s.workType === 'مناوب' : true)
    );
    const manualCount = excluded.filter(s => { const a = waterAdjustOf(s, waterMonth); return !!(a && a.action === 'exclude'); }).length;
    const prevManual = React.useRef({ month: waterMonth, view, count: manualCount });
    React.useEffect(() => {
        const prev = prevManual.current;
        // تبديل العرض (صباحي/مناوبين/الكل) يغيّر العدد دون استبعاد جديد، فلا يفتح اللوحة
        if (prev.month === waterMonth && prev.view === view && manualCount > prev.count) setOpen(true);
        prevManual.current = { month: waterMonth, view, count: manualCount };
    }, [manualCount, waterMonth, view]);
    const bodyId = 'water-adjust-panel-body';
    return (
        <div className="mx-6 mb-3 bg-[var(--surface)] border border-[color:var(--border)] rounded-xl no-print">
            <button
                type="button"
                aria-expanded={open}
                aria-controls={open ? bodyId : undefined}
                onClick={() => setOpen(!open)}
                className="w-full flex items-center justify-between px-3 py-2 text-xs font-black text-[color:var(--ink)] rounded-xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--action)]"
            >
                <span><span aria-hidden="true">🚫 </span>المستبعَدون من ماء {waterMonth} ({excluded.length}{manualCount > 0 ? `، منهم يدوياً ${manualCount}` : ''})</span>
                <span aria-hidden="true">{open ? '🔼' : '🔽'}</span>
            </button>
            {open && (
                <div id={bodyId} className="border-t border-[color:var(--border)]">
                    <div className="px-3 py-2 text-[11px] font-bold text-[color:var(--ink-2)]">التعديل اليدوي يخص هذا الشهر وحده، ويتقدّم على الاستبعاد التلقائي، ويدخل في الاستمارة عند إعادة طباعتها.</div>
                    {excluded.length === 0 ? (
                        <div className="px-3 py-3 text-xs text-[color:var(--ink-2)]">لا مستبعَدون في هذه المجموعة.</div>
                    ) : (
                        <ul>
                            {excluded.map(e => <ExcludedRow key={e.id} emp={e} waterMonth={waterMonth} setWaterAdjust={setWaterAdjust} autoWaterExclusionReason={autoWaterExclusionReason} canAdjust={canAdjust} />)}
                        </ul>
                    )}
                </div>
            )}
        </div>
    );
};
