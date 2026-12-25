import React from 'react';
import { PickerPopover, usePickerShell } from '../../ui/pickerShell';

// من توشك فترته على الانتهاء: سطر واحد في شريط الموقف اليومي فلا يأخذ من ارتفاع الجدول، والنقر يعرضهم كلهم.
// من انتهت فترته ولم تُؤكَّد مباشرته في زر «لم يباشر» وصفوفه. يرسم فقط، وشرط الظهور عند موضع الاستدعاء.
export const PeriodAlerts = ({ ctx }) => {
    const { periodAlerts } = ctx;
    const [open, setOpen] = React.useState(false);
    const popId = React.useId();
    const buttonRef = React.useRef(null);
    const close = (refocus) => {
        setOpen(false);
        if (refocus) buttonRef.current?.focus();
    };
    const { popRef, pos } = usePickerShell({ open, anchorRef: buttonRef, onClose: close, width: 340, initialFocus: (pop) => pop?.querySelector('button') });
    const items = periodAlerts.endingSoon.map(a => `${a.emp.name} (${a.period.type} — بعد ${a.daysLeft} يوم)`);
    const title = `تنتهي فترتهم خلال ثلاثة أيام (${items.length})`;
    return (
        <>
            <button ref={buttonRef} type="button" className="dy-soon" aria-haspopup="dialog" aria-expanded={open} aria-controls={open ? popId : undefined} title={items.join(' · ')}
                onClick={() => (open ? close(true) : setOpen(true))}>
                <span><b><span aria-hidden="true">🟡</span> {title}:</b> {items.join(' · ')}</span>
            </button>
            {open && (
                <PickerPopover popRef={popRef} id={popId} pos={pos} label={title}>
                    <div className="dy">
                        <h2 className="text-sm font-black">{title}</h2>
                        <ul className="mt-2 space-y-1 text-xs font-bold">
                            {items.map((text, i) => <li key={periodAlerts.endingSoon[i].period.id || i}>{text}</li>)}
                        </ul>
                        <button type="button" className="dy-close" onClick={() => close(true)}>إغلاق</button>
                    </div>
                </PickerPopover>
            )}
        </>
    );
};
