import { miniappMessages as t } from '@lg/i18n';

const g = t.deskPages.group;

/** Jadval ustidagi belgilar izohi; tor joyda oldingi kunlar yashirinishi ham aytiladi. */
export const MarkLegend = () => (
  <p className="ml-auto text-right text-sm text-text-muted">
    {g.legend}
    <span className="block min-[1700px]:hidden">{g.earlier}</span>
  </p>
);
