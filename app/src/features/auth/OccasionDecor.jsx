import React from 'react';

// زخرفة المناسبة خلف محتوى شاشة الترحيب: رموز تعبيرية وSVG داخل الملف بلا صور خارجية، ولا تعترض نقراً.
// الحركة في styles/motion.css. ما في الأطراف الوسطى (wide) يُخفى على الشاشات الضيقة كي لا يزاحم النص.

const Fanoos = () => (
    <svg viewBox="0 0 40 110" width="1em" height="2.75em" aria-hidden="true">
        <path d="M20 0V34" stroke="#fcd34d" strokeWidth="1.5" />
        <circle cx="20" cy="38" r="4" fill="none" stroke="#fbbf24" strokeWidth="2.5" />
        <path d="M9 56Q20 36 31 56Z" fill="#f59e0b" />
        <path d="M7 56H33L29 90H11Z" fill="#fde68a" stroke="#f59e0b" strokeWidth="3" />
        <path d="M20 57V89M13 57L16 89M27 57L24 89" stroke="#f59e0b" strokeWidth="2" />
        <path d="M11 90H29L25 98H15Z" fill="#f59e0b" />
        <circle cx="20" cy="104" r="3" fill="#fbbf24" />
    </svg>
);

// أعلام الدول لا تُرسم رموزاً في Windows (تظهر حرفين)، فالعلم مرسوم
const IraqFlag = () => (
    <svg viewBox="0 0 90 60" width="1.5em" height="1em" aria-hidden="true">
        <path d="M0 0H90V20H0Z" fill="#ce1126" />
        <path d="M0 20H90V40H0Z" fill="#fff" />
        <path d="M0 40H90V60H0Z" fill="#000" />
        <text x="45" y="36" textAnchor="middle" fontSize="17" fontWeight="900" fill="#007a3d">الله أكبر</text>
    </svg>
);

const BlackRibbon = () => (
    <svg viewBox="0 0 60 90" width="1em" height="1.5em" aria-hidden="true">
        <path d="M18 34C6 16 14 4 30 4S54 16 42 34L20 86L8 78L30 44M42 34L30 16M30 44L52 78L40 86L24 56"
            fill="#000" stroke="#e2e8f0" strokeWidth="2" strokeLinejoin="round" />
    </svg>
);

// رمز الراية السوداء في Windows لا يُرى على الخلفية الداكنة، فهي مرسومة بحدّ فاتح
const BlackFlag = () => (
    <svg viewBox="0 0 60 80" width="1.1em" height="1.47em" aria-hidden="true">
        <path d="M8 4V76" stroke="#cbd5e1" strokeWidth="4" strokeLinecap="round" />
        <path d="M10 8Q24 2 36 9T56 10V42Q46 46 36 41T10 40Z" fill="#000" stroke="#e2e8f0" strokeWidth="2" strokeLinejoin="round" />
    </svg>
);

const Star = () => (
    <svg viewBox="0 0 24 24" width="0.7em" height="0.7em" aria-hidden="true">
        <path d="M12 1L15 9L23 12L15 15L12 23L9 15L1 12L9 9Z" fill="#fde68a" />
    </svg>
);

// [الرسم، أعلى %، يسار %، الحجم (مضاعف)، للعريضة وحدها]
const corners = (tl, tr, bl, br) => [
    [tl, 5, 4, 1], [tr, 5, 87, 1], [bl, 82, 5, 1], [br, 82, 86, 1],
];
const sides = (l, r) => [[l, 44, 12, 1.15, true], [r, 44, 78, 1.15, true]];

const SCENES = {
    winter: [...corners('🎄', '🎄', '⛄', '🎁'), ...sides('🎅', '🎄'), ['✨', 20, 20, 0.6, true], ['✨', 24, 76, 0.6, true]],
    fitr: [...corners(<Fanoos />, <Fanoos />, '🍬', '🧁'), ...sides('🌙', <Fanoos />), [<Star />, 18, 22, 1, true], [<Star />, 24, 76, 1, true]],
    adha: [...corners(<Fanoos />, '🌙', '🐑', '🐑'), ...sides('🕋', <Fanoos />), [<Star />, 18, 22, 1, true], [<Star />, 24, 76, 1, true]],
    mawlid: [...corners('🌙', <Star />, <Star />, <Star />), ...sides(<Star />, '🌙')],
    'hijri-new-year': [...corners(<Star />, '🌙', <Star />, <Star />), ...sides('🌙', <Star />)],
    ghadir: [...corners('🌙', <Star />, <Star />, <Star />), ...sides(<Star />, <Star />)],
    ashura: [...corners(<BlackRibbon />, <BlackFlag />, <BlackFlag />, <BlackFlag />)],
    baath: [...corners(<BlackRibbon />, <BlackFlag />, <BlackFlag />, <BlackFlag />)],
    army: [...corners(<IraqFlag />, <IraqFlag />, '🎖️', '🎖️'), ...sides('🎖️', <IraqFlag />)],
    nowruz: [...corners('🌷', '🌸', '🌼', '🌷'), ...sides('🔥', '🌷')],
    labour: [...corners('🛠️', '⚙️', '⚙️', '👷'), ...sides('👷', '🛠️')],
};

const FLAKES = Array.from({ length: 30 }, (_, i) => ({
    left: (i * 37 + 3) % 100,
    top: (i * 53 + 7) % 100,
    size: 3 + (i % 3) * 2,
    seconds: 9 + (i % 5) * 2,
    delay: -((i * 7) % 17),
}));

export const OccasionDecor = ({ occasion }) => (
    <div className="absolute inset-0 overflow-hidden pointer-events-none select-none" aria-hidden="true">
        {occasion.key === 'winter' && FLAKES.map((f, i) => (
            <span key={i} className="occasion-fall absolute top-0 h-full" style={{ left: `${f.left}%`, animationDuration: `${f.seconds}s`, animationDelay: `${f.delay}s` }}>
                <span className="absolute rounded-full bg-white opacity-60" style={{ top: `${f.top}%`, width: f.size, height: f.size }}></span>
            </span>
        ))}
        {(SCENES[occasion.key] || []).map(([art, top, left, scale, wide], i) => (
            <span key={i} className={`absolute leading-none ${wide ? 'hidden md:block' : 'block'}`}
                style={{ top: `${top}%`, left: `${left}%`, fontSize: `calc(clamp(30px, 4.6vw, 68px) * ${scale})` }}>
                {/* الحداد ساكن */}
                <span className={`inline-block ${occasion.mourning ? '' : 'occasion-sway'}`} style={{ animationDelay: `${-i * 0.7}s` }}>{art}</span>
            </span>
        ))}
    </div>
);
