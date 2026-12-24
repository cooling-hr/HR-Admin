import React from 'react';
import { HOME, NAV_SECTIONS, findTab, tabHref } from './navSections';
import { ROLE_ICONS } from './UserMenu';

const ITEM = 'rail-item press relative flex flex-col items-center justify-center gap-0.5 rounded-lg font-bold leading-tight whitespace-nowrap cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#fff]';
const IDLE = 'hover:bg-[var(--rail-on)] hover:text-[#fff]';

// الشريط الجانبي: الأقسام ونهاري/ليلي وحسابي وخروج. على الهاتف شريط سفلي بالأقسام وحدها.
export const SideRail = ({ ctx }) => {
    const { BOC_LOGO_DATA_URI, currentUserRole, handleLogout, isDarkTheme, navAlerts, navTab, setIsDarkTheme, setShowUserMenu, showUserMenu } = ctx;
    const activeSection = findTab(navTab)?.section.id ?? HOME.id;
    const items = [
        { ...HOME, href: tabHref(HOME.id), dot: false },
        ...NAV_SECTIONS.map(s => ({ id: s.id, icon: s.icon, label: s.label, href: tabHref(s.tabs[0].id), dot: s.tabs.some(t => navAlerts[t.id]) }))
    ];

    return (
        <nav data-rail="" aria-label="الأقسام" className="no-print fixed z-40 bottom-0 inset-x-0 h-[66px] flex items-stretch px-1 py-1 bg-[var(--rail)] text-[color:var(--rail-ink)] md:top-0 md:start-0 md:end-auto md:h-auto md:w-[84px] md:flex-col md:px-1.5 md:py-1.5 md:overflow-y-auto">
            <a href={tabHref(HOME.id)} title={HOME.label} className="hidden md:flex justify-center mb-2 rounded-[10px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#fff]">
                <img src={BOC_LOGO_DATA_URI} alt={HOME.label} className="w-[46px] h-[46px] object-cover bg-[#fff] rounded-[10px]" />
            </a>
            <ul className="flex flex-1 md:flex-none md:flex-col gap-[3px]">
                {items.map(item => {
                    const on = item.id === activeSection;
                    return (
                        <li key={item.id} className="flex-1 md:flex-none flex flex-col">
                            <a href={item.href} aria-current={on ? 'page' : undefined} className={`${ITEM} flex-1 md:flex-none ${on ? 'bg-[var(--rail-on)] text-[#fff]' : IDLE}`}>
                                <span aria-hidden="true" className="rail-icon leading-none">{item.icon}</span>
                                <span>{item.label}</span>
                                {item.dot && (
                                    <>
                                        <span aria-hidden="true" className="absolute top-0.5 start-2 w-3 h-3 rounded-full bg-[#FF7444] border-2 border-[color:var(--rail)]" />
                                        <span className="sr-only">، يحتاج عملاً</span>
                                    </>
                                )}
                            </a>
                        </li>
                    );
                })}
            </ul>

            <div className="hidden md:flex md:flex-col gap-[3px] mt-auto pt-1.5">
                {/* مبدّل الوضع الليلي متاح للجميع، حتى الزائر الذي يتصفّح ويطبع دون تسجيل دخول */}
                <button type="button" onClick={() => setIsDarkTheme(window.__toggleHrTheme())} className={`${ITEM} ${IDLE}`}
                    title={isDarkTheme ? 'التبديل إلى الوضع النهاري' : 'التبديل إلى الوضع الليلي (الطباعة تبقى بيضاء دائماً)'}>
                    <span aria-hidden="true" className="rail-icon leading-none">{isDarkTheme ? '☀️' : '🌙'}</span>
                    <span>{isDarkTheme ? 'نهاري' : 'ليلي'}</span>
                </button>
                {currentUserRole && (
                    <>
                        <button type="button" onClick={() => setShowUserMenu(v => !v)} aria-expanded={showUserMenu} className={`${ITEM} ${IDLE}`} title="حسابك وإدارة النظام">
                            <span aria-hidden="true" className="rail-icon leading-none">{ROLE_ICONS[currentUserRole] || ROLE_ICONS.viewer}</span>
                            <span>حسابي</span>
                        </button>
                        {/* «خروج» ظاهر بنقرة واحدة عمداً: الأجهزة مشتركة بين عدة موظفين، وإخفاؤه داخل قائمة
                            يجعل نسيان الخروج أرجح، وجلسة متروكة على جهاز مشترك ثغرة */}
                        <button type="button" onClick={handleLogout} className={`${ITEM} ${IDLE}`} title="تسجيل الخروج أو تبديل المستخدم">
                            <span aria-hidden="true" className="rail-icon leading-none">🚪</span>
                            <span>خروج</span>
                        </button>
                    </>
                )}
            </div>
        </nav>
    );
};
