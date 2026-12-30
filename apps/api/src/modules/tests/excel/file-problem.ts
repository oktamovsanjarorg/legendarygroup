import { BadRequestException } from '@nestjs/common';
import { ScoreFileProblem } from '../score-file/index.js';

/** Fayl muammosi — `TEST_FILE_…` kodi bilan 400: matni `packages/i18n` da. */
export async function fileProblem<T>(run: () => T | Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (e) {
    if (e instanceof ScoreFileProblem)
      throw new BadRequestException({ code: `TEST_FILE_${e.code}` });
    throw e;
  }
}
