// materialKbSync.ts — 把文本类物料自动写入当前工作区的资料库。
//
// 物料分两类：图片/视频/音频只留在 ops/materials/（note 留在台账里），文本类
// （md/txt/pdf/docx/xls/xlsx/csv）额外写一份进资料库，agent 才能用 kb_query
// 语义检索到它们。
//
// 替换语义靠 sourceKey：同一来源（源文件名，或 wizard 的说明文件）再次上传时，
// 后端先精确清掉旧文档派生的 chunks / 实体 / 关系，再写入新内容。sourceKey 取
// **源文件名**而不是落盘路径 —— copyPaths 撞名会自动改名（a.md → a_1.md），
// 用落盘路径当 key 就永远命中不了旧文档。

import type { WorkspaceFileService } from '@/hooks/useWorkspaceFileService';
import { SINO_KB_BASE_NAME } from '../../../shared/ops';

export type MaterialKbPlan =
  | { mode: 'text' }
  | { mode: 'ingest'; kind: 'pdf' | 'docx' | 'xlsx' };

function extOf(path: string): string {
  const name = basenameOf(path);
  const dot = name.lastIndexOf('.');
  return dot > 0 ? name.slice(dot + 1).toLowerCase() : '';
}

/** 路径末段（兼容 Windows 反斜杠与 POSIX 斜杠）。 */
export function basenameOf(path: string): string {
  const parts = path.split(/[\\/]/).filter(Boolean);
  return parts[parts.length - 1] ?? path;
}

/** 决定一个物料要不要进 KB；不支持的（图片/视频/音频/其它）返回 null。 */
export function classifyMaterialForKb(path: string): MaterialKbPlan | null {
  const ext = extOf(path);
  if (ext === 'md' || ext === 'markdown' || ext === 'txt') return { mode: 'text' };
  if (ext === 'pdf') return { mode: 'ingest', kind: 'pdf' };
  if (ext === 'doc' || ext === 'docx') return { mode: 'ingest', kind: 'docx' };
  if (ext === 'xls' || ext === 'xlsx' || ext === 'csv') return { mode: 'ingest', kind: 'xlsx' };
  return null;
}

/**
 * sourceKey 由「来源」决定，而不是落盘目标路径：同一源文件重传时 Rust
 * copyPaths 会改名成 `name_1.ext`，用目标路径当 key 就替换不了旧文档。
 */
export function materialSourceKey(input: { path: string; sourcePath?: string; sourceKey?: string }): string {
  if (input.sourceKey) return input.sourceKey;
  const sourceName = basenameOf(input.sourcePath ?? input.path).toLowerCase();
  return `material:${sourceName}`;
}

export interface MaterialKbInput {
  /** 工作区相对路径（落盘后的文件）。 */
  path: string;
  /** 用户选中时的原始 OS 路径（有则用来派生稳定的 sourceKey / 标题）。 */
  sourcePath?: string;
  /** 显式覆盖 sourceKey（如 wizard 的说明文件）。 */
  sourceKey?: string;
}

type KbFileService = Pick<WorkspaceFileService, 'readPreview' | 'downloadFile'>;

/**
 * 把一批物料里文本类的那部分写入工作区资料库。返回逐文件失败信息
 * （`path: reason`）；非文本类静默跳过，全部跳过时不发任何网络请求。
 */
export async function syncMaterialsToKb(
  fileService: KbFileService,
  workspace: string,
  items: MaterialKbInput[],
): Promise<string[]> {
  const pending = items
    .map((item) => ({ item, plan: classifyMaterialForKb(item.path) }))
    .filter((entry): entry is { item: MaterialKbInput; plan: MaterialKbPlan } => entry.plan !== null);
  if (pending.length === 0) return [];

  let kbId: string;
  try {
    const { ensureTemplateKb } = await import('@/api/kbClient');
    kbId = await ensureTemplateKb(workspace, SINO_KB_BASE_NAME);
  } catch (err) {
    const reason = err instanceof Error ? err.message : String(err);
    return pending.map(({ item }) => `${item.path}: ${reason}`);
  }

  const failures: string[] = [];
  for (const { item, plan } of pending) {
    const title = basenameOf(item.sourcePath ?? item.path) || item.path;
    const sourceKey = materialSourceKey(item);
    try {
      const kb = await import('@/api/kbClient');
      if (plan.mode === 'text') {
        const preview = await fileService.readPreview({ path: item.path });
        await kb.addKbText(kbId, title, preview.content, sourceKey);
      } else {
        const file = await fileService.downloadFile({ path: item.path });
        const result = await kb.ingestKbMaterial(kbId, title, plan.kind, file.data, sourceKey);
        if (!result.ok) throw new Error(result.error ?? '知识库写入失败');
      }
    } catch (err) {
      failures.push(`${item.path}: ${err instanceof Error ? err.message : String(err)}`);
    }
  }
  return failures;
}
