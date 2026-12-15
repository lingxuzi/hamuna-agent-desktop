import { beforeEach, describe, expect, it, vi } from 'vitest';

import { addKbText, ensureTemplateKb, workspaceKbName } from './kbClient';

const api = vi.hoisted(() => ({
  apiGetJson: vi.fn(),
  apiPostJson: vi.fn(),
}));

vi.mock('@/api/apiFetch', () => api);

beforeEach(() => {
  api.apiGetJson.mockReset();
  api.apiPostJson.mockReset();
});

describe('workspace KB naming / auto-mount', () => {
  it('每个工作区得到确定且互不冲突的名字（Windows 两种斜杠视为同一工作区）', () => {
    const a = workspaceKbName('/ws/a', 'Sino 运营知识库');
    expect(workspaceKbName('/ws/a/', 'Sino 运营知识库')).toBe(a);
    expect(workspaceKbName('/ws/b', 'Sino 运营知识库')).not.toBe(a);
    // 同名末段但不同父目录也必须分开（hash 覆盖整条路径）。
    expect(workspaceKbName('/one/proj', 'Sino 运营知识库'))
      .not.toBe(workspaceKbName('/two/proj', 'Sino 运营知识库'));
    expect(workspaceKbName('C:\\Users\\me\\ws', 'Sino 运营知识库'))
      .toBe(workspaceKbName('c:/users/me/ws', 'Sino 运营知识库'));
  });

  it('首次创建空 KB 并挂载，二次复用同一 KB 不重复创建', async () => {
    const name = workspaceKbName('/ws/a', 'Sino 运营知识库');
    api.apiGetJson
      .mockResolvedValueOnce({ ok: true, kbs: [] })
      .mockResolvedValueOnce({ ok: true, mounts: { '/ws/a': ['kb-other'] } })
      .mockResolvedValueOnce({ ok: true, kbs: [{ id: 'kb-a', name, createdAtMs: 1 }] })
      .mockResolvedValueOnce({ ok: true, mounts: { '/ws/a': ['kb-other', 'kb-a'] } });
    api.apiPostJson
      .mockResolvedValueOnce({ ok: true, kb: { id: 'kb-a', name, createdAtMs: 1 } })
      .mockResolvedValueOnce({ ok: true })
      .mockResolvedValueOnce({ ok: true });

    await expect(ensureTemplateKb('/ws/a', 'Sino 运营知识库')).resolves.toBe('kb-a');
    await expect(ensureTemplateKb('/ws/a', 'Sino 运营知识库')).resolves.toBe('kb-a');

    // create 只发生一次；挂载合并而不是覆盖已有挂载。
    expect(api.apiPostJson.mock.calls.filter((c) => c[0] === '/api/admin/kb/create')).toHaveLength(1);
    expect(api.apiPostJson).toHaveBeenCalledWith('/api/admin/kb/mounts', {
      workspace: '/ws/a',
      kbIds: ['kb-other', 'kb-a'],
    });
  });

  it('addKbText 仅在给出 sourceKey 时才携带它', async () => {
    api.apiPostJson.mockResolvedValue({ ok: true, summary: { entityCount: 0, relationCount: 0, typedRelationCount: 0 } });
    await addKbText('kb-a', 't', 'x');
    expect(api.apiPostJson.mock.calls[0]![1]).toEqual({ kbId: 'kb-a', title: 't', text: 'x' });
    await addKbText('kb-a', 't', 'x', 'material:a.md');
    expect(api.apiPostJson.mock.calls[1]![1]).toMatchObject({ sourceKey: 'material:a.md' });
  });
});
