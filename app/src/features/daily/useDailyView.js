import { useEffect, useState } from 'react';

// ما يخص شاشة الموقف اليومي وحدها: الفلتر والتحديد والصف المفتوح. تُستدعى في StaffSystem فتبقى بعد الخروج والعودة.
// filter: '' أو BoardKey أو 'names' (كل الأسماء) أو 'ret' (لم يباشر). unitName فارغ (null) = كل الوحدات.
export const useDailyView = ({ dateStr, unitName }) => {
    const [filter, setFilter] = useState('');
    const [selected, setSelected] = useState([]);
    const [touched, setTouched] = useState([]); // من سُجّل له الآن: يبقى ظاهراً ولو خرج من الفلتر
    // الصف المفتوح ووحدة الشاشة حين فُتح
    const [open, setOpen] = useState(null);

    useEffect(() => { setSelected([]); setTouched([]); }, [dateStr, unitName, filter]);
    // تغيير الوحدة يغلق الصف، إلا قفزةً حملت وحدتها معها
    useEffect(() => { setOpen(o => (o && o.unit !== unitName ? null : o)); }, [unitName]);

    const toggleSelected = (id) => setSelected(prev => (prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]));
    const clearSelected = () => setSelected([]);
    const markTouched = (ids) => setTouched(prev => [...new Set([...prev, ...[].concat(ids)])]);
    const setOpenId = (id) => setOpen(id == null ? null : { id, unit: unitName });
    // فتح صف منتسب مع الانتقال إلى وحدته في الخطوة نفسها
    const jumpTo = (id, unit) => setOpen({ id, unit });

    return { filter, setFilter, selected, setSelected, toggleSelected, clearSelected, openId: open ? open.id : null, setOpenId, jumpTo, touched, markTouched };
};
