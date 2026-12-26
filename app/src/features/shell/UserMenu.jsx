import React from 'react';
import { isModalOpen } from '../../ui/SearchBox';

export const ROLE_ICONS = { admin: '👑', manager: '🛡️', operator: '✍️', viewer: '👁️' };
const ROLE_NAMES = { admin: 'مدير النظام', manager: 'إداري', operator: 'إداري مُدخل', viewer: 'مستعرض' };

// قائمة «حسابي»: يفتحها الشريط الجانبي وصف الهاتف. تُرسم خارج الشريطين كي لا يحبسها سياق تراصهما.
// الأرشيف والحسابات يُستخدمان مرة في الشهر، فمكانهما هنا لا فوق العمل اليومي.
export const UserMenu = ({ ctx }) => {
    const { AuthViews, clearAllData, clearDevicePinLock, currentUserIdRef, currentUserName, currentUserRole, fetchAvailableSnapshots, getDevicePinLockFor, handleLogout, handleOpenUserManagement, setShowHelp, setShowRestoreCenterModal, setShowUserMenu, showUserMenu } = ctx;
    const open = showUserMenu && !!currentUserRole;
    const panelRef = React.useRef(null);
    // القائمة بعيدة عن زرها في ترتيب الصفحة: التركيز يدخلها عند الفتح، ويعود إلى الزر عند الإغلاق
    // (إلا إن فتح الاختيار نافذة أو انتقل التركيز إلى عنصر آخر)
    React.useEffect(() => {
        if (!open) return undefined;
        const opener = document.activeElement;
        panelRef.current?.focus({ preventScroll: true });
        return () => {
            const el = document.activeElement;
            if ((!el || el === document.body) && opener && opener.isConnected && !isModalOpen()) opener.focus({ preventScroll: true });
        };
    }, [open]);
    if (!open) return null;
    const role = ROLE_NAMES[currentUserRole] ? currentUserRole : 'viewer';

    return (
        <>
            {/* طبقة الإغلاق بالنقر خارج القائمة */}
            <div className="no-print fixed inset-0 z-40" onClick={() => setShowUserMenu(false)}></div>
            <div ref={panelRef} tabIndex={-1} role="group" aria-label="حسابي وإدارة النظام"
                onBlur={(e) => { if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setShowUserMenu(false); }}
                className="outline-none no-print fixed z-50 top-14 end-2 md:top-auto md:end-auto md:bottom-2 md:start-[calc(var(--rail-w)+8px)] w-60 max-h-[calc(100dvh-9rem)] md:max-h-[calc(100dvh-1rem)] overflow-y-auto bg-[var(--surface)] rounded-2xl shadow-2xl border border-[color:var(--border)] p-1.5 text-right animate-fadeIn">
                <div className="px-3 py-2 mb-1.5 border-b border-[color:var(--border)]">
                    <div className="text-xs font-black text-[color:var(--ink)]"><span aria-hidden="true">{ROLE_ICONS[role]}</span> {currentUserName || ROLE_NAMES[role]}</div>
                    <div className="text-[11px] font-bold text-[color:var(--ink-2)] mt-0.5">{ROLE_NAMES[role]}</div>
                </div>
                <AuthViews.UserMenuItems ctx={{ currentUserRole, setShowUserMenu, handleOpenUserManagement, fetchAvailableSnapshots, setShowRestoreCenterModal, getDevicePinLockFor, currentUserIdRef, clearDevicePinLock }} />
                {/* مسح القاعدة إجراء إدارة نظام، فمكانه هنا مع الحسابات لا بين شاشات العمل، وفي آخر القائمة مفصولاً
                    بحد أحمر. المدير يمسح مباشرة، والإداري ومُدخل البيانات يقدّمان طلب موافقة (المسار في clearAllData)،
                    والمستعرض لا يراه. */}
                {currentUserRole !== 'viewer' && (
                    <div className="mt-1.5 pt-1.5 border-t border-red-200 first:mt-0 first:pt-0 first:border-t-0">
                        <button
                            onClick={() => { setShowUserMenu(false); clearAllData(); }}
                            className="w-full text-right px-3 py-2 rounded-xl text-xs font-bold text-red-700 hover:bg-red-50 transition flex items-center gap-2 cursor-pointer"
                            title={currentUserRole === 'admin' ? 'حذف جميع بيانات الموظفين (لا رجعة فيه)' : 'تقديم طلب مسح قاعدة البيانات إلى مدير النظام'}
                        >
                            <span>🗑️</span><span>{currentUserRole === 'admin' ? 'مسح قاعدة البيانات' : 'طلب مسح قاعدة البيانات'}</span>
                        </button>
                    </div>
                )}
                {/* على الهاتف لا مكان لهما في الشريطين */}
                <button type="button" onClick={() => { setShowUserMenu(false); setShowHelp(true); }}
                    className="md:hidden mt-1.5 w-full text-right px-3 py-2 min-h-[44px] rounded-xl text-xs font-bold text-[color:var(--ink)] border-t border-[color:var(--border)] flex items-center gap-2 cursor-pointer">
                    <span aria-hidden="true">📖</span><span>مساعدة ودليل النظام</span>
                </button>
                <button type="button" onClick={() => { setShowUserMenu(false); handleLogout(); }} title="تسجيل الخروج أو تبديل المستخدم"
                    className="md:hidden mt-1.5 w-full text-right px-3 py-2 min-h-[44px] rounded-xl text-xs font-bold text-[color:var(--ink)] border-t border-[color:var(--border)] flex items-center gap-2 cursor-pointer">
                    <span aria-hidden="true">🚪</span><span>خروج</span>
                </button>
            </div>
        </>
    );
};
