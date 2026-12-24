import React from 'react';
import { Button } from '../../ui/Button';
import { MonthPicker } from '../../ui/MonthPicker';
import { daysInMonth, getArabicDayName } from '../../core/dates';

// جدول الوجبات لشهر يُختار من رأس النافذة. الحالة والمنطق في StaffSystem؛ هذا المكوّن يرسم فقط ويستلم ما يحتاجه
// عبر ctx صريح. شرط الظهور يبقى عند موضع الاستدعاء.
export const SquadScheduleModal = ({ ctx }) => {
    const { BOC_LOGO_DATA_URI, org, getSquadsOnDuty, setShowSquadSchedule, setSquadMonth, squadMonth, squadRosters } = ctx;
    const dates = Array.from({ length: daysInMonth(squadMonth) }, (_, i) => `${squadMonth}-${String(i + 1).padStart(2, '0')}`);
    return (
        <div className="preview-overlay">
            <div className="preview-container" style={{maxWidth: '850px', width: '100%'}}>
                {/* الإخفاء على غلاف: قاعدة الطباعة لـpreview-header تفرض display:block فتغلب no-print عليه نفسه */}
                <div className="no-print">
                <div className="preview-header">
                    <div>
                        <h2 className="text-base md:text-lg font-black">🔄 توزيع وجبات المناوبين</h2>
                        <p className="text-xs mt-1 text-[color:var(--ink-2)]">وفق دورة الوجبات المعتمدة — لا يتضمن الإجازات أو التبديلات الفردية. وأسماء الأفراد كما هي في أول يوم من الشهر.</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-bold">📅 الشهر:</span>
                        <MonthPicker value={squadMonth} onChange={setSquadMonth} ariaLabel="شهر جدول توزيع الوجبات"
                            className="bg-[var(--surface)] text-[color:var(--ink)] border border-[color:var(--border-strong)] rounded-lg px-3 py-1.5 text-xs font-bold outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--action)]" />
                        <Button variant="primary" onClick={() => window.print()}>🖨️ طباعة</Button>
                        <Button variant="ghost" onClick={() => setShowSquadSchedule(false)}>✕ إغلاق</Button>
                    </div>
                </div>
                </div>

                <div className="preview-body paper-sheet p-8 bg-white text-black font-sans" style={{maxHeight: '75vh', overflowY: 'auto'}} dir="rtl">
                    <div className="flex justify-between items-start text-[11px] mb-2">
                        <img src={BOC_LOGO_DATA_URI} alt="B.O.C" className="w-16 h-16 rounded-full object-cover border border-black" />
                        <div className="text-center">
                            <div className="font-bold">جمهورية العراق</div>
                            <div className="font-bold">{org.ministry}</div>
                            <div className="font-bold">{org.companyLegal}</div>
                            <div className="font-bold text-sm">{org.section}</div>
                        </div>
                        <div className="w-16"></div>
                    </div>

                    <div className="text-center mt-4 mb-1">
                        <span className="font-black text-base underline">م/جدول توزيع وجبات المناوبين</span>
                    </div>
                    <p className="text-center font-bold text-sm mb-3">للفترة من {dates[0]} إلى {dates[dates.length - 1]}</p>

                    <table className="w-full border-collapse border border-black text-[11px] text-center">
                        <thead>
                            <tr className="bg-slate-200 font-bold">
                                <th className="border border-black p-1" rowSpan={2}>التاريخ</th>
                                <th className="border border-black p-1" rowSpan={2}>اليوم</th>
                                <th className="border border-black p-1">المناوبة الثلاثية</th>
                                <th className="border border-black p-1" colSpan={2}>المناوبة الثنائية</th>
                            </tr>
                            <tr className="bg-slate-100 font-bold">
                                <th className="border border-black p-1">مستلمة</th>
                                <th className="border border-black p-1">صباحي</th>
                                <th className="border border-black p-1">مسائي</th>
                            </tr>
                        </thead>
                        <tbody>
                            {dates.map(d => {
                                const s = getSquadsOnDuty(d);
                                return (
                                    <tr key={d} data-squad-date={d}>
                                        <td className="border border-black p-1 font-mono">{d}</td>
                                        <td className="border border-black p-1">{getArabicDayName(d)}</td>
                                        <td className="border border-black p-1 font-black">{s.triple ? 'الوجبة ' + s.triple : '—'}</td>
                                        <td className="border border-black p-1 font-black">{'الوجبة ' + s.morning}</td>
                                        <td className="border border-black p-1 font-black">{'الوجبة ' + s.evening}</td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>

                    <div className="grid grid-cols-3 gap-4 mt-10 text-center text-xs font-bold">
                        <div></div>
                        <div></div>
                        <div>
                            <div className="border-t border-black pt-1 mt-8">مسؤول {org.terms.the}</div>
                        </div>
                    </div>

                    <hr className="no-print my-6 border-dashed border-slate-300" />
                    <p className="no-print text-center text-[11px] text-gray-400 mb-2">— الصفحة الثانية عند الطباعة: كشف بأسماء أفراد كل وجبة —</p>

                    <div style={{pageBreakBefore: 'always'}}>
                        <div className="flex justify-between items-start text-[11px] mb-2">
                            <img src={BOC_LOGO_DATA_URI} alt="B.O.C" className="w-16 h-16 rounded-full object-cover border border-black" />
                            <div className="text-center">
                                <div className="font-bold">جمهورية العراق</div>
                                <div className="font-bold">{org.ministry}</div>
                                <div className="font-bold">{org.companyLegal}</div>
                                <div className="font-bold text-sm">{org.section}</div>
                            </div>
                            <div className="w-16"></div>
                        </div>

                        <div className="text-center mt-4 mb-1">
                            <span className="font-black text-base underline">م/كشف بأسماء أفراد وجبات المناوبين</span>
                        </div>
                        <p className="text-center font-bold text-sm mb-4">كما هي في {dates[0]}</p>

                        {[
                            { label: 'المناوبة الثلاثية (نهر بن عمر)', data: squadRosters.triple, key: 't' },
                            { label: 'المناوبة الثنائية (بقية الوحدات)', data: squadRosters.double, key: 'd' }
                        ].map(group => (
                            <div key={group.key} className="mb-6">
                                <div className="font-black text-sm mb-2">{group.label}</div>
                                <div className="grid grid-cols-4 gap-2">
                                    {['A', 'B', 'C', 'D'].map(q => (
                                        <div key={q} className="border border-black rounded">
                                            <div className="bg-slate-200 font-black p-1 text-center border-b border-black text-[11px]">الوجبة {q}</div>
                                            <div className="p-1.5 text-[10px] leading-relaxed" data-squad-roster={group.key + q}>
                                                {group.key === 'd' ? (
                                                    group.data[q].length ? group.data[q].map((u, ui) => (
                                                        <div key={u.unit} className={ui > 0 ? 'mt-1.5' : ''}>
                                                            <div className="font-bold text-gray-600 border-b border-gray-400 mb-0.5">{u.unit}</div>
                                                            {u.employees.map(e => <div key={e.id} data-squad-name={group.key + q}>{e.name}</div>)}
                                                        </div>
                                                    )) : <div className="text-gray-400">—</div>
                                                ) : (
                                                    group.data[q].length ? group.data[q].map(e => <div key={e.id} data-squad-name={group.key + q}>{e.name}</div>) : <div className="text-gray-400">—</div>
                                                )}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        ))}

                        <div className="grid grid-cols-3 gap-4 mt-8 text-center text-xs font-bold">
                            <div></div>
                            <div></div>
                            <div>
                                <div className="border-t border-black pt-1 mt-8">مسؤول {org.terms.the}</div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};
