import React from 'react';

// دائرة أجزاؤها { color, matched, total }: الملوّن هو المطابق، والباهت بقية الجزء في مكانه
export const Ring = ({ parts, children }) => {
    const sum = parts.reduce((a, p) => a + p.total, 0) || 1;
    const gap = parts.filter(p => p.total).length > 1 ? 1.6 : 0;
    let start = 0;
    return (
        <span className="hm-rw">
            <svg className="hm-rg" viewBox="0 0 40 40" aria-hidden="true">
                <circle className="hm-tr" cx="20" cy="20" r="17" />
                {parts.map((p, i) => {
                    const value = p.total / sum * 100;
                    const width = Math.max(value - gap, 0.9);
                    const offset = start + (value - width) / 2;
                    start += value;
                    if (!p.total) return null;
                    // onPick للمؤشر وحده (الدائرة المكبَّرة)، ولوحة المفاتيح تفتح من صف الجدول
                    const arc = (cls, length) => (
                        <circle className={cls} cx="20" cy="20" r="17" pathLength="100" stroke={p.color} onClick={p.onPick}
                            strokeDasharray={`${length.toFixed(2)} 100`} strokeDashoffset={(-offset).toFixed(2)}>
                            {p.title && <title>{p.title}</title>}
                        </circle>
                    );
                    return (
                        <React.Fragment key={i}>
                            {p.matched < p.total && arc('hm-fa', width)}
                            {p.matched > 0 && arc('hm-sl', Math.max(width * p.matched / p.total, Math.min(width, 1.1)))}
                        </React.Fragment>
                    );
                })}
            </svg>
            {children}
        </span>
    );
};

// نصف الدائرة لاكتمال البيانات. percent = null حين لا أحد يُعدّ
export const Arch = ({ percent }) => (
    <span className="hm-rw">
        <svg className="hm-hg" viewBox="0 0 40 22" aria-hidden="true">
            <path className="hm-tr" d="M37 20A17 17 0 0 0 3 20" pathLength="100" />
            <path className="hm-sl" d="M37 20A17 17 0 0 0 3 20" pathLength="100" stroke="var(--c-ok)" strokeDasharray={`${percent || 0} 100`} />
        </svg>
        <b><bdi>{percent === null ? '' : `${percent}%`}</bdi></b>
    </span>
);
