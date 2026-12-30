# 整套视频框架（15 种）

[← 选风格索引](../index.md) · [提示词方法](../prompting.md) · [技术标签](../tags.md)

用一整套视频框架直接出片：Manim 做数学动画，Remotion / HyperFrames 用网页组件写视频。

每个条目依次是：样片缩略图（已渲染的才有）、一句可直接复制的风格提示词、题材、适合讲什么、技术标签、参考链接。「技术（已验证）」表示仓库里有真能跑出这段样片的代码；「技术（建议）」是推荐写法，还没有样片验证。

<a id="C-041"></a>

## C-041 公式推导讲解（Manim）

![公式推导讲解（Manim）](../images/C-041.jpg)

```text
用 Manim 数学讲解风格：深色背景，公式用 LaTeX 渲染并逐项变形、对应项用同一颜色高亮，坐标系和曲线边讲边画出，用动点演示变化，底部字幕和旁白用同一条时间轴。
```

- 题材：信息讲解与产品发布
- 素材兼容：闭环
- 适合：数学、AI 原理
- 技术（已验证）：Canvas 2D · Playwright · ffmpeg
- 样片代码：[samples/C-041/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/C-041)
- 技术（建议）：Manim
- 参考：[@dotey](https://x.com/dotey/status/2103683057689522564) · [@ng169onX](https://x.com/ng169onX/status/2103183904563998809)

<a id="C-044"></a>

## C-044 暗色科技发布会

![暗色科技发布会](../images/C-044.jpg)

```text
用暗色科技发布会风格：近黑渐变底加发丝细网格和柔光，只有一个品牌强调色，圆角窗口和通知卡片按网格吸附、每个元素落在音符上，一道扫光揭示产品，最后用一个巨大数字说出核心价值。
```

- 题材：信息讲解与产品发布
- 素材兼容：原生（暗色科技）
- 适合：软件发布
- 技术（已验证）：Canvas 2D · Playwright · ffmpeg
- 样片代码：[samples/C-044/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/C-044)
- 风格包：[packs/dark-keynote/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/packs/dark-keynote)
- 技术（建议）：Remotion · HyperFrames · GSAP
- 参考：[Lemo 说明](https://github.com/lemomo-ai/lemo-opuscar/blob/main/styles/dark-keynote/STYLE.md) · [@rexan_wong](https://x.com/rexan_wong/status/2103707054108299437)

<a id="C-198"></a>

## C-198 HyperFrames 编排发布片

![HyperFrames 编排发布片](../images/C-198.jpg)

```text
用「HyperFrames 编排发布片」风格：直接写声明式 HTML/CSS/SVG 合成页，由一条 GSAP 时间轴编排、HyperFrames CLI 逐帧渲染成 MP4。讲的就是「代码变成画面」：奶油色圆点纸底上，代码窗口一行行敲字，每敲完一行，旁边预览里就多一层（天空太阳、远山湖面、火车与高架桥、近岸松树、大标题）；预览放大到满屏动起来，扫过一道光；再斜着立起来，拆成一层层悬空的 HTML、CSS、SVG，下面时间轴的播放头同步走；随后几十格画面连成胶片斜着滚过，帧数一路数到底；最后画面装进巨型核心数字里继续跑，渲染命令走完进度条收尾。配色用青绿、朱红、明黄、奶油色加深墨绿描边，平涂矢量带硬边投影；横竖屏各排各的版式，配轻快拨弦、敲键盘和走片声。
```

- 题材：信息讲解与产品发布
- 素材兼容：原生（扁平栅格）
- 适合：软件与 AI 产品发布、特性速览、数据亮点宣发、自动化模板视频
- 技术（已验证）：HyperFrames · HTML/CSS · SVG · GSAP · ffmpeg
- 样片代码：[samples/C-198/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/C-198)
- 技术（建议）：HyperFrames · HTML/CSS · SVG · GSAP · ffmpeg
- 参考：[HyperFrames](https://github.com/heygen-com/hyperframes)

<a id="C-199"></a>

## C-199 Manim 数学几何证明

![Manim 数学几何证明](../images/C-199.jpg)

```text
用「Manim 数学几何证明」风格：使用 Manim Community Edition 在深蓝黑网格底上连着讲三步。先让圆上的点匀速转一圈，虚线把它投影成一条波，横屏圆在左、波往右走，竖屏圆在上、波往下走；再把圆里的直角三角形复制成四个拼进大正方形，平移三个，让中间的单位正方形变成两个小正方形，飞出恒等式 cos²θ + sin²θ = 1；最后转一整圈，用叠起来的两块面积验证它始终等于 1。公式用 LaTeX 排版，同一个量从头到尾同一种颜色，配跟着动点升降的拨音和落位的木质敲击。
```

- 题材：信息讲解与产品发布
- 素材兼容：闭环
- 适合：数学与物理教学、算法原理可视化、科普动画、学术演示
- 技术（已验证）：Manim · Manim CE · ffmpeg
- 样片代码：[samples/C-199/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/C-199)
- 技术（建议）：Manim · Manim CE · ffmpeg
- 参考：[Manim Community](https://www.manim.community/)

<a id="C-200"></a>

## C-200 播客金句与频谱卡

![播客金句与频谱卡](../images/C-200.jpg)

```text
用「播客金句与频谱卡」风格：纯 Python 无浏览器管线，NumPy 对真实音频逐帧做 FFT 频谱分析驱动底部渐变声波柱状图，Pillow 绘制暗色播客节目卡片、讲者角标、逐字高亮金句字幕与播放进度条，直接通过管道交给 ffmpeg 编码成片。
```

- 题材：信息讲解与产品发布
- 素材兼容：原生（暗色科技）
- 适合：播客切片、有声书与金句短视频、口播观点提炼、批量音频可视化
- 技术（已验证）：NumPy · Pillow · ffmpeg
- 样片代码：[samples/C-200/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/C-200)
- 技术（建议）：NumPy · Pillow · ffmpeg
- 参考：[NumPy](https://numpy.org/) · [Pillow](https://pillow.readthedocs.io/)

<a id="C-201"></a>

## C-201 Skia 离屏矢量动效

![Skia 离屏矢量动效](../images/C-201.jpg)

```text
用「Skia 离屏矢量动效」风格：使用 skia-python 在内存离屏画布（skia.Surface）直接以 C++ 2D 引擎绘制深色径向渐变背景、带柔和阴影的圆角数据卡片、线性渐变抗锯齿环形进度条与底部实时发光曲线图，不启动浏览器直接管道输出 MP4，配清爽科技电子音。
```

- 题材：信息讲解与产品发布
- 素材兼容：原生（暗色科技）
- 适合：服务端千人千面年度报告、数据仪表盘短视频、高并发自动化品牌动效
- 技术（已验证）：Skia · ffmpeg
- 样片代码：[samples/C-201/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/C-201)
- 技术（建议）：Skia · ffmpeg
- 参考：[Skia](https://skia.org/) · [skia-python](https://kyamagu.github.io/skia-python/)

<a id="C-202"></a>

## C-202 MoviePy 卡点字卡片头

![MoviePy 卡点字卡片头](../images/C-202.jpg)

```text
用「MoviePy 卡点字卡片头」风格：用 Pillow 批量绘制四张高对比度大字报卡点字卡与几何色块斜边，交由 MoviePy v2 编排按节拍切镜、缓动弹入、轻微推镜与底部全局进度条，并锁定合成电子鼓点时间轴直接导出 MP4。
```

- 题材：平面设计与动态排版
- 素材兼容：原生（扁平栅格）
- 适合：自动化短视频矩阵、社媒卡点片头、电商/营销批量模板出片
- 技术（已验证）：MoviePy · Pillow · NumPy · ffmpeg
- 样片代码：[samples/C-202/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/C-202)
- 技术（建议）：MoviePy · Pillow · NumPy · ffmpeg
- 参考：[MoviePy](https://zulko.github.io/moviepy/)

<a id="C-203"></a>

## C-203 动态数据排行竞速

![动态数据排行竞速](../images/C-203.jpg)

```text
用「动态数据排行竞速」风格：NumPy 对历年数据表做平滑插值，每次只让相邻两行对换名次、名字和数值让位不互压，Skia 离屏绘制圆角线性渐变条形图、平滑反超动画、动态跳动数值与右下角大号年份水印，零浏览器直接管道输出 MP4。
```

- 题材：信息讲解与产品发布
- 素材兼容：原生（暗色科技）
- 适合：财经与宏观数据科普、行业份额演变、年度榜单与数据排行短视频
- 技术（已验证）：NumPy · Skia · ffmpeg
- 样片代码：[samples/C-203/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/C-203)
- 技术（建议）：NumPy · Skia · ffmpeg
- 参考：[Skia](https://skia.org/) · [NumPy](https://numpy.org/)

<a id="C-204"></a>

## C-204 金融 K 线行情复盘

![金融 K 线行情复盘](../images/C-204.jpg)

```text
用「金融 K 线行情复盘」风格：NumPy 计算 OHLC 行情与 MA5/MA12 均线序列，Skia 离屏绘制暗色交易终端界面、逐根生长的红绿 K 线与成交量柱、双色均线走势、顶部实时涨跌幅条与放量突破标注气泡，零浏览器自动出片。
```

- 题材：信息讲解与产品发布
- 素材兼容：原生（暗色科技）
- 适合：每日大盘与个股复盘、财报与量化策略回测展示、财经资讯短视频
- 技术（已验证）：NumPy · Skia · ffmpeg
- 样片代码：[samples/C-204/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/C-204)
- 技术（建议）：NumPy · Skia · ffmpeg
- 参考：[Skia](https://skia.org/) · [NumPy](https://numpy.org/)

<a id="C-205"></a>

## C-205 千人千面年度报告

![千人千面年度报告](../images/C-205.jpg)

```text
用「千人千面年度报告」风格：Skia 离屏绘制极光径向渐变底色、三张核心指标滚动计数卡片、52 周打卡热力图按周波浪点亮以及底部年度勋章汇总，一套脚本对接用户数据即可在服务端批量生成 Wrapped 风格专属视频。
```

- 题材：信息讲解与产品发布
- 素材兼容：原生（暗色科技）
- 适合：App 与 SaaS 年度账单、学习与运动打卡年报、B2B 客户季度复盘
- 技术（已验证）：Skia · ffmpeg
- 样片代码：[samples/C-205/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/C-205)
- 技术（建议）：Skia · ffmpeg
- 参考：[Skia](https://skia.org/) · [skia-python](https://kyamagu.github.io/skia-python/)

<a id="C-206"></a>

## C-206 电商卖点与价签参数卡

![电商卖点与价签参数卡](../images/C-206.jpg)

```text
用「电商卖点与价签参数卡」风格：NumPy 计算产品曲面反光，Pillow 绘制新品卖点三连卡、突出一项核心差异的新旧款参数对比图与划线原价直降价签，由 MoviePy v2 编排三段明快带货切镜并锁定鼓点时间轴直接导出 MP4。
```

- 题材：信息讲解与产品发布
- 素材兼容：原生（扁平栅格）
- 适合：电商主图视频、SKU 批量上新、矩阵带货短视频与参数对比测评
- 技术（已验证）：MoviePy · Pillow · NumPy · ffmpeg
- 样片代码：[samples/C-206/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/C-206)
- 技术（建议）：MoviePy · Pillow · NumPy · ffmpeg
- 参考：[MoviePy](https://zulko.github.io/moviepy/) · [Pillow](https://pillow.readthedocs.io/)

<a id="C-210"></a>

## C-210 财报与经营 KPI 拆解盘

![财报与经营 KPI 拆解盘](../images/C-210.jpg)

```text
用「财报与经营 KPI 拆解盘」风格：NumPy 计算季度经营指标与利润桥梁数据，Skia 离屏绘制暗色商讯网格面板——上方三张核心 KPI 翻牌滚动计数卡片（总营收、毛利率、经营现金流），下方配营收至净利润的五柱拆解瀑布图与四级增长转化漏斗，零浏览器直接渲染 MP4。
```

- 题材：信息讲解与产品发布
- 素材兼容：原生（暗色科技）
- 适合：上市公司财报速览、商业财经解读、季度经营复盘与运营周报视频化
- 技术（已验证）：NumPy · Skia · ffmpeg
- 样片代码：[samples/C-210/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/C-210)
- 技术（建议）：Skia · NumPy · ffmpeg
- 参考：[Skia](https://skia.org/) · [skia-python](https://kyamagu.github.io/skia-python/)

<a id="C-211"></a>

## C-211 产品多维横评对比卡

![产品多维横评对比卡](../images/C-211.jpg)

```text
用「产品多维横评对比卡」风格：NumPy 计算六维雷达图几何顶点与综合得分，Skia 离屏绘制双机半透明雷达多边形叠加展开、五项核心规格参数逐行亮起并标出胜出项高亮与矢量对勾，结尾弹出综合推荐结论条并重重盖下倾斜「编辑推荐」印章，配低音重击音效。
```

- 题材：信息讲解与产品发布
- 素材兼容：原生（暗色科技）
- 适合：数码与消费品横评测评、好物导购对比、竞品方案多维打分短视频
- 技术（已验证）：NumPy · Skia · ffmpeg
- 样片代码：[samples/C-211/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/C-211)
- 技术（建议）：Skia · NumPy · ffmpeg
- 参考：[Skia](https://skia.org/) · [skia-python](https://kyamagu.github.io/skia-python/)

<a id="C-214"></a>

## C-214 HyperFrames 网页转场与双画幅

![HyperFrames 网页转场与双画幅](../images/C-214.jpg)

```text
用「HyperFrames 网页转场与双画幅」风格：直接写声明式 HTML/CSS/SVG 合成页并用 HyperFrames CLI 渲染成 MP4，在暗色渐变与细网格底上用 GSAP 编排大标题和斜向扫光。网页预览展开成播放器，画面里的元素随进度条分层运动，最后同时展示横竖版的排版效果，配科技发布会节奏电子音。
```

- 题材：信息讲解与产品发布
- 素材兼容：原生（暗色科技）
- 适合：网页动效、设计工具演示、响应式布局
- 技术（已验证）：HyperFrames · HTML/CSS · SVG · GSAP · ffmpeg
- 样片代码：[samples/C-214/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/C-214)
- 技术（建议）：HyperFrames · HTML/CSS · SVG · GSAP · ffmpeg
- 参考：[HyperFrames](https://github.com/heygen-com/hyperframes)

<a id="C-215"></a>

## C-215 MoviePy 动态大字海报

![MoviePy 动态大字海报](../images/C-215.jpg)

```text
用「MoviePy 动态大字海报」风格：用 Pillow 画高对比度大字和几何色块，每秒按鼓点换一个关键词，分别让文字拼合、沿斜线入场、跟着低音缩放或拖出残影。用底部的分段进度条串起各镜，交由 MoviePy v2 对齐合成鼓点并导出 MP4。
```

- 题材：平面设计与动态排版
- 素材兼容：原生（扁平栅格）
- 适合：活动开场、节拍快剪、动态排版
- 技术（已验证）：MoviePy · Pillow · NumPy · ffmpeg
- 样片代码：[samples/C-215/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/C-215)
- 技术（建议）：MoviePy · Pillow · NumPy · ffmpeg
- 参考：[MoviePy](https://github.com/Zulko/moviepy)
