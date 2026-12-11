import type { Meta, StoryObj } from '@storybook/react-vite';
import html from '../../../index.html?raw';

/** C-01 (T-242): ochilish ekrani — `index.html`dagi haqiqiy logotip va uslub. */
const part = (re: RegExp) => re.exec(html)?.[0] ?? '';
const markup =
  part(/<style id="splash-css">[\s\S]*?<\/style>/) + part(/<div id="splash"[\s\S]*?<\/div>/);

const meta: Meta = { title: 'Mini App/Umumiy/C-01 Ochilish', parameters: { layout: 'fullscreen' } };
export default meta;

export const Logo: StoryObj = {
  render: () => <div className="h-screen" dangerouslySetInnerHTML={{ __html: markup }} />,
};
