#!/usr/bin/env node
/**
 * 选题 → ai-coding-video 风格匹配（G192）
 *
 * 用法：
 *   node match-video-style.mjs --topic <topic.json> [--id <topicId>]
 *   node match-video-style.mjs --content-type tutorial --materials "照片,数据" --aspect 9:16 --title "..." --angle "..." --note "..."
 *
 * 输出 stdout 一段 JSON：
 *   { engine, aspect, contentType, detectedMaterials, mappedContentTypes, candidates:[{id,name,class,theme,layer,mediaFit,score,why,prompt,samplePath}], styleRationale, notes }
 *
 * 退出码：0 成功；2 用法错；3 商业体裁（drama_skit / product_seeding → 该走 video_aigc，不改形态）
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const DATA = join(HERE, '..', '..', 'ai-coding-video', 'data');

// 商业体裁不走这条引擎（generation-channels.md §0.3：商业内容走 video_aigc）
const COMMERCIAL = new Set(['drama_skit', 'product_seeding']);

// sino 体裁 slug → ai-coding-video 的 content_type（按优先级排列，越靠前权重越高）
const CONTENT_TYPE_MAP = {
  oral_explainer: ['知识科普讲解'],
  avoid_pitfalls: ['知识科普讲解', '企业培训和课件'],
  tutorial: ['教程和录屏演示', '企业培训和课件'],
  news_explainer: ['新闻资讯解说'],
  vlog_story: ['旅行和城市', '纪录片和纪实'],
  list_roundup: ['年度回顾和数据总结'],
  qa_opinion: ['播客和访谈可视化', '知识科普讲解'],
  review_compare: ['知识科普讲解', '企业培训和课件'],
};

// 文字 → ai-coding-video 素材词（styles.json 的 materials 取值：数据/生图/生视频/照片/语音合成/录像/三维模型/录屏）
const MATERIAL_KEYWORDS = [
  ['照片', /照片|图片|实拍|相册|产品图|截图/],
  ['录像', /视频|录像|视频片段|实拍视频|活动录像/],
  ['录屏', /录屏|屏幕录制|操作录屏|screencast/i],
  ['数据', /数据|表格|报表|统计|销量|年报|财报|excel|csv|sheet/i],
  ['三维模型', /三维|3d|模型文件/i],
  ['生图', /生图|插图|配图|ai\s*画|生成图片/i],
  ['生视频', /生成视频|数字人|ai\s*视频/i],
  ['语音合成', /配音|旁白|口播|解说|播客|录音/],
];

function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) return { error: `未知参数：${a}` };
    const key = a.slice(2);
    const val = argv[i + 1];
    if (val == null || val.startsWith('--')) { out[key] = true; continue; }
    out[key] = val; i++;
  }
  return out;
}

function loadJson(name) {
  return JSON.parse(readFileSync(join(DATA, name), 'utf8'));
}

function detectMaterials(topic) {
  const raw = Array.isArray(topic.materials) ? topic.materials : [];
  const texts = [
    ...raw.map((m) => (typeof m === 'string' ? m : JSON.stringify(m))),
    topic.title || '', topic.angle || '', topic.note || '',
  ].join('\n');
  const found = new Set();
  for (const m of raw) {
    const s = typeof m === 'string' ? m : JSON.stringify(m);
    for (const [mat] of MATERIAL_KEYWORDS) {
      if (mat === s.trim()) found.add(mat);
    }
  }
  for (const [mat, re] of MATERIAL_KEYWORDS) {
    if (re.test(texts)) found.add(mat);
  }
  // 没有任何素材线索：默认闭环 G 类（生图 + 语音合成），不默认要求用户有素材
  if (found.size === 0) {
    found.add('生图'); found.add('语音合成');
  }
  return [...found];
}

function findTopic(args) {
  if (args.topic) {
    const data = JSON.parse(readFileSync(args.topic, 'utf8'));
    if (Array.isArray(data)) {
      if (!args.id) return { error: '--topic 是数组时必须带 --id' };
      const hit = data.find((t) => t.id === args.id);
      if (!hit) return { error: `数组里没有 id=${args.id}` };
      return { topic: hit };
    }
    return { topic: data };
  }
  if (args['content-type'] || args.contentType || args.title || args.materials) {
    return {
      topic: {
        contentType: args['content-type'] || args.contentType,
        materials: typeof args.materials === 'string' ? args.materials.split(/[,，]/).map((s) => s.trim()).filter(Boolean) : [],
        title: args.title, angle: args.angle, note: args.note,
        formAspect: args.aspect,
      },
    };
  }
  return { error: '给 --topic <file> 或 --content-type（可配 --materials/--title/--angle/--note/--aspect）' };
}

function normTypes(ct) {
  if (!ct) return [];
  if (Array.isArray(ct)) return ct.map(String);
  return String(ct).split('/').map((s) => s.trim()).filter(Boolean);
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.error) { console.error(args.error); process.exit(2); }
  const { topic, error } = findTopic(args);
  if (error) { console.error(error); process.exit(2); }

  const contentType = topic.contentType || '';
  if (COMMERCIAL.has(contentType)) {
    console.log(JSON.stringify({
      engine: 'video_aigc',
      reason: `商业体裁 ${contentType} 不走 ai-coding-video，按 generation-channels.md §0.3 该走 video_aigc；不自改形态，停下报人。`,
    }, null, 2));
    process.exit(3);
  }

  const aspect = topic.formAspect || topic.aspect || '';
  const mappedContentTypes = CONTENT_TYPE_MAP[contentType] || [];
  const detectedMaterials = detectMaterials(topic);
  const hasRealMedia = detectedMaterials.some((m) => ['照片', '录像', '录屏', '数据'].includes(m));

  const styles = loadJson('styles.json').styles || [];
  const scored = [];
  for (const s of styles) {
    let score = 0;
    const why = [];

    const types = normTypes(s.content_type);
    const typeHits = mappedContentTypes
      .map((mt, idx) => ({ mt, idx }))
      .filter(({ mt }) => types.includes(mt));
    for (const { mt, idx } of typeHits) {
      const w = idx === 0 ? 40 : 28;
      score += w;
      why.push(`体裁判定「${mt}」(+${w})`);
    }

    const overlap = (s.materials || []).filter((m) => detectedMaterials.includes(m));
    if (overlap.length) {
      score += overlap.length * 12;
      why.push(`素材匹配 ${overlap.join('/')} (+${overlap.length * 12})`);
    }

    if (s.class === 'C') {
      if (hasRealMedia) {
        if (s.media_fit === '原生') { score += 15; why.push('C 类素材兼容原生 (+15)'); }
        else if (s.media_fit === '条件') { score += 8; why.push('C 类素材兼容条件 (+8)'); }
        else if (s.media_fit === '闭环') { score -= 25; why.push('闭环风格不能直接放真实素材 (-25)'); }
      } else {
        score += 10;
        why.push('纯代码闭环，不依赖素材 (+10)');
      }
    } else if (s.class === 'T' && !hasRealMedia) {
      score -= 30;
      why.push('T 类需要真实素材，但选题没检测到 (-30)');
    }

    const verified = s.verified || [];
    if (verified.includes('Playwright') && verified.includes('ffmpeg')) {
      score += 5;
      why.push('已用本地媒体运行时验证 (+5)');
    } else {
      score -= 15;
      why.push('未验证本地运行时 (-15)');
    }

    scored.push({
      id: s.id, name: s.name, class: s.class, theme: s.theme || '',
      layer: s.layer || '', mediaFit: s.media_fit || '',
      prompt: s.prompt || '', samplePath: s.render_code?.path || '',
      verified, score, why: why.join('；'),
    });
  }

  scored.sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
  const candidates = scored.filter((c) => c.score >= 30).slice(0, 3);
  const engine = candidates.length > 0 ? 'ai-coding-video' : 'huashu';

  const notes = [];
  if (!contentType) notes.push('选题没有 contentType：按材料/标题推断候选，结果仅作参考');
  if (!aspect) notes.push('选题没有 formAspect：画幅未定，停下报人（不猜）');
  if (engine === 'huashu') notes.push('没有够分候选：退回 huashu-art-motion（generation-channels.md §0.3）');
  if (hasRealMedia && candidates.some((c) => c.mediaFit === '闭环')) {
    notes.push('候选里有「闭环」风格：它不能直接放真实素材，真实素材请改选「原生/条件」或改走 huashu-art-motion');
  }

  const top = candidates[0];
  const styleRationale = engine === 'ai-coding-video'
    ? `按选题 contentType=${contentType || '未定'} 与素材（${detectedMaterials.join('/')}）匹配 ai-coding-video 风格库：首选 ${top.id}「${top.name}」（${top.theme || top.class}，${top.why}）；其余候选 ${candidates.slice(1).map((c) => `${c.id}「${c.name}」`).join('、') || '无'}。`
    : `按选题 contentType=${contentType || '未定'} 与素材（${detectedMaterials.join('/')}）在 ai-coding-video 风格库里没有够分候选，退回 huashu-art-motion（§0.3 语法/theme 路由）。`;

  console.log(JSON.stringify({
    engine, aspect, contentType, detectedMaterials, mappedContentTypes,
    candidates, styleRationale, notes,
  }, null, 2));
}

main();
