import React, { useState } from 'react';
import { Button } from '../../ui/Button';
import { DateField } from '../../ui/DatePicker';
import { ModalHeader } from '../../ui/ModalHeader';
import { localDateStr, addMonthsClamped } from '../../core/dates';
import { isTripleShiftSite } from '../../domain/dutyMeals';

// نهاية فترة بالتقويم الميلادي: اليوم السابق لذكرى البداية بعد عدد من الأشهر
const untilAfterMonths = (start, months) => {
    if (!start) return '';
    const anniv = addMonthsClamped(start, months);
    const [y, m, d] = anniv.split('-').map(Number);
    return localDateStr(new Date(y, m - 1, d - 1));
};

// نافذة ترشيح المناوبين مسبقاً (جديد) أو تعديل تاريخي دورة مرشحة (edit). الحالة والمعالجة في StaffSystem؛
// الحقول المحلية هنا مسودة النافذة فقط. شرط الظهور يبقى عند موضع الاستدعاء.
export const NominateShiftModal = ({ ctx }) => {
    const { nominateModal, setNominateModal, nominateBasket, setNominateBasket, nominatePeriod, setNominatePeriod, staff, nominationCycles, nominateEmployees, editNominationCycle, org } = ctx;
    const isEdit = nominateModal.mode === 'edit';
    const isPeriod = nominateModal.mode === 'period';
    const isNew = !isEdit && !isPeriod;
    const todayStr = localDateStr();
    // دورة مفتوحة قائمة: تُقترح تاريخاها افتراضياً عند ترشيح جديد
    // لا تُقترح دورة بدأت فعلاً: تاريخ بدايتها يسبق اليوم فتفشل النافذة في فحصها هي
    const open = isPeriod && !nominateModal.start ? (nominationCycles.find(c => c.start >= todayStr) || null) : null;
    const initStart = isNew ? nominatePeriod.start : (isEdit || nominateModal.start) ? nominateModal.start : (open ? open.start : '');
    const [start, setStart] = useState(initStart || '');
    const [duration, setDuration] = useState(isEdit || open || nominateModal.until ? 'manual' : '6');
    const [manualEnd, setManualEnd] = useState(isEdit || nominateModal.until ? nominateModal.until : (open ? open.until : ''));
    const [kinds, setKinds] = useState({});
    const nominees = !isNew ? [] : staff.filter(s => nominateBasket.includes(s.id));
    const kindOf = (s) => kinds[s.id] || (s.workType === 'مناوب' && s.shiftKind) || (isTripleShiftSite(s.unit || '') ? '24h' : '12h');
    const until = isNew ? nominatePeriod.until : duration === 'manual' ? manualEnd : untilAfterMonths(start, Number(duration));
    let problem = '';
    if (!start) problem = 'حدّد تاريخ البداية.';
    else if (start < todayStr && !(!isNew && start === nominateModal.start)) problem = 'تاريخ البداية يجب ألا يسبق اليوم.';
    else if (!until) problem = 'حدّد تاريخ النهاية.';
    else if (until < start) problem = 'تاريخ النهاية قبل البداية.';
    else if (isNew && nominees.length === 0) problem = 'لا يوجد مرشحون في السلة.';
    const close = () => setNominateModal(null);
    const save = () => {
        if (problem) return;
        let ok;
        if (isEdit) {
            ok = editNominationCycle(nominateModal.start, nominateModal.until, start, until);
            // فترة الترشيح المفتوحة على الدورة نفسها تتبع تاريخيها الجديدين، وإلا رُشِّح الباقون بالقديمين فانقسمت الدورة
            if (ok && nominatePeriod && nominatePeriod.start === nominateModal.start && nominatePeriod.until === nominateModal.until) setNominatePeriod({ start, until });
        }
        else if (isPeriod) {
            // اعتماد الفترة: بدء وضع الترشيح يكون بسلة فارغة، أما تغيير الفترة فيُبقي المختارين
            if (!nominatePeriod) setNominateBasket([]);
            setNominatePeriod({ start, until });
            ok = true;
        } else {
            const kindMap = {};
            nominees.forEach(s => { kindMap[s.id] = kindOf(s); });
            ok = nominateEmployees(nominees.map(s => s.id), { start, until, shiftKind: '12h', kinds: kindMap });
            if (ok) setNominateBasket([]); // الفترة تبقى لإكمال وحدات أخرى؛ ينهيها المستخدم من الشريط
        }
        if (ok) close();
    };
    const choiceBtn = (val, label) => (
        <button type="button" onClick={() => setDuration(val)}
            aria-pressed={duration === val}
            className={`flex-1 py-1.5 rounded-lg text-[11px] font-black border transition cursor-pointer ${duration === val ? 'bg-[var(--action)] text-[color:var(--on-action)] border-[color:var(--action)]' : 'bg-[var(--surface)] text-[color:var(--ink-2)] border-[color:var(--border-strong)] hover:border-brand-400'}`}>
            {label}
        </button>
    );
    return (
        <div className="fixed inset-0 bg-slate-950/75 backdrop-blur-md z-[130] flex items-center justify-center p-4 no-print">
            <div className="bg-[var(--surface)] rounded-xl shadow-xl border border-[color:var(--border)] max-w-lg w-full max-h-[92vh] flex flex-col overflow-hidden">
                <ModalHeader icon="🎯" title={isEdit ? 'تعديل تاريخي دورة الترشيح' : (isPeriod ? `فترة ترشيح المناوبين ${org.terms.forThe} ${org.terms.whole}` : 'ترشيح للمناوبة')} onClose={close} />
                <div className="p-5 space-y-4 text-right overflow-y-auto min-h-0 flex-1">
                    {open && (
                        <div className="bg-[var(--warn-tint)] border border-[color:var(--warn)] rounded-xl p-3 text-xs font-bold text-[color:var(--warn)] leading-relaxed">
                            توجد دورة مرشحة مفتوحة ({open.start} ← {open.until || 'بلا نهاية'}): اقتُرح تاريخاها ليكون الجميع في دورة واحدة. يمكنك تغييرهما.
                        </div>
                    )}
                    {isPeriod && (
                        <p className="text-xs font-bold text-[color:var(--ink-2)] leading-relaxed">تُحدَّد الفترة مرة واحدة لكل وحدات {org.terms.the}، ثم تختار المرشحين من أي وحدة دون إعادة إدخالها.</p>
                    )}
                    {!isNew && <>
                    <div className="space-y-1">
                        <label className="block text-xs font-black text-[color:var(--ink)]">📅 بداية المناوبة:</label>
                        <DateField value={start} onChange={setStart}
                            className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm font-mono outline-none focus:border-brand-600" />
                    </div>
                    <div className="space-y-1">
                        <label className="block text-xs font-black text-[color:var(--ink)]">⏳ مدة الفترة:</label>
                        <div className="flex gap-2">
                            {choiceBtn('6', '6 أشهر')}
                            {choiceBtn('3', '3 أشهر')}
                            {choiceBtn('manual', 'تاريخ نهاية يدوي')}
                        </div>
                        {duration === 'manual' && (
                            <DateField value={manualEnd} min={start} onChange={setManualEnd}
                                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm font-mono outline-none focus:border-brand-600" />
                        )}
                    </div>
                    </>}
                    <div className="bg-[var(--surface-muted)] border border-[color:var(--border)] rounded-xl p-3 text-xs font-bold text-[color:var(--ink)] leading-relaxed">
                        {problem ? <span className="text-[color:var(--danger)]">{problem}</span> : (
                            <span>الفترة: <span className="font-mono text-[color:var(--action-ink)]">{start}</span> ← <span className="font-mono text-[color:var(--action-ink)]">{until}</span> (بعدها يعود المرشح صباحياً). لا يتغير شيء قبل تاريخ البداية.</span>
                        )}
                    </div>
                    {isNew && (
                        <div className="space-y-2">
                            <p className="text-xs font-black text-[color:var(--ink)]">المرشحون ({nominees.length}) — الوجبة تُحدَّد لاحقاً عند اقتراب البداية:</p>
                            {nominees.map(s => (
                                <div key={s.id} className="flex items-center gap-2 border border-[color:var(--border)] rounded-xl px-3 py-2">
                                    <div className="flex-1 min-w-0">
                                        <div className="text-xs font-black text-[color:var(--ink)] truncate">{s.name}</div>
                                        <div className="text-[10px] font-bold text-[color:var(--ink-2)]">{s.unit || '—'}</div>
                                        {s.workType === 'مناوب' && (
                                            <div className="text-[10px] font-black text-brand-700">🔄 مناوب حالياً (وجبته: {s.squad || '—'}) — يُجدَّد له، وتُحدَّد وجبته عند التوزيع</div>
                                        )}
                                    </div>
                                    <select value={kindOf(s)} onChange={(e) => setKinds({ ...kinds, [s.id]: e.target.value })}
                                        className="border border-slate-300 rounded-lg px-2 py-1 text-xs font-bold outline-none focus:border-brand-600">
                                        <option value="24h">ثلاثية (24 ساعة)</option>
                                        <option value="12h">ثنائية (12 ساعة)</option>
                                    </select>
                                    <Button variant="ghost" size="sm" onClick={() => setNominateBasket(nominateBasket.filter(x => x !== s.id))}
                                        aria-label="إزالة من السلة" title="إزالة من السلة" className="flex-shrink-0">✕</Button>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
                <div className="flex gap-2 p-5 pt-3 border-t border-[color:var(--border)] flex-shrink-0">
                    <Button variant="primary" onClick={save} disabled={!!problem} className="flex-1">
                        {isEdit ? '💾 حفظ التاريخين' : (isPeriod ? '⏳ اعتماد الفترة واختيار الأشخاص' : '🎯 ترشيح')}
                    </Button>
                    <Button variant="secondary" onClick={close} className="flex-1">
                        ✕ إلغاء
                    </Button>
                </div>
            </div>
        </div>
    );
};
