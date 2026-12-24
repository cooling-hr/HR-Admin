// أصناف أشرطة الأدوات الثابتة ورؤوس جداولها، في موضع واحد كي لا تتباعد الشاشات
export const FIELD = 'border rounded-xl px-2 py-1.5 h-10 sm:h-auto text-xs font-bold text-[color:var(--ink)] outline-none cursor-pointer focus-visible:ring-2 focus-visible:ring-[color:var(--action)]';
export const FIELD_IDLE = 'border-[color:var(--border-strong)] bg-[var(--surface)]';
// القائمة المفعَّلة تتلوّن، فلا يُنسى أن المعروض مُصفّى
export const FIELD_ACTIVE = 'border-[color:var(--action)] bg-[var(--action-tint)]';
export const TOUCH = 'h-10 sm:h-auto whitespace-nowrap flex-shrink-0';
// خانة رأس تبقى مع التمرير داخل FreezePane: خلفيتها معتمة، وحدّها ظلّ لأن حدود الجدول المدمجة لا تتحرك معها
export const HEAD_CELL = 'sticky top-[var(--freeze-top)] z-[12] bg-[var(--surface-muted)] shadow-[inset_0_-1px_0_0_var(--border-strong)]';
