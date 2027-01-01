import React from 'react';
import { HOME, findTab, sectionsFor, tabHref } from './navSections';
import { ROLE_ICONS } from './UserMenu';
import { OccasionEmblem } from '../auth/OccasionDecor';

// مقاسات الحاسبة في shell.css؛ أصناف max-md هنا لشريط الهاتف وحده
const ITEM = 'rail-item press relative flex flex-col items-center justify-center max-md:gap-0.5 max-md:rounded-lg max-md:font-bold max-md:leading-tight whitespace-nowrap cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#fff]';
const IDLE = 'max-md:hover:bg-[var(--rail-on)] md:hover:bg-[rgb(255_255_255_/_0.07)] hover:text-[#fff]';
const ICON = 'rail-icon max-md:leading-none';

// الشريط الجانبي: الأقسام ونهاري/ليلي وحسابي وخروج. على الهاتف شريط سفلي بالأقسام وحدها.
export const SideRail = ({ ctx }) => {
    const { BOC_LOGO_DATA_URI, canCourses, closeHomeZoom, currentUserRole, handleLogout, isDarkTheme, navAlerts, navTab, occasion, setIsDarkTheme, setShowUserMenu, showUserMenu } = ctx;
    const activeSection = findTab(navTab)?.section.id ?? HOME.id;
    const items = [
        { ...HOME, href: tabHref(HOME.id), alerts: '' },
        // النقطة تقول سببها: عناوين تنبيهات تبويبات القسم نفسها
        ...sectionsFor(canCourses).map(s => ({ id: s.id, icon: s.icon, label: s.label, href: tabHref(s.tabs[0].id), alerts: s.tabs.map(t => navAlerts[t.id]?.title).filter(Boolean).join('، ') }))
    ];

    // «الرئيسية» وهي مفتوحة على مكبَّر تغلقه بدل إضافة خطوة إلى السجل
    const goHomeLink = (e) => { if (!(e.ctrlKey || e.metaKey || e.shiftKey) && closeHomeZoom()) e.preventDefault(); };

    return (
        <nav data-rail="" aria-label="الأقسام" className="no-print fixed z-40 bottom-0 inset-x-0 h-[66px] flex items-stretch px-1 py-1 bg-[var(--rail)] text-[color:var(--rail-ink)] md:top-0 md:start-0 md:end-auto md:h-auto md:w-[84px] md:flex-col md:gap-[3px] md:p-2 md:overflow-y-auto">
            <a href={tabHref(HOME.id)} onClick={goHomeLink} title={occasion ? `${HOME.label} — ${occasion.title}` : HOME.label} className="hidden md:flex flex-shrink-0 justify-center mt-0.5 mb-2 rounded-[10px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#fff]">
                <span className="relative block">
                    <img src={BOC_LOGO_DATA_URI} alt={HOME.label} className="w-[46px] h-[46px] object-cover bg-[#fff] rounded-[10px]" />
                    {occasion && <OccasionEmblem occasion={occasion} />}
                </span>
            </a>
            <ul className="flex flex-1 md:flex-none md:flex-col gap-[3px]">
                {items.map(item => {
                    const on = item.id === activeSection;
                    return (
                        <li key={item.id} className="flex-1 md:flex-none flex flex-col">
                            <a href={item.href} onClick={item.id === HOME.id ? goHomeLink : undefined} aria-current={on ? 'page' : undefined} className={`${ITEM} flex-1 md:flex-none ${on ? 'bg-[var(--rail-on)] text-[#fff]' : IDLE}`}>
                                <span aria-hidden="true" className={ICON}>{item.icon}</span>
                                <span>{item.label}</span>
                                {item.alerts && (
                                    <>
                                        <span aria-hidden="true" className="absolute max-md:top-0.5 max-md:start-2 md:top-[5px] md:end-[15px] w-3 h-3 rounded-full bg-[#FF7444] border-2 border-[color:var(--rail)]" />
                                        <span className="sr-only">، {item.alerts}</span>
                                        {/* التلميح للمؤشر وحده: لو كان على الرابط لقُرئ التنبيه مرتين */}
                                        <span aria-hidden="true" title={item.alerts} className="absolute inset-0" />
                                    </>
                                )}
                            </a>
                        </li>
                    );
                })}
            </ul>

            <div className="hidden md:flex md:flex-col gap-[3px] mt-auto">
                {/* مبدّل الوضع الليلي متاح للجميع، حتى الزائر الذي يتصفّح ويطبع دون تسجيل دخول */}
                <button type="button" onClick={() => setIsDarkTheme(window.__toggleHrTheme())} className={`${ITEM} ${IDLE}`}
                    title={isDarkTheme ? 'التبديل إلى الوضع النهاري' : 'التبديل إلى الوضع الليلي (الطباعة تبقى بيضاء دائماً)'}>
                    <span aria-hidden="true" className={ICON}>{isDarkTheme ? '☀️' : '🌙'}</span>
                    <span>{isDarkTheme ? 'نهاري' : 'ليلي'}</span>
                </button>
                {currentUserRole && (
                    <>
                        <button type="button" onClick={() => setShowUserMenu(v => !v)} aria-expanded={showUserMenu} className={`${ITEM} ${IDLE}`} title="حسابك وإدارة النظام">
                            <span aria-hidden="true" className={ICON}>{ROLE_ICONS[currentUserRole] || ROLE_ICONS.viewer}</span>
                            <span>حسابي</span>
                        </button>
                        {/* «خروج» ظاهر بنقرة واحدة عمداً: الأجهزة مشتركة بين عدة موظفين، وإخفاؤه داخل قائمة
                            يجعل نسيان الخروج أرجح، وجلسة متروكة على جهاز مشترك ثغرة */}
                        <button type="button" onClick={handleLogout} className={`${ITEM} ${IDLE}`} title="تسجيل الخروج أو تبديل المستخدم">
                            <span aria-hidden="true" className={ICON}>🚪</span>
                            <span>خروج</span>
                        </button>
                    </>
                )}
            </div>
        </nav>
    );
};
