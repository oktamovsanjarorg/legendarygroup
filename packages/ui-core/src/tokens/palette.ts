/**
 * Dizayn tokenlari (T-017b). Semantik nomlar — komponentlar faqat shularni ishlatadi
 * (`--lg-bg`, `--lg-text` ...), xom rang emas. Web ham, Mini App ham — shu palitra (Q-123):
 * Telegram'dan faqat yorug'/tungi rejim olinadi (Telegram Desktop tungi mavzusi — to'q ko'k, xira).
 */
export interface ColorTokens {
  bg: string;
  surface: string;
  surfaceAlt: string;
  text: string;
  textMuted: string;
  border: string;
  primary: string;
  primaryText: string;
  link: string;
  success: string;
  warning: string;
  danger: string;
  /** Holat belgilari foni (keldi/kelmadi/kech/sababli). */
  successBg: string;
  warningBg: string;
  dangerBg: string;
  /** Maydon cheti (`border` — faqat qator chizig'i, bezak). */
  borderStrong: string;
  /** Tanlangan/havola foni. */
  linkBg: string;
  /** «Tun» bloki (Hero), yon panel: fon, ko'tarilgan qatlam, matn, ikkinchi matn, xavf belgisi. */
  night: string;
  nightAlt: string;
  nightText: string;
  nightMuted: string;
  nightDanger: string;
  /** «Nur» — faqat shakl va tugma foni (ustidagi yozuv `night`); matn rangi EMAS. */
  light: string;
  /** Oq fonda nur belgisining cheti. */
  lightEdge: string;
}

export type ColorScheme = 'light' | 'dark';

export const PALETTE: Record<ColorScheme, ColorTokens> = {
  // Redesign (docs/redesign/DESIGN.md): tun `#131a2e`, nur `#f4b740`, oq sahifa.
  light: {
    bg: '#ffffff',
    surface: '#f1f2f5',
    surfaceAlt: '#e3e6ec',
    text: '#131a2e',
    textMuted: '#5a6274',
    border: '#e3e6ec',
    primary: '#131a2e',
    primaryText: '#ffffff',
    link: '#2446c4',
    success: '#1b7a4b',
    warning: '#7a4f00',
    danger: '#bf3327',
    successBg: '#e4f4ea',
    warningBg: '#fdf3d7',
    dangerBg: '#fbeae7',
    borderStrong: '#c9ced9',
    linkBg: '#e9edfb',
    night: '#131a2e',
    nightAlt: '#232c49',
    nightText: '#ffffff',
    nightMuted: '#b9c0d4',
    nightDanger: '#ff9c8f',
    light: '#f4b740',
    lightEdge: '#b97c06',
  },
  dark: {
    // Neytral grafit (to'q ko'k emas, Q-123): kartochka — fondan ochroq.
    bg: '#1f2023',
    surface: '#141517',
    surfaceAlt: '#2a2c30',
    text: '#f4f4f5',
    textMuted: '#a1a1aa',
    border: '#3a3c42',
    primary: '#60a5fa',
    primaryText: '#0b1220',
    link: '#7cb4fb',
    success: '#4ade80',
    warning: '#fbbf24',
    danger: '#f87171',
    successBg: '#14361f',
    warningBg: '#3d2e0a',
    dangerBg: '#3f1515',
    borderStrong: '#52555c',
    linkBg: '#1c2a44',
    night: '#131a2e',
    nightAlt: '#232c49',
    nightText: '#ffffff',
    nightMuted: '#b9c0d4',
    nightDanger: '#ff9c8f',
    light: '#f4b740',
    lightEdge: '#f4b740',
  },
};

/** Zaxira shriftlar: Onest/Source Serif yuklanguncha (`font-display: swap`) va web uchun. */
const SYSTEM_SANS = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif";

/**
 * Mini App: matn — Onest, sarlavha va yirik sonlar — Source Serif 4 (600); ikkalasi repoda
 * (`@lg/ui-core/fonts.css`, OFL). Asosiy matn ≥ 16 px (11-ux §3). Web — Inter, ≥ 14 px.
 */
export const TYPOGRAPHY = {
  fontMiniApp: `'Onest', ${SYSTEM_SANS}`,
  fontSerif: "'Source Serif 4', Georgia, serif",
  fontWeb: `Inter, ${SYSTEM_SANS}`,
  /** Redesign o'lchamlari (DESIGN.md «Shrift»): serif 600. */
  display: { number: '42px', hero: '30px', page: '28px', section: '19px' },
  size: { xs: '12px', sm: '14px', md: '16px', lg: '18px', xl: '22px', '2xl': '28px' },
  weight: { regular: 400, medium: 500, semibold: 600, bold: 700 },
  lineHeight: { tight: 1.25, normal: 1.5 },
  /**
   * Tugma yozuvi — WCAG "katta matn" (qalin ≥ 18.67 px): kontrast chegarasi 3:1. Shu tufayli
   * Telegram'ning standart tugma rangi (`#2481cc` + oq, 4.2:1) native ko'rinishda qoladi.
   */
  button: { size: '19px', weight: 700 },
  /** Raqam ustunlari (summa, ball) — 11-ux §3. */
  numeric: 'tabular-nums',
} as const;
