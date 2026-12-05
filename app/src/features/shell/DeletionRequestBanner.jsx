import React from 'react';
import { Button } from '../../ui/Button';

// شريط طلب مسح البيانات بانتظار موافقة مدير النظام. الحالة والمنطق في StaffSystem؛ هذا المكوّن يرسم فقط ويستلم ما يحتاجه
// عبر ctx صريح. شرط الظهور يبقى عند موضع الاستدعاء.
export const DeletionRequestBanner = ({ ctx }) => {
    const { authorizeWipeApproval, currentUserRole, executeCompleteDatabaseWipe, pendingDeletionRequest, rejectDeletionRequest } = ctx;
    return (
        <div className="bg-red-700 text-white p-4 shadow-lg border-b-2 border-red-900 sticky top-0 z-50">
            <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-3">
                <div className="flex items-center gap-3 text-right">
                    <span className="text-3xl">🔔</span>
                    <div>
                        <div className="font-extrabold text-sm md:text-base flex items-center gap-2">
                            <span>طلب حذف قاعدة البيانات مقدم من:</span>
                            <span className="bg-white/20 px-2 py-0.5 rounded-lg font-mono font-black">{pendingDeletionRequest.requestedBy}</span>
                            <span className="text-xs opacity-80">({pendingDeletionRequest.timestamp})</span>
                        </div>
                        <div className="text-xs text-amber-100 mt-1 font-semibold">
                            سبب الطلب: "{pendingDeletionRequest.reason}"
                        </div>
                    </div>
                </div>
                <div className="flex items-center gap-2">
                    {currentUserRole === 'admin' ? (
                        <>
                            <Button
                                variant="danger"
                                size="sm"
                                onClick={() => {
                                    if (authorizeWipeApproval()) {
                                        executeCompleteDatabaseWipe();
                                    }
                                }}
                            >
                                <span>✅</span> موافقة وتنفيذ الحذف
                            </Button>
                            <Button variant="secondary" size="sm" onClick={rejectDeletionRequest}>
                                <span>❌</span> رفض الطلب
                            </Button>
                        </>
                    ) : (
                        <div className="bg-black/30 px-3 py-1.5 rounded-xl text-xs font-bold text-amber-200 flex items-center gap-1.5">
                            <span className="animate-spin text-sm">⏳</span> الطلب بانتظار موافقة مدير النظام الرئيسي
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};
