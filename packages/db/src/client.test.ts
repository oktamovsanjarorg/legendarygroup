import { describe, expect, it } from 'vitest';
import { closeDb, createDb } from './client.js';

describe('createDb pool sozlamasi', () => {
  it('boʻsh turgan ulanish yopilmaydi: jimlikdan keyingi parallel soʻrovlar qayta ulanmaydi', async () => {
    // postgres() dangasa: soʻrov boʻlmaguncha serverga ulanmaydi.
    const db = createDb('postgres://u:p@127.0.0.1:1/x', { max: 2 });
    expect(db.$client.options.idle_timeout).toBe(0);
    // max_lifetime kutubxona standartida qoladi (funksiya — tasodifiy 30–60 daqiqa).
    expect(db.$client.options.max_lifetime).toBeTruthy();
    await closeDb(db);
  });
});
