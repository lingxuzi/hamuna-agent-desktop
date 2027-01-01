import { describe, expect, it } from 'vitest';

import { ensureLocaleResources, i18n } from './index';
import commonZh from './locales/zh-CN/common.json';

describe('lazy locale resources', () => {
  it('ships zh-CN eagerly and loads en-US on demand', async () => {
    // zh-CN is the eager default; no import needed for it.
    expect(commonZh.actions.cancel).toBe('取消');

    await ensureLocaleResources('en-US');
    await i18n.changeLanguage('en-US');
    expect(i18n.t('common:actions.cancel')).toBe('Cancel');

    // Idempotent: a second call must not throw or clear existing resources.
    await ensureLocaleResources('en-US');
    expect(i18n.t('common:actions.cancel')).toBe('Cancel');
  });
});
