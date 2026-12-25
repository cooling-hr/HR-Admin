import { useEffect, useLayoutEffect, useState } from 'react';

// الأشرطة (في الرئيسية وفي المكبَّر): على الشاشة العريضة تملأ الصفوف ما بقي من الارتفاع، وإن ضاق ظهر الأكبر
// ثم «و… غيرها». يعيد أكبر عدد صفوف للبطاقة. signature كل ما يغيّر المحتوى
export const useFitBars = (boxRef, signature) => {
    const [size, setSize] = useState(0); // يتغير مع مقاس الشاشة والخط
    const key = `${size}|${signature}`;
    const [fitted, setFitted] = useState({ key: '', rows: Infinity });
    const max = fitted.key === key ? fitted.rows : Infinity;

    useEffect(() => {
        const again = () => setSize(s => s + 1);
        const observer = new ResizeObserver(again);
        const header = document.querySelector('header');
        if (header) observer.observe(header);
        window.addEventListener('resize', again);
        document.fonts?.addEventListener('loadingdone', again);
        return () => {
            observer.disconnect();
            window.removeEventListener('resize', again);
            document.fonts?.removeEventListener('loadingdone', again);
        };
    }, []);

    useLayoutEffect(() => {
        if (fitted.key === key) return;
        const box = boxRef.current;
        box.style.removeProperty('--rh');
        let rows = Infinity;
        const cards = [...box.children].map(card => [...card.querySelectorAll('.hm-bl')]);
        const most = Math.max(0, ...cards.map(c => c.length));
        const foot = document.querySelector('.hm-foot');
        if (foot && most && window.innerWidth > 1180) {
            // المكبَّر في وسط مسرح أطول منه: الفراغ فيه هو ما يملأ
            const stage = box.closest('.hm-stg');
            const free = stage ? stage.clientHeight - stage.firstElementChild.offsetHeight - 24 : 0;
            const spare = free > 0 ? free : window.innerHeight - (foot.getBoundingClientRect().bottom + window.scrollY);
            const height = cards.find(c => c.length)[0].getBoundingClientRect().height;
            if (spare >= 0) box.style.setProperty('--rh', `${Math.min(42, height + Math.floor(spare / most))}px`);
            else rows = Math.max(4, most + Math.floor(spare / height));
        }
        setFitted({ key, rows });
    });

    // عمود الأسماء بعرض أطولها
    useLayoutEffect(() => {
        [...boxRef.current.children].forEach(card => {
            card.style.setProperty('--lw', '0px');
            const widths = [...card.querySelectorAll('.hm-bl > span:first-child')].map(s => s.scrollWidth);
            card.style.setProperty('--lw', `${Math.max(0, ...widths) + 2}px`);
        });
    });

    return max;
};
