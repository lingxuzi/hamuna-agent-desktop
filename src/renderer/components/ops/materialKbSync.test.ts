import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  basenameOf,
  classifyMaterialForKb,
  materialSourceKey,
  syncMaterialsToKb,
} from './materialKbSync';

const kb = vi.hoisted(() => ({
  ensureTemplateKb: vi.fn(),
  addKbText: vi.fn(),
  ingestKbMaterial: vi.fn(),
}));

vi.mock('@/api/kbClient', () => kb);

beforeEach(() => {
  kb.ensureTemplateKb.mockReset();
  kb.addKbText.mockReset();
  kb.ingestKbMaterial.mockReset();
  kb.ensureTemplateKb.mockResolvedValue('kb-1');
  kb.addKbText.mockResolvedValue({ entityCount: 0, relationCount: 0, typedRelationCount: 0 });
  kb.ingestKbMaterial.mockResolvedValue({ ok: true });
});

describe('materialKbSync', () => {
  it('只把文本类物料归入资料库，图片/视频跳过', () => {
    expect(classifyMaterialForKb('ops/materials/a.md')).toEqual({ mode: 'text' });
    expect(classifyMaterialForKb('ops/materials/a.txt')).toEqual({ mode: 'text' });
    expect(classifyMaterialForKb('ops/materials/a.pdf')).toEqual({ mode: 'ingest', kind: 'pdf' });
    expect(classifyMaterialForKb('ops/materials/a.docx')).toEqual({ mode: 'ingest', kind: 'docx' });
    expect(classifyMaterialForKb('ops/materials/a.xlsx')).toEqual({ mode: 'ingest', kind: 'xlsx' });
    expect(classifyMaterialForKb('ops/materials/a.csv')).toEqual({ mode: 'ingest', kind: 'xlsx' });
    expect(classifyMaterialForKb('ops/materials/a.png')).toBeNull();
    expect(classifyMaterialForKb('ops/materials/a.mp4')).toBeNull();
  });

  it('sourceKey 取源文件名而不是落盘路径（撞名改名后仍能替换旧文档）', () => {
    expect(basenameOf('C:\\Users\\me\\a.md')).toBe('a.md');
    expect(materialSourceKey({ path: 'ops/materials/a_1.md', sourcePath: '/tmp/a.md' }))
      .toBe('material:a.md');
    expect(materialSourceKey({ path: 'ops/materials/brief-2026-01-01.md', sourceKey: 'wizard-brief' }))
      .toBe('wizard-brief');
  });

  it('文本类读预览文本写入，文档类走 ingest 并带 sourceKey', async () => {
    const fileService = {
      readPreview: vi.fn().mockResolvedValue({ content: '产品说明', name: 'a.md', size: 4 }),
      downloadFile: vi.fn().mockResolvedValue({ name: 'b.pdf', mimeType: 'application/pdf', data: 'QUJD' }),
    };
    const failures = await syncMaterialsToKb(fileService, '/ws/sino', [
      { path: 'ops/materials/a_1.md', sourcePath: '/tmp/a.md' },
      { path: 'ops/materials/b.pdf', sourcePath: '/tmp/b.pdf' },
      { path: 'ops/materials/cover.png', sourcePath: '/tmp/cover.png' },
    ]);

    expect(failures).toEqual([]);
    expect(kb.addKbText).toHaveBeenCalledWith('kb-1', 'a.md', '产品说明', 'material:a.md');
    expect(fileService.downloadFile).toHaveBeenCalledWith({ path: 'ops/materials/b.pdf' });
    expect(kb.ingestKbMaterial).toHaveBeenCalledWith(
      'kb-1', 'b.pdf', 'pdf', 'QUJD', 'material:b.pdf',
    );
  });

  it('全是非文本类时不创建 KB、不发请求', async () => {
    const fileService = { readPreview: vi.fn(), downloadFile: vi.fn() };
    const failures = await syncMaterialsToKb(fileService, '/ws/sino', [
      { path: 'ops/materials/a.png' },
    ]);
    expect(failures).toEqual([]);
    expect(kb.ensureTemplateKb).not.toHaveBeenCalled();
  });

  it('逐文件失败返回原因，不中断其它文件', async () => {
    kb.ingestKbMaterial.mockResolvedValue({ ok: false, error: '解析失败' });
    const fileService = {
      readPreview: vi.fn().mockResolvedValue({ content: 'ok', name: 'a.md', size: 2 }),
      downloadFile: vi.fn().mockResolvedValue({ name: 'b.pdf', mimeType: 'application/pdf', data: 'AA' }),
    };
    const failures = await syncMaterialsToKb(fileService, '/ws/sino', [
      { path: 'ops/materials/a.md' },
      { path: 'ops/materials/b.pdf' },
    ]);
    expect(failures).toEqual(['ops/materials/b.pdf: 解析失败']);
    expect(kb.addKbText).toHaveBeenCalledTimes(1);
  });
});
