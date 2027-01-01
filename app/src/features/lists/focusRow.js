// بعد إجراء أزال الزر أو الصف أو الشريط الذي كان فيه التركيز: إلى الصف نفسه إن بقي، ثم من يليه، ثم من قبله.
// إن كان التركيز في مكان آخر (عاد إلى البحث بالفأرة) فلا يُنقل
// طلب جديد يلغي السابق المعلّق، وإلا أخذ الصف القديم التركيز بعد إغلاق الجديد
let pending = 0;
export const focusRowAfter = (ids, shownIds) => {
    const list = [].concat(ids);
    const at = Math.max(0, shownIds.indexOf(list[0]));
    const order = [...list.slice(0, 1), ...shownIds.slice(at), ...shownIds.slice(0, at).reverse()];
    clearTimeout(pending);
    pending = setTimeout(() => {
        if (document.activeElement && document.activeElement !== document.body) return;
        for (const id of order) {
            const name = document.getElementById('listRow-' + id)?.querySelector('.dy-nm');
            if (name) { name.focus(); return; }
        }
    }, 80);
};
