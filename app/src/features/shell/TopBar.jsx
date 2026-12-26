import React from 'react';
import { GlobalSearch } from './GlobalSearch';
import { localDateStr, getArabicDayName, ARABIC_MONTH_NAMES } from '../../core/dates';
import { findTab, tabHref } from './navSections';
import { NavBadge } from './NavBadge';
import { ROLE_ICONS } from './UserMenu';
import { OccasionIcon, TitleHat } from '../auth/OccasionDecor';

const PHONE_BUTTON = 'md:hidden flex-shrink-0 w-10 h-10 flex items-center justify-center rounded-lg border border-[color:var(--border)] bg-[var(--surface)] text-base cursor-pointer';

// رمز المناسبة بجانب التاريخ أكبر من ملصقه ويتجاوز حدّيه؛ الشريط والعلم المرسومان أطول من الرمز التعبيري فخطّهما أصغر
const DAY_ICON_SIZE = { ashura: 'text-[28px]', baath: 'text-[28px]', army: 'text-[26px]' };

const todayLabel = () => {
    const today = localDateStr();
    const [y, m, d] = today.split('-').map(Number);
    return `${getArabicDayName(today)} ${d} ${ARABIC_MONTH_NAMES[m - 1]} ${y}`;
};

// الشريط العلوي: تبويبات القسم والبحث وشارة الحفظ، وفي الرئيسية لوحة التاريخ.
// الحالة في StaffSystem؛ هذا المكوّن يرسم فقط ويستلم ما يحتاجه عبر ctx صريح. يُرسم دائماً فيبقى --nav-h صحيحاً.
export const TopBar = ({ ctx }) => {
    const { AuthViews, applyTableFilter, clearTableFilter, cloudSyncStatus, countInTable, currentUserRole, dailyReportDate, getEmployeeDailyStatus, isDarkTheme, isOffline, navAlerts, navBadges, navTab, observeNavHeight, occasion, openElement, openEmployeeIn, openGroup, openGroupNames, openHome, openRecordNames, openTab, org, setIsDarkTheme, setShowHelp, setShowSyncModal, setShowUserMenu, showUserMenu, staff, stats, syncStatus, tableFilter } = ctx;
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

    // على الحاسبة تُطوى الحاوية إن لم يكن فيها غير زرّي الهاتف، وإلا أزاح فراغُها البحثَ 8px عن الحافة
    const extras = (
        <div className={`order-1 md:order-4 ms-auto ${section ? '' : 'md:ms-0'} flex items-center gap-1.5 flex-shrink-0 py-2 md:py-0 md:[&:not(:has(>:not([data-phone])))]:hidden`}>
            <AuthViews.HeaderExtras ctx={{ cloudSyncStatus, syncStatus, setShowSyncModal, isOffline }} />
            {/* على الهاتف داخل «حسابي» لضيق السطر، إلا لزائر بلا حساب */}
            <button type="button" className={`hp-open${currentUserRole ? ' max-md:hidden' : ''}`} onClick={() => setShowHelp(true)} aria-haspopup="dialog" title="دليل النظام: شرح هذه الشاشة وبقية الشاشات">
                <span aria-hidden="true" className="hp-mark">؟</span><span>مساعدة</span>
            </button>
            <button type="button" data-phone="" onClick={() => setIsDarkTheme(window.__toggleHrTheme())} className={PHONE_BUTTON}
                title={isDarkTheme ? 'التبديل إلى الوضع النهاري' : 'التبديل إلى الوضع الليلي (الطباعة تبقى بيضاء دائماً)'}
                aria-label={isDarkTheme ? 'نهاري' : 'ليلي'}>
                <span aria-hidden="true">{isDarkTheme ? '☀️' : '🌙'}</span>
            </button>
            {currentUserRole && (
                <button type="button" data-phone="" data-account-button="" onClick={() => setShowUserMenu(v => !v)} aria-expanded={showUserMenu} className={PHONE_BUTTON} title="حسابك وإدارة النظام" aria-label="حسابي">
                    <span aria-hidden="true">{ROLE_ICONS[currentUserRole] || ROLE_ICONS.viewer}</span>
                </button>
            )}
        </div>
    );

    return (
        <header ref={observeNavHeight} className="no-print sticky top-0 z-30 bg-[var(--surface)] border-b border-[color:var(--border)] shadow-sm">
            <div className="flex flex-wrap md:flex-nowrap items-center gap-x-3 md:gap-x-2 px-3 md:px-5 md:h-[53px]">
                {!section ? (
                    <>
                        <h1 className="sr-only md:not-sr-only md:order-1 md:flex-shrink-0 md:whitespace-nowrap text-[15px] font-semibold text-[color:var(--ink)]">
                            {/* ينزل العنوان قليلاً في موسم الميلاد فتتسع القبعة فوقه دون أن تغطي نقاط حروفه */}
                            <span className={`relative ${occasion?.key === 'winter' ? 'top-[4px]' : ''}`}>نظام إدارة الملاك{occasion?.key === 'winter' && <TitleHat />}</span>
                        </h1>
                    </>
                ) : (
                    <>
                        {/* اسم القسم ظاهر في الشريط الجانبي، فيبقى هنا لقارئ الشاشة وحده */}
                        <span className="sr-only">{section.label}</span>
                        {/* تمرير أفقي ظاهر الشريط: إخفاؤه كان يُخفي أواخر التبويبات بلا أي دليل عليها. الارتفاع ثابت والتبويبات
                            تملأ ما يتركه شريط التمرير، فلا يفيض عن الشريط العلوي */}
                        <nav ref={tabsRef} aria-label="تبويبات القسم" data-section-tabs="" className="nav-tabs order-2 w-full md:w-auto md:flex-auto min-w-0 h-[42px] md:h-[53px] overflow-x-auto overflow-y-hidden [scrollbar-width:thin]">
                            <div key={section.id} ref={rowRef} className="relative flex min-w-max h-full">
                                <span aria-hidden="true" ref={markerRef} className="nav-marker absolute bottom-0 left-0 h-[3px] rounded-t bg-[var(--action)]" />
                                {section.tabs.map((t, j) => {
                                    const on = t.id === navTab;
                                    const alert = navAlerts[t.id];
                                    return (
                                        <div key={t.id} className="flex items-center h-full">
                                            <a href={tabHref(t.id)} aria-current={on ? 'page' : undefined} title={t.title} style={{ '--j': j }}
                                                className={`nav-tab press flex items-center gap-1.5 h-full text-[13.5px] whitespace-nowrap px-[13px] rounded-lg focus-visible:-outline-offset-2 ${on
                                                    ? 'font-semibold text-[color:var(--action-ink)]'
                                                    : 'font-normal text-[color:var(--ink-2)] hover:text-[color:var(--ink)]'}`}>
                                                {/* حين يضيق السطر (دون 1180px) أسماء بلا أيقونات */}
                                                <span aria-hidden="true" className="md:max-[1179.98px]:hidden">{t.icon}</span>
                                                <span>{t.label}</span>
                                                <NavBadge tabId={t.id} count={navBadges[t.id]} />
                                            </a>
                                            {/* عدد ما يحتاج عملاً زر مستقل ملاصق للرابط لا داخله */}
                                            {alert && (
                                                <button type="button" onClick={alert.onOpen} title={alert.title} aria-label={alert.title}
                                                    className="press relative flex-shrink-0 -ms-[9px] me-[5px] min-w-[21px] h-[21px] px-1.5 rounded-full text-[11.5px] font-semibold leading-none cursor-pointer bg-[var(--alert)] text-[color:var(--on-alert)] after:absolute after:-inset-y-1.5 after:inset-x-0">
                                                    {alert.count}
                                                </button>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        </nav>
                    </>
                )}
                {/* صندوق البحث نسخة واحدة في موضع ثابت من الشجرة، فلا يُعاد تركيبه بين الرئيسية والأقسام.
                    حين يضيق السطر ينكمش هو (310 إلى 170) قبل التبويبات */}
                <div className={section
                    ? 'order-1 md:order-3 flex flex-1 min-w-[6rem] md:flex-[0_999_310px] md:min-w-[170px] md:ms-auto py-2 md:py-0'
                    : 'order-2 flex w-full pb-2 md:pb-0 md:flex-1 md:min-w-0 md:max-w-[560px] md:mx-auto'}>
                    <GlobalSearch ctx={{ applyTableFilter, clearTableFilter, countInTable, dailyReportDate, getEmployeeDailyStatus, navTab, openElement, openEmployeeIn, openGroup, openGroupNames, openHome, openRecordNames, openTab, org, staff, stats, tableFilter }} />
                </div>
                {!section && (
                    <div className="order-1 md:order-3 flex flex-shrink-0 items-center gap-1.5 my-2 md:my-0 rounded-[10px] px-[14px] py-[5px] text-xs md:text-sm font-semibold whitespace-nowrap bg-[var(--day)] text-[color:var(--day-ink)]" title={occasion?.title}>
                        {occasion && (
                            <>
                                {/* الهامش السالب يُبقي ارتفاع الملصق كما هو */}
                                <span aria-hidden="true" className={`flex -my-3 leading-none ${DAY_ICON_SIZE[occasion.key] || 'text-[30px] md:text-[40px]'}`}><OccasionIcon occasion={occasion} /></span>
                                <span className="sr-only">{occasion.title}، </span>
                            </>
                        )}
                        {todayLabel()}
                    </div>
                )}
                {extras}
            </div>
        </header>
    );
};
