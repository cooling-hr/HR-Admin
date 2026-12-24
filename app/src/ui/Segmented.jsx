import React from 'react';

// شريحة مُعمَّمة (segmented control): مسار رمادي بحبّة نشطة مرفوعة، بأعمدة متساوية
// (grid-flow-col + auto-cols-fr) عرضُ كلٍّ منها بقدر أطول الخيارات، والمسار بعرضها لا بعرض
// الشريط (sm:w-fit) — ممتدّاً كان يُقرأ زراً واحداً (المواصفة §14.2). يتكدّس تحت `sm`.
// الفاصل بين الخيارات ولون التحويم في CSS تحت «.seg-opt».
// equal={false}: كل خيار بعرض اسمه (auto-cols-auto: بقدر الاسم حين يتسع، وينكمش ويلتف حين يضيق) بدل عرض أطولها — لشرائح شريط شاشات الوحدات السابق، فأطولها
// «ملاك الوحدات والعمل الإضافي» كان يمدّ الأربعة فيدفع صندوق البحث إلى سطر وحده (طلب أسامة 2026-12-12).
// fill: المسار بعرض حاويته (sm:w-full) بدل عرض خياراته، فيملأ مع صندوق البحث السطر كله؛ مع equal={false}
// يأخذ كل خيار عرض اسمه ثم حصة متساوية مما بقي (أعمدة auto تتمدد في grid)، فلا يلتف الاسم الطويل (أسامة 2026-12-12).
// stackBelow="none": سطر واحد دائماً بعرض خياراته (w-max)، ويُمرَّره المستدعي أفقياً إن ضاق.
export const Segmented = ({ options, value, onChange, ariaLabel, stackBelow = 'sm', equal = true, fill = false }) => {
    const oneRow = stackBelow === 'none';
    const stackClass = oneRow
        ? 'grid-flow-col auto-cols-auto'
        : stackBelow === 'sm'
        ? (equal ? 'grid-cols-2 sm:grid-cols-none sm:grid-flow-col sm:auto-cols-fr' : 'grid-cols-2 sm:grid-cols-none sm:grid-flow-col sm:auto-cols-auto')
        : (equal ? 'grid-cols-1 sm:grid-cols-none sm:grid-flow-col sm:auto-cols-fr' : 'grid-cols-1 sm:grid-cols-none sm:grid-flow-col sm:auto-cols-auto');
    return (
        <div className={`seg-track grid ${stackClass} gap-1 p-1 bg-slate-100 rounded-xl ${oneRow ? 'w-max' : `${fill ? 'sm:w-full' : 'sm:w-fit'} sm:max-w-full`}`} role="group" aria-label={ariaLabel}>
            {options.map(opt => {
                const on = value === opt.value;
                return (
                    <button
                        key={opt.value}
                        onClick={() => onChange(opt.value)}
                        aria-pressed={on ? 'true' : 'false'}
                        title={opt.title}
                        className={`seg-opt min-w-0 [overflow-wrap:anywhere] flex items-center justify-center text-center gap-1 px-3 ${oneRow ? 'py-2.5 sm:py-1.5 whitespace-nowrap' : 'py-2'} rounded-lg text-xs md:text-sm font-bold leading-snug transition-all duration-200 cursor-pointer ${
                            on
                                ? 'bg-white text-brand-700 shadow-sm ring-1 ring-black/5'
                                : 'text-[color:var(--ink-2)] hover:text-slate-700'
                        }`}
                    >
                        {opt.icon ? <span>{opt.icon}</span> : null}{opt.label}
                    </button>
                );
            })}
        </div>
    );
};
