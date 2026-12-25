import React from 'react';
import { NO_UNIT_ROW, boardColumns } from '../../domain/dailyBoard';
import { unitIcon } from '../../domain/org';

const columnClass = (key) => (key === 'onDuty' ? 'sm' : key === 'off' ? 'sm out' : undefined);

// «كل الوحدات»: كشف كالورقي، صف لكل وحدة وعمود لكل موقف. كل عدد يفتح أصحابه، واسم الوحدة يفتحها.
export const UnitSheet = ({ ctx }) => {
    const { org, board, onUnit, onCount } = ctx;
    const columns = boardColumns(org).filter(c => c.always || board.total.counts[c.key] > 0);
    const units = new Map(org.units.map(u => [u.name, u]));

    // مع كثرة المواقف يضيق عمود الاسم، فتظهر الأعمدة كلها على 1280 بلا تمرير
    const nameWidth = columns.length > 14 ? 148 : 180;

    const row = (data, isTotal) => {
        const noUnit = data.unit === NO_UNIT_ROW && !isTotal;
        const where = isTotal ? 'كل الوحدات' : data.unit;
        return (
            <tr key={data.unit}>
                <th scope="row">
                    {isTotal ? data.unit : (
                        <button type="button" onClick={() => onUnit(data.unit, noUnit)}>
                            {noUnit ? data.unit : <><span aria-hidden="true">{unitIcon(units.get(data.unit))} </span>{units.get(data.unit).shortName}</>}
                        </button>
                    )}
                </th>
                {columns.map(c => {
                    const n = data.counts[c.key];
                    const label = c.note ? `${c.label} ${c.note}` : c.label;
                    const tone = c.tone && c.tone !== 'slate' ? `dy-tone dy-t-${c.tone}` : undefined;
                    return (
                        <td key={c.key} className={`${columnClass(c.key) || ''}${n ? '' : ' z'}`}>
                            {n ? (
                                <button type="button" className={tone} aria-label={c.key === 'onDuty' ? `${label}: ${n} من ${data.total}، ${where}` : `${label}: ${n}، ${where}`}
                                    onClick={() => onCount(isTotal ? null : data.unit, c.key, noUnit)}>
                                    {n}
                                    {c.key === 'onDuty' ? <em> من {data.total}</em> : <small> {label}</small>}
                                </button>
                            ) : c.key === 'onDuty' ? <>0<em> من {data.total}</em></> : '0'}
                        </td>
                    );
                })}
            </tr>
        );
    };

    return (
        <>
            <div className="dy-scroll">
                <table className="dy-mq" style={{ '--mq-name': `${nameWidth}px`, '--mq-n': columns.length - 2 }}>
                    <thead>
                        <tr>
                            <th scope="col">الوحدة</th>
                            {columns.map(c => (
                                <th key={c.key} scope="col" className={columnClass(c.key)}>
                                    {c.icon && <span aria-hidden="true">{c.icon}</span>}
                                    {c.label}
                                    {c.note && <i>{c.note}</i>}
                                </th>
                            ))}
                        </tr>
                    </thead>
                    <tbody>{board.rows.map(r => row(r, false))}</tbody>
                    <tfoot>{row(board.total, true)}</tfoot>
                </table>
            </div>
            <p className="dy-ft">غير الحاضرين يشمل من هم في استراحة أو عطلة.</p>
        </>
    );
};
