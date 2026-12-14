/* ==========================================================================
   HamunaAgent landing — 滚动叙事
   两套动效：GSAP ScrollTrigger 驱动区块出场 + 一段横向推进的「一镜到底」，
   Lenis 负责平滑滚动并与 GSAP 共用同一根时钟（否则 scrub 与平滑滚动会打架）。
   prefers-reduced-motion 下整套换成静态堆叠：matchMedia 把增强版整段拆掉。
   ========================================================================== */

(function () {
  'use strict';

  const root = document.documentElement;

  // GSAP 没加载成功就别把内容藏起来。
  if (!window.gsap || !window.ScrollTrigger) {
    root.classList.remove('js');
    return;
  }

  gsap.registerPlugin(ScrollTrigger);

  /* ── Lenis 接进 GSAP 时钟 ────────────────────────────────── */
  const lenis = new window.Lenis({
    duration: 1.05,
    smoothWheel: true,
    anchors: { offset: -72, duration: 1.1 },
  });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((time) => lenis.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);

  const mm = gsap.matchMedia();

  /* ── 首屏入场 ───────────────────────────────────────────────
     注意：CSS 用 opacity:0 做「入场前不闪」的初始态，而 gsap.from() 会把
     当前计算值当作终点 —— 终点会也是 0，动画跑完元素还是隐形。
     所以一律用 fromTo 显式写终点值。 */
  mm.add('(prefers-reduced-motion: no-preference)', () => {
    const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });
    const step = (target, from, to, at) => {
      tl.fromTo(target, from, { ...to, opacity: 1 }, at);
    };
    step('.hero .eyebrow', { y: 12, opacity: 0 }, { y: 0, duration: 0.45 });
    step('.hero__title', { y: 22, opacity: 0 }, { y: 0, duration: 0.62 }, '-=0.25');
    step('.hero__lede', { y: 14, opacity: 0 }, { y: 0, duration: 0.5 }, '-=0.3');
    step('.hero__actions', { y: 12, opacity: 0 }, { y: 0, duration: 0.42 }, '-=0.26');
    step('.hero__meta', { y: 8, opacity: 0 }, { y: 0, duration: 0.36 }, '-=0.2');
    step('.hero__shot', { y: 24, opacity: 0 }, { y: 0, duration: 0.7 }, '-=0.45');
  });

  /* ── 区块按内容出场：滚到就出一次，倒着滚不重播 ─────────────── */
  mm.add('(prefers-reduced-motion: no-preference)', () => {
    document.querySelectorAll('[data-reveal]').forEach((block) => {
      const items = block.children.length ? Array.from(block.children) : [block];
      gsap.fromTo(
        items,
        { y: 26, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 0.62,
          ease: 'power2.out',
          stagger: 0.06,
          scrollTrigger: { trigger: block, start: 'top 84%', once: true },
        }
      );
    });
  });

  /* ── 一镜到底：横向穿过真实界面 ────────────────────────────── */
  mm.add('(prefers-reduced-motion: no-preference) and (min-width: 901px)', () => {
    const track = document.querySelector('.take__track');
    const pin = document.querySelector('.take__pin');
    const head = document.querySelector('.take__head');
    if (!track || !pin) return;

    // 标题在推进开始前先缓慢上浮离场，静止的大标题不动会让这一段显得没开机。
    if (head) {
      gsap.fromTo(
        head,
        { y: 0 },
        {
          y: -64,
          ease: 'none',
          scrollTrigger: { trigger: head, start: 'top 30%', end: 'bottom top', scrub: true },
        }
      );
    }

    const distance = () => Math.max(0, track.offsetWidth - window.innerWidth);
    if (distance() === 0) return;

    const stations = gsap.utils.toArray('.station');

    // 匀速平移时，任何时刻看到的都是「上一站的后半截 + 下一站的前半截」，
    // 每站都读不完整。改成「停一站 → 平移 → 停一站」：每站都完整停在视口里，
    // 停留段里滚动条继续走但画面不动，读者才有时间读完那一屏。
    // 整段总行程压到 0.62 倍（1440 视口下约 1790px），不至于为三屏滚近三千像素。
    const tl = gsap.timeline({
      scrollTrigger: {
        trigger: pin,
        start: 'top top',
        end: () => '+=' + distance() * 0.62,
        pin: true,
        scrub: 0.6,
        invalidateOnRefresh: true,
        anticipatePin: 1,
      },
    });

    tl.to({}, { duration: 0.55 }); // 首站停住
    stations.slice(1).forEach((station) => {
      tl.to(track, {
        x: () => -station.offsetLeft,
        ease: 'power2.inOut',
        duration: 0.75,
      }).to({}, { duration: 0.55 }); // 到站停住
    });
  });

  /* ── 图片加载完尺寸会变，刷新一次触发点 ───────────────────── */
  window.addEventListener('load', () => ScrollTrigger.refresh());
})();
