// إرسال نص بواتساب: على الهاتف قائمة المشاركة (وفيها واتساب)، وعلى الحاسبة واتساب ويب.
// إغلاق المستخدم قائمةَ المشاركة تراجع منه لا فشل، فلا يُفتح واتساب بعده
export const shareText = (title, text) => {
    const open = () => window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`, '_blank');
    if (navigator.share && /mobile|android|iphone/i.test(navigator.userAgent)) {
        navigator.share({ title, text }).catch(err => { if (!err || err.name !== 'AbortError') open(); });
    } else {
        open();
    }
};
