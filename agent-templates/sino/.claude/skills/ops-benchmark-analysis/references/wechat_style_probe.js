(() => {
  // 公众号文章样式探针：从已打开的页面提取「排版事实 + 正文文本」。
  // 用法：cat .claude/skills/ops-benchmark-analysis/references/wechat_style_probe.js | hamuna browser eval --stdin
  // 它只采集，不下结论；排版 token 与文字风格由 Agent 按 wechat-style-distill.md 归纳。
  const root =
    document.querySelector('#js_content') ||
    document.querySelector('#js_content_inner') ||
    document.querySelector('[data-article-root]') ||
    document.querySelector('.rich_media_content') ||
    document.body;

  const $ = (selector) => Array.from(root.querySelectorAll(selector));
  const cs = (el) => getComputedStyle(el);
  const one = (el) => {
    const s = cs(el);
    return {
      fontSize: s.fontSize,
      lineHeight: s.lineHeight,
      color: s.color,
      fontWeight: s.fontWeight,
      fontStyle: s.fontStyle,
      textAlign: s.textAlign,
      letterSpacing: s.letterSpacing,
      marginTop: s.marginTop,
      marginBottom: s.marginBottom,
      padding: s.padding,
      border: s.border,
      borderLeft: s.borderLeft,
      borderRadius: s.borderRadius,
      backgroundColor: s.backgroundColor,
      textDecorationLine: s.textDecorationLine,
      width: s.width,
      maxWidth: s.maxWidth,
      backgroundImage: s.backgroundImage,
      backgroundSize: s.backgroundSize,
      backgroundRepeat: s.backgroundRepeat,
      backgroundPosition: s.backgroundPosition,
      boxShadow: s.boxShadow,
      textShadow: s.textShadow,
      transform: s.transform,
      display: s.display,
      position: s.position,
    };
  };
  const mode = (values) => {
    const counts = new Map();
    values.forEach((v) => {
      if (v != null && v !== '') counts.set(v, (counts.get(v) || 0) + 1);
    });
    let best = '';
    let bestCount = 0;
    counts.forEach((count, value) => {
      if (count > bestCount) {
        best = value;
        bestCount = count;
      }
    });
    return { value: best, count: bestCount };
  };
  const directText = (el) => {
    let text = '';
    Array.from(el.childNodes).forEach((node) => {
      if (node.nodeType === 3) text += node.textContent || '';
    });
    return text.replace(/\s+/g, ' ').trim();
  };
  const isTransparent = (value) =>
    !value ||
    value === 'transparent' ||
    value === 'rgba(0, 0, 0, 0)' ||
    value === 'rgba(0,0,0,0)';
  const clampText = (text, max) => (text.length > max ? `${text.slice(0, max)}…` : text);

  const bodyText = (root.innerText || '').replace(/\n{3,}/g, '\n\n').trim();

  let paragraphs = $('p').filter((el) => (el.innerText || '').trim().length > 0);
  if (paragraphs.length < 3) {
    paragraphs = $('section, div').filter((el) => {
      const text = (el.innerText || '').trim();
      return text.length >= 12 && !el.querySelector('p, section, div, img');
    });
  }
  const paragraphStyles = paragraphs.slice(0, 40).map(one);
  const bodyStyle = {
    paragraphCount: paragraphs.length,
    fontSize: mode(paragraphStyles.map((s) => s.fontSize)),
    lineHeight: mode(paragraphStyles.map((s) => s.lineHeight)),
    color: mode(paragraphStyles.map((s) => s.color)),
    fontWeight: mode(paragraphStyles.map((s) => s.fontWeight)),
    textAlign: mode(paragraphStyles.map((s) => s.textAlign)),
    letterSpacing: mode(paragraphStyles.map((s) => s.letterSpacing)),
    marginTop: mode(paragraphStyles.map((s) => s.marginTop)),
    marginBottom: mode(paragraphStyles.map((s) => s.marginBottom)),
    textIndent: mode(paragraphs.slice(0, 40).map((el) => cs(el).textIndent)),
  };

  const rootStyle = {
    ...one(root),
    clientWidth: root.clientWidth,
    scrollHeight: root.scrollHeight,
    sectionCount: root.querySelectorAll('section').length,
    imageCount: root.querySelectorAll('img').length,
  };
  const bodyFontPx = Number.parseFloat(bodyStyle.fontSize.value) || 15;
  const bodyColor = bodyStyle.color.value || '';

  const seen = new Set();
  const interesting = [];
  $('h1, h2, h3, h4, p, section, span, strong, b, em, i, blockquote').forEach((el) => {
    const text = directText(el);
    if (text.length < 2 || text.length > 120) return;
    const s = cs(el);
    const weight = Number.parseInt(s.fontWeight, 10) || 400;
    const sizePx = Number.parseFloat(s.fontSize) || bodyFontPx;
    const colorDiff = Boolean(bodyColor) && s.color !== bodyColor;
    const bigger = sizePx > bodyFontPx + 1;
    const bold = weight >= 600;
    const decorated = s.textDecorationLine && s.textDecorationLine !== 'none';
    const hasBg = !isTransparent(s.backgroundColor);
    const leftBorder = s.borderLeftWidth !== '0px' && s.borderLeftStyle !== 'none';
    if (!(colorDiff || bigger || bold || decorated || hasBg || leftBorder)) return;
    const key = `${text}|${s.fontSize}|${s.fontWeight}|${s.color}|${s.textDecorationLine || ''}`;
    if (seen.has(key)) return;
    seen.add(key);
    interesting.push({
      text: clampText(text, 80),
      tag: el.tagName.toLowerCase(),
      fontSize: s.fontSize,
      fontWeight: s.fontWeight,
      color: s.color,
      lineHeight: s.lineHeight,
      textAlign: s.textAlign,
      letterSpacing: s.letterSpacing,
      marginTop: s.marginTop,
      marginBottom: s.marginBottom,
      textDecorationLine: s.textDecorationLine,
      backgroundColor: s.backgroundColor,
      borderLeft: s.borderLeft,
      padding: s.padding,
      borderRadius: s.borderRadius,
    });
  });

  const images = $('img')
    .slice(0, 40)
    .map((img) => {
      const parentStyle = img.parentElement ? one(img.parentElement) : null;
      const rect = img.getBoundingClientRect();
      return {
        alt: img.getAttribute('alt') || '',
        src: (img.currentSrc || img.src || '').slice(0, 240),
        width: img.getAttribute('width') || String(img.naturalWidth || 0),
        height: img.getAttribute('height') || String(img.naturalHeight || 0),
        renderedWidth: Math.round(rect.width),
        renderedHeight: Math.round(rect.height),
        parentBorder: parentStyle ? parentStyle.border : '',
        parentBorderRadius: parentStyle ? parentStyle.borderRadius : '',
        parentPadding: parentStyle ? parentStyle.padding : '',
        parentMarginTop: parentStyle ? parentStyle.marginTop : '',
        parentMarginBottom: parentStyle ? parentStyle.marginBottom : '',
        parentBackgroundColor: parentStyle ? parentStyle.backgroundColor : '',
        parentBoxShadow: parentStyle ? parentStyle.boxShadow : '',
        parentTransform: parentStyle ? parentStyle.transform : '',
      };
    });

  // 装饰性背景图（折纸纹理、撕纸边、贴纸等），按 URL 去重；这些需要下载成素材才能复刻
  const bgImages = [];
  const bgSeen = new Set();
  $('*').forEach((el) => {
    const s = cs(el);
    if (!s.backgroundImage || s.backgroundImage === 'none') return;
    const url = s.backgroundImage.slice(0, 240);
    if (bgSeen.has(url)) return;
    bgSeen.add(url);
    const rect = el.getBoundingClientRect();
    bgImages.push({
      url,
      tag: el.tagName.toLowerCase(),
      width: Math.round(rect.width),
      height: Math.round(rect.height),
      backgroundSize: s.backgroundSize,
      backgroundRepeat: s.backgroundRepeat,
      position: s.position,
      transform: s.transform,
    });
  });

  const captions = $('p, section, figcaption, div')
    .filter((el) => {
      const text = directText(el);
      if (!text || text.length > 90 || text.includes('\n')) return false;
      const s = cs(el);
      const sizePx = Number.parseFloat(s.fontSize) || bodyFontPx;
      const centered = s.textAlign === 'center';
      return sizePx < bodyFontPx - 0.5 || (centered && text.length <= 60);
    })
    .slice(0, 12)
    .map((el) => ({
      text: clampText(directText(el), 80),
      fontSize: cs(el).fontSize,
      color: cs(el).color,
      textAlign: cs(el).textAlign,
      lineHeight: cs(el).lineHeight,
      marginTop: cs(el).marginTop,
    }));

  const boxes = $('blockquote, section, div')
    .filter((el) => {
      const s = cs(el);
      const leftBorder = s.borderLeftWidth !== '0px' && s.borderLeftStyle !== 'none';
      return leftBorder || !isTransparent(s.backgroundColor);
    })
    .slice(0, 20)
    .map((el) => {
      const s = cs(el);
      return {
        tag: el.tagName.toLowerCase(),
        text: clampText((el.innerText || '').replace(/\s+/g, ' ').trim(), 80),
        borderLeft: s.borderLeft,
        border: s.border,
        borderRadius: s.borderRadius,
        backgroundColor: s.backgroundColor,
        padding: s.padding,
        marginTop: s.marginTop,
        marginBottom: s.marginBottom,
        color: s.color,
        fontSize: s.fontSize,
        lineHeight: s.lineHeight,
      };
    });

  const dividers = $('hr')
    .slice(0, 5)
    .map((el) => ({
      marginTop: cs(el).marginTop,
      marginBottom: cs(el).marginBottom,
      borderTop: cs(el).borderTop,
    }));

  return {
    url: location.href,
    title:
      (document.querySelector('#activity-name') && document.querySelector('#activity-name').innerText.trim()) ||
      (document.querySelector('h1') && document.querySelector('h1').innerText.trim()) ||
      document.title ||
      '',
    account:
      (document.querySelector('#js_name') && document.querySelector('#js_name').innerText.trim()) ||
      (document.querySelector('.wx_follow_nickname') &&
        document.querySelector('.wx_follow_nickname').innerText.trim()) ||
      '',
    publishTime:
      (document.querySelector('#publish_time') && document.querySelector('#publish_time').innerText.trim()) ||
      '',
    text: bodyText.slice(0, 14000),
    layout: {
      root: rootStyle,
      body: bodyStyle,
      interestingElements: interesting.slice(0, 50),
      images,
      bgImages: bgImages.slice(0, 20),
      captions,
      boxes,
      dividers,
    },
  };
})()
