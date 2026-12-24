import React, { useState } from 'react';
import { Button } from '../../ui/Button';
import { ModalHeader } from '../../ui/ModalHeader';
import { DUTY_MEAL_SQUADS, isTripleShiftSite } from '../../domain/dutyMeals';
import { workOn } from '../../domain/workHistory';

const addDaysStr = (dateStr, n) => {
    const [y, m, d] = dateStr.split('-').map(Number);
    const t = new Date(y, m - 1, d + n);
    return t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0') + '-' + String(t.getDate()).padStart(2, '0');
};

// شريط تنبيه أعلى شاشات الوحدات (ملاك الوحدات، والموقف، وضبط الوقت، والإضافي، والترشيح): دورة مرشحة اقتربت أو بدأت ولم تُوزَّع وجباتها
export const PendingNominationAlert = ({ ctx }) => {
    const { pendingNomCycles, setShiftAssignmentKey } = ctx;
    if (!pendingNomCycles.length) return null;
    return (
        <div className="space-y-2 no-print">
            {pendingNomCycles.map(c => (
                <div key={c.start + '|' + c.until} className="bg-[var(--warn-tint)] border border-[color:var(--warn)] rounded-xl px-4 py-3 flex items-center justify-between gap-3 flex-wrap">
                    <span className="text-xs font-black text-[color:var(--warn)]">🎯 {c.nominees.length} مرشحاً ينتظرون توزيعهم على الوجبات (تبدأ الفترة {c.start})</span>
                    <Button variant="secondary" size="sm" onClick={() => setShiftAssignmentKey(c.start + '|' + c.until)}>
                        توزيع وقرارات
                    </Button>
                </div>
            ))}
        </div>
    );
};

// نافذة توزيع المرشحين على الوجبات والقرار في المناوبين الحاليين (يُجدَّد لهم أو يعودون صباحيين).
// الحالة والحفظ في StaffSystem؛ الحقول المحلية هنا مسودة النافذة فقط.
export const ShiftAssignmentModal = ({ ctx }) => {
    const { shiftAssignmentKey, setShiftAssignmentKey, pendingNomCycles, applyShiftAssignments, org } = ctx;
    const cycle = pendingNomCycles.find(c => c.start + '|' + c.until === shiftAssignmentKey);
    const [squads, setSquads] = useState({});
    const [decisions, setDecisions] = useState({});
    const [renewSquads, setRenewSquads] = useState({});
    if (!cycle) return null;
    // من لم يُختر للتجديد يعود صباحياً من بداية الفترة (قرار أسامة 2026-11-17): «يعود صباحياً» مختار سلفاً
    const decisionOf = (e) => decisions[e.id] || 'morning';
    const dayBefore = addDaysStr(cycle.start, -1);
    const close = () => setShiftAssignmentKey(null);
    const unitIdx = (u) => { const i = org.units.findIndex(x => x.name === u); return i === -1 ? 999 : i; };
    // وحدات المرشحين والمناوبين الحاليين معاً، فلا يبقى مناوب بلا أزرار قرار إن تغيّر حصر pendingNominations
    const units = [...new Set([...cycle.nominees, ...cycle.outgoing].map(e => e.unit || ''))].sort((a, b) => unitIdx(a) - unitIdx(b));
    const curOf = (e) => workOn(e, dayBefore);
    const renewSquadOf = (e) => renewSquads[e.id] || curOf(e).squad || '';
    const missingNominee = cycle.nominees.filter(e => !squads[e.id]);
    const renewMissing = cycle.outgoing.filter(e => decisionOf(e) === 'renew' && !renewSquadOf(e));
    let problem = '';
    if (missingNominee.length) problem = 'حدّد وجبة كل مرشح (' + missingNominee.length + ' بلا وجبة).';
    else if (renewMissing.length) problem = 'حدّد وجبة كل من يُجدَّد له.';
    const save = () => {
        if (problem) return;
        const changes = [];
        cycle.nominees.forEach(e => changes.push({ id: e.id, action: 'squad', squad: squads[e.id], start: cycle.start }));
        cycle.outgoing.forEach(e => {
            if (decisionOf(e) === 'renew') {
                const kind = curOf(e).shiftKind || (isTripleShiftSite(e.unit || '') ? '24h' : '12h');
                changes.push({ id: e.id, action: 'renew', squad: renewSquadOf(e), start: cycle.start, until: cycle.until, shiftKind: kind });
            } else {
                changes.push({ id: e.id, action: 'morning', start: cycle.start });
            }
        });
        if (applyShiftAssignments(changes)) close();
    };
    const squadSelect = (value, onChange) => (
        <select value={value} onChange={(e) => onChange(e.target.value)}
            className="border border-slate-300 rounded-lg px-2 py-1 text-xs font-bold outline-none focus:border-brand-600">
            <option value="">— الوجبة —</option>
            {DUTY_MEAL_SQUADS.map(q => <option key={q} value={q}>{q}</option>)}
        </select>
    );
    const choiceBtn = (e, val, label) => (
        <button type="button" onClick={() => setDecisions({ ...decisions, [e.id]: val })}
            aria-pressed={decisionOf(e) === val}
            className={`px-2 py-1 rounded-lg text-[11px] font-black border transition cursor-pointer ${decisionOf(e) === val ? 'bg-[var(--action)] text-[color:var(--on-action)] border-[color:var(--action)]' : 'bg-[var(--surface)] text-[color:var(--ink-2)] border-[color:var(--border-strong)] hover:border-brand-400'}`}>
            {label}
        </button>
    );
    return (
        <div className="fixed inset-0 bg-slate-950/75 backdrop-blur-md z-[130] flex items-center justify-center p-4 no-print">
            <div className="bg-[var(--surface)] rounded-xl shadow-xl border border-[color:var(--border)] max-w-2xl w-full max-h-[92vh] flex flex-col overflow-hidden">
                <ModalHeader icon="🎯" title={<>توزيع وقرارات الفترة من {cycle.start}{cycle.until ? ' إلى ' + cycle.until : ''}</>} onClose={close} />
                <div className="p-5 space-y-4 text-right overflow-y-auto min-h-0 flex-1">
                    {units.map(unit => {
                        const noms = cycle.nominees.filter(e => (e.unit || '') === unit);
                        const outs = cycle.outgoing.filter(e => (e.unit || '') === unit);
                        return (
                            <div key={unit || '—'} className="border border-[color:var(--border)] rounded-xl p-3 space-y-3">
                                <div className="text-sm font-black text-[color:var(--action-ink)]">{unit || 'بلا وحدة'}</div>
                                {noms.length > 0 && <div className="space-y-2">
                                    <p className="text-xs font-black text-[color:var(--ink)]">المرشحون ({noms.length}):</p>
                                    {noms.map(e => (
                                        <div key={e.id} className="flex items-center gap-2 border border-[color:var(--border)] rounded-xl px-3 py-2">
                                            <div className="flex-1 min-w-0 text-xs font-black text-[color:var(--ink)] truncate">{e.name}{curOf(e).workType === 'مناوب' && <> <span className="text-[10px] font-bold text-[color:var(--ink-2)]">(وجبته الحالية: {curOf(e).squad || '—'})</span></>}</div>
                                            {squadSelect(squads[e.id] || '', (v) => setSquads({ ...squads, [e.id]: v }))}
                                        </div>
                                    ))}
                                </div>}
                                {outs.length > 0 && (
                                    <div className="space-y-2">
                                        <p className="text-xs font-black text-[color:var(--ink)]">المناوبون الحاليون ({outs.length}):</p>
                                        {outs.map(e => (
                                            <div key={e.id} className="border border-[color:var(--border)] rounded-xl px-3 py-2 space-y-2">
                                                <div className="flex items-center gap-2 flex-wrap">
                                                    <div className="flex-1 min-w-0 text-xs font-black text-[color:var(--ink)] truncate">{e.name} <span className="text-[10px] font-bold text-[color:var(--ink-2)]">(وجبته الحالية: {curOf(e).squad || '—'})</span></div>
                                                    {choiceBtn(e, 'renew', 'يُجدَّد له')}
                                                    {choiceBtn(e, 'morning', 'يعود صباحياً')}
                                                </div>
                                                {decisionOf(e) === 'renew' && (
                                                    <div className="flex items-center gap-2 flex-wrap text-[11px] font-bold text-[color:var(--ink-2)]">
                                                        <span>الوجبة المقترحة:</span>
                                                        {squadSelect(renewSquadOf(e), (v) => setRenewSquads({ ...renewSquads, [e.id]: v }))}
                                                        <span>حتى {cycle.until || 'بلا نهاية'}</span>
                                                    </div>
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        );
                    })}
                    {cycle.outgoing.length > 0 && (
                        <p className="bg-[var(--surface-muted)] border border-[color:var(--border)] rounded-xl p-3 text-xs font-bold text-[color:var(--ink)] leading-relaxed">
                            المناوب الحالي الذي لا تختار له «يُجدَّد له» يعود صباحياً من {cycle.start}.
                        </p>
                    )}
                    {problem && <div className="text-xs font-bold text-[color:var(--danger)]">{problem}</div>}
                </div>
                <div className="flex gap-2 p-5 pt-3 border-t border-[color:var(--border)] flex-shrink-0">
                    <Button variant="primary" onClick={save} disabled={!!problem} className="flex-1">
                        💾 حفظ
                    </Button>
                    <Button variant="secondary" onClick={close} className="flex-1">
                        ✕ إلغاء
                    </Button>
                </div>
            </div>
        </div>
    );
};
