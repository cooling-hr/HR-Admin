import React from 'react';
import { Button } from '../../ui/Button';
import { ModalHeader } from '../../ui/ModalHeader';
import { DAILY_STATUS_GROUPS } from '../daily/statuses';
import { PERIOD_TYPES } from '../../domain/periods';
import { OFFICIAL_TIME_CODES, STATUS_TO_CODE_ID, linkedStatusesOf, normalizeTimeFormCodeEdits, resolveCodeTable, validateCodeEdit } from '../../domain/timeForm';

// حالات لها معنى في النظام ولا تظهر في المصادر الثلاثة أدناه، فلا يُعاد استعمالها معنى لرمز مضاف
const EXTRA_RESERVED_STATUSES = ['استراحة نهاية الأسبوع', 'حضور فعلي', 'دوام صباحي', 'إجازة زمنية', 'إجازة اعتيادية', 'ورقة عمل', 'مكلف بواجب'];

const INPUT = 'px-2 py-1 border-2 border-slate-200 rounded-lg font-bold text-sm text-slate-800 focus:border-brand-500 focus:outline-none';

// نافذة «دليل الرموز» (المواصفة 4.4): كل رموز استمارة ضبط الوقت، وإضافة رمز يصير حالة يومية، وتعديل الحرف
// والمعنى والحذف والاستعادة. الحالة في StaffSystem؛ هذا المكوّن يرسم ويحسب الكتابة ويستلم ما يحتاجه عبر ctx.
export const CodesGuideModal = ({ ctx }) => {
    const { timeFormCodeEdits, updateTimeFormCodeEdits, countCodeUsage, canEditCodes, codesLockedBy, setShowCodesGuide } = ctx;
    const [editingId, setEditingId] = React.useState(null);
    const [editLetter, setEditLetter] = React.useState('');
    const [editMeaning, setEditMeaning] = React.useState('');
    const [notice, setNotice] = React.useState(null);
    const [addLetter, setAddLetter] = React.useState('');
    const [addMeaning, setAddMeaning] = React.useState('');

    const edits = normalizeTimeFormCodeEdits(timeFormCodeEdits);
    const table = resolveCodeTable(edits);
    const reservedStatuses = [...new Set([
        ...DAILY_STATUS_GROUPS.flatMap(g => g.options.map(o => o.value)),
        ...PERIOD_TYPES,
        ...Object.keys(STATUS_TO_CODE_ID),
        ...EXTRA_RESERVED_STATUSES,
    ])];

    const officialOf = (id) => OFFICIAL_TIME_CODES.find(c => c.id === id);
    const isCustom = (id) => edits.custom.some(c => c.id === id);
    const isActivated = (id) => !!officialOf(id) && edits.activated.includes(id) && linkedStatusesOf(id).length === 0;
    const removedCodes = OFFICIAL_TIME_CODES.filter(c => edits.removed.includes(c.id) && linkedStatusesOf(c.id).length === 0);
    const save = (patch) => updateTimeFormCodeEdits({ ...edits, ...patch });
    const fail = (id, text) => setNotice({ id, text });
    const usedText = (n) => `مستعمل في ${n} يوماً`;

    const startEdit = (c) => { setEditingId(c.id); setEditLetter(c.letter); setEditMeaning(c.meaning); setNotice(null); };
    const cancelEdit = () => { setEditingId(null); setNotice(null); };

    const saveEdit = (c) => {
        const letter = editLetter.trim().toUpperCase();
        const meaning = editMeaning.trim();
        // يُفحص الاستعمال لحظة الحفظ لا عند الرسم وحده: قد يسجّل مستخدم آخر المعنى والتعديل مفتوح
        const used = (isCustom(c.id) || isActivated(c.id)) && meaning !== c.meaning ? countCodeUsage(c.meaning) : 0;
        if (used > 0) {
            setEditMeaning(c.meaning);
            return fail(c.id, `لا يُغيَّر المعنى: ${usedText(used)}.`);
        }
        const err = validateCodeEdit(table, { id: c.id, letter, meaning }, reservedStatuses);
        if (err) return fail(c.id, err);
        if (isCustom(c.id)) {
            save({ custom: edits.custom.map(x => x.id === c.id ? { ...x, letter, meaning } : x) });
        } else {
            const base = officialOf(c.id);
            const overrides = { ...edits.overrides };
            const o = {};
            if (letter !== base.letter) o.letter = letter;
            if (meaning !== base.meaning) o.meaning = meaning;
            if (o.letter || o.meaning) overrides[c.id] = o; else delete overrides[c.id];
            save({ overrides });
        }
        setEditingId(null);
        setNotice(null);
    };

    const restoreDefault = (c) => {
        const base = officialOf(c.id);
        const err = validateCodeEdit(table, { id: c.id, letter: base.letter, meaning: base.meaning }, reservedStatuses);
        if (err) return fail(c.id, err);
        const used = isActivated(c.id) && c.meaning !== base.meaning ? countCodeUsage(c.meaning) : 0;
        if (used > 0) return fail(c.id, `لا يُستعاد الافتراضي: معنى الرمز ${usedText(used)}.`);
        const overrides = { ...edits.overrides };
        delete overrides[c.id];
        save({ overrides });
        setNotice(null);
    };

    const removeCode = (c) => {
        const used = (isCustom(c.id) || isActivated(c.id)) ? countCodeUsage(c.meaning) : 0;
        if (used > 0) return fail(c.id, `لا يُحذف: ${usedText(used)}.`);
        if (!window.confirm(`حذف الرمز ${c.letter} «${c.meaning}» من الدليل؟`)) return;
        if (isCustom(c.id)) save({ custom: edits.custom.filter(x => x.id !== c.id) });
        else save({ removed: [...edits.removed, c.id], activated: edits.activated.filter(x => x !== c.id) });
        setNotice(null);
    };

    const restoreRemoved = (base) => {
        const o = edits.overrides[base.id] || {};
        const err = validateCodeEdit(table, { id: base.id, letter: o.letter || base.letter, meaning: o.meaning || base.meaning }, reservedStatuses);
        if (err) return fail(base.id, err);
        save({ removed: edits.removed.filter(x => x !== base.id) });
        setNotice(null);
    };

    const activate = (c) => {
        const tmpTable = resolveCodeTable({ ...edits, activated: [...edits.activated, c.id] });
        const err = validateCodeEdit(tmpTable, { id: c.id, letter: c.letter, meaning: c.meaning }, reservedStatuses);
        if (err) return fail(c.id, err);
        save({ activated: [...edits.activated, c.id] });
        setNotice(null);
    };

    const deactivate = (c) => {
        const used = countCodeUsage(c.meaning);
        if (used > 0) return fail(c.id, `لا يُلغى التفعيل: ${usedText(used)}.`);
        save({ activated: edits.activated.filter(x => x !== c.id) });
        setNotice(null);
    };

    const addCode = () => {
        const letter = addLetter.trim().toUpperCase();
        const meaning = addMeaning.trim();
        const err = validateCodeEdit(table, { letter, meaning }, reservedStatuses);
        if (err) return fail('add', err);
        save({ custom: [...edits.custom, { id: 'c' + Date.now().toString(36), letter, meaning }] });
        setAddLetter('');
        setAddMeaning('');
        setNotice(null);
    };

    const NoticeText = ({ id }) => notice && notice.id === id ? <p className="text-xs font-bold text-[color:var(--danger)] mt-1">{notice.text}</p> : null;

    const actionBtn = (label, onClick, variant, title) => (
        <Button variant={variant} size="sm" disabled={!canEditCodes} onClick={onClick} title={title} aria-label={title || undefined} className="whitespace-nowrap">{label}</Button>
    );

    return (
        <div className="fixed inset-0 bg-slate-950/75 backdrop-blur-md flex items-center justify-center z-[120] p-4 animate-fadeIn no-print">
            <div className="bg-[var(--surface)] rounded-xl max-w-3xl w-full overflow-hidden shadow-xl border border-[color:var(--border)] flex flex-col max-h-[92vh]">
                <ModalHeader icon="📖" title="دليل الرموز" subtitle="رموز استمارة ضبط الوقت، تُعدَّل وتُضاف وتُحذف منه" onClose={() => setShowCodesGuide(false)} closeLabel="إغلاق النافذة" />

                {codesLockedBy && (
                    <div className="bg-[var(--warn-tint)] text-[color:var(--warn)] border-b border-[color:var(--border)] px-6 py-2 text-xs font-black">
                        🔒 {codesLockedBy} يعدّل الموقف اليومي الآن — الدليل للاطلاع.
                    </div>
                )}

                <div className="p-6 overflow-y-auto space-y-6 flex-1 bg-[var(--surface-muted)]">
                    <div className="bg-[var(--surface)] rounded-xl border border-[color:var(--border)] overflow-x-auto">
                        <table className="w-full min-w-[540px] text-sm">
                            <thead>
                                <tr className="bg-[var(--surface-muted)] text-[color:var(--ink)] font-black text-xs">
                                    <th className="px-3 py-2 text-right w-20">الحرف</th>
                                    <th className="px-3 py-2 text-right">المعنى</th>
                                    <th className="px-3 py-2 text-right">حالة النظام</th>
                                    <th className="px-3 py-2 text-right">الإجراءات</th>
                                </tr>
                            </thead>
                            <tbody>
                                {table.list.map(c => {
                                    const linked = linkedStatusesOf(c.id);
                                    const custom = isCustom(c.id);
                                    const activated = isActivated(c.id);
                                    const base = officialOf(c.id);
                                    const hasOverride = !!base && !!edits.overrides[c.id];
                                    const editing = editingId === c.id;
                                    const usage = (custom || activated) ? countCodeUsage(c.meaning) : 0;
                                    const statusText = linked.length ? linked.join('، ') : custom ? 'حالة مضافة' : activated ? 'حالة مفعَّلة' : '—';
                                    return (
                                        <React.Fragment key={c.id}>
                                            <tr className="border-t border-[color:var(--border)] align-top">
                                                <td className="px-3 py-2">
                                                    {editing
                                                        ? <input value={editLetter} onChange={e => setEditLetter(e.target.value)} aria-label="الحرف" className={`${INPUT} w-16 text-center`} />
                                                        : <span className="inline-flex items-center justify-center min-w-[1.75rem] h-6 px-1 rounded font-black text-xs bg-slate-100 text-slate-700">{c.letter}</span>}
                                                </td>
                                                <td className="px-3 py-2 font-bold text-slate-800">
                                                    {editing
                                                        ? <input value={editMeaning} onChange={e => setEditMeaning(e.target.value)} aria-label="المعنى" disabled={usage > 0} title={usage > 0 ? `مستعمل في ${usage} يوماً، فلا يُغيَّر معناه` : undefined} className={`${INPUT} w-full ${usage > 0 ? 'bg-slate-100 text-slate-500' : ''}`} />
                                                        : c.meaning}
                                                </td>
                                                <td className="px-3 py-2 text-xs font-bold text-slate-600">{statusText}</td>
                                                <td className="px-3 py-2">
                                                    <div className="flex flex-wrap gap-1">
                                                        {editing ? (<>
                                                            {actionBtn('💾 حفظ', () => saveEdit(c), 'primary', `حفظ الرمز ${c.letter}`)}
                                                            <Button variant="ghost" size="sm" onClick={cancelEdit} className="whitespace-nowrap">إلغاء</Button>
                                                        </>) : (<>
                                                            {actionBtn('✏️ تعديل', () => startEdit(c), 'secondary', `تعديل الرمز ${c.letter} (${c.meaning})`)}
                                                            {hasOverride && actionBtn('↩️ استعادة الافتراضي', () => restoreDefault(c), 'ghost', `استعادة الافتراضي للرمز ${c.letter}`)}
                                                            {!!base && !linked.length && !activated && actionBtn('➕ استعماله حالةً يومية', () => activate(c), 'secondary', `استعمال الرمز ${c.letter} (${c.meaning}) حالةً يومية`)}
                                                            {activated && actionBtn('إلغاء التفعيل', () => deactivate(c), 'secondary', `إلغاء تفعيل الرمز ${c.letter}`)}
                                                            {!linked.length && actionBtn('🗑️ حذف', () => removeCode(c), 'danger', `حذف الرمز ${c.letter} (${c.meaning})`)}
                                                        </>)}
                                                    </div>
                                                </td>
                                            </tr>
                                            {notice && notice.id === c.id && (
                                                <tr><td colSpan={4} className="px-3 pb-2"><NoticeText id={c.id} /></td></tr>
                                            )}
                                        </React.Fragment>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>

                    {removedCodes.length > 0 && (
                        <div className="bg-[var(--surface)] p-4 rounded-xl border border-[color:var(--border)] space-y-2">
                            <h4 className="text-sm font-black text-[color:var(--ink)]">رموز محذوفة من الدليل</h4>
                            {removedCodes.map(base => {
                                const o = edits.overrides[base.id] || {};
                                return (
                                    <div key={base.id}>
                                        <div className="flex items-center justify-between gap-2 p-2 rounded-xl bg-[var(--surface-muted)] border border-[color:var(--border)] text-xs font-bold text-[color:var(--ink)]">
                                            <span><span className="font-black">{o.letter || base.letter}</span> — {o.meaning || base.meaning}</span>
                                            {actionBtn('↩️ استعادة', () => restoreRemoved(base), 'secondary', `استعادة الرمز ${o.letter || base.letter}`)}
                                        </div>
                                        <NoticeText id={base.id} />
                                    </div>
                                );
                            })}
                        </div>
                    )}

                    <div className="bg-[var(--surface)] p-4 rounded-xl border border-[color:var(--border)] space-y-2">
                        <h4 className="text-sm font-black text-[color:var(--ink)]">➕ إضافة رمز</h4>
                        <div className="flex flex-wrap items-center gap-2">
                            <input value={addLetter} onChange={e => setAddLetter(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') addCode(); }} disabled={!canEditCodes} placeholder="الحرف" aria-label="حرف الرمز الجديد" className={`${INPUT} w-20 text-center`} />
                            <input value={addMeaning} onChange={e => setAddMeaning(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') addCode(); }} disabled={!canEditCodes} placeholder="المعنى" aria-label="معنى الرمز الجديد" className={`${INPUT} flex-1 min-w-[10rem]`} />
                            {actionBtn('➕ إضافة', addCode, 'secondary')}
                        </div>
                        <NoticeText id="add" />
                        <p className="text-[11px] font-bold text-[color:var(--ink-2)]">الرمز المضاف يظهر خياراً في قائمة الموقف اليومي ضمن «رموز أخرى»، وتكتبه الاستمارة تلقائياً.</p>
                    </div>
                </div>

                <div className="bg-[var(--surface)] px-6 py-3 border-t border-[color:var(--border)] flex items-center justify-end">
                    <Button variant="secondary" onClick={() => setShowCodesGuide(false)}>
                        إغلاق النافذة
                    </Button>
                </div>
            </div>
        </div>
    );
};
