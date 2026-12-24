import React from 'react';
import { Icon } from './Icon';

// ترويسة صفحة موحّدة محايدة (المواصفة §6.1) تحلّ محلّ بانرات التدرّج لكل شاشة.
// icon إمّا اسم من ICON_PATHS (الحالة الشائعة) أو عقدة React جاهزة — لهوية ديناميكية
// ليست بعد ضمن ICON_PATHS (أيقونة/إيموجي الوحدة في شاشة «الوحدة المختارة»، تحويلها
// مهمة المرحلة 3 لا هذه المرحلة). meta لا يفرض تغليف شارة موحّد: بعض الشاشات تحتاج
// أكثر من عنصر meta بتنسيقين مختلفين (عدّاد + شارة ملوّنة)، فالمستدعي يغلّف بنفسه.
// accent: لون التبويب (المواصفة §15.1) شريطاً رفيعاً فوق العنوان. الأصناف كاملة حرفياً ليولّدها Tailwind.
const ACCENT_BARS = {
    indigo: 'bg-indigo-500',
    blue: 'bg-blue-500',
    teal: 'bg-teal-500',
    amber: 'bg-amber-500',
    sky: 'bg-sky-500',
    orange: 'bg-orange-500'
};
// compact: بلا فراغ أسفلها، حين يليها شريط أدوات ملتصق في البطاقة نفسها.
export const PageHeader = ({ icon, title, description, meta, actions, accent, compact = false }) => (
    <header className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[color:var(--border)] ${compact ? 'pb-2' : 'pb-4 mb-6'}`}>
        <div className="min-w-0">
            {accent && ACCENT_BARS[accent] && <span className={`block h-1 w-12 rounded-full mb-2 ${ACCENT_BARS[accent]}`} aria-hidden="true"></span>}
            <h1 className="text-lg md:text-xl font-black text-[color:var(--ink)] flex items-center gap-2 flex-wrap">
                {icon && (typeof icon === 'string'
                    ? <Icon name={icon} className="w-5 h-5 text-[color:var(--action)] flex-shrink-0" />
                    : icon)}
                <span>{title}</span>
            </h1>
            {(description || meta) && (
                <div className="flex flex-wrap items-center gap-2 mt-1">
                    {description && <p className="text-xs text-[color:var(--ink-2)]">{description}</p>}
                    {meta}
                </div>
            )}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
);
