import React from 'react';
import { unitIcon } from '../../domain/org';

// عمود الوحدات: «في الدوام من المجموع» لكل وحدة. على ما دون 1200px صف أفقي (styles/daily.css)
export const UnitNav = ({ ctx }) => {
    const { org, board, unitName, noUnit, onPick } = ctx;
    const byUnit = new Map(board.rows.map(r => [r.unit, r]));
    const items = [
        { key: '', icon: '👥', label: 'كل الوحدات', row: board.total, current: !unitName && !noUnit },
        ...org.units.map(u => ({ key: u.name, icon: unitIcon(u), label: u.shortName, row: byUnit.get(u.name), current: unitName === u.name })),
    ];
    return (
        <nav className="dy-units" aria-label="الوحدات">
            {items.map(item => (
                <button key={item.key} type="button" aria-current={item.current ? 'true' : undefined} onClick={() => onPick(item.key)}>
                    <span aria-hidden="true">{item.icon}</span>
                    {item.label}
                    <bdi className="dy-num" title="في الدوام من المجموع">{item.row.counts.onDuty}/{item.row.total}</bdi>
                </button>
            ))}
        </nav>
    );
};
