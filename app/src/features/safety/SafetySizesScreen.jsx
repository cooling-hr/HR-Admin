import React from 'react';
import { Icon, SAFETY_BOOT_IMG, SAFETY_VEST_IMG } from '../../ui/Icon';
import { PageHeader } from '../../ui/PageHeader';

// إحصاء مقاسات البدلات والأحذية. roster كل المشمولين بالتجهيز بلا بحث ولا تصفية: تصفية متروكة
// في «قائمة التجهيز» كانت ستنقص الأعداد بصمت.
export const SafetySizesScreen = ({ ctx }) => {
    const { roster } = ctx;
    const total = roster.length;
    const withUniform = roster.filter(s => s.uniformSize && s.uniformSize !== '—' && s.uniformSize !== '').length;
    const withShoe = roster.filter(s => s.shoeSafetySize && s.shoeSafetySize !== '—' && s.shoeSafetySize !== '').length;

    // حساب وتجميع مقاسات البدلات ديناميكياً
    const uniformCounts = {};
    let totalValidUniforms = 0;
    roster.forEach(s => {
        const size = s.uniformSize ? String(s.uniformSize).trim() : '';
        if (size && size !== '—' && size !== '') {
            uniformCounts[size] = (uniformCounts[size] || 0) + 1;
            totalValidUniforms++;
        }
    });

    // ترتيب مقاسات البدلات منطقياً
    const uniformWeight = {
        'xs': 1, 's': 2, 'm': 3, 'l': 4, 'xl': 5, 'xxl': 6, '2xl': 6, 'xxxl': 7, '3xl': 7, 'xxxxl': 8, '4xl': 8, 'xxxxxl': 9, '5xl': 9, '6xl': 10
    };
    const getUniformWeight = (size) => {
        const s = String(size).trim().toLowerCase();
        if (uniformWeight[s] !== undefined) return uniformWeight[s];
        const num = parseFloat(s);
        if (!isNaN(num)) return 100 + num;
        return 1000;
    };
    const sortedUniformSizes = Object.keys(uniformCounts).sort((a, b) => {
        const weightA = getUniformWeight(a);
        const weightB = getUniformWeight(b);
        if (weightA !== weightB) return weightA - weightB;
        return String(a).localeCompare(String(b), undefined, { numeric: true, sensitivity: 'base' });
    });

    // حساب وتجميع مقاسات الأحذية ديناميكياً
    const shoeCounts = {};
    let totalValidShoes = 0;
    roster.forEach(s => {
        const size = s.shoeSafetySize ? String(s.shoeSafetySize).trim() : '';
        if (size && size !== '—' && size !== '') {
            shoeCounts[size] = (shoeCounts[size] || 0) + 1;
            totalValidShoes++;
        }
    });

    // ترتيب مقاسات الأحذية عددياً
    const sortedShoeSizes = Object.keys(shoeCounts).sort((a, b) => {
        const numA = parseFloat(a);
        const numB = parseFloat(b);
        const isNumA = !isNaN(numA);
        const isNumB = !isNaN(numB);
        if (isNumA && isNumB) return numA - numB;
        if (isNumA) return -1;
        if (isNumB) return 1;
        return String(a).localeCompare(String(b));
    });

    return (
        <div className="bg-[var(--surface)] border border-[color:var(--border)] rounded-xl shadow-sm overflow-hidden">
            <div className="px-6 pt-6">
                <PageHeader accent="orange" icon="shield-check" title="إحصاء المقاسات" />
            </div>
            <div className="p-5 border-t border-[color:var(--border)] bg-[var(--surface-muted)] no-print">
                {/* عنوان الإحصاء ورأس لوحة التحكم */}
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
                    <div className="flex items-center gap-2">
                        <Icon name="chart-column" className="w-5 h-5 text-[color:var(--action)]" />
                        <div>
                            <h3 className="text-lg font-extrabold text-[color:var(--ink)]">إحصاء وتوزيع تجهيزات السلامة</h3>
                            <p className="text-xs text-[color:var(--ink-2)] font-sans">إحصاء ديناميكي مباشر حسب بيانات الموظفين المدخلة ({total} موظف)</p>
                        </div>
                    </div>
                </div>

                {/* البطاقات التعريفية الرئيسية */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                    {/* بطاقة ملخص البدلات */}
                    <div className="bg-[var(--surface)] rounded-xl border border-[color:var(--border)] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="flex items-start gap-3.5">
                            <div className="p-3 bg-[var(--surface-muted)] rounded-lg"><img src={SAFETY_VEST_IMG} className="w-7 h-7" alt="" /></div>
                            <div>
                                <h4 className="font-extrabold text-[color:var(--ink)] text-base mb-0.5">تجهيزات البدلات</h4>
                                <p className="text-xs text-[color:var(--ink-2)] font-medium font-sans">تغطية قياسات البدلة للمنتسبين</p>
                                <div className="mt-2.5 flex items-center gap-2">
                                    <span className="text-[11px] font-black px-2 py-0.5 bg-[var(--surface-muted)] text-[color:var(--ink-2)] rounded-full">
                                        تغطية {total > 0 ? Math.round((withUniform / total) * 100) : 0}%
                                    </span>
                                    <span className="text-[11px] font-bold text-[color:var(--ink-2)]">
                                        ({withUniform} من {total})
                                    </span>
                                </div>
                            </div>
                        </div>
                        <div className="flex gap-2.5 self-end sm:self-center">
                            <div className="text-center px-3.5 py-2 bg-[var(--surface-muted)] text-[color:var(--ink)] rounded-xl border border-[color:var(--border)] min-w-[85px]">
                                <div className="text-xl font-black">{withUniform}</div>
                                <div className="text-[10px] text-[color:var(--ink-2)] font-bold mt-0.5">مسجل</div>
                            </div>
                            <div className={`text-center px-3.5 py-2 rounded-xl min-w-[85px] border ${
                                total - withUniform > 0
                                    ? 'bg-[var(--danger-tint)] text-[color:var(--danger)] border-[color:var(--danger-border)]'
                                    : 'bg-[var(--ok-tint)] text-[color:var(--ok)] border-[color:var(--border)]'
                            }`}>
                                <div className="text-xl font-black">{total - withUniform}</div>
                                <div className="text-[10px] font-bold mt-0.5">{total - withUniform > 0 ? 'غير مسجل' : 'مكتمل'}</div>
                            </div>
                        </div>
                    </div>

                    {/* بطاقة ملخص الأحذية */}
                    <div className="bg-[var(--surface)] rounded-xl border border-[color:var(--border)] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div className="flex items-start gap-3.5">
                            <div className="p-3 bg-[var(--surface-muted)] rounded-lg"><img src={SAFETY_BOOT_IMG} className="w-7 h-7" alt="" /></div>
                            <div>
                                <h4 className="font-extrabold text-[color:var(--ink)] text-base mb-0.5">أحذية السلامة</h4>
                                <p className="text-xs text-[color:var(--ink-2)] font-medium font-sans">تغطية قياسات الأحذية للمنتسبين</p>
                                <div className="mt-2.5 flex items-center gap-2">
                                    <span className="text-[11px] font-black px-2 py-0.5 bg-[var(--surface-muted)] text-[color:var(--ink-2)] rounded-full">
                                        تغطية {total > 0 ? Math.round((withShoe / total) * 100) : 0}%
                                    </span>
                                    <span className="text-[11px] font-bold text-[color:var(--ink-2)]">
                                        ({withShoe} من {total})
                                    </span>
                                </div>
                            </div>
                        </div>
                        <div className="flex gap-2.5 self-end sm:self-center">
                            <div className="text-center px-3.5 py-2 bg-[var(--surface-muted)] text-[color:var(--ink)] rounded-xl border border-[color:var(--border)] min-w-[85px]">
                                <div className="text-xl font-black">{withShoe}</div>
                                <div className="text-[10px] text-[color:var(--ink-2)] font-bold mt-0.5">مسجل</div>
                            </div>
                            <div className={`text-center px-3.5 py-2 rounded-xl min-w-[85px] border ${
                                total - withShoe > 0
                                    ? 'bg-[var(--danger-tint)] text-[color:var(--danger)] border-[color:var(--danger-border)]'
                                    : 'bg-[var(--ok-tint)] text-[color:var(--ok)] border-[color:var(--border)]'
                            }`}>
                                <div className="text-xl font-black">{total - withShoe}</div>
                                <div className="text-[10px] font-bold mt-0.5">{total - withShoe > 0 ? 'غير مسجل' : 'مكتمل'}</div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* القسم الإحصائي التفصيلي */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-4 p-5 bg-[var(--surface-muted)] border border-[color:var(--border)] rounded-xl animate-fadeIn">
                    {/* إحصاء مقاسات البدلات */}
                    <div className="bg-[var(--surface)] p-5 rounded-xl border border-[color:var(--border)] flex flex-col">
                        <div className="flex flex-wrap items-center justify-between gap-2 pb-3.5 mb-4 border-b border-[color:var(--border)]">
                            <h4 className="font-extrabold text-[color:var(--ink)] flex items-center gap-2">
                                <img src={SAFETY_VEST_IMG} className="w-5 h-5 flex-shrink-0" alt="" />
                                <span>تفاصيل مقاسات البدلات المجهزة</span>
                            </h4>
                            <span className="text-xs bg-[var(--surface-muted)] text-[color:var(--ink-2)] px-2.5 py-1 rounded-full font-bold">
                                {totalValidUniforms} مقاس مسجل
                            </span>
                        </div>

                        {sortedUniformSizes.length === 0 ? (
                            <div className="text-center py-8 text-[color:var(--ink-2)] font-medium">
                                لا توجد بيانات مقاسات بدلات مدخلة حالياً
                            </div>
                        ) : (
                            <div className="space-y-4 max-h-[300px] overflow-y-auto pr-1">
                                {sortedUniformSizes.map(size => {
                                    const count = uniformCounts[size];
                                    const pct = totalValidUniforms > 0 ? Math.round((count / totalValidUniforms) * 100) : 0;
                                    return (
                                        <div key={size} className="group">
                                            <div className="flex justify-between items-center mb-1.5">
                                                <div className="flex items-center gap-2">
                                                    <span className="w-12 text-center font-black text-[color:var(--ink)] bg-[var(--surface-muted)] rounded px-1.5 py-0.5 text-xs border border-[color:var(--border)]">
                                                        {size}
                                                    </span>
                                                    <span className="text-xs text-[color:var(--ink-2)] font-bold">
                                                        ({count} {count > 10 ? 'منتسبين' : 'منتسب'})
                                                    </span>
                                                </div>
                                                <span className="text-xs font-black text-[color:var(--ink)]">{pct}%</span>
                                            </div>
                                            <div className="w-full bg-[var(--surface-muted)] rounded-full h-2 overflow-hidden">
                                                <div 
                                                    className="bg-blue-500 rounded-full h-2 transition-all duration-500" 
                                                    style={{ width: `${pct}%` }}
                                                />
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>

                    {/* إحصاء مقاسات الأحذية */}
                    <div className="bg-[var(--surface)] p-5 rounded-xl border border-[color:var(--border)] flex flex-col">
                        <div className="flex flex-wrap items-center justify-between gap-2 pb-3.5 mb-4 border-b border-[color:var(--border)]">
                            <h4 className="font-extrabold text-[color:var(--ink)] flex items-center gap-2">
                                <img src={SAFETY_BOOT_IMG} className="w-5 h-5 flex-shrink-0" alt="" />
                                <span>تفاصيل مقاسات أحذية السلامة</span>
                            </h4>
                            <span className="text-xs bg-[var(--surface-muted)] text-[color:var(--ink-2)] px-2.5 py-1 rounded-full font-bold">
                                {totalValidShoes} مقاس مسجل
                            </span>
                        </div>

                        {sortedShoeSizes.length === 0 ? (
                            <div className="text-center py-8 text-[color:var(--ink-2)] font-medium">
                                لا توجد بيانات مقاسات أحذية مدخلة حالياً
                            </div>
                        ) : (
                            <div className="space-y-4 max-h-[300px] overflow-y-auto pr-1">
                                {sortedShoeSizes.map(size => {
                                    const count = shoeCounts[size];
                                    const pct = totalValidShoes > 0 ? Math.round((count / totalValidShoes) * 100) : 0;
                                    return (
                                        <div key={size} className="group">
                                            <div className="flex justify-between items-center mb-1.5">
                                                <div className="flex items-center gap-2">
                                                    <span className="w-12 text-center font-black text-[color:var(--ink)] bg-[var(--surface-muted)] rounded px-1.5 py-0.5 text-xs border border-[color:var(--border)]">
                                                        {size}
                                                    </span>
                                                    <span className="text-xs text-[color:var(--ink-2)] font-bold">
                                                        ({count} {count > 10 ? 'منتسبين' : 'منتسب'})
                                                    </span>
                                                </div>
                                                <span className="text-xs font-black text-[color:var(--ink)]">{pct}%</span>
                                            </div>
                                            <div className="w-full bg-[var(--surface-muted)] rounded-full h-2 overflow-hidden">
                                                <div 
                                                    className="bg-emerald-500 rounded-full h-2 transition-all duration-500" 
                                                    style={{ width: `${pct}%` }}
                                                />
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};
