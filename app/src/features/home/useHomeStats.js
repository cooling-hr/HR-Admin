import { useMemo, useState } from 'react';
import { createStaffStats, EMPTY_FILTERS } from '../../domain/staffStats';

// حالة الرئيسية: الأعداد والفلاتر ومسار التكبير. تُستدعى في StaffSystem فتبقى بعد الخروج من الرئيسية والعودة.
// staff هنا نسخة «اليوم» لا السجل الخام.
export const useHomeStats = ({ staff, org }) => {
    const stats = useMemo(() => createStaffStats(staff, org), [staff, org]);
    const [filters, setFilters] = useState(EMPTY_FILTERS);
    const clearFilters = () => setFilters(EMPTY_FILTERS);
    // trail: ما كُبِّر بالترتيب، كل عنصر { at, dim? }. زر رجوع المتصفح وشاشة التكبير في المهمة 4
    const [trail, setTrail] = useState([]);
    const openZoom = (zoom) => setTrail(t => [...t, zoom]);
    const closeZoom = () => setTrail(t => t.slice(0, -1));
    const closeAll = () => setTrail([]);
    return { stats, filters, setFilters, clearFilters, trail, openZoom, closeZoom, closeAll };
};
