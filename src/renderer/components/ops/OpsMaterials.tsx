// 物料库：工作区 `ops/materials/` 里人投进来的原始文件 + 每个文件「这是什么」，
// 以及按商品聚合的 **SKU**（一个 SKU 可以挂多张图片和多段文本）。
//
// 为什么需要这一页：台账里的素材（`assets`）是成品，Agent 做脚本时真正要翻的
// 是原料——哪张图是产品正面、哪段视频是门店实拍。文件都在盘上，但**盘上只有
// 文件名**，Agent 读不出「IMG_2043.jpg 是折叠桌」这件事，只能靠猜或反复问人。
// 描述落在台账里（`material.note`），跨会话、跨心跳都还在。
//
// SKU 是文件之上的分组：名称/编码唯一，图片指向 `ops/materials/` 下的路径，
// 同一张图最多属于一个 SKU（Rust store 校验）；文本是规格、卖点、价格等说明。
// 删除 SKU 只拆分组，不删盘上的文件。
//
// 描述有两种来源，界面上必须分得开（`noteSource`）：人写的可以直接当事实用；
// Agent 扫出来的只是推测，下一轮不能拿它当依据。这不是洁癖——把推测显示成
// 事实，Agent 就会按着「这张图大概是产品图」去写脚本，然后出错的地方没人能追。
//
// 图片上传走 SKU 舞台里的「添加图片」：落 `ops/materials/` 并逐文件建一条台账
// 记录，再挂进该 SKU。没记录的老文件照样列在「未分组的文件」里（以盘为准），
// 人在上面写一次描述就顺手补上了记录。
//
// 文件 IO 全部经 `useWorkspaceFileService` —— 面板里禁止裸 invoke。

import {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import {
  File,
  FileText,
  Film,
  FlipHorizontal2,
  FlipVertical2,
  Folder,
  Image as ImageIcon,
  Inbox,
  Music,
  Pencil,
  Plus,
  RotateCcw,
  RotateCw,
  Trash2,
  Undo2,
  X,
} from 'lucide-react';
import { VirtuosoGrid } from 'react-virtuoso';

import type { DirectoryTreeNode } from '../../../shared/dir-types';
import type { OpsMaterial, OpsSku, OpsUpsertPayload } from '../../../shared/ops';
import { OPS_MATERIALS_RELATIVE_DIR, OPS_MATERIAL_IMAGE_MAX_EDGE } from '../../../shared/ops';
import { useWorkspaceFileService, type ImageEditOps } from '@/hooks/useWorkspaceFileService';
import { useTabApiOptional } from '@/context/TabContext';
import { useToastOptional } from '@/components/Toast';
import ConfirmDialog from '@/components/ConfirmDialog';
import OverlayBackdrop from '@/components/OverlayBackdrop';
import ContextMenu, { type ContextMenuItem } from '@/components/ContextMenu';
import { useCloseLayer } from '@/hooks/useCloseLayer';
import { opsDelete, opsErrorMessage, opsUpsert } from './opsWrite';
import { syncMaterialsToKb } from './materialKbSync';

const IMAGE_EXTS = ['png', 'jpg', 'jpeg', 'webp', 'gif', 'avif', 'bmp', 'svg'];
const VIDEO_EXTS = ['mp4', 'mov', 'webm', 'mkv', 'avi', 'm4v'];
const AUDIO_EXTS = ['mp3', 'wav', 'aac', 'ogg', 'm4a', 'flac'];
/** 能挂进 SKU 的文本文件后缀（与「添加文本文件」的选择器一致）。 */
const TEXT_EXTS = ['txt', 'md', 'markdown', 'csv'];

/**
 * 缩略图缓存比可视窗口上下各多留这么多行。
 *
 * 虚拟滚动之后不再有「前 200 张」的全局上限：请求跟着可视窗口走，滚到哪取到
 * 哪。留在窗口外的缓存会丢掉（每张 data URL 几 KB，整库留着就是几十 MB），
 * 多留一圈只是为了往回滚一两屏时不用重新解码。
 */
const THUMB_KEEP_PAD = 2;

/**
 * 未分组卡片的缩略图边长。卡片预览约 180–220 CSS px，64px 会被放大成马赛克；
 * 取 384px 覆盖 2x DPR，同时 Rust 侧会按 (path, mtime, size) 落盘缓存。
 */
const THUMB_CARD_SIZE = 384;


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

function baseName(path: string): string {
  return path.split(/[\\/]/).pop() ?? path;
}

function isImage(node: DirectoryTreeNode): boolean {
  return node.type === 'file' && IMAGE_EXTS.includes(extOf(node.name));
}

function canThumbPath(path: string): boolean {
  return THUMB_EXTS.includes(extOf(path));
}

/** 未分组文件右键分组的落点：图片进 SKU.images，文本文件进 SKU.textFiles。 */
function groupKindOf(node: DirectoryTreeNode): 'image' | 'textFile' | null {
  if (node.type !== 'file') return null;
  if (isImage(node)) return 'image';
  if (TEXT_EXTS.includes(extOf(node.name))) return 'textFile';
  return null;
}

function canThumb(node: DirectoryTreeNode): boolean {
  return node.type === 'file' && canThumbPath(node.name);
}

function nodeIcon(node: DirectoryTreeNode, size = 14) {
  if (node.type === 'dir') return <Folder size={size} aria-hidden="true" />;
  const ext = extOf(node.name);
  if (IMAGE_EXTS.includes(ext)) return <ImageIcon size={size} aria-hidden="true" />;
  if (VIDEO_EXTS.includes(ext)) return <Film size={size} aria-hidden="true" />;
  if (AUDIO_EXTS.includes(ext)) return <Music size={size} aria-hidden="true" />;
  return <File size={size} aria-hidden="true" />;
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
 * 未分组物料的 grid card。抽成 memo 组件是为了缩略图：图上百张、陆续到达，
 * 每张完成都要 setState；不 memo 的话每次都会把整张列表 reconcile 一遍
 * （几百个卡片 + input），这正是旧实现（串行读原图 + 每次全量重渲染）卡死
 * 的另一半原因。
 */
const MaterialCard = memo(function MaterialCard({
  node,
  depth,
  note,
  noteSource,
  thumb,
  selected,
  onSelect,
  onEditNote,
  onEditImage,
  onContextMenu,
  onPointerDown,
}: {
  node: DirectoryTreeNode;
  depth: number;
  note: string;
  noteSource: OpsMaterial['noteSource'] | null;
  thumb: string | undefined;
  selected: boolean;
  onSelect: (node: DirectoryTreeNode, e: ReactMouseEvent) => void;
  onEditNote: (node: DirectoryTreeNode, note: string) => void;
  onEditImage: (node: DirectoryTreeNode) => void;
  onContextMenu: (node: DirectoryTreeNode, x: number, y: number) => void;
  onPointerDown: (node: DirectoryTreeNode, e: ReactPointerEvent) => void;
}) {
  const { t } = useTranslation('chat');
  const groupable = groupKindOf(node) !== null;
  const preview = node.type === 'dir' ? (
    <Folder size={24} aria-hidden="true" />
  ) : isImage(node) && thumb ? (
    <img src={thumb} alt="" loading="lazy" decoding="async" draggable={false} />
  ) : isImage(node) ? (
    <ImageIcon size={24} aria-hidden="true" />
  ) : (
    nodeIcon(node, 24)
  );
  return (
    <div
      className={`ops-mat-card${node.type === 'dir' ? ' dir' : ''}`}
      data-depth={Math.min(depth, 3)}
      data-selected={selected ? 'true' : undefined}
      onClick={(e) => {
        if (!groupable || (e.target as HTMLElement).closest('button')) return;
        onSelect(node, e);
      }}
      onPointerDown={(e) => {
        if (!groupable) return;
        onPointerDown(node, e);
      }}
      data-groupable={groupable ? 'true' : undefined}
      onContextMenu={(e) => {
        if (node.type !== 'file') return;
        e.preventDefault();
        onContextMenu(node, e.clientX, e.clientY);
      }}
    >
      <div className="ops-mat-card-preview">
        {preview}
        {canThumbPath(node.path) && (
          <button
            type="button"
            className="ops-mat-card-edit"
            aria-label={t('ops.material.editImageNamed', { name: node.name })}
            title={t('ops.material.editImage')}
            onClick={() => onEditImage(node)}
          >
            <Pencil size={13} aria-hidden="true" />
          </button>
        )}
      </div>
      <div className="ops-mat-card-body">
        <div className="ops-mat-card-meta">
          <span className="ops-mat-card-name" title={node.name}>
            {node.name}
          </span>
          {noteSource === 'agent' && (
            <span className="ops-chip plain">{t('ops.material.noteAgent')}</span>
          )}
        </div>
        {node.type === 'file' && (
          <button
            type="button"
            className="ops-mat-note"
            data-empty={note.length === 0}
            title={note || t('ops.material.notePh')}
            aria-label={t('ops.material.noteLabel', { name: node.name })}
            onClick={() => onEditNote(node, note)}
          >
            <span>{note || t('ops.material.notePh')}</span>
          </button>
        )}
      </div>
    </div>
  );
});

/**
 * 卡片描述的修改弹窗。卡片本身只有 30px 一行，长描述放不下也改不了；
 * 点卡片上的描述打开这里，整段可读可改。保存失败不关窗，草稿还在。
 */
const NoteEditDialog = memo(function NoteEditDialog({
  name,
  initial,
  onSave,
  onClose,
}: {
  name: string;
  initial: string;
  onSave: (value: string) => Promise<boolean>;
  onClose: () => void;
}) {
  const { t } = useTranslation('chat');
  const [draft, setDraft] = useState(initial);
  const [saving, setSaving] = useState(false);

  useCloseLayer(() => {
    if (!saving) onClose();
    return true;
  }, 300);

  const submit = useCallback(async () => {
    if (saving) return;
    setSaving(true);
    try {
      const ok = await onSave(draft);
      if (ok) onClose();
    } finally {
      setSaving(false);
    }
  }, [draft, onClose, onSave, saving]);

  return createPortal(
    <OverlayBackdrop onClose={saving ? undefined : onClose} className="z-[300] px-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t('ops.material.editNoteTitle')}
        className="ops-form"
        onKeyDown={(e) => {
          if (e.key === 'Escape' && !saving) {
            e.preventDefault();
            onClose();
          } else if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
            e.preventDefault();
            void submit();
          }
        }}
      >
        <div className="ops-form-head">
          <h2>{t('ops.material.editNoteTitle')}</h2>
        </div>
        <label className="ops-field">
          <span className="ops-mat-note-file" title={name}>{name}</span>
          <textarea
            className="ops-input"
            rows={4}
            maxLength={200}
            autoFocus
            value={draft}
            placeholder={t('ops.material.notePh')}
            aria-label={t('ops.material.noteLabel', { name })}
            onChange={(e) => setDraft(e.target.value)}
          />
        </label>
        <div className="ops-form-actions">
          <button type="button" className="ops-act" disabled={saving} onClick={onClose}>
            {t('ops.material.cancel')}
          </button>
          <button type="button" className="ops-act solid" disabled={saving} onClick={() => void submit()}>
            {t('ops.material.save')}
          </button>
        </div>
      </div>
    </OverlayBackdrop>,
    document.body,
  );
});

/**
 * 图片编辑弹窗：旋转 / 翻转 / 缩放 / 色温 / 亮度 / 对比度 / 饱和度。
 *
 * 预览只在 1024px 缩略图上用 canvas 模拟同一套像素算法（与 Rust
 * `image_edit.rs` 参数和顺序一致），真正落盘由 Rust 解码原图处理并原子写回，
 * 避免把原图 base64 经 IPC 来回传。
 */
const DEFAULT_IMAGE_OPS: ImageEditOps = {
  rotate: 0,
  flipHorizontal: false,
  flipVertical: false,
  scale: 100,
  temperature: 0,
  brightness: 0,
  contrast: 0,
  saturation: 0,
};

const IMAGE_PREVIEW_W = 520;
const IMAGE_PREVIEW_H = 340;

function clampPercent(value: number): number {
  return Math.max(-100, Math.min(100, value));
}

/** 与 Rust `apply_color_ops` 保持同一公式和顺序，保证预览 = 保存结果。 */
function applyImageAdjustments(image: ImageData, ops: ImageEditOps): void {
  const data = image.data;
  const temp = clampPercent(ops.temperature) / 100;
  const rMul = 1 + 0.3 * temp;
  const bMul = 1 - 0.3 * temp;
  const brightness = (clampPercent(ops.brightness) / 100) * 96;
  const contrast = 1 + clampPercent(ops.contrast) / 100;
  const saturation = 1 + clampPercent(ops.saturation) / 100;

  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] === 0) continue;
    let r = data[i] * rMul;
    let g = data[i + 1];
    let b = data[i + 2] * bMul;
    r += brightness;
    g += brightness;
    b += brightness;
    r = (r - 127.5) * contrast + 127.5;
    g = (g - 127.5) * contrast + 127.5;
    b = (b - 127.5) * contrast + 127.5;
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    r = lum + (r - lum) * saturation;
    g = lum + (g - lum) * saturation;
    b = lum + (b - lum) * saturation;
    data[i] = Math.max(0, Math.min(255, Math.round(r)));
    data[i + 1] = Math.max(0, Math.min(255, Math.round(g)));
    data[i + 2] = Math.max(0, Math.min(255, Math.round(b)));
  }
}

const RangeField = memo(function RangeField({
  label,
  min,
  max,
  step = 1,
  value,
  suffix = '',
  signed = false,
  disabled,
  onChange,
}: {
  label: string;
  min: number;
  max: number;
  step?: number;
  value: number;
  suffix?: string;
  signed?: boolean;
  disabled?: boolean;
  onChange: (value: number) => void;
}) {
  const display = `${signed && value > 0 ? '+' : ''}${value}${suffix}`;
  return (
    <label className="ops-image-range">
      <span className="ops-image-range-label">{label}</span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        aria-label={label}
        onChange={(e) => onChange(Number(e.currentTarget.value))}
      />
      <span className="ops-image-range-value">{display}</span>
    </label>
  );
});

const ImageEditDialog = memo(function ImageEditDialog({
  path,
  name,
  fileService,
  onSave,
  onClose,
}: {
  path: string;
  name: string;
  fileService: ReturnType<typeof useWorkspaceFileService>;
  onSave: (ops: ImageEditOps) => Promise<boolean>;
  onClose: () => void;
}) {
  const { t } = useTranslation('chat');
  const [ops, setOps] = useState<ImageEditOps>(DEFAULT_IMAGE_OPS);
  const [source, setSource] = useState<HTMLImageElement | null>(null);
  const [previewFailed, setPreviewFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useCloseLayer(() => {
    if (!saving) onClose();
    return true;
  }, 300);

  useEffect(() => {
    let cancelled = false;
    setSource(null);
    setPreviewFailed(false);
    void fileService
      .readThumbnail({ path, size: 1024 })
      .then(
        ({ dataUrl }) =>
          new Promise<HTMLImageElement>((resolve, reject) => {
            const img = new Image();
            img.onload = () => resolve(img);
            img.onerror = () => reject(new Error('image load failed'));
            img.src = dataUrl;
          }),
      )
      .then((img) => {
        if (!cancelled) setSource(img);
      })
      .catch(() => {
        if (!cancelled) setPreviewFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [fileService, path]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !source) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const naturalW = source.naturalWidth;
    const naturalH = source.naturalHeight;
    if (!naturalW || !naturalH) return;

    const rotated = ((ops.rotate % 360) + 360) % 360 % 180 !== 0;
    const viewW = rotated ? naturalH : naturalW;
    const viewH = rotated ? naturalW : naturalH;
    const fit = Math.min(IMAGE_PREVIEW_W / viewW, IMAGE_PREVIEW_H / viewH) * 0.9 * (ops.scale / 100);

    ctx.clearRect(0, 0, IMAGE_PREVIEW_W, IMAGE_PREVIEW_H);
    ctx.save();
    ctx.translate(IMAGE_PREVIEW_W / 2, IMAGE_PREVIEW_H / 2);
    ctx.rotate((ops.rotate * Math.PI) / 180);
    ctx.scale((ops.flipHorizontal ? -1 : 1) * fit, (ops.flipVertical ? -1 : 1) * fit);
    ctx.drawImage(source, -naturalW / 2, -naturalH / 2);
    ctx.restore();

    try {
      const frame = ctx.getImageData(0, 0, IMAGE_PREVIEW_W, IMAGE_PREVIEW_H);
      applyImageAdjustments(frame, ops);
      ctx.putImageData(frame, 0, 0);
    } catch {
      // 理论上 data URL 不会污染 canvas；失败时保留几何预览即可。
    }
  }, [ops, source]);

  const patch = useCallback((next: Partial<ImageEditOps>) => {
    setOps((prev) => ({ ...prev, ...next }));
  }, []);

  const isDefault = useMemo(
    () => (Object.keys(DEFAULT_IMAGE_OPS) as (keyof ImageEditOps)[]).every(
      (key) => ops[key] === DEFAULT_IMAGE_OPS[key],
    ),
    [ops],
  );

  const submit = useCallback(async () => {
    if (saving) return;
    setSaving(true);
    try {
      const ok = await onSave(ops);
      if (ok) onClose();
    } finally {
      setSaving(false);
    }
  }, [onClose, onSave, ops, saving]);

  return createPortal(
    <OverlayBackdrop onClose={saving ? undefined : onClose} className="z-[300] px-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t('ops.material.editImageTitle')}
        className="ops-form ops-image-edit"
        onKeyDown={(e) => {
          if (e.key === 'Escape' && !saving) {
            e.preventDefault();
            onClose();
          } else if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
            e.preventDefault();
            void submit();
          }
        }}
      >
        <div className="ops-form-head">
          <h2 title={name}>{t('ops.material.editImageTitle')}</h2>
        </div>
        <div className="ops-image-stage">
          <canvas
            ref={canvasRef}
            width={IMAGE_PREVIEW_W}
            height={IMAGE_PREVIEW_H}
            className="ops-image-canvas"
          />
          {!source && !previewFailed && (
            <span className="ops-image-stage-msg">{t('ops.material.loading')}</span>
          )}
          {previewFailed && (
            <span className="ops-image-stage-msg">{t('ops.material.previewFailed')}</span>
          )}
        </div>
        <div className="ops-image-tools">
          <button
            type="button"
            className="ops-act sm"
            aria-label={t('ops.material.rotateLeft')}
            title={t('ops.material.rotateLeft')}
            disabled={saving}
            onClick={() => patch({ rotate: (ops.rotate + 270) % 360 })}
          >
            <RotateCcw size={14} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="ops-act sm"
            aria-label={t('ops.material.rotateRight')}
            title={t('ops.material.rotateRight')}
            disabled={saving}
            onClick={() => patch({ rotate: (ops.rotate + 90) % 360 })}
          >
            <RotateCw size={14} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="ops-act sm"
            aria-label={t('ops.material.flipHorizontal')}
            title={t('ops.material.flipHorizontal')}
            disabled={saving}
            onClick={() => patch({ flipHorizontal: !ops.flipHorizontal })}
          >
            <FlipHorizontal2 size={14} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="ops-act sm"
            aria-label={t('ops.material.flipVertical')}
            title={t('ops.material.flipVertical')}
            disabled={saving}
            onClick={() => patch({ flipVertical: !ops.flipVertical })}
          >
            <FlipVertical2 size={14} aria-hidden="true" />
          </button>
          <span className="ops-sp" />
          <button
            type="button"
            className="ops-act sm"
            disabled={saving || isDefault}
            onClick={() => setOps(DEFAULT_IMAGE_OPS)}
          >
            <Undo2 size={14} aria-hidden="true" />
            {t('ops.material.reset')}
          </button>
        </div>
        <div className="ops-image-sliders">
          <RangeField
            label={t('ops.material.scale')}
            min={50}
            max={200}
            value={ops.scale}
            suffix="%"
            disabled={saving}
            onChange={(scale) => patch({ scale })}
          />
          <RangeField
            label={t('ops.material.temperature')}
            min={-100}
            max={100}
            value={ops.temperature}
            signed
            disabled={saving}
            onChange={(temperature) => patch({ temperature })}
          />
          <RangeField
            label={t('ops.material.brightness')}
            min={-100}
            max={100}
            value={ops.brightness}
            signed
            disabled={saving}
            onChange={(brightness) => patch({ brightness })}
          />
          <RangeField
            label={t('ops.material.contrast')}
            min={-100}
            max={100}
            value={ops.contrast}
            signed
            disabled={saving}
            onChange={(contrast) => patch({ contrast })}
          />
          <RangeField
            label={t('ops.material.saturation')}
            min={-100}
            max={100}
            value={ops.saturation}
            signed
            disabled={saving}
            onChange={(saturation) => patch({ saturation })}
          />
        </div>
        <div className="ops-form-actions">
          <button type="button" className="ops-act" disabled={saving} onClick={onClose}>
            {t('ops.material.cancel')}
          </button>
          <button
            type="button"
            className="ops-act solid"
            disabled={saving}
            onClick={() => void submit()}
          >
            {saving ? t('ops.material.saving') : t('ops.material.save')}
          </button>
        </div>
      </div>
    </OverlayBackdrop>,
    document.body,
  );
});

/**
 * 当前 SKU 的舞台：大图 + 图注 + 缩略图切换 + 右侧产品要点。
 *
 * 图片/文本编辑都是非受控 + key 带现值，和后端台账对齐：保存后由 `ops:changed`
 * 触发父级重读快照，输入框自然换成权威值。
 */
const SkuStage = memo(function SkuStage({
  sku,
  byPath,
  thumbs,
  fileService,
  busy,
  analyzingTextFile,
  canAnalyzeText,
  imageRevision,
  onRename,
  onAddImages,
  onEditImage,
  onRemoveImage,
  onAddTextFile,
  onRemoveTextFile,
  onSaveNote,
  onSaveText,
  onRemoveText,
  onAddText,
  onDelete,
}: {
  sku: OpsSku;
  byPath: Map<string, OpsMaterial>;
  thumbs: Record<string, string>;
  fileService: ReturnType<typeof useWorkspaceFileService>;
  busy: boolean;
  analyzingTextFile: boolean;
  canAnalyzeText: boolean;
  imageRevision: number;
  onRename: (sku: OpsSku, name: string) => void;
  onAddImages: (sku: OpsSku) => void;
  onEditImage: (path: string) => void;
  onRemoveImage: (sku: OpsSku, path: string) => void;
  onAddTextFile: (sku: OpsSku) => void;
  onRemoveTextFile: (sku: OpsSku, path: string) => void;
  onSaveNote: (path: string, previous: string, value: string) => void;
  onSaveText: (sku: OpsSku, index: number, previous: string, value: string) => void;
  onRemoveText: (sku: OpsSku, index: number) => void;
  onAddText: (sku: OpsSku, value: string) => void;
  onDelete: (sku: OpsSku) => void;
}) {
  const { t } = useTranslation('chat');
  const [selectedImage, setSelectedImage] = useState<string | null>(sku.images[0] ?? null);
  const [largeThumb, setLargeThumb] = useState<{ path: string; url: string } | null>(null);
  const [draft, setDraft] = useState('');

  // 选中的图被移除 / 换 SKU 时自动回到第一张，不保留悬空路径。
  const activeImage =
    selectedImage && sku.images.includes(selectedImage) ? selectedImage : (sku.images[0] ?? null);
  const activeName = activeImage ? baseName(activeImage) : '';
  const record = activeImage ? byPath.get(activeImage) : undefined;
  const note = record?.note ?? '';
  const noteSource = record?.noteSource ?? null;

  // 大图单独取 512px 缩略图：列表里的 64px 放大到舞台会糊成马赛克。
  // 失败时回落到列表缩略图 / 占位图标，不打断编辑。
  useEffect(() => {
    if (!activeImage || !canThumbPath(activeImage)) return;
    let cancelled = false;
    void fileService
      .readThumbnail({ path: activeImage, size: 512 })
      .then(({ dataUrl }) => {
        if (!cancelled) setLargeThumb({ path: activeImage, url: dataUrl });
      })
      .catch(() => {
        // 解码失败 / 不是真图片：留占位图标。
      });
    return () => {
      cancelled = true;
    };
  }, [activeImage, fileService, imageRevision]);

  // 大图按路径绑定：切图后旧请求即使晚到，也不会盖到新图上。
  const mainImage = activeImage
    ? (largeThumb?.path === activeImage ? largeThumb.url : thumbs[activeImage])
    : undefined;

  return (
    <section className="ops-sku-stage" aria-label={t('ops.material.stageLabel')}>
      <header className="ops-sku-stage-head">
        <div className="ops-sku-stage-title">
          <input
            key={`${sku.id}:${sku.name}`}
            className="ops-sku-name-input"
            defaultValue={sku.name}
            maxLength={120}
            aria-label={t('ops.material.skuRenameLabel')}
            onBlur={(e) => {
              const next = e.currentTarget.value.trim();
              if (!next) {
                e.currentTarget.value = sku.name;
                return;
              }
              if (next !== sku.name) onRename(sku, next);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') e.currentTarget.blur();
            }}
          />
          <div className="ops-sku-stage-sub">
            {t('ops.material.skuStageMeta', {
              images: sku.images.length,
              texts: sku.texts.length,
            })}
          </div>
        </div>
        <div className="ops-sku-stage-actions">
          <button
            type="button"
            className="ops-act sm"
            onClick={() => onAddImages(sku)}
            disabled={busy}
          >
            <Plus size={14} aria-hidden="true" />
            {t('ops.material.addImage')}
          </button>
          <button
            type="button"
            className="ops-act sm del"
            onClick={() => onDelete(sku)}
            disabled={busy}
          >
            <Trash2 size={14} aria-hidden="true" />
            {t('ops.material.deleteSku')}
          </button>
        </div>
      </header>

      <div className="ops-sku-stage-body">
        <div className="ops-sku-gallery">
          <div className="ops-sku-main">
            {activeImage ? (
              canThumbPath(activeImage) && mainImage ? (
                <img src={mainImage} alt="" decoding="async" />
              ) : (
                <span className="ops-sku-main-fallback" aria-hidden="true">
                  <ImageIcon size={36} />
                </span>
              )
            ) : (
              <span className="ops-sku-main-fallback">
                <ImageIcon size={36} aria-hidden="true" />
                <span>{t('ops.material.noImages')}</span>
              </span>
            )}
            {activeImage && (
              <span className="ops-sku-cover-tag">
                {t('ops.material.coverTag', { name: activeName })}
              </span>
            )}
            {activeImage && canThumbPath(activeImage) && (
              <button
                type="button"
                className="ops-sku-round-tool edit"
                aria-label={t('ops.material.editImageNamed', { name: activeName })}
                title={t('ops.material.editImage')}
                onClick={() => onEditImage(activeImage)}
                disabled={busy}
              >
                <Pencil size={14} aria-hidden="true" />
              </button>
            )}
            {activeImage && (
              <button
                type="button"
                className="ops-sku-round-tool"
                aria-label={t('ops.material.removeImage', { name: activeName })}
                onClick={() => onRemoveImage(sku, activeImage)}
                disabled={busy}
              >
                <X size={14} aria-hidden="true" />
              </button>
            )}
          </div>

          {activeImage && (
            <div className="ops-sku-caption-row">
              <span className="ops-sku-caption-icon" aria-hidden="true">
                <FileText size={14} />
              </span>
              <label className="ops-sku-caption-field">
                <input
                  key={`${activeImage}:${note}:${noteSource ?? ''}`}
                  defaultValue={note}
                  placeholder={t('ops.material.notePh')}
                  maxLength={200}
                  aria-label={t('ops.material.noteLabel', { name: activeName })}
                  onBlur={(e) => onSaveNote(activeImage, note, e.currentTarget.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') e.currentTarget.blur();
                  }}
                />
                {noteSource === 'agent' && (
                  <span className="ops-chip plain">{t('ops.material.noteAgent')}</span>
                )}
              </label>
            </div>
          )}

          {sku.images.length > 0 && (
            <div className="ops-sku-thumbs">
              {sku.images.map((path) => {
                const name = baseName(path);
                const thumb = thumbs[path];
                return (
                  <button
                    key={path}
                    type="button"
                    className="ops-sku-thumb-btn"
                    aria-pressed={path === activeImage}
                    title={name}
                    onClick={() => setSelectedImage(path)}
                  >
                    {canThumbPath(path) && thumb ? (
                      <img src={thumb} alt="" loading="lazy" decoding="async" />
                    ) : (
                      <ImageIcon size={20} aria-hidden="true" />
                    )}
                    <span className="ops-sku-thumb-name">{name}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <aside className="ops-sku-notes" aria-label={t('ops.material.notesTitle')}>
          <div className="ops-sku-notes-head">
            <h4>{t('ops.material.notesTitle')}</h4>
            <span className="ops-sku-notes-count">
              {t('ops.material.notesCount', { count: sku.texts.length })}
            </span>
          </div>
          <div className="ops-sku-note-list">
            {sku.texts.map((text, index) => (
              <div className="ops-sku-note-item" key={`${sku.id}:${index}:${text}`}>
                <input
                  className="ops-sku-note-input"
                  defaultValue={text}
                  maxLength={500}
                  aria-label={t('ops.material.skuTextLabel', { index: index + 1 })}
                  onBlur={(e) => {
                    const next = e.currentTarget.value.trim();
                    if (!next) {
                      e.currentTarget.value = text;
                      return;
                    }
                    if (next !== text) onSaveText(sku, index, text, next);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') e.currentTarget.blur();
                  }}
                />
                <button
                  type="button"
                  className="ops-sku-note-x"
                  aria-label={t('ops.material.removeText', { index: index + 1 })}
                  onClick={() => onRemoveText(sku, index)}
                  disabled={busy}
                >
                  <X size={14} aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>

          {(sku.textFiles?.length ?? 0) > 0 && (
            <div className="ops-sku-text-files">
              {sku.textFiles.map((path) => {
                const name = baseName(path);
                return (
                  <div className="ops-sku-text-file" key={path}>
                    <FileText size={14} aria-hidden="true" />
                    <span className="ops-sku-text-file-name" title={path}>
                      {name}
                    </span>
                    <button
                      type="button"
                      className="ops-sku-note-x"
                      aria-label={t('ops.material.removeTextFile', { name })}
                      onClick={() => onRemoveTextFile(sku, path)}
                      disabled={busy}
                    >
                      <X size={14} aria-hidden="true" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          <div className="ops-sku-text-file-add">
            <button
              type="button"
              className="ops-act sm"
              onClick={() => onAddTextFile(sku)}
              disabled={busy || analyzingTextFile || !canAnalyzeText}
            >
              <FileText size={14} aria-hidden="true" />
              {analyzingTextFile
                ? t('ops.material.analyzingTextFile')
                : t('ops.material.addTextFile')}
            </button>
          </div>

          <form
            className="ops-sku-note-add"
            onSubmit={(e) => {
              e.preventDefault();
              const next = draft.trim();
              if (!next) return;
              onAddText(sku, next);
              setDraft('');
            }}
          >
            <input
              className="ops-sku-note-add-input"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={t('ops.material.skuTextPh')}
              maxLength={500}
              aria-label={t('ops.material.skuTextAddLabel', { name: sku.name })}
            />
            <button
              type="submit"
              className="ops-sku-note-add-btn"
              aria-label={t('ops.material.addText')}
              disabled={busy || !draft.trim()}
            >
              <Plus size={14} aria-hidden="true" />
            </button>
          </form>
        </aside>
      </div>
    </section>
  );
});

export function OpsMaterials({
  workspace,
  materials,
  skus = [],
}: {
  workspace: string;
  /** 台账里的物料记录。**盘是权威**：盘上有、台账没有的文件照样列出来。 */
  materials: OpsMaterial[];
  /** 台账里的 SKU 分组。 */
  skus?: OpsSku[];
}) {
  const { t } = useTranslation('chat');
  const fileService = useWorkspaceFileService(workspace);
  const toast = useToastOptional();
  // Tab 作用域的 sidecar：文本文件拆解走本 Tab 的模型配置。面板只在 Chat 里挂；
  // 不在 Tab 内时按钮禁用，而不是发一个会落到 Global Sidecar 的请求。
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
   * 缩略图懒加载队列（固定 4 路 worker，不随可视区间变化而重建）。
   *
   * 以前每个区间变化都起一组新 worker 并在 cleanup 里 cancel：滚动时旧请求
   * 的结果被丢掉、同一张图又被新区间重复请求，Rust 端解码次数翻倍。现在
   * worker 池只建一次，区间变化只更新 `keep`；在途请求完成时若仍在窗口内
   * 就落缓存，不在窗口内则丢弃并释放去重标记。
   */
  const thumbPool = useRef({
    queue: [] as string[],
    pending: new Set<string>(),
    workers: 0,
    mounted: true,
    keep: new Set<string>(),
  });
  /**
   * 虚拟列表当前渲染的区间。默认给一屏的量：jsdom 里 Virtuoso 量不出高度、
   * 不报 `rangeChanged`，首屏这几行得靠自己先要一遍。
   *
   * 这个区间就是缩略图的懒加载边界：只有 Virtuoso 真正渲染出来的行才取图。
   * 初始值别给太大 —— 它会在 Virtuoso 首次量高之前直接触发一批解码。
   */
  const [range, setRange] = useState({ start: 0, end: 7 });

  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [creatingSku, setCreatingSku] = useState(false);
  const [newSkuName, setNewSkuName] = useState('');
  const [creating, setCreating] = useState(false);
  const [analyzingSkuTextFile, setAnalyzingSkuTextFile] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<OpsSku | null>(null);
  const [editingNote, setEditingNote] = useState<{ node: DirectoryTreeNode; note: string } | null>(null);
  const [editingImage, setEditingImage] = useState<string | null>(null);
  /** 图片编辑保存后 +1，触发缩略图/大图 effect 重新取图（路径没变）。 */
  const [imageRevision, setImageRevision] = useState(0);
  /** 每张图的编辑代数：在途旧请求晚到时不覆盖编辑后的新缩略图。 */
  const thumbVersion = useRef<Record<string, number>>({});
  const [cardMenu, setCardMenu] = useState<{
    node: DirectoryTreeNode;
    x: number;
    y: number;
  } | null>(null);
  const [selectedPaths, setSelectedPaths] = useState<Set<string>>(() => new Set());
  const selectionAnchorRef = useRef<string | null>(null);
  const dragCleanupRef = useRef<(() => void) | null>(null);
  const suppressClickRef = useRef(false);
  const [dragState, setDragState] = useState<{
    x: number;
    y: number;
    label: string;
  } | null>(null);
  const [dropTargetSkuId, setDropTargetSkuId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const byPath = useMemo(() => {
    const map = new Map<string, OpsMaterial>();
    // 同一路径理论上有且只有一条（store 校验唯一），重复时后写的覆盖先写的。
    for (const material of materials) map.set(material.path, material);
    return map;
  }, [materials]);

  const assignedPaths = useMemo(
    () => new Set(skus.flatMap((sku) => [...sku.images, ...(sku.textFiles ?? [])])),
    [skus],
  );

  /** SKU 里的图片已经归组，未分组列表里不再重复列出。 */
  const visibleRows = useMemo(() => {
    if (skus.length === 0) return rows;
    return rows.filter(
      (row) => row.node.type === 'dir' || !assignedPaths.has(row.node.path),
    );
  }, [assignedPaths, rows, skus.length]);

  /** 选中的 SKU；选「未分组」或没有 SKU 时为 null。 */
  const activeSku = useMemo(() => {
    if (selectedKey === 'ungrouped') return null;
    if (selectedKey?.startsWith('sku:')) {
      const id = selectedKey.slice(4);
      const found = skus.find((sku) => sku.id === id);
      if (found) return found;
    }
    return skus[0] ?? null;
  }, [selectedKey, skus]);
  const showEmpty = rows.length === 0 && skus.length === 0;
  const viewingInbox = activeSku === null && !showEmpty;

  /** 切换 SKU / 未分组视图时清掉旧选择，避免把看不见的卡片一起拖走。 */
  useEffect(() => {
    setSelectedPaths((prev) => (prev.size === 0 ? prev : new Set()));
    selectionAnchorRef.current = null;
  }, [selectedKey]);

  useEffect(() => () => dragCleanupRef.current?.(), []);

  const releaseThumbs = useCallback(() => {
    requested.current.clear();
    thumbPool.current.queue.length = 0;
    thumbPool.current.pending.clear();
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

  /**
   * 只给当前真正会显示的东西取缩略图：
   *  - 索引里每个 SKU 的首图（封面）
   *  - 当前 SKU 的全部图片（舞台 + 缩略条）
   *  - 仅在「未分组」视图下，可视窗口 ± `THUMB_KEEP_PAD` 内的文件
   *
   * 以前无条件把未分组窗口也带上：默认打开的是首个 SKU，未分组列表根本没显示，
   * 却先解码几十张图，大库一进来就卡住。
   */
  const thumbPaths = useMemo(() => {
    const paths = new Set<string>();
    for (const sku of skus) {
      const cover = sku.images[0];
      if (cover && canThumbPath(cover)) paths.add(cover);
    }
    if (activeSku) {
      for (const path of activeSku.images) {
        if (canThumbPath(path)) paths.add(path);
      }
    }
    if (viewingInbox) {
      const from = Math.max(0, range.start - THUMB_KEEP_PAD);
      const to = Math.min(visibleRows.length, range.end + 1 + THUMB_KEEP_PAD);
      for (const row of visibleRows.slice(from, to)) {
        if (canThumb(row.node)) paths.add(row.node.path);
      }
    }
    return Array.from(paths);
  }, [activeSku, viewingInbox, visibleRows, range, skus]);

  /** 4 路 worker 池：Rust 每张要解码 + 缩放（几十毫秒），串行排一屏要几秒；
   * 全开又会把 IPC 和磁盘打满。每张完成只改自己那一格，配合 `MaterialRow`
   * 的 memo，只有这一行重渲染。 */
  const pumpRef = useRef<() => void>(() => {});
  const pumpThumbs = useCallback(() => {
    const pool = thumbPool.current;
    while (pool.workers < 4 && pool.queue.length > 0) {
      pool.workers += 1;
      void (async () => {
        try {
          while (pool.mounted && pool.queue.length > 0) {
            const path = pool.queue.shift()!;
            if (!pool.keep.has(path)) {
              pool.pending.delete(path);
              requested.current.delete(path);
              continue;
            }
            const version = thumbVersion.current[path] ?? 0;
            try {
              const { dataUrl } = await fileService.readThumbnail({
                path,
                size: THUMB_CARD_SIZE,
              });
              if ((thumbVersion.current[path] ?? 0) !== version) continue;
              pool.pending.delete(path);
              if (!pool.mounted) return;
              if (!pool.keep.has(path)) {
                requested.current.delete(path);
                continue;
              }
              setThumbs((prev) => ({ ...prev, [path]: dataUrl }));
            } catch {
              if ((thumbVersion.current[path] ?? 0) !== version) continue;
              pool.pending.delete(path);
              // 超大 / 解码失败 / 不是真图片：留图标，不打扰用户。
              if (!pool.keep.has(path)) requested.current.delete(path);
            }
          }
        } finally {
          pool.workers -= 1;
          if (pool.mounted && pool.workers < 4 && pool.queue.length > 0) {
            pumpRef.current();
          }
        }
      })();
    }
  }, [fileService]);
  pumpRef.current = pumpThumbs;

  useEffect(() => {
    const pool = thumbPool.current;
    pool.mounted = true;
    return () => {
      pool.mounted = false;
      pool.queue.length = 0;
    };
  }, []);

  /** 图片行的缩略图。逐张加载、逐张失败静默降级 —— 一张坏图不该让整库报错。 */
  useEffect(() => {
    // 缓存只留这个窗口：滚过几千张之后，整库的 data URL 都在内存里会到几十 MB。
    const pool = thumbPool.current;
    const requestedSet = requested.current;
    const keep = new Set(thumbPaths);
    pool.keep = keep;
    setThumbs((prev) => {
      if (!Object.keys(prev).some((path) => !keep.has(path))) return prev;
      const next: Record<string, string> = {};
      for (const path of thumbPaths) {
        const cached = prev[path];
        if (cached) next[path] = cached;
      }
      return next;
    });
    for (const path of requestedSet) {
      if (!keep.has(path) && !pool.pending.has(path)) requestedSet.delete(path);
    }
    for (const path of thumbPaths) {
      if (requestedSet.has(path)) continue;
      requestedSet.add(path);
      pool.pending.add(path);
      pool.queue.push(path);
    }
    pumpThumbs();
  }, [pumpThumbs, thumbPaths, imageRevision]);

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
   *
   * 传了 `targetSku` 时，新文件同时挂进该 SKU 的 `images`。
   */
  const importFiles = useCallback(
    async (targetSku: OpsSku) => {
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
          maxImageEdge: OPS_MATERIAL_IMAGE_MAX_EDGE,
        });
        const failures = [...result.errors];
        for (const file of result.copiedFiles) {
          try {
            await opsUpsert(workspace, { kind: 'material', path: file.targetPath });
          } catch (err) {
            failures.push(`${file.targetPath}: ${opsErrorMessage(err)}`);
          }
        }
        if (result.copiedFiles.length > 0) {
          const nextImages = Array.from(
            new Set([...targetSku.images, ...result.copiedFiles.map((file) => file.targetPath)]),
          );
          try {
            await opsUpsert(workspace, { kind: 'sku', id: targetSku.id, images: nextImages });
          } catch (err) {
            failures.push(`${targetSku.name}: ${opsErrorMessage(err)}`);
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
    },
    [fileService, load, t, uploading, workspace],
  );

  /**
   * 描述保存。输入框是**非受控**的：`key` 里带着台账里的现值，Agent 改过之后
   * 重渲染自然换成新值，不需要本地草稿与本地的「已保存」状态。
   *
   * 没记录的旧文件在这里顺手补上记录 —— 迁移代码不用写。
   */
  const saveNote = useCallback(
    async (path: string, previous: string, value: string): Promise<boolean> => {
      const note = value.trim();
      if (note === previous) return true;
      try {
        await opsUpsert(workspace, { kind: 'material', path, note });
        toast?.success(t('ops.material.noteSaved'));
        return true;
      } catch (err) {
        toast?.error(t('ops.toast.saveFailed', { reason: opsErrorMessage(err) }));
        return false;
      }
    },
    [workspace, toast, t],
  );

  const handleEditNote = useCallback((node: DirectoryTreeNode, note: string) => {
    setEditingNote({ node, note });
  }, []);

  const openImageEditor = useCallback((path: string) => {
    setEditingImage(path);
  }, []);

  const handleCardEditImage = useCallback(
    (node: DirectoryTreeNode) => openImageEditor(node.path),
    [openImageEditor],
  );

  const handleImageSave = useCallback(
    async (path: string, ops: ImageEditOps): Promise<boolean> => {
      try {
        await fileService.editImage({ path, ops });
      } catch (err) {
        toast?.error(t('ops.toast.saveFailed', { reason: opsErrorMessage(err) }));
        return false;
      }
      thumbVersion.current[path] = (thumbVersion.current[path] ?? 0) + 1;
      requested.current.delete(path);
      thumbPool.current.pending.delete(path);
      setThumbs((prev) => {
        if (!(path in prev)) return prev;
        const next = { ...prev };
        delete next[path];
        return next;
      });
      setImageRevision((value) => value + 1);
      toast?.success(t('ops.material.imageSaved'));
      return true;
    },
    [fileService, toast, t],
  );

  const handleCardContextMenu = useCallback(
    (node: DirectoryTreeNode, x: number, y: number) => {
      setCardMenu({ node, x, y });
    },
    [],
  );

  const handleGroupNodesToSku = useCallback(
    async (nodes: DirectoryTreeNode[], sku: OpsSku) => {
      const groupable = nodes.filter((node) => groupKindOf(node) !== null);
      if (groupable.length === 0) return;
      const images = new Set(sku.images);
      const textFiles = new Set(sku.textFiles ?? []);
      for (const node of groupable) {
        if (groupKindOf(node) === 'image') images.add(node.path);
        else textFiles.add(node.path);
      }
      try {
        await opsUpsert(workspace, {
          kind: 'sku',
          id: sku.id,
          images: Array.from(images),
          textFiles: Array.from(textFiles),
        });
        const grouped = new Set(groupable.map((node) => node.path));
        setSelectedPaths((prev) => {
          const next = new Set(prev);
          for (const path of grouped) next.delete(path);
          return next;
        });
        toast?.success(t('ops.material.groupedToSku', { sku: sku.name }));
      } catch (err) {
        toast?.error(t('ops.toast.saveFailed', { reason: opsErrorMessage(err) }));
      }
    },
    [workspace, toast, t],
  );

  const handleSelectCard = useCallback(
    (node: DirectoryTreeNode, e: ReactMouseEvent) => {
      if (groupKindOf(node) === null) return;
      const isMeta = e.metaKey || e.ctrlKey;
      if (e.shiftKey && selectionAnchorRef.current) {
        const paths = visibleRows
          .map((row) => row.node)
          .filter((item) => groupKindOf(item) !== null)
          .map((item) => item.path);
        const anchor = paths.indexOf(selectionAnchorRef.current);
        const current = paths.indexOf(node.path);
        if (anchor >= 0 && current >= 0) {
          const from = Math.min(anchor, current);
          const to = Math.max(anchor, current);
          setSelectedPaths(new Set(paths.slice(from, to + 1)));
          return;
        }
      }
      selectionAnchorRef.current = node.path;
      if (isMeta) {
        setSelectedPaths((prev) => {
          const next = new Set(prev);
          if (next.has(node.path)) next.delete(node.path);
          else next.add(node.path);
          return next;
        });
      } else {
        setSelectedPaths(new Set([node.path]));
      }
    },
    [visibleRows],
  );

  /**
   * 内部拖拽用 pointer 事件而不是 HTML5 DnD：Tauri 的 dragDropEnabled 会在
   * WebView 原生层截走拖拽（把卡片里的 data URL 当成本地文件路径丢给
   * tauri://drag-drop，聊天输入区收到后报「没有文件被成功复制」），
   * HTML5 drop 根本到不了 SKU 索引。这里自己跟踪指针并命中 [data-sku-drop-id]。
   */
  const handleCardPointerDown = useCallback(
    (node: DirectoryTreeNode, e: ReactPointerEvent) => {
      suppressClickRef.current = false;
      if (e.button !== 0 || e.pointerType === 'touch') return;
      if ((e.target as HTMLElement).closest('button')) return;
      const paths = selectedPaths.has(node.path)
        ? visibleRows
            .filter(
              (row) => selectedPaths.has(row.node.path) && groupKindOf(row.node) !== null,
            )
            .map((row) => row.node.path)
        : [node.path];
      if (paths.length === 0) return;

      const startX = e.clientX;
      const startY = e.clientY;
      const pointerId = e.pointerId;
      let started = false;
      let targetSkuId: string | null = null;

      const finish = (ev: PointerEvent, cancelled: boolean) => {
        if (ev.pointerId !== pointerId) return;
        cleanup();
        if (!started) return;
        suppressClickRef.current = true;
        setDragState(null);
        setDropTargetSkuId(null);
        if (cancelled || !targetSkuId) return;
        const sku = skus.find((item) => item.id === targetSkuId);
        if (!sku) return;
        const byPathNode = new Map(visibleRows.map((row) => [row.node.path, row.node]));
        const nodes = paths
          .map((path) => byPathNode.get(path))
          .filter((item): item is DirectoryTreeNode => Boolean(item));
        void handleGroupNodesToSku(nodes, sku);
      };

      const onMove = (ev: PointerEvent) => {
        if (ev.pointerId !== pointerId) return;
        if (!started) {
          if (Math.hypot(ev.clientX - startX, ev.clientY - startY) < 6) return;
          started = true;
          document.body.style.userSelect = 'none';
        }
        setDragState({
          x: ev.clientX,
          y: ev.clientY,
          label:
            paths.length === 1
              ? baseName(paths[0])
              : t('ops.material.dragCount', { count: paths.length }),
        });
        const under = document.elementFromPoint(ev.clientX, ev.clientY);
        const skuEl =
          under instanceof Element
            ? under.closest<HTMLElement>('[data-sku-drop-id]')
            : null;
        targetSkuId = skuEl?.dataset.skuDropId ?? null;
        setDropTargetSkuId((prev) => (prev === targetSkuId ? prev : targetSkuId));
      };

      const onUp = (ev: PointerEvent) => finish(ev, false);
      const onCancel = (ev: PointerEvent) => finish(ev, true);

      const cleanup = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onCancel);
        if (dragCleanupRef.current === cleanup) dragCleanupRef.current = null;
        if (started) document.body.style.userSelect = '';
      };

      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onCancel);
      dragCleanupRef.current = cleanup;
    },
    [handleGroupNodesToSku, selectedPaths, skus, t, visibleRows],
  );

  const saveSkuPatch = useCallback(
    async (
      sku: OpsSku,
      patch: { name?: string; images?: string[]; textFiles?: string[]; texts?: string[] },
    ) => {
      try {
        await opsUpsert(workspace, { kind: 'sku', id: sku.id, ...patch });
      } catch (err) {
        toast?.error(t('ops.toast.saveFailed', { reason: opsErrorMessage(err) }));
      }
    },
    [workspace, toast, t],
  );

  const handleRenameSku = useCallback(
    (sku: OpsSku, name: string) => void saveSkuPatch(sku, { name }),
    [saveSkuPatch],
  );
  const handleRemoveSkuImage = useCallback(
    (sku: OpsSku, path: string) =>
      void saveSkuPatch(sku, { images: sku.images.filter((item) => item !== path) }),
    [saveSkuPatch],
  );
  const handleRemoveSkuTextFile = useCallback(
    (sku: OpsSku, path: string) =>
      void saveSkuPatch(sku, {
        textFiles: (sku.textFiles ?? []).filter((item) => item !== path),
      }),
    [saveSkuPatch],
  );
  const handleSaveSkuText = useCallback(
    (sku: OpsSku, index: number, _previous: string, value: string) =>
      void saveSkuPatch(sku, {
        texts: sku.texts.map((text, i) => (i === index ? value : text)),
      }),
    [saveSkuPatch],
  );
  const handleRemoveSkuText = useCallback(
    (sku: OpsSku, index: number) =>
      void saveSkuPatch(sku, { texts: sku.texts.filter((_, i) => i !== index) }),
    [saveSkuPatch],
  );
  const handleAddSkuText = useCallback(
    (sku: OpsSku, value: string) => void saveSkuPatch(sku, { texts: [...sku.texts, value] }),
    [saveSkuPatch],
  );
  const handleAddSkuImages = useCallback((sku: OpsSku) => void importFiles(sku), [importFiles]);

  /**
   * 添加文本文件：读内容 → AI 拆出卖点/特性 → 落盘物料并挂到 SKU。
   *
   * 先分析成功再落盘：模型不可用或文件为空时不留半截状态，用户重试不会多出
   * 一个未分组的副本。分析结果写进 `sku.texts`，原始文件挂进 `sku.textFiles`
   * 并照常登记 material + 资料库，Agent 既能看拆解结果也能翻原文。
   */
  const handleAddSkuTextFile = useCallback(
    async (sku: OpsSku) => {
      if (!tabApi || uploading || analyzingSkuTextFile) return;
      setError(null);
      try {
        const { open } = await import('@tauri-apps/plugin-dialog');
        const picked = await open({
          multiple: false,
          directory: false,
          filters: [{ name: t('ops.material.textFileFilter'), extensions: ['txt', 'md', 'markdown', 'csv'] }],
        });
        if (!picked || Array.isArray(picked)) return;

        const preview = await fileService.readLocalPreview({ fullPath: picked, workspace });
        const content = (preview.content ?? '').trim();
        if (!content) {
          setError(t('ops.material.textFileEmpty'));
          return;
        }

        setAnalyzingSkuTextFile(sku.id);
        const data = await tabApi.apiPost<{
          success: boolean;
          data?: { sellingPoints?: string[]; features?: string[] };
          error?: string;
        }>('/api/admin/ops/analyze-text', { text: content });
        if (!data.success) throw new Error(data.error ?? t('ops.material.textFileFailed'));
        const sellingPoints = Array.isArray(data.data?.sellingPoints) ? data.data.sellingPoints : [];
        const features = Array.isArray(data.data?.features) ? data.data.features : [];
        const extracted = [
          ...sellingPoints.map((point) => `${t('ops.material.sellingPointPrefix')}${point}`),
          ...features.map((point) => `${t('ops.material.featurePrefix')}${point}`),
        ];
        if (extracted.length === 0) throw new Error(t('ops.material.textFileFailed'));

        const copied = await fileService.copyPaths({
          sourcePaths: [picked],
          targetDir: OPS_MATERIALS_RELATIVE_DIR,
          autoRename: true,
        });
        if (copied.errors.length > 0) throw new Error(copied.errors[0]);
        const file = copied.copiedFiles[0];
        if (!file) throw new Error(t('ops.material.textFileFailed'));

        const failures: string[] = [];
        try {
          await opsUpsert(workspace, { kind: 'material', path: file.targetPath });
        } catch (err) {
          failures.push(`${file.targetPath}: ${opsErrorMessage(err)}`);
        }
        try {
          await opsUpsert(workspace, {
            kind: 'sku',
            id: sku.id,
            textFiles: Array.from(new Set([...(sku.textFiles ?? []), file.targetPath])),
            texts: Array.from(new Set([...sku.texts, ...extracted])),
          });
        } catch (err) {
          failures.push(`${sku.name}: ${opsErrorMessage(err)}`);
        }
        const kbFailures = await syncMaterialsToKb(fileService, workspace, [
          { path: file.targetPath, sourcePath: file.sourcePath ?? picked },
        ]);
        await load();
        const errorParts: string[] = [];
        if (failures.length > 0) {
          errorParts.push(
            failures.length === 1
              ? failures[0]
              : t('ops.material.copyFailed', { reason: failures[0], count: failures.length }),
          );
        }
        if (kbFailures.length > 0) {
          errorParts.push(
            kbFailures.length === 1
              ? kbFailures[0]
              : t('ops.material.kbFailed', { reason: kbFailures[0], count: kbFailures.length }),
          );
        }
        if (errorParts.length > 0) setError(errorParts.join(' '));
        else toast?.success(t('ops.material.textFileDone'));
      } catch (err) {
        setError(opsErrorMessage(err));
      } finally {
        setAnalyzingSkuTextFile(null);
      }
    },
    [analyzingSkuTextFile, fileService, load, t, tabApi, toast, uploading, workspace],
  );

  const handleCreateSku = useCallback(async () => {
    const name = newSkuName.trim();
    if (!name || creating) return;
    setCreating(true);
    try {
      // OpsUpsertPayload 是 union；这里显式构造 sku 分支。
      const payload: Extract<OpsUpsertPayload, { kind: 'sku' }> = { kind: 'sku', name };
      await opsUpsert(workspace, payload);
      setNewSkuName('');
      setCreatingSku(false);
    } catch (err) {
      toast?.error(t('ops.toast.saveFailed', { reason: opsErrorMessage(err) }));
    } finally {
      setCreating(false);
    }
  }, [creating, newSkuName, t, toast, workspace]);

  const handleConfirmDeleteSku = useCallback(async () => {
    if (!pendingDelete || deleting) return;
    setDeleting(true);
    try {
      await opsDelete(workspace, 'sku', pendingDelete.id);
      setPendingDelete(null);
    } catch (err) {
      toast?.error(t('ops.toast.saveFailed', { reason: opsErrorMessage(err) }));
    } finally {
      setDeleting(false);
    }
  }, [deleting, pendingDelete, t, toast, workspace]);

  return (
    <section className="ops-c-mat">
      <div className="ops-mat-head">
        <div>
          <h2>{t('ops.material.title')}</h2>
          <div className="ops-mat-count">{t('ops.material.subtitle')}</div>
        </div>
      </div>

      {error && <p className="ops-mat-error">{error}</p>}

      {loading ? (
        <p className="ops-empty">{t('ops.material.loading')}</p>
      ) : (
        <div className="ops-mat-layout">
          <aside className="ops-sku-rail" aria-label={t('ops.material.railLabel')}>
            <div className="ops-rail-label">{t('ops.material.railLabel')}</div>
            {skus.map((sku) => {
              const cover = sku.images[0];
              const coverThumb = cover ? thumbs[cover] : undefined;
              const active = activeSku?.id === sku.id;
              return (
                <button
                  key={sku.id}
                  type="button"
                  className="ops-sku-item"
                  aria-current={active ? 'true' : undefined}
                  data-sku-drop-id={sku.id}
                  data-drop-target={dropTargetSkuId === sku.id ? 'true' : undefined}
                  onPointerDown={() => {
                    suppressClickRef.current = false;
                  }}
                  onClick={() => {
                    if (suppressClickRef.current) return;
                    setSelectedKey(`sku:${sku.id}`);
                  }}
                >
                  <span className="ops-sku-thumb" aria-hidden="true">
                    {cover && canThumbPath(cover) && coverThumb ? (
                      <img src={coverThumb} alt="" loading="lazy" decoding="async" />
                    ) : (
                      <ImageIcon size={18} />
                    )}
                  </span>
                  <span className="ops-sku-info">
                    <span className="ops-sku-name">{sku.name}</span>
                    <span className="ops-sku-meta">
                      {t('ops.material.skuRailMeta', {
                        images: sku.images.length,
                        texts: sku.texts.length,
                      })}
                    </span>
                  </span>
                </button>
              );
            })}

            {skus.length > 0 && <div className="ops-rail-sep" />}

            <button
              type="button"
              className="ops-rail-inbox"
              aria-current={activeSku === null ? 'true' : undefined}
              onClick={() => setSelectedKey('ungrouped')}
            >
              <Inbox size={14} aria-hidden="true" />
              <span>{t('ops.material.ungrouped')}</span>
              <span className="ops-rail-badge">{visibleRows.length}</span>
            </button>

            {creatingSku ? (
              <form
                className="ops-sku-create"
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleCreateSku();
                }}
              >
                <input
                  className="ops-input ops-sku-create-input"
                  value={newSkuName}
                  onChange={(e) => setNewSkuName(e.target.value)}
                  placeholder={t('ops.material.skuNamePh')}
                  maxLength={120}
                  autoFocus
                  aria-label={t('ops.material.skuNameLabel')}
                />
                <div className="ops-sku-create-acts">
                  <button
                    type="submit"
                    className="ops-act sm solid"
                    disabled={creating || !newSkuName.trim()}
                  >
                    {t('ops.material.create')}
                  </button>
                  <button
                    type="button"
                    className="ops-act sm"
                    onClick={() => {
                      setCreatingSku(false);
                      setNewSkuName('');
                    }}
                  >
                    {t('ops.material.cancel')}
                  </button>
                </div>
              </form>
            ) : (
              <button
                type="button"
                className="ops-new-sku"
                onClick={() => {
                  setNewSkuName('');
                  setCreatingSku(true);
                }}
                disabled={uploading}
              >
                <Plus size={14} aria-hidden="true" />
                {t('ops.material.newSku')}
              </button>
            )}
          </aside>

          {activeSku ? (
            <SkuStage
              key={activeSku.id}
              sku={activeSku}
              byPath={byPath}
              thumbs={thumbs}
              fileService={fileService}
              busy={uploading || analyzingSkuTextFile !== null}
              analyzingTextFile={analyzingSkuTextFile === activeSku.id}
              canAnalyzeText={Boolean(tabApi)}
              imageRevision={imageRevision}
              onRename={handleRenameSku}
              onAddImages={handleAddSkuImages}
              onEditImage={openImageEditor}
              onRemoveImage={handleRemoveSkuImage}
              onAddTextFile={handleAddSkuTextFile}
              onRemoveTextFile={handleRemoveSkuTextFile}
              onSaveNote={saveNote}
              onSaveText={handleSaveSkuText}
              onRemoveText={handleRemoveSkuText}
              onAddText={handleAddSkuText}
              onDelete={setPendingDelete}
            />
          ) : (
            <section className="ops-sku-stage ops-mat-inbox-stage">
              <header className="ops-sku-stage-head">
                <div className="ops-sku-stage-title">
                  <h3>{t('ops.material.ungrouped')}</h3>
                </div>
              </header>
              {showEmpty ? (
                <p className="ops-empty">{t('ops.material.empty')}</p>
              ) : visibleRows.length === 0 ? (
                <p className="ops-empty">{t('ops.material.ungroupedEmpty')}</p>
              ) : (
                <div className="ops-mat-host">
                  {/* 虚拟滚动：几千个物料时只渲染可视区那几张卡片。网格自己滚
                      （高度由宿主撑满舞台卡），不再依赖面板整页滚动 —— 全高
                      工作台里 `.ops-body` 高度锁死，挂在它上面会滚不动。 */}
                  <VirtuosoGrid
                    className="ops-mat-list"
                    listClassName="ops-mat-grid"
                    itemClassName="ops-mat-grid-item"
                    data={visibleRows}
                    computeItemKey={(_index, row) => row.node.path}
                    rangeChanged={handleRangeChanged}
                    increaseViewportBy={{ top: 80, bottom: 160 }}
                    itemContent={(_index, { node, depth }) => {
                      const record = byPath.get(node.path);
                      return (
                        <MaterialCard
                          node={node}
                          depth={depth}
                          note={record?.note ?? ''}
                          noteSource={record?.noteSource ?? null}
                          thumb={thumbs[node.path]}
                          selected={selectedPaths.has(node.path)}
                          onSelect={handleSelectCard}
                          onEditNote={handleEditNote}
                          onEditImage={handleCardEditImage}
                          onContextMenu={handleCardContextMenu}
                          onPointerDown={handleCardPointerDown}
                        />
                      );
                    }}
                  />
                </div>
              )}
            </section>
          )}
        </div>
      )}

      {truncated && <p className="ops-mat-truncated">{t('ops.material.truncated')}</p>}

      {cardMenu && (
        <ContextMenu
          x={cardMenu.x}
          y={cardMenu.y}
          onClose={() => setCardMenu(null)}
          items={(() => {
            const items: ContextMenuItem[] = [];
            if (canThumbPath(cardMenu.node.path)) {
              items.push({
                label: t('ops.material.editImage'),
                icon: <Pencil size={14} aria-hidden="true" />,
                onClick: () => openImageEditor(cardMenu.node.path),
              });
            }
            const kind = groupKindOf(cardMenu.node);
            if (!kind || skus.length === 0) {
              if (items.length > 0) items.push({ separator: true });
              items.push({
                label: t(
                  kind ? 'ops.material.noSkuToGroup' : 'ops.material.cannotGroup',
                ),
                disabled: true,
                onClick: () => {},
              });
              return items;
            }
            if (items.length > 0) items.push({ separator: true });
            const nodes = selectedPaths.has(cardMenu.node.path)
              ? visibleRows
                  .filter((row) => selectedPaths.has(row.node.path))
                  .map((row) => row.node)
              : [cardMenu.node];
            for (const sku of skus) {
              items.push({
                label: sku.name,
                icon: <Folder size={14} aria-hidden="true" />,
                onClick: () => void handleGroupNodesToSku(nodes, sku),
              });
            }
            return items;
          })()}
        />
      )}

      {dragState &&
        createPortal(
          <div
            className="ops-mat-drag-ghost"
            style={{ left: dragState.x + 14, top: dragState.y + 14 }}
            aria-hidden="true"
          >
            <Folder size={14} />
            <span>{dragState.label}</span>
          </div>,
          document.body,
        )}

      {editingImage && (
        <ImageEditDialog
          key={editingImage}
          path={editingImage}
          name={baseName(editingImage)}
          fileService={fileService}
          onSave={(ops) => handleImageSave(editingImage, ops)}
          onClose={() => setEditingImage(null)}
        />
      )}

      {editingNote && (
        <NoteEditDialog
          key={editingNote.node.path}
          name={editingNote.node.name}
          initial={editingNote.note}
          onSave={(value) => saveNote(editingNote.node.path, editingNote.note, value)}
          onClose={() => setEditingNote(null)}
        />
      )}

      {pendingDelete && (
        <ConfirmDialog
          title={t('ops.material.deleteSkuTitle')}
          message={t('ops.material.deleteSkuMessage', { name: pendingDelete.name })}
          confirmText={t('ops.material.deleteSkuConfirm')}
          cancelText={t('ops.material.cancel')}
          confirmVariant="danger"
          loading={deleting}
          onConfirm={() => void handleConfirmDeleteSku()}
          onCancel={() => setPendingDelete(null)}
        />
      )}
    </section>
  );
}
