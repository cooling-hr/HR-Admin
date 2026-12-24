import React, { useRef, useState, useEffect } from 'react';
import { hasLatinLetters, latinKeysToArabic } from '../core/arabic';

// مربع البحث الموحّد في الشريط العلوي: يستعمله تبويبات الوحدات وتبويبات الجدول المشترك
// (الملاك، التقييم، الماء، السلامة)، فيتطابق شكلهما وثباتهما بالبناء لا بالنسخ.
// لون مميّز والبحث فعّال: ما تحته مُصفّى، لا موظفون مفقودون.
// الوضع الليلي: الحقل يبقى شفافاً ومؤشر التركيز يظهر بقاعدتين في القالبين (ابحث عن SearchBox هناك).

// Enter في الحقل ينقل إلى أول نتيجة بدل التمرير يدوياً (طلب أسامة 2026-12-09). النتيجة أول عنصر يحمل
// data-search-hit في الصفحة (تضعه الشاشة على صفوف المطابقين)، والإزاحة تُقاس لحظة الضغط: الشريط الملتصق
// ولوحة الوحدات الملتصقة إن وُجدت (كزر الوحدة في الموقف اليومي). وميض خفيف يدلّ على الصف بعد الوصول.
// ما يغطي أعلى الشاشة فوق الصف: الشريط العلوي، ولوحة وحدات الموقف اليومي، وشريط الأدوات الثابت، ورأس الجدول المثبَّت.
// داخل غلاف يُمرَّر داخلياً (FreezePane حين لا يتسع) رأس الجدول من الغلاف لا من الصفحة فلا يُجمع هنا.
const heightOf = (el) => (el ? el.getBoundingClientRect().height : 0);
const frozenHeadHeight = (hit) => {
    const table = hit.closest('table');
    return heightOf(table && table.querySelector('[data-freeze-head]'));
};
const stickyOffset = (hit) => {
    // --nav-h يقيس الشريط العلوي وحده (observeNavHeight)، لا الشريط الجانبي
    return (parseFloat(document.documentElement.style.getPropertyValue('--nav-h')) || 62)
        + heightOf(document.getElementById('dailyUnitPickerBar'))
        + heightOf(document.querySelector('[data-sticky-bar]'))
        + (hit.closest('[data-freeze-scroll]') ? 0 : frozenHeadHeight(hit));
};
const scrollToFirstSearchHit = () => {
    const hit = document.querySelector('[data-search-hit]');
    if (!hit) return;
    // تقليل الحركة في إعدادات الجهاز: قفزة بلا تمرير سلس ولا وميض (Antigravity على cd85e93)
    const reduceMotion = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const behavior = reduceMotion ? 'auto' : 'smooth';
    // الصف داخل غلاف يُمرَّر داخلياً: يُمرَّر الغلاف إلى الصف، ثم الصفحة إلى الغلاف
    const box = hit.closest('[data-freeze-scroll]');
    if (box) box.scrollBy({ top: hit.getBoundingClientRect().top - box.getBoundingClientRect().top - frozenHeadHeight(hit) - 4, behavior });
    const anchor = box || hit;
    const target = anchor.getBoundingClientRect().top + window.scrollY - stickyOffset(hit) - (box ? 4 : 18);
    window.scrollTo({ top: target > 0 ? target : 0, behavior });
    // الوميض بعد بدء التمرير السلس لا معه، وإلا انقضى أغلبه قبل وصول الصف إلى العين (Antigravity)
    if (hit.animate && !reduceMotion) setTimeout(() => hit.animate([{ backgroundColor: 'rgba(251, 191, 36, 0.35)' }, { backgroundColor: 'transparent' }], { duration: 1800, easing: 'ease-out' }), 350);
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
                className="absolute top-full right-0 mt-1 z-50 max-w-full text-right whitespace-normal leading-snug bg-[var(--surface)] border border-amber-300 rounded-lg shadow-md px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-brand-50 cursor-pointer">
                <span aria-hidden="true">⌨️ </span>هل تقصد: <span className="font-black text-brand-700">{guess}</span>؟
            </button>
        )}
        <span className="sr-only" aria-live="polite">{guess ? 'لوحة المفاتيح على الإنجليزية، اضغط Enter للتحويل إلى العربية' : ''}</span>
    </>
);
// نافذة مفتوحة = أي طبقة fixed inset-0 (كل نوافذ المشروع تُرسم هكذا)، بما فيها غطاء قائمة الحساب (z-40)،
// أو قائمة role="menu" مفتوحة (تُرسم قائمة الإجراءات عند فتحها فقط)، أو منتقٍ role="dialog" (الشهر والتاريخ)
const isModalOpen = () => !!document.querySelector('.fixed.inset-0, [role="menu"], [role="dialog"]');
const isFinePointer = () => typeof window.matchMedia === 'function' && window.matchMedia('(pointer: fine)').matches;
const mainSearchInput = () => document.querySelector('input[data-main-search]');
// يعيد المؤشر إلى صندوق البحث الرئيسي ويحدّد نصه كله فتستبدله الكتابة التالية (طلب أسامة 2026-12-12).
// بعد تغيير الموقف بالفأرة أو اللمس (لا بلوحة المفاتيح ولا قارئ الشاشة: يستدعيها المستدعي بعد فحص ذلك)، وبعد إغلاق نافذة
// التوقيت التي فُتحت بالفأرة. لا يعمل على الهاتف (لا تُفتح لوحة المفاتيح)، ولا حين يكون الصندوق فارغاً.
// إن وُجدت نافذة مفتوحة بعد التأجيل القصير (لتتم الرسمة) فلا تعيد التركيز بل تسلّح refocusAfterModalClose:
// فتُعاد عند إغلاق النافذة، ونافذة فُتحت بلوحة المفاتيح لا تسلّح شيئاً لأن أحداً لم يستدعِ refocusMainSearch.
let armedAfterModal = false;
export const refocusMainSearch = () => {
    setTimeout(() => {
        if (!isFinePointer()) return;
        if (isModalOpen()) { armedAfterModal = true; return; }
        const el = mainSearchInput();
        if (!el || !el.value.trim()) return;
        el.focus({ preventScroll: true });
        el.select();
    }, 60);
};
export const refocusAfterModalClose = () => {
    if (!armedAfterModal) return;
    armedAfterModal = false;
    refocusMainSearch();
};
// المؤشر يبقى في صندوق البحث في كل التبويبات (أسامة 2026-12-19: «يختفي بمجرد النقر على أي عنصر خارج الصندوق»).
// بعد كل نقرة بالفأرة في أي مكان يعود إلى صندوق البحث الظاهر والنص محدّد، فالكتابة التالية بحث جديد؛ وكذلك بعد
// اختيار من قائمة منسدلة بالفأرة. لا يعود إن انتقل التركيز إلى حقل كتابة أو قائمة، أو فُتحت نافذة أو قائمة أو منتقٍ
// (يعود بالنقرة التي تغلقها)، أو كان المستخدم يحدّد نصاً لينسخه. لا يعمل باللمس ولا بلوحة المفاتيح (نقرة Enter على
// زر تحمل detail = 0)، فمن يتنقل بـTab لا يُسحب تركيزه. مستمع واحد للوثيقة يُسجَّل عند تحميل الوحدة.
const NON_TEXT_INPUTS = ['button', 'submit', 'reset', 'checkbox', 'radio', 'range', 'color', 'file', 'image'];
const isTextEntry = (el) => {
    if (!el || el === document.body) return false;
    if (el.isContentEditable) return true;
    const tag = el.tagName;
    if (tag === 'TEXTAREA' || tag === 'SELECT') return true;
    return tag === 'INPUT' && !NON_TEXT_INPUTS.includes(String(el.type || '').toLowerCase());
};
// ظاهر على الشاشة فعلاً: صندوق «الاستعلام والإحصاءات» ليس في الشريط الملتصق، فبعد التمرير إلى أسفل لا يُنقل إليه مؤشر لا يُرى (Antigravity)
const stickySearchInput = () => Array.from(document.querySelectorAll('input[data-sticky-search]'))
    .find(el => {
        if (el.disabled || el.getClientRects().length === 0) return false;
        const r = el.getBoundingClientRect();
        return r.bottom > 0 && r.top < window.innerHeight;
    }) || null;
// fromEl: القائمة المنسدلة التي اختير منها. fromPicker: النقرة اختارت من منتقي تاريخ، فحقله (data-picker-input) الذي
// أعاد إليه المنتقي التركيز لا يمنع العودة إلى البحث، كما يعود بعد اختيار شهر من MonthPicker.
const keepSearchFocused = (fromEl, fromPicker = false) => {
    if (!isFinePointer() || isModalOpen()) return;
    const el = stickySearchInput();
    if (!el) return;
    const active = document.activeElement;
    const pickerField = fromPicker && !!active && active.hasAttribute('data-picker-input');
    if (active === el || (active !== fromEl && !pickerField && isTextEntry(active))) return;
    const sel = typeof window.getSelection === 'function' ? window.getSelection() : null;
    if (sel && !sel.isCollapsed && String(sel).trim()) return;
    el.focus({ preventScroll: true });
    if (el.value) el.select();
};
if (typeof document !== 'undefined') {
    let lastPointerType = '';
    document.addEventListener('pointerdown', (e) => { lastPointerType = e.pointerType; }, true);
    // نوع المؤشر يُفحص ثانية عند التنفيذ: Tab أو لمسة خلال المهلة تلغي العودة (Codex على 53b1b39)
    document.addEventListener('click', (e) => {
        if (e.detail === 0 || lastPointerType !== 'mouse') return;
        // المسار يُحسب لحظة الإرسال فيبقى فيه المنتقي ولو أُزيل من الصفحة باختيار اليوم
        const fromPicker = e.composedPath().some(n => n && n.getAttribute && n.getAttribute('role') === 'dialog');
        setTimeout(() => { if (lastPointerType === 'mouse') keepSearchFocused(null, fromPicker); }, 60);
    });
    document.addEventListener('change', (e) => {
        const t = e.target;
        if (!t || t.tagName !== 'SELECT' || lastPointerType !== 'mouse') return;
        setTimeout(() => { if (lastPointerType === 'mouse') keepSearchFocused(t); }, 60);
    });
    document.addEventListener('keydown', () => { lastPointerType = ''; }, true);
}
// اختصار «/»: مستمع واحد على الوثيقة، يسجّله الصندوق الذي يحمل primary فقط (وصندوق الرئيسية)
export const useSlashShortcut = (enabled) => {
    useEffect(() => {
        if (!enabled) return undefined;
        const onKey = (e) => {
            // المفتاح نفسه على لوحة العربية يكتب «ظ» فيُعرَّف بموضعه (code) لا بحرفه
            const isSlash = e.key === '/' || (e.code === 'Slash' && !e.shiftKey);
            if (!isSlash || e.isComposing || e.ctrlKey || e.altKey || e.metaKey || e.defaultPrevented) return;
            const t = e.target;
            const tag = t && t.tagName;
            if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable)) return;
            if (isModalOpen()) return;
            const el = mainSearchInput();
            if (!el) return;
            e.preventDefault();
            el.focus({ preventScroll: true });
            el.select();
        };
        document.addEventListener('keydown', onKey);
        return () => document.removeEventListener('keydown', onKey);
    }, [enabled]);
};
// block: بعرض حاويته كلها (صندوق «البحث والاستعلام» في «الاستعلام والإحصاءات»)، وإلا موضع الشريط العلوي الثابت.
export const SearchBox = ({ value, onChange, ariaLabel, primary = false, block = false, placeholder = 'بحث بالاسم أو الرقم الوظيفي...' }) => {
    const inputRef = useRef(null);
    const { guess, apply, handleKey } = useArabicGuess(value, onChange, inputRef);
    const [focused, setFocused] = useState(false);
    const [finePointer] = useState(isFinePointer);
    useSlashShortcut(primary);
    // الانتقال إلى أول نتيجة وحده بعد توقف الكتابة، لا بـEnter فقط (طلب أسامة 2026-12-12: البطاقات العلوية في الموقف اليومي
    // تُبقي الاسم المطابق تحت حافة الشاشة). لا تمرير إن كانت النتيجة ظاهرة تحت الشريط الملتصق، ولا مع نافذة مفتوحة.
    // الحد السفلي من visualViewport: على الهاتف تغطي لوحة المفاتيح أسفل الشاشة ولا تنقص innerHeight في كل المتصفحات.
    // الصف الأطول من المساحة الظاهرة يُعدّ ظاهراً إن كان أعلاه عند الشريط، وإلا أُعيد التمرير والوميض مع كل حرف (Antigravity).
    const autoScrollTimer = useRef(null);
    useEffect(() => {
        if (!primary || !value.trim()) return undefined;
        autoScrollTimer.current = setTimeout(() => {
            autoScrollTimer.current = null;
            if (isModalOpen()) return;
            const hit = document.querySelector('[data-search-hit]');
            if (!hit) return;
            const box = hit.closest('[data-freeze-scroll]');
            const boxRect = box && box.getBoundingClientRect();
            const top = box ? Math.max(stickyOffset(hit), boxRect.top + frozenHeadHeight(hit)) : stickyOffset(hit);
            const vv = window.visualViewport;
            const viewportBottom = vv ? vv.offsetTop + vv.height : window.innerHeight;
            const visibleBottom = box ? Math.min(viewportBottom, boxRect.bottom) : viewportBottom;
            const r = hit.getBoundingClientRect();
            const fits = r.height <= visibleBottom - top;
            if (r.top >= top && (fits ? r.bottom <= visibleBottom : r.top <= top + 24)) return;
            scrollToFirstSearchHit();
        }, 350);
        return () => { clearTimeout(autoScrollTimer.current); autoScrollTimer.current = null; };
    }, [value, primary]);
    const empty = !value.trim();
    // المكان ثابت: آخر سطر التبويبات (ms-auto في RTL)، وضيّق كي يتسع سطر «الدوام» بتبويباته الخمسة عند 1366px؛ على الهاتف يملأ ما بقي من سطر «الرئيسية».
    // فارغاً: حدّ نيلي سميك وخلفية نيلية خفيفة ليُرى مكانه؛ وفيه نص: كهرماني (ما تحته مصفّى).
    return (
        <div className={`relative ${block ? 'w-full' : 'flex-1 min-w-[7.5rem] sm:min-w-[11rem] sm:max-w-xs ms-auto'} flex items-center gap-2 rounded-xl px-3 py-2 shadow-sm focus-within:border-brand-500 ${empty ? 'border-2 border-brand-300 bg-brand-50/60' : 'border bg-amber-50 border-amber-300'}`}>
            <span aria-hidden="true" onMouseDown={(e) => { e.preventDefault(); inputRef.current?.focus(); }} className={`text-base ${empty ? 'text-brand-700' : 'text-slate-400'}`}>🔍</span>
            <input
                ref={inputRef}
                data-main-search=""
                data-sticky-search=""
                aria-keyshortcuts={primary ? '/' : undefined}
                type="text"
                value={value}
                onChange={(e) => onChange(e.target.value)}
                onFocus={() => setFocused(true)}
                onBlur={() => setFocused(false)}
                placeholder={placeholder}
                aria-label={ariaLabel}
                onKeyDown={(e) => {
                    if (handleKey(e)) return;
                    // Enter يلغي التمرير التلقائي المنتظر، فلا يتكرر التمرير والوميض فوق تمريره (Antigravity)
                    if (e.key === 'Enter') { e.preventDefault(); clearTimeout(autoScrollTimer.current); autoScrollTimer.current = null; scrollToFirstSearchHit(); }
                }}
                className="w-full min-w-0 outline-none font-bold text-slate-800 text-xs md:text-sm bg-transparent"
            />
            {/* تلميح الاختصار: فارغ وغير مركّز وبمؤشر دقيق فقط (لا معنى للوحة مفاتيح على الهاتف) */}
            {empty && !focused && finePointer && (
                <kbd title="اضغط / للبحث" aria-hidden="true" onMouseDown={(e) => { e.preventDefault(); inputRef.current?.focus(); }}
                    className="hidden sm:inline-block px-1.5 py-0.5 rounded-md border border-brand-200 bg-brand-200 text-brand-700 text-[11px] font-black leading-none">/</kbd>
            )}
            {/* الزر يختفي بعد المسح وهو العنصر النشط، فيُعاد التركيز إلى الحقل لا إلى الصفحة */}
            {value && (
                <button type="button" onClick={() => { onChange(''); inputRef.current?.focus(); }} title="مسح البحث" aria-label="مسح البحث"
                    className="p-2.5 -m-2.5 text-slate-400 hover:text-slate-700 font-black text-sm leading-none cursor-pointer">✕</button>
            )}
            <ArabicGuessHint guess={guess} onApply={apply} />
        </div>
    );
};
