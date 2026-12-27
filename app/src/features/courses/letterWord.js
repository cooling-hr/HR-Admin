// ملف Word من نص الكتاب المعروض: HTML بامتداد .doc بصيغة MHTML كي يظهر الشعار (Word لا يعرض data URI)
const esc = (v) => String(v ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])).replace(/\r?\n/g, '<br>');

// Word يقلب التاريخ المفصول بشرطة أو مائلة داخل سطر عربي («01-01-2022»)، فيُعزل من اليسار
const ltrDates = (html) => html.replace(/\d{4}-\d{2}-\d{2}|\d{1,2}\/\d{1,2}\/\d{4}/g, '<span dir="ltr">$&</span>');

// عرض الأعمدة بنسب كتاب النظام القديم
const WIDTHS = { 'ت': 570, 'الاسم': 1950, 'الرقم الوظيفي': 1253, 'العنوان الوظيفي': 1530, 'اسم الدورة': 2347, 'تاريخ الدورة': 1965, 'المكان': 1170, 'رقم الهاتف': 1200, 'البريد الإلكتروني': 1800, 'آخر تغيير': 1100 };

// أرقام وتواريخ لا تنكسر على سطرين
const NOWRAP = ['الرقم الوظيفي', 'رقم الهاتف', 'آخر تغيير'];

export const COLUMN_SHARE = (headers) => {
    const sizes = headers.map(h => WIDTHS[h] || 1000);
    const total = sizes.reduce((a, b) => a + b, 0);
    return sizes.map(w => Math.round(w / total * 100));
};

const wordHtml = ({ org, subject, intro, headers, rows, preparer }) => {
    const pct = COLUMN_SHARE(headers);
    const cell = (text, i, style) => `<td width="${pct[i]}%" style="border:solid black 1pt;padding:2pt 4pt;${style}">${ltrDates(esc(text))}</td>`;
    const line = (text, style) => `<p dir="rtl" style="margin:0;${style}">${text}</p>`;
    const side = (content, width, align) => `<td width="${width}" valign="top" style="border:none;padding:0 4pt;text-align:${align};font-size:10pt;line-height:150%">${content}</td>`;
    const center = 'text-align:center;';
    return `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40" dir="rtl">
<head><meta charset="utf-8"><style>
@page Section1 { size:21.0cm 29.7cm; margin:1.0cm 1.3cm 1.5cm 1.3cm; }
div.Section1 { page:Section1; }
body, td, p { font-family:"Times New Roman",serif; }
table { border-collapse:collapse; }
tr { page-break-inside:avoid; }
</style></head><body lang="AR-IQ" dir="rtl"><div class="Section1">
<table dir="rtl" width="100%" cellspacing="0" cellpadding="0" style="border:none"><tr>
${side('<img src="logo.jpg" width="90" height="56">', '18%', 'right')}
${side(['جمهورية العراق &nbsp; Republic of Iraq', `${esc(org.ministry)} &nbsp; <span dir="ltr">Ministry Of Oil</span>`, esc(org.companyLegal), '<span dir="ltr">Basra Oil Company (state co)</span>', esc(org.section)].map(t => line(t, '')).join(''), '52%', 'right')}
${side(['رمز التشكيل: <span dir="ltr">BOC-ED-07-01</span>', 'العدد: ........................', 'التاريخ: ........................'].map(t => line(t, '')).join(''), '30%', 'left')}
</tr></table>
${line('&nbsp;', 'border-top:solid black 1.5pt;font-size:4pt;margin-top:4pt')}
${line(`<b>إلى/ ${esc(org.department)}</b>`, 'font-size:14pt')}
${line(`<b><u>${esc(subject)}</u></b>`, center + 'font-size:14pt;margin:6pt 0')}
${line(esc(intro), 'font-size:13pt;margin-bottom:6pt')}
<table dir="rtl" width="100%" cellspacing="0" cellpadding="0" style="font-size:10pt">
<thead><tr style="mso-yfti-firstrow:yes">${headers.map((h, i) => cell(h, i, center + 'background:#D0CECE;font-weight:bold')).join('')}</tr></thead>
<tbody>${rows.map(r => `<tr>${r.map((t, i) => cell(t, i, center + 'font-size:9.5pt' + (NOWRAP.includes(headers[i]) ? ';white-space:nowrap' : ''))).join('')}</tr>`).join('')}</tbody>
</table>
${line('مع التقدير', center + 'font-size:12pt;margin-top:10pt;page-break-after:avoid')}
<table dir="rtl" width="100%" cellspacing="0" cellpadding="0" style="border:none"><tr>
<td width="60%" style="border:none"></td>
<td width="40%" style="border:none;text-align:center;padding:14pt 0 36pt">${line(`<b>مسؤول ${esc(org.terms.the)}</b>`, center + 'font-size:14pt;page-break-after:avoid')}</td>
</tr></table>
${line('<b><u>نسخة منه إلى:</u></b>', 'font-size:10pt;page-break-after:avoid')}
${line('الإضبارة الداخلية للحفظ', 'font-size:10pt' + (preparer ? ';page-break-after:avoid' : ''))}
${preparer ? line(ltrDates(esc(preparer)), 'font-size:10pt') : ''}
</div></body></html>`;
};

// base64 للنص العربي: btoa لا تقبل ما فوق البايت
const base64Of = (text) => {
    const bytes = new TextEncoder().encode(text);
    let binary = '';
    for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    return btoa(binary);
};
const wrap = (s) => s.replace(/.{76}/g, '$&\r\n');

export const buildWordDoc = ({ logo, ...letter }) => {
    const [, type = 'image/jpeg', picture = ''] = /^data:([^;]+);base64,(.*)$/.exec(logo || '') || [];
    const boundary = '----=_CoursesLetter';
    const part = (location, contentType, body) => `--${boundary}\r\nContent-Location: file:///C:/letter/${location}\r\nContent-Transfer-Encoding: base64\r\nContent-Type: ${contentType}\r\n\r\n${wrap(body)}\r\n`;
    return `MIME-Version: 1.0\r\nContent-Type: multipart/related; boundary="${boundary}"; type="text/html"\r\n\r\n`
        + part('letter.htm', 'text/html; charset="utf-8"', base64Of(wordHtml(letter)))
        + (picture ? part('logo.jpg', type, picture) : '')
        + `--${boundary}--\r\n`;
};

export const downloadWord = (name, doc) => {
    const url = URL.createObjectURL(new Blob([doc], { type: 'application/msword' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
};
