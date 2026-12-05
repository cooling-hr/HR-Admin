import React from 'react';
import { Button } from './Button';

// ترويسة النوافذ الموحّدة (المواصفة §6.8 و§15): سطح محايد بحدّ سفلي، عنوان text-base font-black،
// وزر إغلاق ghost بـ ✕. لا تدرّج ولا نص أبيض. الألوان من رموز التصميم وحدها، فلا تحتاج مدخلاً ليلياً.
// icon: إيموجي أو عنصر (اختياري). subtitle: سطر وصف (اختياري). actions: أزرار قبل الإغلاق (اختياري،
// مثل «طباعة» في نوافذ المعاينة). onClose: إن غاب لا يُرسم زر الإغلاق (نافذة لا تُغلق إلا بقرار).
// className للتخطيط وحده (مثل no-print). الترويسة flex-shrink-0 لأن جسم النافذة هو الذي يتمرّر.
export const ModalHeader = ({ icon = null, title, subtitle = null, actions = null, onClose = null, closeLabel = 'إغلاق', className = '' }) => (
    <div className={`flex items-center justify-between gap-3 px-5 py-4 border-b border-[color:var(--border)] bg-[var(--surface)] flex-shrink-0 ${className}`}>
        <div className="min-w-0">
            <h3 className="text-base font-black text-[color:var(--ink)] flex items-center gap-2 leading-snug">
                {icon && <span aria-hidden="true" className="flex-shrink-0">{icon}</span>}
                <span className="min-w-0">{title}</span>
            </h3>
            {subtitle && <p className="text-xs text-[color:var(--ink-2)] mt-1">{subtitle}</p>}
        </div>
        {(actions || onClose) && (
            <div className="flex items-center gap-2 flex-shrink-0">
                {actions}
                {onClose && (
                    <Button variant="ghost" size="sm" onClick={onClose} aria-label={closeLabel} title={`${closeLabel} (Esc)`}>✕</Button>
                )}
            </div>
        )}
    </div>
);
