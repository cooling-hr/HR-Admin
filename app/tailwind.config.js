// مطابق لإعداد CDN الافتراضي الذي عمل به النظام حتى المرحلة 4، ولا تخصيص فيه غير سلّم brand (v11.0).
// الأصناف تُمسح من النص حرفياً: اكتب اسم الصنف كاملاً، لا `bg-${x}-100`.
/** @type {import('tailwindcss').Config} */
export default {
  content: ['./src/**/*.{js,jsx}', './hr-*.html'],
  // نمط dark: للكود الجديد (2026-12-19): لون الليل يُكتب بجانب صنفه، فلا يُنسى كما تُنسى القائمة اليدوية
  // في القالب. وداخل @media screen كالقائمة نفسها، فالطباعة تبقى بيضاء دائماً. والمفتاح نفسه:
  // data-theme="dark" على <html>. لا يغيّر شيئاً قائماً (لا صنف dark: في الكود قبله).
  // سلّم brand من متغيرات القالبين، فينقلب ليلاً وحده
  theme: {
    extend: {
      colors: {
        brand: {
          50: 'rgb(var(--brand-50) / <alpha-value>)',
          100: 'rgb(var(--brand-100) / <alpha-value>)',
          200: 'rgb(var(--brand-200) / <alpha-value>)',
          300: 'rgb(var(--brand-300) / <alpha-value>)',
          400: 'rgb(var(--brand-400) / <alpha-value>)',
          500: 'rgb(var(--brand-500) / <alpha-value>)',
          600: 'rgb(var(--brand-600) / <alpha-value>)',
          700: 'rgb(var(--brand-700) / <alpha-value>)',
          800: 'rgb(var(--brand-800) / <alpha-value>)',
          900: 'rgb(var(--brand-900) / <alpha-value>)',
          950: 'rgb(var(--brand-950) / <alpha-value>)',
        },
      },
    },
  },
  darkMode: ['variant', '@media screen { &:where([data-theme="dark"], [data-theme="dark"] *) }'],
};
