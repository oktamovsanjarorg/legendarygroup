import { LOGO_MONOGRAM_PATH, LOGO_TAGLINE_PATH, LOGO_VIEWBOX } from '../brand-logo.js';

/** Ochilish ekranidagi kabi: «LA» chiziladi va to'ladi, keyin shior ochiladi. */
export default function DeskLogo() {
  return (
    <svg
      viewBox={LOGO_VIEWBOX}
      fillRule="evenodd"
      fill="currentColor"
      className="text-text"
      aria-hidden
    >
      <path
        className="lg-logo-mark"
        d={LOGO_MONOGRAM_PATH}
        pathLength={1}
        stroke="currentColor"
        strokeWidth={0}
      />
      <path className="lg-logo-tag" d={LOGO_TAGLINE_PATH} />
    </svg>
  );
}
