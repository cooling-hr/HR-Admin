import React, { useRef, useState, useEffect } from 'react';
import { hasLatinLetters, latinKeysToArabic } from '../core/arabic';

// مربع البحث الموحّد في الشريط العلوي: يستعمله «الوحدات والموقف» وأقسام الجدول المشترك
// (الملاك، التقييم، الماء، السلامة)، فيتطابق شكلهما وثباتهما بالبناء لا بالنسخ.
// لون مميّز والبحث فعّال: ما تحته مُصفّى، لا موظفون مفقودون.
// الوضع الليلي: الحقل يبقى شفافاً ومؤشر التركيز يظهر بقاعدتين في القالبين (ابحث عن SearchBox هناك).

// Enter في الحقل ينقل إلى أول نتيجة بدل التمرير يدوياً (طلب أسامة 2026-12-09). النتيجة أول عنصر يحمل
// data-search-hit في الصفحة (تضعه الشاشة على صفوف المطابقين)، والإزاحة تُقاس لحظة الضغط: الشريط الملتصق
// ولوحة الوحدات الملتصقة إن وُجدت (كزر الوحدة في الموقف اليومي). وميض خفيف يدلّ على الصف بعد الوصول.
const scrollToFirstSearchHit = () => {
    const hit = document.querySelector('[data-search-hit]');
    if (!hit) return;
    const navEl = document.querySelector('nav');
    const pickerEl = document.getElementById('dailyUnitPickerBar');
    const offset = (navEl ? navEl.getBoundingClientRect().height : 62)
                 + (pickerEl ? pickerEl.getBoundingClientRect().height : 0) + 18;
    const target = hit.getBoundingClientRect().top + window.scrollY - offset;
    window.scrollTo({ top: target > 0 ? target : 0, behavior: 'smooth' });
    // الوميض بعد بدء التمرير السلس لا معه، وإلا انقضى أغلبه قبل وصول الصف إلى العين (Antigravity)
    if (hit.animate) setTimeout(() => hit.animate([{ backgroundColor: 'rgba(251, 191, 36, 0.35)' }, { backgroundColor: 'transparent' }], { duration: 1800, easing: 'ease-out' }), 350);
};
// كتابة بحروف إنجليزية: اقتراح النص نفسه بحروف لوحة العربية (طلب أسامة 2026-12-09). يُطبَّق بالنقر أو بـEnter
// Escape يخفيه لمن يبحث بالإنجليزية عمداً (البريد الإلكتروني في الملاك)، فيعود Enter إلى عمله؛ ويعود مع أي تعديل للنص.
// مشترك بين صندوق الشريط العلوي وصندوق «البحث والاستعلام» في الرئيسية، فكل حقل بحث جديد يستعمله لا ينسخه.
export const useArabicGuess = (value, onChange, inputRef) => {
    const [guessDismissed, setGuessDismissed] = useState(false);
    useEffect(() => { setGuessDismissed(false); }, [value]);
    const guess = !guessDismissed && hasLatinLetters(value) ? latinKeysToArabic(value).trim() : '';
    const apply = () => { onChange(guess); inputRef.current?.focus(); };
    // يعيد true إن عالج المفتاح، فلا ينفّذ الحقل عمله المعتاد لـEnter
    const handleKey = (e) => {
        if (!guess) return false;
        if (e.key === 'Enter') { e.preventDefault(); apply(); return true; }
        if (e.key === 'Escape') { e.preventDefault(); setGuessDismissed(true); return true; }
        return false;
    };
    return { guess, apply, handleKey };
};
// يوضع داخل غلاف relative للحقل. نص قصير يلتف ولا يُقصّ، فالمقترح نفسه يبقى ظاهراً في الصندوق الضيق (Antigravity)
export const ArabicGuessHint = ({ guess, onApply }) => (
    <>
        {guess && (
            <button type="button" onClick={onApply} title="لوحة المفاتيح على الإنجليزية: Enter للتحويل، Esc للإخفاء"
                className="absolute top-full right-0 mt-1 z-50 max-w-full text-right whitespace-normal leading-snug bg-white border border-amber-300 rounded-lg shadow-md px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-indigo-50 cursor-pointer">
                <span aria-hidden="true">⌨️ </span>هل تقصد: <span className="font-black text-indigo-700">{guess}</span>؟
            </button>
        )}
        <span className="sr-only" aria-live="polite">{guess ? 'لوحة المفاتيح على الإنجليزية، اضغط Enter للتحويل إلى العربية' : ''}</span>
    </>
);
export const SearchBox = ({ value, onChange, ariaLabel }) => {
    const inputRef = useRef(null);
    const { guess, apply, handleKey } = useArabicGuess(value, onChange, inputRef);
    return (
        <div className={`relative flex-1 min-w-[12rem] sm:max-w-sm flex items-center gap-2 border rounded-xl px-3 py-2 shadow-sm focus-within:border-indigo-500 ${value.trim() ? 'bg-amber-50 border-amber-300' : 'bg-white border-slate-300'}`}>
            <span aria-hidden="true" className="text-slate-400 text-sm">🔍</span>
            <input
                ref={inputRef}
                type="text"
                value={value}
                onChange={(e) => onChange(e.target.value)}
                placeholder="بحث بالاسم أو الرقم الوظيفي..."
                aria-label={ariaLabel}
                onKeyDown={(e) => {
                    if (handleKey(e)) return;
                    if (e.key === 'Enter') { e.preventDefault(); scrollToFirstSearchHit(); }
                }}
                className="w-full min-w-0 outline-none font-bold text-slate-800 text-xs md:text-sm bg-transparent"
            />
            {/* الزر يختفي بعد المسح وهو العنصر النشط، فيُعاد التركيز إلى الحقل لا إلى الصفحة */}
            {value && (
                <button type="button" onClick={() => { onChange(''); inputRef.current?.focus(); }} title="مسح البحث" aria-label="مسح البحث"
                    className="text-slate-400 hover:text-slate-700 font-black text-sm leading-none cursor-pointer">✕</button>
            )}
            <ArabicGuessHint guess={guess} onApply={apply} />
        </div>
    );
};
