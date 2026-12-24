import React from 'react';
import { Button } from './Button';

// نتيجة بحث فارغة بالشكل نفسه في كل شاشة فيها بحث: ما الذي بُحث عنه وأين، وزر يمسحه.
// data-search-hit: صندوق البحث يُنزل الصفحة إليها كما يُنزلها إلى أول نتيجة، فلا تبقى تحت حافة الشاشة.
// children لما يزيد على ذلك (مثل المستبعَدين من قائمة الماء).
export const EmptySearch = ({ query, screen, onClear, children }) => (
    <div role="status" data-search-hit="" className="p-6 flex flex-col items-center gap-3 text-center no-print">
        <p className="text-sm font-black text-[color:var(--ink)]">🔍 لا يوجد من يطابق «{String(query).trim()}» في {screen}</p>
        <Button variant="secondary" size="sm" onClick={onClear}>✕ مسح البحث</Button>
        {children}
    </div>
);
