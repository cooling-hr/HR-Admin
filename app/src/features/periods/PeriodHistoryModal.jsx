import React from 'react';
import { Button } from '../../ui/Button';
import { ModalHeader } from '../../ui/ModalHeader';
import { localDateStr } from '../../core/dates';
import { periodPhaseOf, periodsOf, statusStyle, statusButtonLabelWithIcon } from '../../domain/periods';

// سجل فترات الموظف. الحالة والمنطق في StaffSystem؛ هذا المكوّن يرسم فقط ويستلم ما يحتاجه
// عبر ctx صريح. شرط الظهور يبقى عند موضع الاستدعاء.
export const PeriodHistoryModal = ({ ctx }) => {
    const { canEdit, deletePeriodFromHistory, openPeriodEdit, periodHistoryEmpId, periodSpanJsx, setPeriodHistoryEmpId, staff } = ctx;
    return (() => {
        const emp = (staff || []).find(s => s.id === periodHistoryEmpId);
        if (!emp) return null;
        const today = localDateStr();
        const list = periodsOf(emp).slice().sort((a, b) => (a.from < b.from ? 1 : -1));
        const canManage = canEdit('staffMaster');
        return (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-[120] p-4 no-print" onClick={() => setPeriodHistoryEmpId(null)}>
            <div className="bg-[var(--surface)] rounded-xl max-w-lg w-full max-h-[88vh] flex flex-col overflow-hidden shadow-xl border border-[color:var(--border)]" onClick={(e) => e.stopPropagation()}>
                <ModalHeader icon="📅" title="سجل فترات الموظف" subtitle={<>{emp.name} — {emp.jobNumber}</>} onClose={() => setPeriodHistoryEmpId(null)} closeLabel="إغلاق سجل الفترات" />
                <div className="p-4 space-y-2 overflow-y-auto">
                    {list.length === 0 ? (
                        <p className="text-sm font-bold text-[color:var(--ink-2)] text-center py-6">لا فترات مؤرخة لهذا المنتسب.</p>
                    ) : list.map((p, idx) => {
                        const phase = periodPhaseOf(p, today);
                        const phaseClass = phase === 'سارية' ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                            : phase === 'قادمة' ? 'bg-sky-100 text-sky-800 border-sky-300'
                            : 'bg-slate-100 text-slate-600 border-slate-300';
                        return (
                            <div key={p.id || (p.type + p.from + idx)} data-period-id={p.id || ''}
                                className="border border-[color:var(--border)] rounded-xl p-3 flex flex-wrap items-center justify-between gap-2">
                                <div className="space-y-1">
                                    <div className="flex items-center gap-2">
                                        <span className={`px-2 py-0.5 rounded-full text-[11px] font-black border ${phaseClass}`}>{phase}</span>
                                        <span className={`px-2.5 py-0.5 rounded-full text-sm font-black border ${statusStyle(p.type).badge}`}>{statusButtonLabelWithIcon(p.type)}</span>
                                    </div>
                                    <div className="text-xs font-bold text-[color:var(--ink-2)]">{periodSpanJsx(p)}</div>
                                    {p.note ? <div className="text-[11px] font-bold text-[color:var(--ink-2)]">📝 {p.note}</div> : null}
                                </div>
                                {canManage && (
                                    <div className="flex gap-2 flex-shrink-0">
                                        <Button variant="secondary" size="sm" onClick={() => openPeriodEdit(emp, p)}>تعديل</Button>
                                        <Button variant="danger" size="sm" onClick={() => deletePeriodFromHistory(emp, p)}>حذف</Button>
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>
                <div className="px-4 py-3 bg-[var(--surface-muted)] border-t border-[color:var(--border)] text-[11px] font-bold text-[color:var(--ink-2)] flex-shrink-0">
                    التعديل يفتح نافذة الفترة نفسها مملوءة، والحذف يُسجَّل فلا يُعيده ملف أقدم.
                </div>
            </div>
        </div>
        );
    })();
};
