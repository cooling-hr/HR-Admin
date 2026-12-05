import React from 'react';
import { Button } from '../../ui/Button';
import { ModalHeader } from '../../ui/ModalHeader';

// سؤال تأكيد المباشرة بعد انتهاء الفترة. الحالة والمنطق في StaffSystem؛ هذا المكوّن يرسم فقط ويستلم ما يحتاجه
// عبر ctx صريح. شرط الظهور يبقى عند موضع الاستدعاء.
export const ReturnPromptModal = ({ ctx }) => {
    const { confirmReturn, pendingReturnPrompt } = ctx;
    return (
        <div className="fixed inset-0 bg-slate-950/75 backdrop-blur-md z-[130] flex items-center justify-center p-4 no-print">
            <div className="bg-[var(--surface)] rounded-xl shadow-xl border border-[color:var(--border)] max-w-lg w-full max-h-[92vh] flex flex-col overflow-hidden">
                <ModalHeader icon="✅" title="تأكيد المباشرة" />
                <div className="p-5 space-y-4 text-right overflow-y-auto min-h-0 flex-1">
                    <p className="text-sm font-bold text-[color:var(--ink)] leading-relaxed">
                        عاد <span className="font-black text-[color:var(--ok)]">{pendingReturnPrompt.emp.name}</span> إلى الوضع الطبيعي بانتهاء ({pendingReturnPrompt.period.type}) في {pendingReturnPrompt.period.to}.
                    </p>
                    <p className="text-sm font-black text-[color:var(--ink)]">هل باشر فعلاً؟</p>
                    <div className="flex gap-2">
                        <Button variant="primary" onClick={() => confirmReturn(true)} className="flex-1">
                            نعم، باشر
                        </Button>
                        <Button variant="secondary" onClick={() => confirmReturn(false)} className="flex-1">
                            لا — لم يباشر بعد
                        </Button>
                    </div>
                    <p className="text-[11px] text-[color:var(--ink-2)] leading-relaxed">
                        «لا» تفتح غياباً مفتوح النهاية من أول يوم دوام يلي انتهاء الفترة (لا من الجمعة أو العطلة)، فيبقى ظاهراً في الكشف حتى يعود.
                    </p>
                </div>
            </div>
        </div>
    );
};
