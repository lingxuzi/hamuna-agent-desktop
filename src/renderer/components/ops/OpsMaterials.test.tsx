// 物料库的回归护栏。
//
// 五条不变量：
//  1. **列表读的是 ops/materials** —— 不是台账里的记录，是盘上的文件。
//  2. **首次使用不是错误** —— 目录还不存在时出空态，不是红字。
//  3. **上传落 ops/materials 并逐文件建记录** —— 只落文件不建记录，文件对
//     Agent 就是隐形的（面板看得见、台账查不到）。
//  4. **逐文件失败要露出来** —— 全被拒的一批看起来和成功一模一样。
//  5. **Agent 推测的描述带标记** —— 和人写的不分，下一轮 Agent 会把自己的猜测
//     当事实用来写脚本。
//  6. **一键分析面板自己调模型、逐张来** —— 不经 Agent、不批量塞多图；只挑
//     没描述的、模型读得了的格式。

import type { ReactNode } from 'react';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { i18n } from '@/i18n';
import { OpsMaterials } from './OpsMaterials';

const mocks = vi.hoisted(() => ({
  dirExpand: vi.fn(),
  copyPaths: vi.fn(),
  readFileAsBlobUrl: vi.fn(),
  readThumbnail: vi.fn(),
  editImage: vi.fn(),
  readLocalPreview: vi.fn(),
  dialogOpen: vi.fn(),
  upsert: vi.fn(),
  remove: vi.fn(),
  apiPost: vi.fn(),
  syncMaterialsToKb: vi.fn(),
  virtuosoScrollParents: [] as unknown[],
}));

// 稳定的对象字面量：组件把 fileService 放进 useCallback 依赖，每次渲染返回
// 新对象会让 load 身份不停变化 → effect 循环 → 测试挂死。
const fileService = {
  dirExpand: mocks.dirExpand,
  copyPaths: mocks.copyPaths,
  readFileAsBlobUrl: mocks.readFileAsBlobUrl,
  readThumbnail: mocks.readThumbnail,
  editImage: mocks.editImage,
  readLocalPreview: mocks.readLocalPreview,
};
vi.mock('@/hooks/useWorkspaceFileService', () => ({
  useWorkspaceFileService: () => fileService,
}));
vi.mock('@tauri-apps/plugin-dialog', () => ({ open: mocks.dialogOpen }));
vi.mock('./opsWrite', () => ({
  opsUpsert: mocks.upsert,
  opsDelete: mocks.remove,
  opsErrorMessage: (err: unknown) => String(err),
}));
vi.mock('./materialKbSync', () => ({
  syncMaterialsToKb: mocks.syncMaterialsToKb,
}));
vi.mock('@/components/Toast', () => ({ useToastOptional: () => null }));
// jsdom 量不出高度，真实 Virtuoso 会渲染 0 行。这里退化成全量渲染：
// 断言的是「列表里有什么」，不是「滚到第几行才渲染」。
vi.mock('react-virtuoso', () => {
  function MockVirtuoso<T>({
    data,
    itemContent,
    customScrollParent,
  }: {
    data: T[];
    itemContent: (index: number, item: T) => ReactNode;
    customScrollParent?: unknown;
  }) {
    mocks.virtuosoScrollParents.push(customScrollParent);
    return (
      <>
        {data.map((item, index) => (
          <div key={index}>{itemContent(index, item)}</div>
        ))}
      </>
    );
  }
  return { Virtuoso: MockVirtuoso, VirtuosoGrid: MockVirtuoso };
});
// Tab 作用域的 sidecar：一键分析直接调 /api/admin/vision/analyze，不经 Agent。
vi.mock('@/context/TabContext', async () => {
  const actual = await vi.importActual<typeof import('@/context/TabContext')>('@/context/TabContext');
  return { ...actual, useTabApiOptional: () => ({ apiPost: mocks.apiPost }) };
});

const WORKSPACE = '/ws/sino';

function node(name: string, type: 'file' | 'dir', extra: Record<string, unknown> = {}) {
  return { id: name, name, path: `ops/materials/${name}`, type, ...extra };
}

function material(path: string, note: string, noteSource: 'user' | 'agent' | null = 'user') {
  return {
    id: `m-${path}`,
    fileName: path.split('/').pop() ?? path,
    path,
    note,
    noteSource,
    brief: '',
    createdAt: '',
    updatedAt: '',
  };
}

function sku(name: string, images: string[], texts: string[], textFiles: string[] = []) {
  return {
    id: `sku-${name}`,
    name,
    images,
    textFiles,
    texts,
    createdAt: '',
    updatedAt: '',
  };
}

describe('OpsMaterials', () => {
  beforeEach(async () => {
    mocks.dirExpand.mockReset();
    mocks.copyPaths.mockReset();
    mocks.readFileAsBlobUrl.mockReset();
    mocks.dialogOpen.mockReset();
    mocks.upsert.mockReset();
    mocks.upsert.mockResolvedValue({ state: {}, id: 'x' });
    mocks.remove.mockReset();
    mocks.remove.mockResolvedValue({});
    mocks.apiPost.mockReset();
    mocks.syncMaterialsToKb.mockReset();
    mocks.syncMaterialsToKb.mockResolvedValue([]);
    mocks.readFileAsBlobUrl.mockRejectedValue(new Error('not an image'));
    mocks.readThumbnail.mockReset();
    mocks.readThumbnail.mockResolvedValue({ dataUrl: 'data:image/jpeg;base64,AA==' });
    mocks.editImage.mockReset();
    mocks.editImage.mockResolvedValue(undefined);
    mocks.readLocalPreview.mockReset();
    mocks.readLocalPreview.mockResolvedValue({ content: '折叠桌，胡桃木，可折叠' });
    mocks.virtuosoScrollParents.length = 0;
    await i18n.changeLanguage('zh-CN');
  });

  it('列出 ops/materials 下的文件，目录排前面', async () => {
    mocks.dirExpand.mockResolvedValue({
      children: [node('cover.png', 'file'), node('batch', 'dir', { children: [] })],
      loaded: true,
    });

    render(<OpsMaterials workspace={WORKSPACE} materials={[]} />);

    await screen.findByText('cover.png');
    expect(mocks.dirExpand).toHaveBeenCalledWith({ path: 'ops/materials' });
    const names = screen.getAllByTitle(/^(batch|cover\.png)$/).map((el) => el.textContent);
    expect(names).toEqual(['batch', 'cover.png']);
  });

  it('缩略图只取可视窗口附近，不整库取', async () => {
    const files = Array.from({ length: 300 }, (_, i) =>
      node(`img-${String(i).padStart(3, '0')}.jpg`, 'file'),
    );
    mocks.dirExpand.mockResolvedValue({ children: files, loaded: true });

    render(<OpsMaterials workspace={WORKSPACE} materials={[]} />);

    await screen.findByText('img-000.jpg');
    await waitFor(() => expect(mocks.readThumbnail).toHaveBeenCalled());
    // 懒加载边界 = Virtuoso 实际渲染的窗口（初始 9 行）+ 极小预取，
    // 300 张里只解码眼前这几张，不是整库。
    expect(mocks.readThumbnail.mock.calls.length).toBeLessThan(20);
    // 卡片预览约 200px 宽，请求 64px 会被放大成马赛克；至少取 2x 尺寸。
    expect(
      mocks.readThumbnail.mock.calls.every(([arg]) => (arg.size ?? 0) >= 256),
    ).toBe(true);
  });

  it('SKU 视图只取当前 SKU 的缩略图，不预取未分组文件', async () => {
    const files = Array.from({ length: 200 }, (_, i) =>
      node(`img-${String(i).padStart(3, '0')}.jpg`, 'file'),
    );
    mocks.dirExpand.mockResolvedValue({ children: files, loaded: true });

    render(
      <OpsMaterials
        workspace={WORKSPACE}
        materials={[]}
        skus={[sku('折叠桌', ['ops/materials/cover.jpg'], [])]}
      />,
    );

    await screen.findByDisplayValue('折叠桌');
    await waitFor(() => expect(mocks.readThumbnail).toHaveBeenCalled());
    expect(
      mocks.readThumbnail.mock.calls.some(([arg]) => String(arg.path).includes('img-')),
    ).toBe(false);
    expect(
      mocks.readThumbnail.mock.calls.some(([arg]) => arg.path === 'ops/materials/cover.jpg'),
    ).toBe(true);
  });

  it('未分组列表由自己的容器滚动，不挂到不滚动的面板父级', async () => {
    mocks.dirExpand.mockResolvedValue({
      children: [node('a.jpg', 'file'), node('b.jpg', 'file')],
      loaded: true,
    });

    render(<OpsMaterials workspace={WORKSPACE} materials={[]} />);

    await screen.findByText('a.jpg');
    expect(mocks.virtuosoScrollParents.length).toBeGreaterThan(0);
    expect(mocks.virtuosoScrollParents.every((p) => p === undefined)).toBe(true);
  });

  it('目录不存在时出空态，不报错', async () => {
    mocks.dirExpand.mockRejectedValue(new Error('No such file or directory (os error 2)'));

    render(<OpsMaterials workspace={WORKSPACE} materials={[]} />);

    await screen.findByText('还没有物料。新建 SKU 后添加图片或文本文件。');
    expect(screen.queryByText(/os error 2/)).not.toBeInTheDocument();
  });

  it('描述可见；Agent 推测的带标记', async () => {
    mocks.dirExpand.mockResolvedValue({
      children: [node('1.jpg', 'file'), node('2.jpg', 'file')],
      loaded: true,
    });

    render(
      <OpsMaterials
        workspace={WORKSPACE}
        materials={[
          material('ops/materials/1.jpg', '折叠桌正面'),
          material('ops/materials/2.jpg', '大概是包装盒', 'agent'),
        ]}
      />,
    );

    await screen.findByText('1.jpg');
    expect(screen.getByRole('button', { name: '描述 1.jpg' })).toHaveTextContent('折叠桌正面');
    expect(screen.getByRole('button', { name: '描述 2.jpg' })).toHaveTextContent('大概是包装盒');
    expect(screen.getAllByText('Agent 推测')).toHaveLength(1);
  });

  it('盘上有、台账没记录的文件也能写描述，顺手补记录', async () => {
    mocks.dirExpand.mockResolvedValue({ children: [node('old.jpg', 'file')], loaded: true });

    render(<OpsMaterials workspace={WORKSPACE} materials={[]} />);

    await userEvent.click(await screen.findByRole('button', { name: '描述 old.jpg' }));
    const dialog = await screen.findByRole('dialog', { name: '修改描述' });
    await userEvent.type(within(dialog).getByLabelText('描述 old.jpg'), '旧文件');
    await userEvent.click(within(dialog).getByRole('button', { name: '保存' }));

    await waitFor(() =>
      expect(mocks.upsert).toHaveBeenCalledWith(WORKSPACE, {
        kind: 'material',
        path: 'ops/materials/old.jpg',
        note: '旧文件',
      }),
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('SKU 里展示多张图片和多段文本，归组的图片不再出现在未分组列表', async () => {
    mocks.dirExpand.mockResolvedValue({
      children: [node('a.jpg', 'file'), node('b.jpg', 'file'), node('c.jpg', 'file')],
      loaded: true,
    });

    render(
      <OpsMaterials
        workspace={WORKSPACE}
        materials={[material('ops/materials/a.jpg', '折叠桌正面')]}
        skus={[sku('折叠桌', ['ops/materials/a.jpg', 'ops/materials/b.jpg'], ['尺寸 120×60', '承重 50kg'])]}
      />,
    );

    expect(await screen.findByDisplayValue('折叠桌')).toBeInTheDocument();
    expect(screen.getByDisplayValue('折叠桌正面')).toBeInTheDocument();
    expect(screen.getByDisplayValue('尺寸 120×60')).toBeInTheDocument();
    expect(screen.getByDisplayValue('承重 50kg')).toBeInTheDocument();
    // 归组的图片只出现在 SKU 舞台，不在未分组列表里重复。
    expect(screen.getAllByText('a.jpg')).toHaveLength(1);
    expect(screen.queryByText('c.jpg')).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: /未分组的文件/ }));
    expect(await screen.findByText('c.jpg')).toBeInTheDocument();
    expect(screen.queryByText('a.jpg')).not.toBeInTheDocument();
  });

  it('右键未分组图片可分组到指定 SKU', async () => {
    mocks.dirExpand.mockResolvedValue({ children: [node('a.jpg', 'file')], loaded: true });
    render(
      <OpsMaterials
        workspace={WORKSPACE}
        materials={[]}
        skus={[sku('折叠桌', ['ops/materials/old.jpg'], [])]}
      />,
    );

    await screen.findByDisplayValue('折叠桌');
    await userEvent.click(screen.getByRole('button', { name: /未分组的文件/ }));
    fireEvent.contextMenu(await screen.findByText('a.jpg'), { clientX: 80, clientY: 90 });
    await userEvent.click(await screen.findByRole('button', { name: '折叠桌' }));

    await waitFor(() =>
      expect(mocks.upsert).toHaveBeenCalledWith(WORKSPACE, {
        kind: 'sku',
        id: 'sku-折叠桌',
        images: ['ops/materials/old.jpg', 'ops/materials/a.jpg'],
        textFiles: [],
      }),
    );
  });

  it('右键未分组文本文件分组到 SKU.textFiles', async () => {
    mocks.dirExpand.mockResolvedValue({ children: [node('spec.md', 'file')], loaded: true });
    render(
      <OpsMaterials
        workspace={WORKSPACE}
        materials={[]}
        skus={[sku('折叠桌', [], [])]}
      />,
    );

    await screen.findByDisplayValue('折叠桌');
    await userEvent.click(screen.getByRole('button', { name: /未分组的文件/ }));
    fireEvent.contextMenu(await screen.findByText('spec.md'), { clientX: 80, clientY: 90 });
    await userEvent.click(await screen.findByRole('button', { name: '折叠桌' }));

    await waitFor(() =>
      expect(mocks.upsert).toHaveBeenCalledWith(WORKSPACE, {
        kind: 'sku',
        id: 'sku-折叠桌',
        images: [],
        textFiles: ['ops/materials/spec.md'],
      }),
    );
  });

  it('多选未分组文件后拖到 SKU 上批量分组', async () => {
    mocks.dirExpand.mockResolvedValue({
      children: [node('a.jpg', 'file'), node('b.jpg', 'file'), node('spec.md', 'file')],
      loaded: true,
    });
    render(
      <OpsMaterials
        workspace={WORKSPACE}
        materials={[]}
        skus={[sku('折叠桌', [], [])]}
      />,
    );

    await screen.findByDisplayValue('折叠桌');
    await userEvent.click(screen.getByRole('button', { name: /未分组的文件/ }));
    const a = await screen.findByText('a.jpg');
    const b = screen.getByText('b.jpg');
    const spec = screen.getByText('spec.md');

    fireEvent.click(a);
    fireEvent.click(b, { shiftKey: true });
    fireEvent.click(spec, { metaKey: true });
    for (const el of [a, b, spec]) {
      expect(el.closest('.ops-mat-card')).toHaveAttribute('data-selected', 'true');
    }

    const skuItem = document.querySelector('.ops-sku-item') as HTMLElement;
    const elementFromPoint = vi.fn(() => skuItem);
    const originalElementFromPoint = document.elementFromPoint;
    document.elementFromPoint = elementFromPoint;

    const cardA = a.closest('.ops-mat-card')!;
    fireEvent.pointerDown(cardA, {
      button: 0,
      pointerId: 1,
      pointerType: 'mouse',
      clientX: 10,
      clientY: 10,
    });
    fireEvent.pointerMove(window, { pointerId: 1, clientX: 40, clientY: 40 });
    fireEvent.pointerMove(window, { pointerId: 1, clientX: 80, clientY: 80 });
    expect(skuItem).toHaveAttribute('data-drop-target', 'true');
    expect(document.querySelector('.ops-mat-drag-ghost')).toHaveTextContent('3 个文件');
    fireEvent.pointerUp(window, { pointerId: 1, clientX: 80, clientY: 80 });
    document.elementFromPoint = originalElementFromPoint;

    await waitFor(() =>
      expect(mocks.upsert).toHaveBeenCalledWith(WORKSPACE, {
        kind: 'sku',
        id: 'sku-折叠桌',
        images: ['ops/materials/a.jpg', 'ops/materials/b.jpg'],
        textFiles: ['ops/materials/spec.md'],
      }),
    );
    await waitFor(() =>
      expect(a.closest('.ops-mat-card')).not.toHaveAttribute('data-selected'),
    );
  });


  it('图片可旋转缩放调色并写回，保存后重新取缩略图', async () => {
    mocks.dirExpand.mockResolvedValue({ children: [], loaded: true });
    render(
      <OpsMaterials
        workspace={WORKSPACE}
        materials={[]}
        skus={[sku('折叠桌', ['ops/materials/a.jpg'], [])]}
      />,
    );

    await userEvent.click(await screen.findByRole('button', { name: '编辑图片 a.jpg' }));
    const dialog = await screen.findByRole('dialog', { name: '编辑图片' });
    await userEvent.click(within(dialog).getByRole('button', { name: '右转 90°' }));
    await userEvent.click(within(dialog).getByRole('button', { name: '水平翻转' }));
    fireEvent.change(within(dialog).getByLabelText('缩放'), { target: { value: '150' } });
    fireEvent.change(within(dialog).getByLabelText('色温'), { target: { value: '40' } });
    fireEvent.change(within(dialog).getByLabelText('亮度'), { target: { value: '-20' } });
    fireEvent.change(within(dialog).getByLabelText('对比度'), { target: { value: '15' } });
    fireEvent.change(within(dialog).getByLabelText('饱和度'), { target: { value: '30' } });
    const thumbsBefore = mocks.readThumbnail.mock.calls.filter(
      ([arg]) => arg.path === 'ops/materials/a.jpg',
    ).length;

    await userEvent.click(within(dialog).getByRole('button', { name: '保存' }));

    await waitFor(() =>
      expect(mocks.editImage).toHaveBeenCalledWith({
        path: 'ops/materials/a.jpg',
        ops: {
          rotate: 90,
          flipHorizontal: true,
          flipVertical: false,
          scale: 150,
          temperature: 40,
          brightness: -20,
          contrast: 15,
          saturation: 30,
        },
      }),
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await waitFor(() => {
      const thumbsAfter = mocks.readThumbnail.mock.calls.filter(
        ([arg]) => arg.path === 'ops/materials/a.jpg',
      ).length;
      expect(thumbsAfter).toBeGreaterThan(thumbsBefore);
    });
  });

  it('编辑图片保存失败时不关闭弹窗', async () => {
    mocks.dirExpand.mockResolvedValue({ children: [], loaded: true });
    mocks.editImage.mockRejectedValue(new Error('disk full'));
    render(
      <OpsMaterials
        workspace={WORKSPACE}
        materials={[]}
        skus={[sku('折叠桌', ['ops/materials/a.jpg'], [])]}
      />,
    );

    await userEvent.click(await screen.findByRole('button', { name: '编辑图片 a.jpg' }));
    const dialog = await screen.findByRole('dialog', { name: '编辑图片' });
    await userEvent.click(within(dialog).getByRole('button', { name: '保存' }));

    await waitFor(() => expect(mocks.editImage).toHaveBeenCalled());
    expect(screen.getByRole('dialog', { name: '编辑图片' })).toBeInTheDocument();
  });

  it('新建 SKU 按名称写入台账', async () => {
    mocks.dirExpand.mockResolvedValue({ children: [], loaded: true });
    render(<OpsMaterials workspace={WORKSPACE} materials={[]} />);
    await screen.findByText('还没有物料。新建 SKU 后添加图片或文本文件。');

    await userEvent.click(screen.getByRole('button', { name: /新建 SKU/ }));
    await userEvent.type(screen.getByLabelText('SKU 名称'), '折叠桌-胡桃木');
    await userEvent.click(screen.getByRole('button', { name: '创建' }));

    await waitFor(() =>
      expect(mocks.upsert).toHaveBeenCalledWith(WORKSPACE, {
        kind: 'sku',
        name: '折叠桌-胡桃木',
      }),
    );
  });

  it('给 SKU 添加图片：落盘、建 material 记录并追加到该 SKU', async () => {
    mocks.dirExpand.mockResolvedValue({ children: [], loaded: true });
    mocks.dialogOpen.mockResolvedValue(['/tmp/a.png']);
    mocks.copyPaths.mockResolvedValue({
      success: true,
      copiedFiles: [
        { sourcePath: '/tmp/a.png', targetPath: 'ops/materials/a.png', renamed: false },
      ],
      errors: [],
    });

    render(
      <OpsMaterials
        workspace={WORKSPACE}
        materials={[]}
        skus={[sku('折叠桌', ['ops/materials/old.png'], [])]}
      />,
    );

    await screen.findByDisplayValue('折叠桌');
    await userEvent.click(screen.getByRole('button', { name: /添加图片/ }));

    await waitFor(() =>
      expect(mocks.copyPaths).toHaveBeenCalledWith({
        sourcePaths: ['/tmp/a.png'],
        targetDir: 'ops/materials',
        autoRename: true,
        maxImageEdge: 1920,
      }),
    );
    await waitFor(() =>
      expect(mocks.upsert).toHaveBeenCalledWith(WORKSPACE, {
        kind: 'material',
        path: 'ops/materials/a.png',
      }),
    );
    await waitFor(() =>
      expect(mocks.upsert).toHaveBeenCalledWith(WORKSPACE, {
        kind: 'sku',
        id: 'sku-折叠桌',
        images: ['ops/materials/old.png', 'ops/materials/a.png'],
      }),
    );
  });

  it('给 SKU 增删文本与图片都走 sku 补丁', async () => {
    mocks.dirExpand.mockResolvedValue({ children: [], loaded: true });
    render(
      <OpsMaterials
        workspace={WORKSPACE}
        materials={[]}
        skus={[sku('折叠桌', ['ops/materials/a.jpg'], ['旧文本'])]}
      />,
    );

    await screen.findByDisplayValue('折叠桌');
    await userEvent.type(screen.getByLabelText('为 折叠桌 添加文本'), '新卖点{Enter}');
    await waitFor(() =>
      expect(mocks.upsert).toHaveBeenCalledWith(WORKSPACE, {
        kind: 'sku',
        id: 'sku-折叠桌',
        texts: ['旧文本', '新卖点'],
      }),
    );

    mocks.upsert.mockClear();
    await userEvent.click(screen.getByRole('button', { name: '移除图片 a.jpg' }));
    await waitFor(() =>
      expect(mocks.upsert).toHaveBeenCalledWith(WORKSPACE, {
        kind: 'sku',
        id: 'sku-折叠桌',
        images: [],
      }),
    );
  });

  it('给 SKU 添加文本文件：拆出卖点/特性写进 texts，文件挂进 textFiles 并同步资料库', async () => {
    mocks.dirExpand.mockResolvedValue({ children: [], loaded: true });
    mocks.dialogOpen.mockResolvedValue('/tmp/spec.md');
    mocks.apiPost.mockResolvedValue({
      success: true,
      data: { sellingPoints: ['省空间'], features: ['胡桃木'] },
    });
    mocks.copyPaths.mockResolvedValue({
      success: true,
      copiedFiles: [
        { sourcePath: '/tmp/spec.md', targetPath: 'ops/materials/spec.md', renamed: false },
      ],
      errors: [],
    });

    render(
      <OpsMaterials
        workspace={WORKSPACE}
        materials={[]}
        skus={[sku('折叠桌', [], ['旧文本'])]}
      />,
    );

    await screen.findByDisplayValue('折叠桌');
    await userEvent.click(screen.getByRole('button', { name: /添加文本文件/ }));

    await waitFor(() =>
      expect(mocks.apiPost).toHaveBeenCalledWith('/api/admin/ops/analyze-text', {
        text: '折叠桌，胡桃木，可折叠',
      }),
    );
    await waitFor(() =>
      expect(mocks.upsert).toHaveBeenCalledWith(WORKSPACE, {
        kind: 'material',
        path: 'ops/materials/spec.md',
      }),
    );
    await waitFor(() =>
      expect(mocks.upsert).toHaveBeenCalledWith(WORKSPACE, {
        kind: 'sku',
        id: 'sku-折叠桌',
        textFiles: ['ops/materials/spec.md'],
        texts: ['旧文本', '卖点：省空间', '特性：胡桃木'],
      }),
    );
    expect(mocks.syncMaterialsToKb).toHaveBeenCalledWith(fileService, WORKSPACE, [
      { path: 'ops/materials/spec.md', sourcePath: '/tmp/spec.md' },
    ]);
  });

  it('文本拆解失败时不落盘、不改 SKU', async () => {
    mocks.dirExpand.mockResolvedValue({ children: [], loaded: true });
    mocks.dialogOpen.mockResolvedValue('/tmp/spec.md');
    mocks.apiPost.mockResolvedValue({ success: false, error: 'model unavailable' });

    render(
      <OpsMaterials
        workspace={WORKSPACE}
        materials={[]}
        skus={[sku('折叠桌', [], [])]}
      />,
    );

    await screen.findByDisplayValue('折叠桌');
    await userEvent.click(screen.getByRole('button', { name: /添加文本文件/ }));

    await screen.findByText(/model unavailable/);
    expect(mocks.copyPaths).not.toHaveBeenCalled();
    expect(mocks.upsert).not.toHaveBeenCalled();
  });

  it('移除 SKU 文本文件只拆分组，不删盘上文件', async () => {
    mocks.dirExpand.mockResolvedValue({ children: [], loaded: true });
    render(
      <OpsMaterials
        workspace={WORKSPACE}
        materials={[]}
        skus={[sku('折叠桌', [], [], ['ops/materials/spec.md'])]}
      />,
    );

    await screen.findByDisplayValue('折叠桌');
    await userEvent.click(screen.getByRole('button', { name: '移除文本文件 spec.md' }));

    await waitFor(() =>
      expect(mocks.upsert).toHaveBeenCalledWith(WORKSPACE, {
        kind: 'sku',
        id: 'sku-折叠桌',
        textFiles: [],
      }),
    );
  });

  it('删除 SKU 要确认，只删分组记录', async () => {
    mocks.dirExpand.mockResolvedValue({ children: [], loaded: true });
    render(
      <OpsMaterials
        workspace={WORKSPACE}
        materials={[]}
        skus={[sku('折叠桌', [], [])]}
      />,
    );

    await screen.findByDisplayValue('折叠桌');
    await userEvent.click(screen.getByRole('button', { name: /删除 SKU/ }));
    expect(mocks.remove).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: '删除' }));

    await waitFor(() => expect(mocks.remove).toHaveBeenCalledWith(WORKSPACE, 'sku', 'sku-折叠桌'));
  });
});
