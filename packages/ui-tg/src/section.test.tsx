import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { ListItem } from './section.js';

it('tor ekranda izohdagi uzun soʻz kesilmaydi, keyingi qatorga oʻtadi (T-631)', () => {
  render(
    <ul>
      <ListItem title="Noyabr" subtitle="Hisoblanyapti" after="1 720 000 soʻm" chevron />
    </ul>,
  );
  expect(screen.getByText('Hisoblanyapti').className).toContain('break-words');
});
