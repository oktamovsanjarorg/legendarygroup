import { LOGO_MONOGRAM_PATH, LOGO_MONOGRAM_VIEWBOX } from '../brand-logo.js';

/** Ochilish ekranidagi «LA»: chiziladi, keyin to'ladi. Shior bu o'lchamda o'qilmaydi — yonida matn. */
export default function DeskLogo() {
  return (
    <svg
      viewBox={LOGO_MONOGRAM_VIEWBOX}
      fillRule="evenodd"
      fill="currentColor"
      className="size-full text-text"
      aria-hidden
    >
      <path
        className="lg-logo-mark"
        d={LOGO_MONOGRAM_PATH}
        pathLength={1}
        stroke="currentColor"
        strokeWidth={0}
      />
    </svg>
  );
}
