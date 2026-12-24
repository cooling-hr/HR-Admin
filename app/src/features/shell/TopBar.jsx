import React from 'react';
import { GlobalSearch } from './GlobalSearch';
import { localDateStr, getArabicDayName, ARABIC_MONTH_NAMES } from '../../core/dates';
import { findTab, tabHref } from './navSections';
import { NavBadge } from './NavBadge';
import { ROLE_ICONS } from './UserMenu';

const PHONE_BUTTON = 'md:hidden flex-shrink-0 w-10 h-10 flex items-center justify-center rounded-lg border border-[color:var(--border)] bg-[var(--surface)] text-base cursor-pointer';

const todayLabel = () => {
    const today = localDateStr();
    const [y, m, d] = today.split('-').map(Number);
    return `${getArabicDayName(today)} ${d} ${ARABIC_MONTH_NAMES[m - 1]} ${y}`;
};

// الشريط العلوي: اسم القسم وتبويباته والبحث وشارة الحفظ، وفي الرئيسية لوحة التاريخ.
// الحالة في StaffSystem؛ هذا المكوّن يرسم فقط ويستلم ما يحتاجه عبر ctx صريح. يُرسم دائماً فيبقى --nav-h صحيحاً.
export const TopBar = ({ ctx }) => {
    const { AuthViews, applyTableFilter, clearTableFilter, cloudSyncStatus, countInTable, currentUserRole, dailyReportDate, getEmployeeDailyStatus, isDarkTheme, isOffline, navAlerts, navBadges, navTab, observeNavHeight, openEmployeeIn, openRecordSearch, openTab, setIsDarkTheme, setShowSyncModal, setShowUserMenu, showUserMenu, staff, syncStatus, tableFilter } = ctx;
    const tabsRef = React.useRef(null);
    const rowRef = React.useRef(null);
    const markerRef = React.useRef(null);
    // خط التبويب النشط عنصر واحد ينزلق: يُكتب موضعه وعرضه مباشرة بلا إعادة رسم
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

    const active = findTab(navTab); // null في الرئيسية
    const section = active?.section;

    const extras = (
        <div className={`order-1 md:order-4 ms-auto ${section ? '' : 'md:ms-0'} flex items-center gap-1.5 flex-shrink-0 py-2 md:py-0`}>
            <AuthViews.HeaderExtras ctx={{ cloudSyncStatus, syncStatus, setShowSyncModal, isOffline }} />
            <button type="button" onClick={() => setIsDarkTheme(window.__toggleHrTheme())} className={PHONE_BUTTON}
                title={isDarkTheme ? 'التبديل إلى الوضع النهاري' : 'التبديل إلى الوضع الليلي (الطباعة تبقى بيضاء دائماً)'}
                aria-label={isDarkTheme ? 'نهاري' : 'ليلي'}>
                <span aria-hidden="true">{isDarkTheme ? '☀️' : '🌙'}</span>
            </button>
            {currentUserRole && (
                <button type="button" onClick={() => setShowUserMenu(v => !v)} aria-expanded={showUserMenu} className={PHONE_BUTTON} title="حسابك وإدارة النظام" aria-label="حسابي">
                    <span aria-hidden="true">{ROLE_ICONS[currentUserRole] || ROLE_ICONS.viewer}</span>
                </button>
            )}
        </div>
    );

    return (
        <header ref={observeNavHeight} className="no-print sticky top-0 z-30 bg-[var(--surface)] border-b border-[color:var(--border)] shadow-sm">
            <div className="flex flex-wrap md:flex-nowrap items-center gap-x-3 px-3 md:px-4 md:h-[53px]">
                {!section ? (
                    <>
                        <h1 className="sr-only md:not-sr-only md:order-1 md:flex-shrink-0 text-base font-black text-[color:var(--ink)]">نظام إدارة الملاك</h1>
                    </>
                ) : (
                    <>
                        <span className="sr-only md:not-sr-only md:order-1 md:flex-shrink-0 flex items-center gap-1.5 text-sm font-black text-[color:var(--ink)] whitespace-nowrap">
                            <span aria-hidden="true">{section.icon}</span> {section.label}
                        </span>
                        {section.tabs.length > 1 && (
                            /* تمرير أفقي ظاهر الشريط: إخفاؤه كان يُخفي أواخر التبويبات بلا أي دليل عليها. الارتفاع ثابت والتبويبات
                               تملأ ما يتركه شريط التمرير، فلا يفيض عن الشريط العلوي */
                            <nav ref={tabsRef} aria-label="تبويبات القسم" data-section-tabs="" className="nav-tabs order-2 w-full md:w-auto md:flex-auto min-w-0 h-[42px] md:h-[53px] overflow-x-auto overflow-y-hidden [scrollbar-width:thin]">
                                <div key={section.id} ref={rowRef} className="relative flex min-w-max h-full gap-1">
                                    <span aria-hidden="true" ref={markerRef} className="nav-marker absolute bottom-0 left-0 h-[3px] rounded-t bg-[var(--action)]" />
                                    {section.tabs.map((t, j) => {
                                        const on = t.id === navTab;
                                        const alert = navAlerts[t.id];
                                        return (
                                            <div key={t.id} className="flex items-center h-full gap-1">
                                                <a href={tabHref(t.id)} aria-current={on ? 'page' : undefined} title={t.title} style={{ '--j': j }}
                                                    className={`nav-tab press flex items-center gap-1.5 h-full text-sm font-bold whitespace-nowrap px-2.5 md:max-[1339px]:px-2 rounded-lg focus-visible:-outline-offset-2 ${on
                                                        ? 'text-[color:var(--action-ink)]'
                                                        : 'text-[color:var(--ink-2)] hover:bg-[var(--surface-muted)] hover:text-[color:var(--ink)]'}`}>
                                                    {/* دون 1340px أسماء بلا أيقونات، فيتسع سطر «الدوام» بتبويباته الخمسة وشارة الحفظ */}
                                                    <span aria-hidden="true" className="md:max-[1339px]:hidden">{t.icon}</span>
                                                    <span>{t.label}</span>
                                                    <NavBadge tabId={t.id} count={navBadges[t.id]} />
                                                </a>
                                                {/* عدد ما يحتاج عملاً زر مستقل بجانب الرابط لا داخله */}
                                                {alert && (
                                                    <button type="button" onClick={alert.onOpen} title={alert.title} aria-label={alert.title}
                                                        className="press relative flex-shrink-0 min-w-[21px] h-[21px] px-1.5 rounded-full text-[11px] font-black leading-none cursor-pointer bg-[var(--alert)] text-[color:var(--on-alert)] after:absolute after:-inset-1.5">
                                                        {alert.count}
                                                    </button>
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>
                            </nav>
                        )}
                    </>
                )}
                {/* صندوق البحث نسخة واحدة في موضع ثابت من الشجرة، فلا يُعاد تركيبه بين الرئيسية والأقسام.
                    حين يضيق السطر ينكمش هو (310 إلى 170) قبل التبويبات */}
                <div className={section
                    ? 'order-1 md:order-3 flex flex-1 min-w-[6rem] md:flex-[0_999_310px] md:min-w-[170px] md:ms-auto py-2 md:py-0'
                    : 'order-2 flex w-full pb-2 md:pb-0 md:flex-1 md:min-w-0 md:max-w-[560px] md:mx-auto'}>
                    <GlobalSearch ctx={{ applyTableFilter, clearTableFilter, countInTable, dailyReportDate, getEmployeeDailyStatus, navTab, openEmployeeIn, openRecordSearch, openTab, staff, tableFilter }} />
                </div>
                {!section && (
                    <div className="order-1 md:order-3 flex-shrink-0 my-2 md:my-0 rounded-lg px-3 py-1.5 text-xs md:text-sm font-black whitespace-nowrap bg-[var(--day)] text-[color:var(--day-ink)]">
                        {todayLabel()}
                    </div>
                )}
                {extras}
            </div>
        </header>
    );
};
