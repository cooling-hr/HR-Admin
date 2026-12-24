import React from 'react';
import { HolidayAlerts } from '../holidays/HolidayAlerts';
import { NAV_SECTIONS, tabHref } from '../shell/navSections';
import { NavBadge } from '../shell/NavBadge';
import { EmployeeFinder } from './EmployeeFinder';

// الواجهة الرئيسية: تنبيهات، ثم خمسة صناديق في كل منها أسماء وظائفه.
export const HomeScreen = ({ ctx }) => {
    const { confirmHijriHolidayStart, homeWave, navBadges, pendingHijri, returnSection, showBackupWarning, stats, upcomingHolidays,
        staff, getEmployeeDailyStatus, openDailyFor, openEditModal, setSelectedEmployeeCard } = ctx;
    const filesLink = <a href={tabHref('files')} className="underline font-black">افتح استيراد وتصدير</a>;
    return (
        <div className="space-y-5">
            <div className="max-w-7xl mx-auto space-y-3 empty:hidden">
                {showBackupWarning && (
                    <div className="bg-[var(--warn-tint)] p-4 rounded-xl flex flex-wrap items-center gap-3 border border-[color:var(--border)] border-r-4 border-r-[color:var(--warn)] text-sm font-bold text-[color:var(--ink)]">
                        <span>⚠️ لم تُؤخذ نسخة احتياطية منذ أكثر من 7 أيام.</span>
                        {filesLink}
                    </div>
                )}
                <HolidayAlerts ctx={{ upcomingHolidays, pendingHijri, confirmHijriHolidayStart }} />
                {stats.total === 0 && (
                    <div className="bg-[var(--action-tint)] p-4 rounded-xl border border-[color:var(--border)] text-sm font-bold text-[color:var(--ink)]">
                        لا بيانات منتسبين بعد. ابدأ من <a href={tabHref('files')} className="underline font-black">«استيراد وتصدير»</a>
                    </div>
                )}
            </div>

            {stats.total > 0 && <EmployeeFinder ctx={{ staff, getEmployeeDailyStatus, openDailyFor, openEditModal, setSelectedEmployeeCard }} />}

            <div className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3 max-w-7xl mx-auto ${homeWave ? 'home-wave' : ''}`}>
                {NAV_SECTIONS.map((section, i) => (
                    <section key={section.id} data-section={section.id} style={{ '--i': i }} className={`home-card lift ${section.id === returnSection ? 'home-card-return' : ''} bg-[var(--surface)] border border-[color:var(--border)] rounded-2xl overflow-hidden`}>
                        <h2>
                            <a href={tabHref(section.tabs[0].id)} className="press block bg-[var(--rail)] hover:bg-[var(--rail-on)] text-white text-center py-4 px-2 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-white">
                                <span aria-hidden="true" className="home-card-icon block text-4xl">{section.icon}</span>
                                <span className="block text-lg font-black">{section.label}</span>
                            </a>
                        </h2>
                        <ul className="p-2">
                            {section.tabs.map((tab, j) => (
                                <li key={tab.id}>
                                    <a href={tabHref(tab.id)} data-nav-tab={tab.id} title={tab.title} style={{ '--j': j }}
                                        className="home-card-row press flex items-center gap-2 min-h-[44px] px-2 py-2 rounded-lg text-[color:var(--ink)] hover:bg-[var(--action-tint)] hover:text-[color:var(--action-ink)]">
                                        <span aria-hidden="true">{tab.icon}</span>
                                        <span className="text-sm font-bold">{tab.label}</span>
                                        <span className="ms-auto flex"><NavBadge tabId={tab.id} count={navBadges[tab.id]} /></span>
                                    </a>
                                </li>
                            ))}
                        </ul>
                    </section>
                ))}
            </div>
        </div>
    );
};
