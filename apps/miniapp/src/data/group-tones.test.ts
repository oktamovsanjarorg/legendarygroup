import { expect, it } from 'vitest';
import { groupTones } from './group-tones.js';

it('guruh rangi — nomi tartibida (9-A avval, 10-B keyin), takror guruh bitta', () => {
  const tones = groupTones([
    { id: 'e', name: 'Ingliz tili B1' },
    { id: 'b', name: '10-B matematika' },
    { id: 'a', name: '9-A matematika' },
    { id: 'b', name: '10-B matematika' },
  ]);
  expect([...tones]).toEqual([
    ['a', 'blue'],
    ['b', 'violet'],
    ['e', 'teal'],
  ]);
});
