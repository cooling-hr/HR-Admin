import React from 'react';

// عمود الوحدات، وكل شاشة تعطيه عدده ومعناه. على ما دون 1200px صف أفقي (styles/daily.css)
export const UnitNav = ({ items, onPick }) => (
    <nav className="dy-units" aria-label="الوحدات">
        {items.map(item => (
            <button key={item.key} type="button" aria-current={item.current ? 'true' : undefined} onClick={() => onPick(item.key)}>
                <span aria-hidden="true">{item.icon}</span>
                {item.label}
                {item.count !== '' && <bdi className="dy-num" title={item.title}>{item.count}</bdi>}
            </button>
        ))}
    </nav>
);
