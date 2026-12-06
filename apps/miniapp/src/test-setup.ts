import { configure } from '@testing-library/react';

/**
 * Butun ilova oqim testlari (`App` + soxta API) turbo parallel yuklamasida sekinlashadi:
 * standart 1 s `findBy`/`waitFor` kutishi yetmay, testlar tasodifan yiqilardi.
 */
configure({ asyncUtilTimeout: 5000 });
