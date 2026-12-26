import { beforeEach, describe, expect, it, vi } from 'vitest';

const store = vi.hoisted(() => ({
  mountsForWorkspace: vi.fn(),
  addText: vi.fn(),
}));
vi.mock('../kb/kb-store', () => store);

import { clearKbConfig, configureKb, kbSaveHandler } from './kb-tool';

describe('kb_tool kb_save', () => {
  beforeEach(() => {
    clearKbConfig();
    store.mountsForWorkspace.mockReset();
    store.addText.mockReset();
  });

  it('writes to the workspace mounted KB and passes sourceKey through for replacement', async () => {
    configureKb({}, { sessionId: 's', workspace: '/ws/sino' });
    store.mountsForWorkspace.mockResolvedValue(['kb-1']);
    store.addText.mockResolvedValue({ entityCount: 2, relationCount: 3, typedRelationCount: 1 });

    const res = await kbSaveHandler({ title: '对标拆解', text: '正文', sourceKey: 'benchmark:a:1' });

    expect(res.isError).toBeUndefined();
    expect(store.addText).toHaveBeenCalledWith('kb-1', '对标拆解', '正文', 'benchmark:a:1');
    expect(res.content[0].text).toContain('实体 2');
  });

  it('rejects empty title/text and unmounted workspace', async () => {
    configureKb({}, { sessionId: 's', workspace: '/ws/sino' });
    store.mountsForWorkspace.mockResolvedValue([]);

    expect((await kbSaveHandler({ title: '', text: 'x' })).isError).toBe(true);
    expect((await kbSaveHandler({ title: 'x', text: '  ' })).isError).toBe(true);
    expect((await kbSaveHandler({ title: 'x', text: 'y' })).isError).toBe(true);
    expect(store.addText).not.toHaveBeenCalled();
  });
});
