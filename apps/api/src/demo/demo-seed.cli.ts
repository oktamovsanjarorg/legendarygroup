import { DB_TOKEN } from '../common/db/db.tokens.js';
import { assertDemoAllowed, seedDemo } from './demo-seed.js';

export const DEMO_SEED_HELP = `  node dist/cli.js demo:seed       (faqat staging/development: 3 guruh, 40 oʻquvchi, dars, toʻlov)`;

/** `demo:seed` (R-02c): toʻliq ilova konteksti — pul yozuvlari haqiqiy servislar orqali. */
export async function demoSeedCli(): Promise<void> {
  assertDemoAllowed(process.env['NODE_ENV']);
  // Dinamik: boshqa CLI buyruqlari (db:migrate) butun ilovani yuklamasin.
  const { createApp } = await import('../app.factory.js');
  const { app } = await createApp();
  try {
    await app.init();
    const r = await seedDemo(app, app.get(DB_TOKEN));
    console.info(
      `${r.created ? 'Namunaviy maʼlumot yaratildi' : 'Namunaviy maʼlumot bor edi (tuzilma oʻzgarmadi)'}: ` +
        `${r.students} oʻquvchi, ${r.payments} toʻlov.`,
    );
  } finally {
    await app.close();
  }
}
