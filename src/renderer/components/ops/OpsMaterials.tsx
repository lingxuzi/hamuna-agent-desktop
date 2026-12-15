// 物料库：工作区 `ops/materials/` 里人投进来的原始文件 + 每个文件「这是什么」。
//
// 为什么需要这一页：台账里的素材（`assets`）是成品，Agent 做脚本时真正要翻的
// 是原料——哪张图是产品正面、哪段视频是门店实拍。文件都在盘上，但**盘上只有
// 文件名**，Agent 读不出「IMG_2043.jpg 是折叠桌」这件事，只能靠猜或反复问人。
// 描述落在台账里（`material.note`），跨会话、跨心跳都还在。
//
// 描述有两种来源，界面上必须分得开（`noteSource`）：人写的可以直接当事实用；
// Agent 扫出来的只是推测，下一轮不能拿它当依据。这不是洁癖——把推测显示成
// 事实，Agent 就会按着「这张图大概是产品图」去写脚本，然后出错的地方没人能追。
//
// 上传直接落 `ops/materials/` 并逐文件建一条台账记录：记录不建，文件就是隐形的
// ——面板看得见、Agent 查台账查不到。没记录的老文件照样列出来（以盘为准），
// 人在上面写一次描述就顺手补上了记录。
//
// 文件 IO 全部经 `useWorkspaceFileService` —— 面板里禁止裸 invoke。

import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { File, Film, Folder, Image as ImageIcon, Music, RefreshCw, Sparkles, Upload } from 'lucide-react';
import { Virtuoso } from 'react-virtuoso';

import type { DirectoryTreeNode } from '../../../shared/dir-types';
import type { OpsMaterial } from '../../../shared/ops';
import { OPS_MATERIALS_RELATIVE_DIR } from '../../../shared/ops';
import { useWorkspaceFileService } from '@/hooks/useWorkspaceFileService';
import { useTabApiOptional } from '@/context/TabContext';
import { useToastOptional } from '@/components/Toast';
import { opsErrorMessage, opsUpsert } from './opsWrite';
import { syncMaterialsToKb } from './materialKbSync';

const IMAGE_EXTS = ['png', 'jpg', 'jpeg', 'webp', 'gif', 'avif', 'bmp', 'svg'];
const VIDEO_EXTS = ['mp4', 'mov', 'webm', 'mkv', 'avi', 'm4v'];
const AUDIO_EXTS = ['mp3', 'wav', 'aac', 'ogg', 'm4a', 'flac'];

/**
 * 缩略图缓存比可视窗口上下各多留这么多行。
 *
 * 虚拟滚动之后不再有「前 200 张」的全局上限：请求跟着可视窗口走，滚到哪取到
 * 哪。留在窗口外的缓存会丢掉（每张 data URL 几 KB，整库留着就是几十 MB），
 * 多留一圈只是为了往回滚一两屏时不用重新解码。
 */
const THUMB_KEEP_PAD = 40;

/**
 * 能生成缩略图的格式 —— 比 `IMAGE_EXTS` 窄。
 *
 * Rust 侧 `image` crate 只开了 png / jpeg / webp 三个解码器。svg / gif / bmp /
 * avif 走原图会让一行变成一次失败请求，所以它们只出类型图标。
 */
const THUMB_EXTS = ['png', 'jpg', 'jpeg', 'webp'];

function extOf(name: string): string {
  const dot = name.lastIndexOf('.');
  return dot > 0 ? name.slice(dot + 1).toLowerCase() : '';
}

function isImage(node: DirectoryTreeNode): boolean {
  return node.type === 'file' && IMAGE_EXTS.includes(extOf(node.name));
}

/**
 * 能交给多模态模型看的格式 —— 比 `IMAGE_EXTS` 窄。
 *
 * 缩略图能显示 svg / bmp / avif，但 sidecar 的 `ALLOWED_IMAGE_MIME_TYPES` 只收
 * png / jpeg / gif / webp，且会核文件头。按 `isImage` 选图会让这几类全变成
 * 一次 400「Unsupported image type」的失败，用户看到的是一排红字。
 */
const VISION_EXTS = ['png', 'jpg', 'jpeg', 'webp', 'gif'];

function isAnalyzableImage(node: DirectoryTreeNode): boolean {
  return node.type === 'file' && VISION_EXTS.includes(extOf(node.name));
}

function canThumb(node: DirectoryTreeNode): boolean {
  return node.type === 'file' && THUMB_EXTS.includes(extOf(node.name));
}

function nodeIcon(node: DirectoryTreeNode) {
  if (node.type === 'dir') return <Folder size={14} aria-hidden="true" />;
  const ext = extOf(node.name);
  if (IMAGE_EXTS.includes(ext)) return <ImageIcon size={14} aria-hidden="true" />;
  if (VIDEO_EXTS.includes(ext)) return <Film size={14} aria-hidden="true" />;
  if (AUDIO_EXTS.includes(ext)) return <Music size={14} aria-hidden="true" />;
  return <File size={14} aria-hidden="true" />;
}

interface Row {
  node: DirectoryTreeNode;
  depth: number;
}

/**
 * `dirExpand` 一次给到 3 层，直接摊平成带深度的行，不再按目录二次请求。
 * 物料目录是平的，深度只为兜住人手工建的子目录。
 */
function flatten(nodes: DirectoryTreeNode[], depth = 0): Row[] {
  const sorted = [...nodes].sort((a, b) => {
    if (a.type !== b.type) return a.type === 'dir' ? -1 : 1;
    return a.name.localeCompare(b.name);
  });
  const rows: Row[] = [];
  for (const node of sorted) {
    rows.push({ node, depth });
    if (node.type === 'dir' && node.children?.length) {
      rows.push(...flatten(node.children, depth + 1));
    }
  }
  return rows;
}

/** 目录还不存在是「还没投过物料」，不是错误 —— 首次上传会由 copyPaths 建出来。 */
function isMissingDir(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return /no such file|not found|os error 2|不存在/i.test(msg);
}

/**
 * 一行物料。抽成 memo 组件是为了缩略图：图上百张、陆续到达，每张完成都要
 * setState；不 memo 的话每次都会把整张列表 reconcile 一遍（几百个 li + input），
 * 这正是旧实现（串行读原图 + 每次全量重渲染）卡死的另一半原因。
 *
 * props 全是原始值 + 一个稳定回调，父组件重渲染不会穿透到这里。
 */
const MaterialRow = memo(function MaterialRow({
  node,
  depth,
  note,
  noteSource,
  thumb,
  last,
  onSaveNote,
}: {
  node: DirectoryTreeNode;
  depth: number;
  note: string;
  noteSource: OpsMaterial['noteSource'] | null;
  thumb: string | undefined;
  /** 列表最后一行不画下边框 —— 线会贴在卡片内边距上，看起来像少了一条。 */
  last: boolean;
  onSaveNote: (path: string, previous: string, value: string) => void;
}) {
  const { t } = useTranslation('chat');
  return (
    <div
      className={`ops-mat-row${node.type === 'dir' ? ' dir' : ''}${last ? ' last' : ''}`}
      data-depth={Math.min(depth, 3)}
    >
        <span className="ops-mat-ic" aria-hidden="true">
          {nodeIcon(node)}
        </span>
        {/* 缩略图槽只给能预览出画面的位图。视频（.mp4）也留空槽：
            应用里没有解码首帧的路径，那格永远是空的，留着它只会
            把视频行撑到 32px 高 —— 设计稿里视频行就是 45px（空槽
            + 21px 名字），图片行才是 49px。目录行同理只有图标 +
            名字（图标直接跨两列）。 */}
        {node.type === 'dir' ? null : isImage(node) ? (
          <span className="ops-mat-thumb" aria-hidden="true">
            {thumb ? (
              // 尺寸写死 32×32（与 `.ops-mat-thumb` 一致）：不给宽高的 img
              // 会在解码完成前后重排，几十行一起闪。
              <img src={thumb} alt="" width={32} height={32} loading="lazy" decoding="async" />
            ) : null}
          </span>
        ) : (
          // 文本类文件没有可预览的画面，缩略图槽留一个空 span 占位：
          // 去掉它名字会左移一格，跟上面的图片行错开。画成灰方块
          // 则等于复读左边的文件类型图标，还多出 4px 行高。
          <span aria-hidden="true" />
        )}
        <span className="ops-mat-name">
          <span title={node.name}>{node.name}</span>
          {noteSource === 'agent' && (
            <span className="ops-chip plain">{t('ops.material.noteAgent')}</span>
          )}
        </span>
        {node.type === 'file' && (
          <input
            // 现值进 key：Agent 改过描述后重渲染自动换掉输入框内容。
            key={`${node.path}:${note}:${noteSource ?? ''}`}
            className="ops-input ops-mat-note"
            defaultValue={note}
            placeholder={t('ops.material.notePh')}
            maxLength={200}
            aria-label={t('ops.material.noteLabel', { name: node.name })}
            onBlur={(e) => onSaveNote(node.path, note, e.currentTarget.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') e.currentTarget.blur();
            }}
          />
        )}
    </div>
  );
});

export function OpsMaterials({
  workspace,
  materials,
}: {
  workspace: string;
  /** 台账里的物料记录。**盘是权威**：盘上有、台账没有的文件照样列出来。 */
  materials: OpsMaterial[];
}) {
  const { t } = useTranslation('chat');
  const fileService = useWorkspaceFileService(workspace);
  const toast = useToastOptional();
  // Tab 作用域的 sidecar（`/api/admin/vision/analyze` 走本 Tab 的模型配置）。
  // 面板只在 Chat 里挂；不在 Tab 内时按钮禁用，而不是去发一个会落到 Global
  // Sidecar 的请求（那条路会静默用错模型）。
  const tabApi = useTabApiOptional();

  const [rows, setRows] = useState<Row[]>([]);
  const [truncated, setTruncated] = useState(false);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [thumbs, setThumbs] = useState<Record<string, string>>({});
  /** 已经发过请求的路径。放 ref 是因为它只是去重记账，不该触发重渲染。 */
  const requested = useRef<Set<string>>(new Set());
  /**
   * 虚拟列表当前渲染的区间。默认给一屏的量：jsdom 里 Virtuoso 量不出高度、
   * 不报 `rangeChanged`，首屏这几行得靠自己先要一遍。
   */
  const [range, setRange] = useState({ start: 0, end: 24 });

  const byPath = useMemo(() => {
    const map = new Map<string, OpsMaterial>();
    // 同一路径理论上有且只有一条（store 校验唯一），重复时后写的覆盖先写的。
    for (const material of materials) map.set(material.path, material);
    return map;
  }, [materials]);

  const releaseThumbs = useCallback(() => {
    requested.current.clear();
    setThumbs({});
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fileService.dirExpand({ path: OPS_MATERIALS_RELATIVE_DIR });
      releaseThumbs();
      setRows(flatten(res.children ?? []));
      setTruncated(res.loaded === false);
    } catch (err) {
      releaseThumbs();
      setRows([]);
      setTruncated(false);
      if (!isMissingDir(err)) setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, [fileService, releaseThumbs]);

  useEffect(() => {
    void load();
    return releaseThumbs;
  }, [load, releaseThumbs]);

  /** 可视窗口 ± `THUMB_KEEP_PAD` 内的图片行 —— 缩略图只需要这一段。 */
  const thumbPaths = useMemo(() => {
    const from = Math.max(0, range.start - THUMB_KEEP_PAD);
    const to = Math.min(rows.length, range.end + 1 + THUMB_KEEP_PAD);
    return rows
      .slice(from, to)
      .filter((row) => canThumb(row.node))
      .map((row) => row.node.path);
  }, [rows, range]);

  /** 图片行的缩略图。逐张加载、逐张失败静默降级 —— 一张坏图不该让整库报错。 */
  useEffect(() => {
    // 缓存只留这个窗口：滚过几千张之后，整库的 data URL 都在内存里会到几十 MB。
    const keep = new Set(thumbPaths);
    setThumbs((prev) => {
      if (!Object.keys(prev).some((path) => !keep.has(path))) return prev;
      const next: Record<string, string> = {};
      for (const path of thumbPaths) {
        const cached = prev[path];
        if (cached) next[path] = cached;
      }
      return next;
    });
    for (const path of requested.current) {
      if (!keep.has(path)) requested.current.delete(path);
    }

    const queue = thumbPaths.filter((path) => !requested.current.has(path));
    if (queue.length === 0) return;

    // 4 路并发：Rust 每张要解码 + 缩放（几十毫秒），串行排一屏也要几秒；
    // 全开又会把 IPC 和磁盘打满。每张完成只改自己那一格，配合 `MaterialRow`
    // 的 memo，只有这一行重渲染。
    let cancelled = false;
    let cursor = 0;
    const worker = async () => {
      while (!cancelled) {
        const index = cursor++;
        if (index >= queue.length) return;
        const path = queue[index];
        if (requested.current.has(path)) continue;
        requested.current.add(path);
        try {
          const { dataUrl } = await fileService.readThumbnail({ path, size: 64 });
          if (cancelled) return;
          setThumbs((prev) => ({ ...prev, [path]: dataUrl }));
        } catch {
          // 超大 / 解码失败 / 不是真图片：留图标，不打扰用户。
        }
      }
    };
    void Promise.all(Array.from({ length: Math.min(4, queue.length) }, worker));

    return () => {
      cancelled = true;
    };
  }, [fileService, thumbPaths]);

  /**
   * 列表的滚动容器 = 面板没在滚的那一层 `.ops-body`（见 ops.css）。
   * 不自己套一层滚动框：那样页头与按钮会被钉在外面，滚轮悬停列表时又只动
   * 列表，和面板里其它页的手感不一致。
   */
  const hostRef = useRef<HTMLDivElement>(null);
  const [scrollParent, setScrollParent] = useState<HTMLElement | null>(null);
  useLayoutEffect(() => {
    setScrollParent(hostRef.current?.closest<HTMLElement>('.ops-body') ?? null);
  }, []);

  const handleRangeChanged = useCallback((next: { startIndex: number; endIndex: number }) => {
    setRange((prev) =>
      prev.start === next.startIndex && prev.end === next.endIndex
        ? prev
        : { start: next.startIndex, end: next.endIndex },
    );
  }, []);

  /**
   * 落盘 → 建记录。**一个文件一条**：一条记录描述一个文件，合起来描述一批就
   * 又回到「Agent 不知道哪张图是哪个」。
   *
   * 建记录失败不回滚文件：文件已经在盘上、面板也列得出来，剩下的只是缺描述。
   * 但失败必须说出来 —— 只落文件不建记录，就是「面板看得见、Agent 查不到」。
   */
  const handleUpload = useCallback(async () => {
    if (uploading) return;
    setUploading(true);
    setError(null);
    try {
      const { open } = await import('@tauri-apps/plugin-dialog');
      const picked = await open({ multiple: true, directory: false });
      if (!picked) return;
      const sourcePaths = (Array.isArray(picked) ? picked : [picked]).filter(
        (p): p is string => typeof p === 'string' && p.length > 0,
      );
      if (sourcePaths.length === 0) return;
      const result = await fileService.copyPaths({
        sourcePaths,
        targetDir: OPS_MATERIALS_RELATIVE_DIR,
        autoRename: true,
      });
      const failures = [...result.errors];
      for (const file of result.copiedFiles) {
        try {
          await opsUpsert(workspace, { kind: 'material', path: file.targetPath });
        } catch (err) {
          failures.push(`${file.targetPath}: ${opsErrorMessage(err)}`);
        }
      }
      const kbFailures = await syncMaterialsToKb(
        fileService,
        workspace,
        result.copiedFiles.map((file) => ({ path: file.targetPath, sourcePath: file.sourcePath })),
      );
      // 先重读再报错：`load()` 开头会清掉上一次的错误，反过来写上传错误会被
      // 自己刚发起的重读抹掉。
      await load();
      // 逐文件失败不中断整批，但必须让人看见：全被拒的一批看起来和成功一模一样。
      const errorParts: string[] = [];
      if (failures.length > 0) {
        errorParts.push(
          failures.length === 1
            ? failures[0]
            : t('ops.material.copyFailed', {
                reason: failures[0],
                count: failures.length,
              }),
        );
      }
      if (kbFailures.length > 0) {
        errorParts.push(
          kbFailures.length === 1
            ? kbFailures[0]
            : t('ops.material.kbFailed', {
                reason: kbFailures[0],
                count: kbFailures.length,
              }),
        );
      }
      if (errorParts.length > 0) setError(errorParts.join(' '));
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setUploading(false);
    }
  }, [fileService, load, t, uploading, workspace]);

  /**
   * 一键分析：面板直接调多模态模型读图，逐张写回描述。
   *
   * 四条取舍：
   * - **只挑没描述的**。已经有人写过的描述不重写 —— 用户那句「折叠桌正面」
   *   是唯一的事实来源，覆盖面就跟重写一遍一样，但会把它冲掉。
   * - **只挑图片**。视频 / 音频模型读不了，塞进去只会换来一段编造。
   * - **一张一张来**。多图塞进一次请求，模型会写「四张图都是产品图」这种
   *   跨图概括，而每条描述只属于一个文件。逐张调用还让进度能一格一格往前走。
   * - **写回走面板那扇门**（`cmd_ops_upsert`，记 `noteSource: user`）。这是
   *   用户自己点的按钮，描述进台账后跟他手打的一句话同级；他随时能在输入框里
   *   改掉。文件仍然可以人工复核。
   */
  const pendingImages = useMemo(
    () =>
      rows
        .filter(({ node }) => isAnalyzableImage(node) && !(byPath.get(node.path)?.note ?? '').trim())
        .map(({ node }) => node.path),
    [rows, byPath],
  );

  const [analyzing, setAnalyzing] = useState<{ done: number; total: number } | null>(null);

  const handleAnalyze = useCallback(async () => {
    if (!tabApi || analyzing || pendingImages.length === 0) return;
    setError(null);
    setAnalyzing({ done: 0, total: pendingImages.length });
    const failures: string[] = [];
    try {
      for (let i = 0; i < pendingImages.length; i++) {
        const path = pendingImages[i];
        try {
          const data = await tabApi.apiPost<{
            success: boolean;
            data?: { text?: string };
            error?: string;
          }>('/api/admin/vision/analyze', {
            images: [path],
            prompt: t('ops.material.analyzePrompt'),
            // 面板是用户点的按钮，不经过会话的 Agent 工具开关。
            requireSessionEnablement: false,
          });
          if (!data.success) throw new Error(data.error ?? 'analysis failed');
          const note = (data.data?.text ?? '').trim().split('\n')[0]?.trim() ?? '';
          // 输入框上限 200 字，台账同宽：超出会被截成半句话。
          if (note) await opsUpsert(workspace, { kind: 'material', path, note: note.slice(0, 200) });
        } catch (err) {
          failures.push(`${path}: ${opsErrorMessage(err)}`);
        }
        setAnalyzing({ done: i + 1, total: pendingImages.length });
      }
      // 台账刷新由 Rust `ops:changed` 事件驱动（useOpsState 重读权威快照），
      // 这里不自己维护一份描述状态 —— 两套真相就是「保存后数字对不上」。
      if (failures.length === 0) toast?.success(t('ops.material.analyzeDone'));
    } finally {
      setAnalyzing(null);
    }
    if (failures.length > 0) {
      setError(
        failures.length === 1
          ? failures[0]
          : t('ops.material.analyzeFailed', { count: failures.length, reason: failures[0] }),
      );
    }
  }, [analyzing, pendingImages, t, tabApi, toast, workspace]);

  /**
   * 描述保存。输入框是**非受控**的：`key` 里带着台账里的现值，Agent 改过之后
   * 重渲染自然换成新值，不需要本地草稿与本地的「已保存」状态。
   *
   * 没记录的旧文件在这里顺手补上记录 —— 迁移代码不用写。
   */
  const saveNote = useCallback(
    async (path: string, previous: string, value: string) => {
      const note = value.trim();
      if (note === previous) return;
      try {
        await opsUpsert(workspace, { kind: 'material', path, note });
        toast?.success(t('ops.material.noteSaved'));
      } catch (err) {
        toast?.error(t('ops.toast.saveFailed', { reason: opsErrorMessage(err) }));
      }
    },
    [workspace, toast, t],
  );

  return (
    <section className="ops-card ops-c-mat">
      <div className="ops-card-head">
        <h2>{t('ops.material.title')}</h2>
        <span className="ops-sp" />
        {/* 三个按钮并排，统一用 `.ops-act.sm`（28px 一组）：同一个卡头里的控件
           高度必须一致，`.ops-ghost` 与 `.ops-act` 混排会一高一矮。动作都带字
           ——只放图标的话「刷新」和「一键分析」在第一次用的时候要靠猜。 */}
        <div className="ops-mat-actions">
          <button
            type="button"
            className="ops-act sm"
            onClick={() => void load()}
            disabled={loading || uploading}
          >
            <RefreshCw size={12} aria-hidden="true" />
            {t('ops.material.refresh')}
          </button>
          <button
            type="button"
            className="ops-act sm"
            onClick={() => void handleAnalyze()}
            disabled={loading || uploading || !tabApi || analyzing !== null || pendingImages.length === 0}
          >
            <Sparkles size={12} aria-hidden="true" />
            {analyzing
              ? t('ops.material.analyzing', { done: analyzing.done, total: analyzing.total })
              : t('ops.material.analyze')}
          </button>
          <button
            type="button"
            className="ops-act sm solid"
            onClick={() => void handleUpload()}
            disabled={uploading}
          >
            <Upload size={12} aria-hidden="true" />
            {uploading ? t('ops.material.uploading') : t('ops.material.upload')}
          </button>
        </div>
      </div>
      <p className="ops-acc-scope">{t('ops.material.hint')}</p>

      {error && <p className="ops-mat-error">{error}</p>}

      {loading ? (
        <p className="ops-empty">{t('ops.material.loading')}</p>
      ) : rows.length === 0 ? (
        <p className="ops-empty">{t('ops.material.empty')}</p>
      ) : (
        <>
          <div ref={hostRef} className="ops-mat-host">
            {/* 虚拟滚动：几千个物料时只渲染可视区那几十行。滚动条沿用面板
                自己那根（`customScrollParent`），不再套第二个滚动区。 */}
            <Virtuoso
              className="ops-mat-list"
              customScrollParent={scrollParent ?? undefined}
              data={rows}
              computeItemKey={(_index, row) => row.node.path}
              rangeChanged={handleRangeChanged}
              increaseViewportBy={{ top: 400, bottom: 800 }}
              itemContent={(index, { node, depth }) => {
                const record = byPath.get(node.path);
                // 只有文件有描述框；目录行只占前三格，第四格空着 —— 同一套网格
                // 排下来，文件名和描述框的左右缘才不会逐行跳动。
                return (
                  <MaterialRow
                    node={node}
                    depth={depth}
                    note={record?.note ?? ''}
                    noteSource={record?.noteSource ?? null}
                    thumb={thumbs[node.path]}
                    last={index === rows.length - 1}
                    onSaveNote={saveNote}
                  />
                );
              }}
            />
          </div>
          {truncated && <p className="ops-mat-truncated">{t('ops.material.truncated')}</p>}
        </>
      )}
    </section>
  );
}
