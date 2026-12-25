import { useEffect, useState } from 'react';

// ما يخص شاشة الموقف اليومي وحدها: الفلتر والتحديد والصف المفتوح. تُستدعى في StaffSystem فتبقى بعد الخروج والعودة.
// filter: '' أو BoardKey أو 'names' (كل الأسماء) أو 'ret' (لم يباشر) أو 'long' (إجازة طويلة أو أمومة).
// unitName فارغ (null) = كل الوحدات. noUnit: الفلتر على من بلا وحدة وحدهم (ليست لهم وحدة تُختار).
export const useDailyView = ({ dateStr, unitName }) => {
    const [view, setView] = useState({ filter: '', noUnit: false });
    const { filter } = view;
    const noUnit = view.noUnit && !unitName;
    // تغيير الفلتر يغلق الصف المفتوح (القفزة تفتحه بعده)
    const setFilter = (next, onlyNoUnit = false) => { setView({ filter: next, noUnit: onlyNoUnit }); setOpen(null); };
    const [selected, setSelected] = useState([]);
    const [touched, setTouched] = useState([]); // من سُجّل له الآن: يبقى ظاهراً ولو خرج من الفلتر
    // الصف المفتوح ووحدة الشاشة حين فُتح
    const [open, setOpen] = useState(null);

    useEffect(() => { setSelected([]); setTouched([]); }, [dateStr, unitName, filter, noUnit]);
    // تغيير الوحدة يغلق الصف، إلا قفزةً حملت وحدتها معها
    useEffect(() => { setOpen(o => (o && o.unit !== unitName ? null : o)); }, [unitName]);

    const toggleSelected = (id) => setSelected(prev => (prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]));
    const clearSelected = () => setSelected([]);
    const markTouched = (ids) => setTouched(prev => [...new Set([...prev, ...[].concat(ids)])]);
    const setOpenId = (id) => setOpen(id == null ? null : { id, unit: unitName });
    // فتح صف منتسب مع الانتقال إلى وحدته في الخطوة نفسها
    const jumpTo = (id, unit) => setOpen({ id, unit });

    return { filter, noUnit, setFilter, selected, setSelected, toggleSelected, clearSelected, openId: open ? open.id : null, setOpenId, jumpTo, touched, markTouched };
};
