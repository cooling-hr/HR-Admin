import React from 'react';
import { PickerPopover, usePickerShell } from '../../ui/pickerShell';

// قيم نافذة تعديل المنتسب نفسها
const UNIFORM_SIZES = ['S', 'M', 'L', 'XL', 'XXL', 'XXXL', 'XXXXL', 'XXXXXL'];
const SHOE_SIZES = ['38', '39', '40', '41', '42', '43', '44', '45', '46', '47'];
const SIZE_LABEL = { XXXXXL: 'XXXXXL (5XL)' };

const SizeSelect = ({ label, value, options, onChange }) => (
    <label className="dy-size">
        {label}
        <select value={value} onChange={(e) => onChange(e.target.value)}>
            <option value="">-- اختر القياس --</option>
            {/* المحفوظ من استيراد قديم قد لا يكون بين القيم: يبقى خياراً كي لا يمحوه الحفظ */}
            {value && !options.includes(value) && <option value={value}>{value}</option>}
            {options.map(o => <option key={o} value={o}>{SIZE_LABEL[o] || o}</option>)}
        </select>
    </label>
);

// «📏 المقاسات» في صف قائمة التجهيز: نافذة صغيرة بقياسي البدلة والحذاء
export const SizesPopover = ({ name, uniformSize, shoeSafetySize, onSave }) => {
    const [draft, setDraft] = React.useState(null); // null = مغلقة
    const buttonRef = React.useRef(null);
    const close = (refocus) => {
        setDraft(null);
        if (refocus) buttonRef.current?.focus({ preventScroll: true });
    };
    const { popRef, pos } = usePickerShell({
        open: !!draft, anchorRef: buttonRef, onClose: close, width: 260,
        initialFocus: (pop) => pop?.querySelector('select'),
    });
    const open = () => setDraft({ uniformSize: String(uniformSize || ''), shoeSafetySize: String(shoeSafetySize || '') });

    return (
        <>
            <button ref={buttonRef} type="button" aria-haspopup="dialog" aria-expanded={!!draft} aria-label={`المقاسات — ${name}`}
                onClick={() => (draft ? close(true) : open())}>
                <span className="dy-ic" aria-hidden="true">📏</span> المقاسات
            </button>
            {draft && (
                <PickerPopover popRef={popRef} pos={pos} label={`مقاسات ${name}`}>
                    <form className="dy dy-sizes" onSubmit={(e) => { e.preventDefault(); if (onSave(draft)) close(true); }}>
                        <SizeSelect label="قياس البدلة" value={draft.uniformSize} options={UNIFORM_SIZES} onChange={(v) => setDraft(d => ({ ...d, uniformSize: v }))} />
                        <SizeSelect label="قياس حذاء السلامة" value={draft.shoeSafetySize} options={SHOE_SIZES} onChange={(v) => setDraft(d => ({ ...d, shoeSafetySize: v }))} />
                        <div>
                            <button type="submit" className="go">حفظ</button>
                            <button type="button" onClick={() => close(true)}>إلغاء</button>
                        </div>
                    </form>
                </PickerPopover>
            )}
        </>
    );
};
