// 生产形态（`form`）选项的版式缩略示意图（G184 追加）。
//
// 为什么用线稿示意图而不是 AI 生成图或截图：
//  1. 三档视频（按产品生成 / 剪真实素材 / 口播讲解）用静态照片长得几乎一样，
//     真正区分它们的是**结构**：AI 星芒+产品 / 多段剪辑轨道 / 人像+侧栏素材卡。
//  2. 示意图用 `currentColor` 画，未激活继承 `--ink-subtle`，卡片选中切到深底
//     时经 CSS 切到 `--ops-dark-text` 自动反色；贴死的浅色截图在深底上会突兀。
//
// 纯装饰：外层 `aria-hidden`，不进按钮 accessible name（radio 名字仍是标题+说明）。

import type { OpsContentForm } from '../../../shared/ops';

export function FormOptionPreview({ form }: { form: OpsContentForm }) {
  return (
    <svg
      className="ops-form-preview"
      viewBox="0 0 120 72"
      fill="none"
      aria-hidden="true"
      focusable="false"
      data-form-preview={form}
    >
      {renderPreview(form)}
    </svg>
  );
}

/** 四角星芒：AI 生成的通用符号。 */
function Sparkle({ cx, cy, r, opacity = 1 }: { cx: number; cy: number; r: number; opacity?: number }) {
  const d = `M${cx} ${cy - r} Q${cx} ${cy} ${cx + r} ${cy} Q${cx} ${cy} ${cx} ${cy + r} Q${cx} ${cy} ${cx - r} ${cy} Q${cx} ${cy} ${cx} ${cy - r} Z`;
  return <path d={d} fill="currentColor" fillOpacity={opacity} />;
}

function renderPreview(form: OpsContentForm) {
  switch (form) {
    case 'image_text':
      return (
        <>
          <rect x={22} y={4} width={76} height={64} rx={6} stroke="currentColor" strokeOpacity={0.45} strokeWidth={1.5} />
          <rect x={28} y={10} width={64} height={32} rx={4} fill="currentColor" fillOpacity={0.16} />
          {/* 小山 + 太阳：一眼认出「这是配图」 */}
          <circle cx={80} cy={19} r={3.5} fill="currentColor" fillOpacity={0.7} />
          <path d="M33 37 L47 22 L58 33 L65 26 L87 37" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
          <rect x={28} y={48} width={46} height={4} rx={2} fill="currentColor" fillOpacity={0.8} />
          <rect x={28} y={55} width={64} height={4} rx={2} fill="currentColor" fillOpacity={0.45} />
          <rect x={28} y={62} width={30} height={3} rx={1.5} fill="currentColor" fillOpacity={0.3} />
        </>
      );

    case 'text_only':
      return (
        <>
          <rect x={22} y={4} width={76} height={64} rx={6} stroke="currentColor" strokeOpacity={0.45} strokeWidth={1.5} />
          {/* 整页只有字行，没有任何图块 —— 与图文的差别就在第一块 */}
          <rect x={28} y={13} width={44} height={5} rx={2.5} fill="currentColor" fillOpacity={0.85} />
          <rect x={28} y={25} width={64} height={3.5} rx={1.75} fill="currentColor" fillOpacity={0.45} />
          <rect x={28} y={32} width={58} height={3.5} rx={1.75} fill="currentColor" fillOpacity={0.45} />
          <rect x={28} y={39} width={64} height={3.5} rx={1.75} fill="currentColor" fillOpacity={0.45} />
          <rect x={28} y={46} width={52} height={3.5} rx={1.75} fill="currentColor" fillOpacity={0.45} />
          <rect x={28} y={53} width={60} height={3.5} rx={1.75} fill="currentColor" fillOpacity={0.45} />
          <rect x={28} y={60} width={34} height={3.5} rx={1.75} fill="currentColor" fillOpacity={0.3} />
        </>
      );

    case 'image_only':
      return (
        <>
          <rect x={16} y={8} width={88} height={56} rx={6} fill="currentColor" fillOpacity={0.14} stroke="currentColor" strokeOpacity={0.45} strokeWidth={1.5} />
          <circle cx={86} cy={24} r={5} fill="currentColor" fillOpacity={0.7} />
          <path d="M24 56 L48 30 L64 46 L74 36 L98 56" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
        </>
      );

    case 'video_aigc':
      return (
        <>
          <rect x={8} y={10} width={104} height={52} rx={6} stroke="currentColor" strokeOpacity={0.45} strokeWidth={1.5} />
          <rect x={12} y={14} width={96} height={44} rx={4} fill="currentColor" fillOpacity={0.1} />
          {/* 产品瓶 + AI 星芒：按产品生成 */}
          <rect x={53} y={29} width={15} height={23} rx={3} fill="currentColor" fillOpacity={0.75} />
          <rect x={56} y={23} width={9} height={5} rx={1} fill="currentColor" fillOpacity={0.75} />
          <Sparkle cx={34} cy={25} r={7} />
          <Sparkle cx={84} cy={22} r={5} opacity={0.75} />
          <Sparkle cx={88} cy={36} r={3.5} opacity={0.5} />
          {/* 右下角播放钮 */}
          <circle cx={95} cy={47} r={6.5} stroke="currentColor" strokeWidth={1.8} />
          <path d="M93.5 44 L99 47 L93.5 50 Z" fill="currentColor" />
        </>
      );

    case 'video_clip':
      return (
        <>
          {/* 画面里两段不同镜头拼在一起 */}
          <rect x={8} y={4} width={104} height={38} rx={6} fill="currentColor" fillOpacity={0.1} stroke="currentColor" strokeOpacity={0.45} strokeWidth={1.5} />
          <path d="M14 36 L32 20 L46 32 L60 20 L60 4" stroke="currentColor" strokeWidth={1.6} strokeOpacity={0.5} />
          <circle cx={94} cy={14} r={4} fill="currentColor" fillOpacity={0.45} />
          <line x1={60} y1={4} x2={60} y2={42} stroke="currentColor" strokeOpacity={0.45} strokeWidth={1.5} strokeDasharray="3 3" />
          {/* 多段剪辑时间轴 + 播放头：一眼看出「剪」 */}
          <rect x={8} y={50} width={30} height={14} rx={2} fill="currentColor" fillOpacity={0.35} />
          <rect x={40} y={50} width={38} height={14} rx={2} fill="currentColor" fillOpacity={0.6} />
          <rect x={80} y={50} width={32} height={14} rx={2} fill="currentColor" fillOpacity={0.35} />
          <line x1={46} y1={46} x2={46} y2={68} stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" />
        </>
      );

    case 'video_oral':
      return (
        <>
          {/* 画布：左半边真人讲解，右半边挂素材卡（wallstreet 版式） */}
          <rect x={6} y={8} width={108} height={56} rx={6} stroke="currentColor" strokeOpacity={0.45} strokeWidth={1.5} />
          <circle cx={32} cy={29} r={9.5} fill="currentColor" fillOpacity={0.8} />
          <path d="M16 55 C16 42 48 42 48 55 Z" fill="currentColor" fillOpacity={0.8} />
          <rect x={56} y={17} width={50} height={31} rx={4} fill="currentColor" fillOpacity={0.12} stroke="currentColor" strokeOpacity={0.5} strokeWidth={1.3} />
          <polyline points="62,41 73,32 82,35 99,23" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
          {/* 字幕条 */}
          <rect x={58} y={54} width={46} height={4} rx={2} fill="currentColor" fillOpacity={0.65} />
        </>
      );
  }
}
