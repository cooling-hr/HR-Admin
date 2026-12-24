import React from 'react';
import { SearchBox } from '../../ui/SearchBox';
import { FilterPills } from '../../ui/FilterPills';
import { Button } from '../../ui/Button';
import { findTab, tabHref } from './navSections';
import { NavBadge } from './NavBadge';

// شريط القسم: «الرئيسية» واسم القسم وتبويباته وحده، ومعها البحث. الحالة في StaffSystem؛ هذا المكوّن يرسم فقط
// ويستلم ما يحتاجه عبر ctx صريح. لا يُرسم في الرئيسية.
export const AppNav = ({ ctx }) => {
    const { navBadges, navTab, observeNavHeight, openNewEmployee, periodSearchQuery, search, setPeriodSearchQuery, setSearch, setStaffFilter, staffFilter, stats } = ctx;
    const tabsRef = React.useRef(null);
    const rowRef = React.useRef(null);
    const markerRef = React.useRef(null);
    // خلفية التبويب النشط عنصر واحد ينزلق: يُكتب موضعه وعرضه مباشرة بلا إعادة رسم
    React.useLayoutEffect(() => {
        const row = rowRef.current, marker = markerRef.current;
        const current = row?.querySelector('[aria-current="page"]');
        if (!current || !marker) return;
        const place = () => {
            marker.style.transform = `translateX(${current.offsetLeft}px)`;
            marker.style.width = current.offsetWidth + 'px';
        };
        place();
        // أول قياس في القسم بلا انتقال (الصف يُركَّب من جديد مع كل قسم)، وما بعده ينزلق
        void marker.offsetWidth;
        marker.classList.add('nav-marker-moves');
        if (typeof ResizeObserver === 'undefined') return;
        const observer = new ResizeObserver(place); // الشارات تغيّر العرض
        observer.observe(row);
        observer.observe(current);
        return () => observer.disconnect();
    }, [navTab]);
    // على الهاتف تنزلق التبويبات أفقياً، فالمفتوح يُمرَّر إلى الظهور
    React.useEffect(() => {
        tabsRef.current?.querySelector('[aria-current="page"]')?.scrollIntoView({ block: 'nearest', inline: 'center' });
    }, [navTab]);

    const active = findTab(navTab);
    if (!active) return null;
    const { section, tab } = active;

    return (
        <nav ref={observeNavHeight} aria-label="تبويبات القسم" className="bg-[var(--surface)] border-b border-[color:var(--border)] sticky top-0 z-30 px-4 py-3 shadow-sm">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2 max-w-7xl mx-auto">
                <a href={tabHref('home')} className="press flex items-center justify-center gap-1.5 min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0 px-3 py-2 rounded-lg text-sm font-bold bg-[var(--surface-muted)] hover:bg-[var(--action-tint)] text-[color:var(--ink)]">
                    <span aria-hidden="true">🏠</span>
                    <span className="sr-only sm:not-sr-only">الرئيسية</span>
                </a>
                <span id="nav-section-label" className="flex items-center gap-1.5 min-h-[44px] sm:min-h-0 px-3 py-2 rounded-lg text-sm font-black bg-indigo-600 text-white">
                    <span aria-hidden="true">{section.icon}</span>
                    <span>{section.label}</span>
                </span>
                {/* تمرير أفقي ظاهر الشريط: إخفاؤه كان يُخفي أواخر التبويبات بلا أي دليل عليها */}
                <div ref={tabsRef} role="group" aria-labelledby="nav-section-label" className="nav-tabs order-last sm:order-none w-full sm:w-auto min-w-0 overflow-x-auto">
                    <div key={section.id} ref={rowRef} className="relative flex min-w-max gap-1">
                        <span aria-hidden="true" ref={markerRef} className="nav-marker absolute top-0 bottom-0 left-0 rounded-lg bg-[var(--action-tint)]" />
                        {section.tabs.map((t, j) => {
                            const on = t.id === navTab;
                            return (
                                <a key={t.id} href={tabHref(t.id)} aria-current={on ? 'page' : undefined} title={t.title} style={{ '--j': j }}
                                    className={`nav-tab press relative flex items-center gap-1.5 min-h-[44px] sm:min-h-0 text-sm font-bold whitespace-nowrap px-2.5 py-2 rounded-lg focus-visible:-outline-offset-2 ${on
                                        ? 'text-[color:var(--action-ink)]'
                                        : 'text-[color:var(--ink-2)] hover:bg-[var(--surface-muted)] hover:text-[color:var(--ink)]'}`}>
                                    <span aria-hidden="true">{t.icon}</span>
                                    <span>{t.label}</span>
                                    <NavBadge tabId={t.id} count={navBadges[t.id]} />
                                </a>
                            );
                        })}
                    </div>
                </div>
                {tab.search === 'table' && <SearchBox primary value={search} onChange={setSearch} ariaLabel={`بحث بالاسم أو الرقم الوظيفي في ${tab.label}`} />}
                {/* بحث واحد لشاشات الوحدات (periodSearchQuery التي يقرؤها «ضبط الوقت»)، فيبقى النص عند التنقل بينها */}
                {tab.search === 'units' && <SearchBox primary value={periodSearchQuery} onChange={setPeriodSearchQuery} ariaLabel={`بحث بالاسم أو الرقم الوظيفي في ${tab.label}`} />}
            </div>
            {navTab === 'staff' && (
                <div className="flex sm:flex-wrap items-center gap-2 sm:gap-x-4 max-w-7xl mx-auto mt-2 pt-2 border-t border-[color:var(--border)]">
                    {/* على الهاتف سطر واحد: الحبّات تنزلق، وزر الإضافة ثابت */}
                    <div className="min-w-0 overflow-x-auto">
                    <FilterPills
                        ariaLabel="تصفية الملاك"
                        value={staffFilter}
                        onChange={setStaffFilter}
                        options={[
                            { value: 'all', label: `الكل (${stats.total})` },
                            { value: 'morning', label: `صباحي (${stats.morning})` },
                            { value: 'shift', label: `مناوب (${stats.shift})` },
                            { value: 'contract', label: `عقود (${stats.contract})` }
                        ]}
                    />
                    </div>
                    <Button size="sm" onClick={openNewEmployee} className="flex-shrink-0">
                        <span aria-hidden="true" className="text-green-600 text-base leading-none font-black">+</span>
                        <span>إضافة<span className="sr-only sm:not-sr-only"> موظف</span></span>
                    </Button>
                </div>
            )}
        </nav>
    );
};
