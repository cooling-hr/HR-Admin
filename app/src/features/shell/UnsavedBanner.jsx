import React from 'react';

// تعذّرت الكتابة في تخزين المتصفح، فالتعديل في ذاكرة الصفحة وحدها ويضيع بإغلاقها. كان التحذير في وحدة التحكم فقط،
// والرسائل تقول «تم الحفظ». الشكل والموضع كشريط انقطاع الإنترنت في السحابية، وشرط الظهور عند موضع الاستدعاء.
export const UnsavedBanner = ({ ctx }) => {
    const { exportBackupJSON, note } = ctx;
    // المتصفح نفسه يسأل قبل إغلاق الصفحة أو تحديثها ما دام الشريط ظاهراً
    React.useEffect(() => {
        const ask = (e) => { e.preventDefault(); e.returnValue = ''; };
        window.addEventListener('beforeunload', ask);
        return () => window.removeEventListener('beforeunload', ask);
    }, []);
    return (
        <div role="alert" className="no-print fixed bottom-[var(--tabbar-h)] start-[var(--rail-w)] end-0 z-40 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 px-4 py-3 bg-red-600 text-white shadow-2xl text-sm font-bold text-center">
            <span className="leading-relaxed"><span aria-hidden="true">⚠️ </span>{note}</span>
            <button
                type="button"
                onClick={exportBackupJSON}
                className="px-5 py-3 min-h-[44px] rounded-full bg-red-900 hover:bg-red-950 text-white border border-white/70 font-black cursor-pointer whitespace-nowrap focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
                <span aria-hidden="true">💾 </span>تصدير نسخة احتياطية الآن
            </button>
        </div>
    );
};
