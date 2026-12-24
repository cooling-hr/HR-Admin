import React, { useLayoutEffect, useRef, useState } from 'react';

// غلاف جدول يبقى رأسه ظاهراً. خانات الرأس عند المستدعي: sticky top-[var(--freeze-top)] بخلفية معتمة.
// اتسع الجدول: بلا overflow إطلاقاً، فيثبت رأسه تحت الشريطين مع تمرير الصفحة.
// لم يتسع: يُمرَّر الجدول داخل الغلاف (كأجزاء Excel المجمّدة) وشريطه الأفقي في المتناول.
// القياس بـ offsetWidth لا clientWidth، فلا يتأرجح الحكم مع ظهور شريط التمرير.
const FIT_STYLE = { '--freeze-top': 'calc(var(--nav-h, 62px) + var(--bar-h, 0px) - 1px)' };
const SCROLL_STYLE = { '--freeze-top': '0px', maxHeight: 'max(16rem, calc(100dvh - var(--nav-h, 62px) - var(--bar-h, 0px) - 12px))' };

// label: اسم المنطقة لقارئ الشاشة حين تُمرَّر، وعندها يقبل الغلاف التركيز فيُمرَّر بلوحة المفاتيح.
// إطار التركيز خارج الحافة لا داخلها، لأن الخانات المثبَّتة تغطي ما يُرسم في الداخل.
export const FreezePane = ({ children, dir, label }) => {
    const wrapRef = useRef(null);
    const [fits, setFits] = useState(true);
    useLayoutEffect(() => {
        const wrap = wrapRef.current;
        const table = wrap && wrap.querySelector('table');
        if (!table) return undefined;
        const measure = () => setFits(table.offsetWidth <= wrap.offsetWidth);
        measure();
        if (typeof ResizeObserver === 'undefined') return undefined;
        const observer = new ResizeObserver(measure);
        observer.observe(wrap);
        observer.observe(table);
        return () => observer.disconnect();
    }, []);
    return (
        <div ref={wrapRef} dir={dir} data-freeze-scroll={fits ? undefined : ''}
            role={fits ? undefined : 'region'} aria-label={fits ? undefined : label} tabIndex={fits ? undefined : 0}
            className={fits ? 'w-full' : 'w-full overflow-auto focus-visible:outline focus-visible:outline-2 focus-visible:outline-[color:var(--action)]'} style={fits ? FIT_STYLE : SCROLL_STYLE}>
            {children}
        </div>
    );
};
