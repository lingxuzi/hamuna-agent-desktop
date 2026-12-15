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
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { i18n } from '@/i18n';
import { OpsMaterials } from './OpsMaterials';

const mocks = vi.hoisted(() => ({
  dirExpand: vi.fn(),
  copyPaths: vi.fn(),
  readFileAsBlobUrl: vi.fn(),
  readThumbnail: vi.fn(),
  dialogOpen: vi.fn(),
  upsert: vi.fn(),
  apiPost: vi.fn(),
  syncMaterialsToKb: vi.fn(),
}));

// 稳定的对象字面量：组件把 fileService 放进 useCallback 依赖，每次渲染返回
// 新对象会让 load 身份不停变化 → effect 循环 → 测试挂死。
const fileService = {
  dirExpand: mocks.dirExpand,
  copyPaths: mocks.copyPaths,
  readFileAsBlobUrl: mocks.readFileAsBlobUrl,
  readThumbnail: mocks.readThumbnail,
};
vi.mock('@/hooks/useWorkspaceFileService', () => ({
  useWorkspaceFileService: () => fileService,
}));
vi.mock('@tauri-apps/plugin-dialog', () => ({ open: mocks.dialogOpen }));
vi.mock('./opsWrite', () => ({
  opsUpsert: mocks.upsert,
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
  }: {
    data: T[];
    itemContent: (index: number, item: T) => ReactNode;
  }) {
    return (
      <>
        {data.map((item, index) => (
          <div key={index}>{itemContent(index, item)}</div>
        ))}
      </>
    );
  }
  return { Virtuoso: MockVirtuoso };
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

describe('OpsMaterials', () => {
  beforeEach(async () => {
    mocks.dirExpand.mockReset();
    mocks.copyPaths.mockReset();
    mocks.readFileAsBlobUrl.mockReset();
    mocks.dialogOpen.mockReset();
    mocks.upsert.mockReset();
    mocks.upsert.mockResolvedValue({ state: {}, id: 'x' });
    mocks.apiPost.mockReset();
    mocks.syncMaterialsToKb.mockReset();
    mocks.syncMaterialsToKb.mockResolvedValue([]);
    mocks.readFileAsBlobUrl.mockRejectedValue(new Error('not an image'));
    mocks.readThumbnail.mockReset();
    mocks.readThumbnail.mockResolvedValue({ dataUrl: 'data:image/jpeg;base64,AA==' });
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
    // 虚拟滚动之后上限不再写死 200，而是跟着可视窗口走：首屏 25 行 + 上下
    // 各 40 行缓冲，300 张里只会要这一小段。
    expect(mocks.readThumbnail.mock.calls.length).toBeLessThan(100);
  });

  it('目录不存在时出空态，不报错', async () => {
    mocks.dirExpand.mockRejectedValue(new Error('No such file or directory (os error 2)'));

    render(<OpsMaterials workspace={WORKSPACE} materials={[]} />);

    await screen.findByText('还没有物料。点「上传」把产品图、实拍、参考视频放进来。');
    expect(screen.queryByText(/os error 2/)).not.toBeInTheDocument();
  });

  it('上传把文件投进 ops/materials，一个文件建一条记录', async () => {
    mocks.dirExpand.mockResolvedValue({ children: [], loaded: true });
    mocks.dialogOpen.mockResolvedValue(['/tmp/a.png', '/tmp/b.mp4']);
    mocks.copyPaths.mockResolvedValue({
      success: true,
      copiedFiles: [
        { sourcePath: '/tmp/a.png', targetPath: 'ops/materials/a.png', renamed: false },
        { sourcePath: '/tmp/b.mp4', targetPath: 'ops/materials/b.mp4', renamed: false },
      ],
      errors: [],
    });

    render(<OpsMaterials workspace={WORKSPACE} materials={[]} />);
    await screen.findByText('还没有物料。点「上传」把产品图、实拍、参考视频放进来。');

    await userEvent.click(screen.getByRole('button', { name: /上传/ }));

    await waitFor(() =>
      expect(mocks.copyPaths).toHaveBeenCalledWith({
        sourcePaths: ['/tmp/a.png', '/tmp/b.mp4'],
        targetDir: 'ops/materials',
        autoRename: true,
      }),
    );
    await waitFor(() =>
      expect(mocks.upsert.mock.calls.map((call) => call[1])).toEqual([
        { kind: 'material', path: 'ops/materials/a.png' },
        { kind: 'material', path: 'ops/materials/b.mp4' },
      ]),
    );
    // 上传后重读一次（初次挂载 1 次 + 上传后 1 次）。
    await waitFor(() => expect(mocks.dirExpand).toHaveBeenCalledTimes(2));
    // 文本类判定交给 syncMaterialsToKb；图片/视频不在里面发请求。
    expect(mocks.syncMaterialsToKb).toHaveBeenCalledWith(
      fileService,
      WORKSPACE,
      [
        { path: 'ops/materials/a.png', sourcePath: '/tmp/a.png' },
        { path: 'ops/materials/b.mp4', sourcePath: '/tmp/b.mp4' },
      ],
    );
  });

  it('资料库写入失败要单独显示出来', async () => {
    mocks.dirExpand.mockResolvedValue({ children: [], loaded: true });
    mocks.dialogOpen.mockResolvedValue(['/tmp/a.md']);
    mocks.copyPaths.mockResolvedValue({
      success: true,
      copiedFiles: [
        { sourcePath: '/tmp/a.md', targetPath: 'ops/materials/a.md', renamed: false },
      ],
      errors: [],
    });
    mocks.syncMaterialsToKb.mockResolvedValue(['ops/materials/a.md: 写入失败']);

    render(<OpsMaterials workspace={WORKSPACE} materials={[]} />);
    await screen.findByText('还没有物料。点「上传」把产品图、实拍、参考视频放进来。');
    await userEvent.click(screen.getByRole('button', { name: /上传/ }));

    await screen.findByText('ops/materials/a.md: 写入失败');
  });

  it('逐文件失败要显示出来', async () => {
    mocks.dirExpand.mockResolvedValue({ children: [], loaded: true });
    mocks.dialogOpen.mockResolvedValue(['/etc/shadow']);
    mocks.copyPaths.mockResolvedValue({
      success: true,
      copiedFiles: [],
      errors: ['/etc/shadow: path is not readable'],
    });

    render(<OpsMaterials workspace={WORKSPACE} materials={[]} />);
    await screen.findByText('还没有物料。点「上传」把产品图、实拍、参考视频放进来。');

    await userEvent.click(screen.getByRole('button', { name: /上传/ }));

    await screen.findByText('/etc/shadow: path is not readable');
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
    expect(screen.getByDisplayValue('折叠桌正面')).toBeInTheDocument();
    expect(screen.getByDisplayValue('大概是包装盒')).toBeInTheDocument();
    expect(screen.getAllByText('Agent 推测')).toHaveLength(1);
  });

  it('盘上有、台账没记录的文件也能写描述，顺手补记录', async () => {
    mocks.dirExpand.mockResolvedValue({ children: [node('old.jpg', 'file')], loaded: true });

    render(<OpsMaterials workspace={WORKSPACE} materials={[]} />);

    const input = await screen.findByLabelText('描述 old.jpg');
    await userEvent.type(input, '旧文件{Enter}');

    await waitFor(() =>
      expect(mocks.upsert).toHaveBeenCalledWith(WORKSPACE, {
        kind: 'material',
        path: 'ops/materials/old.jpg',
        note: '旧文件',
      }),
    );
  });

  it('一键分析逐张调视觉模型，只挑没描述的、模型读得了的图片', async () => {
    mocks.dirExpand.mockResolvedValue({
      children: [
        node('a.jpg', 'file'),
        node('b.jpg', 'file'),
        node('c.mp4', 'file'),
        node('d.svg', 'file'),
      ],
      loaded: true,
    });
    mocks.apiPost.mockResolvedValue({ success: true, data: { text: '折叠桌正面，木纹桌面' } });

    render(
      <OpsMaterials
        workspace={WORKSPACE}
        materials={[material('ops/materials/b.jpg', '折叠桌侧面')]}
      />,
    );

    await screen.findByText('a.jpg');
    await userEvent.click(screen.getByRole('button', { name: /一键分析/ }));

    // 每张图一次请求，请求体里只有它自己 —— 多图塞一批会让模型写跨图概括。
    await waitFor(() => expect(mocks.apiPost).toHaveBeenCalledTimes(1));
    expect(mocks.apiPost).toHaveBeenCalledWith('/api/admin/vision/analyze', {
      images: ['ops/materials/a.jpg'],
      prompt: expect.stringContaining('这张图'),
      requireSessionEnablement: false,
    });
    // b.jpg 已有人写过 → 不重写；c.mp4 模型读不了；d.svg 不在白名单格式里，
    // 塞进去只会换来一次 400。
    for (const call of mocks.apiPost.mock.calls) {
      const body = call[1] as { images: string[] };
      expect(body.images.join(',')).not.toMatch(/b\.jpg|c\.mp4|d\.svg/);
    }
  });

  it('分析结果取第一行写回台账，超长截到 200 字', async () => {
    mocks.dirExpand.mockResolvedValue({ children: [node('a.jpg', 'file')], loaded: true });
    // 第一行就超上限：输入框 maxLength 是 200，台账同宽，写进去会被截成半句话。
    mocks.apiPost.mockResolvedValue({ success: true, data: { text: '甲'.repeat(260) } });

    render(<OpsMaterials workspace={WORKSPACE} materials={[]} />);

    await screen.findByText('a.jpg');
    await userEvent.click(screen.getByRole('button', { name: /一键分析/ }));

    await waitFor(() => expect(mocks.upsert).toHaveBeenCalled());
    const [, payload] = mocks.upsert.mock.calls[0] as [string, { note: string }];
    expect(payload.note).toHaveLength(200);
  });

  it('分析结果只取第一行，多出来的段落丢掉', async () => {
    mocks.dirExpand.mockResolvedValue({ children: [node('a.jpg', 'file')], loaded: true });
    mocks.apiPost.mockResolvedValue({ success: true, data: { text: '折叠桌正面\n第二行不该进来' } });

    render(<OpsMaterials workspace={WORKSPACE} materials={[]} />);

    await screen.findByText('a.jpg');
    await userEvent.click(screen.getByRole('button', { name: /一键分析/ }));

    await waitFor(() =>
      expect(mocks.upsert).toHaveBeenCalledWith(WORKSPACE, {
        kind: 'material',
        path: 'ops/materials/a.jpg',
        note: '折叠桌正面',
      }),
    );
  });

  it('分析失败要说出来，不静默吞掉', async () => {
    mocks.dirExpand.mockResolvedValue({ children: [node('a.jpg', 'file')], loaded: true });
    mocks.apiPost.mockResolvedValue({ success: false, error: 'model rejected the image' });

    render(<OpsMaterials workspace={WORKSPACE} materials={[]} />);

    await screen.findByText('a.jpg');
    await userEvent.click(screen.getByRole('button', { name: /一键分析/ }));

    await screen.findByText(/model rejected the image/);
    expect(mocks.upsert).not.toHaveBeenCalled();
  });

  it('没有待分析的图片时，一键分析是禁用的', async () => {
    mocks.dirExpand.mockResolvedValue({ children: [node('a.jpg', 'file')], loaded: true });

    render(
      <OpsMaterials
        workspace={WORKSPACE}
        materials={[material('ops/materials/a.jpg', '已经写过了')]}
      />,
    );

    await screen.findByText('a.jpg');
    expect(screen.getByRole('button', { name: /一键分析/ })).toBeDisabled();
  });
});
