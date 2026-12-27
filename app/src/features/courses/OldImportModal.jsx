import React from 'react';
import ReactDOM from 'react-dom';
import { Button } from '../../ui/Button';
import { ModalHeader } from '../../ui/ModalHeader';

// ما سيُنقل قبل حفظه. على body كي لا تحبسها حركة التبويب
export const OldImportModal = ({ ctx }) => {
    const { result, done, confirmImport, close } = ctx;
    const { matched, unmatched, skippedDates, review } = result;
    const closeRef = React.useRef(close);
    closeRef.current = close;
    React.useEffect(() => {
        const onKey = (e) => { if (e.key === 'Escape') { e.preventDefault(); closeRef.current(); } };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, []);
    const section = (title, names) => names.length > 0 && (
        <section>
            <h4>{title} (<bdi>{names.length}</bdi>)</h4>
            <ul>{names.map((n, i) => <li key={i}>{n}</li>)}</ul>
        </section>
    );
    return ReactDOM.createPortal(
        <div className="fixed inset-0 bg-slate-950/75 flex items-center justify-center z-[120] p-4 no-print" dir="rtl">
            <div role="dialog" aria-modal="true" aria-label="نقل من النظام القديم" className="bg-[var(--surface)] rounded-xl max-w-lg w-full shadow-xl border border-[color:var(--border)] max-h-[92vh] flex flex-col overflow-hidden">
                <ModalHeader icon="📦" title="نقل من النظام القديم" onClose={close} />
                <div className="cr-import p-5 overflow-y-auto flex-1 min-h-0">
                    {done && <p role="status"><b><span aria-hidden="true">✔ </span>تم النقل.</b> القوائم أدناه للمراجعة، ولا تظهر ثانية بعد الإغلاق.</p>}
                    <p>طوبق <b>{matched}</b>، ولم يُطابَق <b>{unmatched.length}</b></p>
                    {section('لم يُنقل تاريخهم: الدرجة الخامسة، وتاريخه يساوي تاريخ التعيين، وخدمته 4 سنوات فأكثر', skippedDates)}
                    {section('راجع تاريخه بعد النقل: بلغ 100% بلا دورات فقد يكون ترقّى، أو درجته غير مسجَّلة، أو تاريخه يسبق تعيينه فلم يُنقل', review)}
                    {section('غير المطابَقين', unmatched.map(u => [u.name || 'بلا اسم', u.jobNumber].filter(Boolean).join('، ')))}
                </div>
                <div className="flex justify-end gap-2 px-5 py-3 border-t border-[color:var(--border)] flex-shrink-0">
                    <Button variant="secondary" autoFocus onClick={close}>{done ? 'إغلاق' : 'إلغاء'}</Button>
                    {!done && <Button variant="primary" onClick={confirmImport} disabled={!matched}>انقل</Button>}
                </div>
            </div>
        </div>,
        document.body
    );
};
