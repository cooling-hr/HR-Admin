import React from 'react';

// مربع البحث الموحّد في الشريط العلوي: يستعمله «الوحدات والموقف» وأقسام الجدول المشترك
// (الملاك، التقييم، الماء، السلامة)، فيتطابق شكلهما وثباتهما بالبناء لا بالنسخ.
// لون مميّز والبحث فعّال: ما تحته مُصفّى، لا موظفون مفقودون.
export const SearchBox = ({ value, onChange, ariaLabel }) => (
    <div className={`flex-1 min-w-[12rem] sm:max-w-sm flex items-center gap-2 border rounded-xl px-3 py-2 shadow-sm focus-within:border-indigo-500 ${value.trim() ? 'bg-amber-50 border-amber-300' : 'bg-white border-slate-300'}`}>
        <span className="text-slate-400 text-sm">🔍</span>
        <input
            type="text"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder="بحث بالاسم أو الرقم الوظيفي..."
            aria-label={ariaLabel}
            className="w-full min-w-0 outline-none font-bold text-slate-800 text-xs md:text-sm bg-transparent"
        />
        {value && (
            <button type="button" onClick={() => onChange('')} title="مسح البحث" aria-label="مسح البحث"
                className="text-slate-400 hover:text-slate-700 font-black text-sm leading-none cursor-pointer">✕</button>
        )}
    </div>
);
