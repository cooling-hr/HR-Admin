import React from 'react';
import { ModalHeader } from '../../ui/ModalHeader';

// نافذة تسجيل الدخول للنظام. الحالة والمنطق في StaffSystem؛ هذا المكوّن يرسم فقط ويستلم ما يحتاجه
// عبر ctx صريح. شرط الظهور يبقى عند موضع الاستدعاء.
export const LoginModal = ({ ctx }) => {
    const { AuthViews, cancelSessionTakeover, confirmSessionTakeover, handleLogin, isCheckingLogin, loginEmail, loginError, loginInputPin, loginPassword, pendingTakeover, safeStorage, setLoginEmail, setLoginInputPin, setLoginPassword, setShowLoginModal, setShowLoginPassword, showLoginPassword } = ctx;
    return (
        <div className="fixed inset-0 bg-slate-950/85 backdrop-blur-md z-50 flex items-center justify-center p-4">
            <div className="bg-[var(--surface)] rounded-xl shadow-xl border border-[color:var(--border)] max-w-md w-full max-h-[92vh] flex flex-col overflow-hidden animate-fadeInUp">
                <ModalHeader icon="🔐" title="تسجيل الدخول للنظام" subtitle={AuthViews.editionTexts.loginSubtitle} onClose={() => setShowLoginModal(false)} />

                <form onSubmit={handleLogin} className="p-6 space-y-4 overflow-y-auto min-h-0 flex-1">
                    <AuthViews.LoginFields ctx={{ loginInputPin, setLoginInputPin, loginEmail, setLoginEmail, loginPassword, setLoginPassword, showLoginPassword, setShowLoginPassword, loginError, isCheckingLogin, pendingTakeover, confirmSessionTakeover, cancelSessionTakeover, safeStorage }} />
                </form>
            </div>
        </div>
    );
};
