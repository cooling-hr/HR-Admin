import React from 'react';
import { Button } from '../../ui/Button';
import { DateField } from '../../ui/DatePicker';
import { ModalHeader } from '../../ui/ModalHeader';
import { OPEN_ENDED_PERIOD_TYPES, quickPeriodEnd, statusButtonLabel, STATUS_BUTTON_GROUPS } from '../../domain/periods';

// نافذة «تسجيل فترة» وتعديلها، تُفتح من الموقف اليومي. الحالة والمنطق في StaffSystem؛ هذا المكوّن يرسم فقط ويستلم ما يحتاجه
// عبر ctx صريح. شرط الظهور يبقى عند موضع الاستدعاء.
export const QuickPeriodModal = ({ ctx }) => {
    const { quickPeriod, saveQuickPeriod, setQuickPeriod } = ctx;
    return (
        <div className="fixed inset-0 bg-slate-950/75 backdrop-blur-md z-[130] flex items-center justify-center p-4 no-print">
            <div className="bg-[var(--surface)] rounded-xl shadow-xl border border-[color:var(--border)] max-w-lg w-full max-h-[92vh] flex flex-col overflow-hidden">
                <ModalHeader icon="📅" title={<>{quickPeriod.editingId ? 'تعديل فترة' : 'تسجيل فترة'}: {statusButtonLabel(quickPeriod.category)}</>} onClose={() => setQuickPeriod(null)} />
                <div className="p-5 space-y-4 text-right overflow-y-auto min-h-0 flex-1">
                    <p className="text-sm font-black text-[color:var(--ink)]">{quickPeriod.empName}</p>

                    {quickPeriod.pickType && (
                        <div className="space-y-1">
                            <label htmlFor="quickPeriodType" className="block text-xs font-black text-[color:var(--ink)]">نوع الفترة:</label>
                            <select id="quickPeriodType" value={quickPeriod.category}
                                onChange={(e) => setQuickPeriod({ ...quickPeriod, category: e.target.value })}
                                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm font-bold outline-none focus:border-brand-600">
                                {STATUS_BUTTON_GROUPS.filter(g => g.label !== null).map(g => (
                                    <optgroup key={g.label} label={g.label}>
                                        {g.options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                                    </optgroup>
                                ))}
                            </select>
                        </div>
                    )}

                    {/* سحب اليد غالباً يأتي بعد غياب فعلي (وليس دائماً)، فيحتاج المسؤول أحياناً
                        إعادة تصنيف فترة غياب قائمة إلى سحب يد بعد صدور قرار إداري/قانوني —
                        هذا التبديل متاح فقط عند تعديل فترة موجودة، لا عند تسجيل فترة جديدة
                        (فالتصنيف عندها يُختار مسبقاً من قائمة «الحالة» نفسها) */}
                    {quickPeriod.editingId && OPEN_ENDED_PERIOD_TYPES.includes(quickPeriod.category) && (
                        <div className="space-y-1">
                            <label className="block text-xs font-black text-[color:var(--ink)]">تبديل التصنيف:</label>
                            <div className="flex gap-2">
                                <button type="button" onClick={() => setQuickPeriod({ ...quickPeriod, category: 'غياب' })}
                                    aria-pressed={quickPeriod.category === 'غياب'}
                                    className={`flex-1 py-2 rounded-xl text-xs font-black border-2 transition cursor-pointer ${quickPeriod.category === 'غياب' ? 'bg-red-600 text-white border-red-700' : 'bg-white text-slate-700 border-slate-300 hover:border-red-400'}`}>
                                    غياب
                                </button>
                                <button type="button" onClick={() => setQuickPeriod({ ...quickPeriod, category: 'سحب يد' })}
                                    aria-pressed={quickPeriod.category === 'سحب يد'}
                                    className={`flex-1 py-2 rounded-xl text-xs font-black border-2 transition cursor-pointer ${quickPeriod.category === 'سحب يد' ? 'bg-red-800 text-white border-red-900' : 'bg-white text-slate-700 border-slate-300 hover:border-red-400'}`}>
                                    سحب يد
                                </button>
                            </div>
                        </div>
                    )}

                    <div className="space-y-1">
                        <label className="block text-xs font-black text-[color:var(--ink)]">📅 من تاريخ:</label>
                        <DateField
                            value={quickPeriod.from}
                            onChange={(v) => setQuickPeriod({ ...quickPeriod, from: v })}
                            className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm font-mono outline-none focus:border-brand-600"
                        />
                    </div>

                    {/* الغياب وسحب اليد يُحدَّدان بتاريخ بداية فقط — مفتوحا النهاية دائماً بلا
                        استثناء، فلا معنى لعرض اختيار مدة أو تاريخ نهاية لهما، بخلاف بقية الأنواع */}
                    {!OPEN_ENDED_PERIOD_TYPES.includes(quickPeriod.category) && (
                        <>
                            <div className="space-y-1">
                                <label className="block text-xs font-black text-[color:var(--ink)]">طريقة تحديد النهاية:</label>
                                <div className="flex gap-2">
                                    <button type="button" onClick={() => setQuickPeriod({ ...quickPeriod, mode: 'duration' })}
                                        aria-pressed={quickPeriod.mode === 'duration'}
                                        className={`flex-1 py-1.5 rounded-lg text-[11px] font-black border transition cursor-pointer ${quickPeriod.mode === 'duration' ? 'bg-[var(--action)] text-[color:var(--on-action)] border-[color:var(--action)]' : 'bg-white text-slate-600 border-[color:var(--border-strong)] hover:border-brand-400'}`}>
                                        تحديد بالمدة
                                    </button>
                                    <button type="button" onClick={() => setQuickPeriod({ ...quickPeriod, mode: 'date' })}
                                        aria-pressed={quickPeriod.mode === 'date'}
                                        className={`flex-1 py-1.5 rounded-lg text-[11px] font-black border transition cursor-pointer ${quickPeriod.mode === 'date' ? 'bg-[var(--action)] text-[color:var(--on-action)] border-[color:var(--action)]' : 'bg-white text-slate-600 border-[color:var(--border-strong)] hover:border-brand-400'}`}>
                                        تحديد بتاريخ النهاية
                                    </button>
                                </div>
                            </div>

                            {quickPeriod.mode === 'duration' ? (
                                <div className="flex gap-2 items-end">
                                    <div className="flex-1 space-y-1">
                                        <label className="block text-xs font-black text-[color:var(--ink)]">⏳ المدة:</label>
                                        <input
                                            type="number"
                                            min="1"
                                            value={quickPeriod.count}
                                            onChange={(e) => setQuickPeriod({ ...quickPeriod, count: e.target.value })}
                                            placeholder="مثال: 5"
                                            className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm font-bold outline-none focus:border-brand-600"
                                        />
                                    </div>
                                    <select
                                        value={quickPeriod.unit}
                                        onChange={(e) => setQuickPeriod({ ...quickPeriod, unit: e.target.value })}
                                        className="border border-slate-300 rounded-lg px-3 py-2 text-sm font-bold outline-none focus:border-brand-600"
                                    >
                                        <option value="days">يوم</option>
                                        <option value="months">شهر</option>
                                    </select>
                                </div>
                            ) : (
                                <div className="space-y-1">
                                    <label className="block text-xs font-black text-[color:var(--ink)]">📅 إلى تاريخ:</label>
                                    <DateField
                                        value={quickPeriod.to}
                                        min={quickPeriod.from}
                                        onChange={(v) => setQuickPeriod({ ...quickPeriod, to: v })}
                                        className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm font-mono outline-none focus:border-brand-600"
                                    />
                                </div>
                            )}
                        </>
                    )}

                    <div className="bg-[var(--surface-muted)] border border-[color:var(--border)] rounded-xl p-3 text-xs font-bold text-[color:var(--ink)] leading-relaxed">
                        {quickPeriodEnd(quickPeriod) ? (
                            <span>الفترة المحسوبة: <span className="font-mono text-[color:var(--action-ink)]">{quickPeriod.from}</span> ← <span className="font-mono text-[color:var(--action-ink)]">{quickPeriodEnd(quickPeriod)}</span></span>
                        ) : OPEN_ENDED_PERIOD_TYPES.includes(quickPeriod.category) ? (
                            <span>{quickPeriod.category} مفتوح النهاية — يبقى ظاهراً في الكشف حتى تُنهيه بإعادة الحالة إلى «نشط».</span>
                        ) : (
                            <span className="text-[color:var(--danger)]">حدّد المدة أو تاريخ النهاية أولاً.</span>
                        )}
                    </div>

                </div>

                <div className="flex gap-2 p-5 pt-3 border-t border-[color:var(--border)] flex-shrink-0">
                    <Button variant="primary" onClick={saveQuickPeriod} disabled={!quickPeriodEnd(quickPeriod) && !OPEN_ENDED_PERIOD_TYPES.includes(quickPeriod.category)} className="flex-1">
                        {quickPeriod.editingId ? '💾 حفظ التعديل' : '💾 حفظ الفترة'}
                    </Button>
                    <Button variant="secondary" onClick={() => setQuickPeriod(null)} className="flex-1">
                        ✕ إلغاء
                    </Button>
                </div>
            </div>
        </div>
    );
};
