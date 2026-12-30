# G 类：AI 生成素材（68 种）

[← 选风格索引](../index.md) · [提示词方法](../prompting.md) · [用素材做视频](../materials.md) · [技术标签](../tags.md)

画面里用到 AI 生成的图片、视频或合成语音，再由代码排版、剪辑、加动效和字幕。生成的部分只管「画得像」，镜头顺序、文字、节奏、数字都写在代码里，所以同一批素材可以反复改剪。本仓库的样片怎么调生成服务见 [materials.md「配置生成服务」](../materials.md#配置生成服务)（模型名、参数和提示词记在每个样片的 `assets.json` 里），你自己做时换成手上的任何一家服务都行；先用便宜的模型试，满意了再换好的。按内容类型排列，每个条目标出用到了哪几种素材。

每个条目依次是：样片缩略图、一句可直接复制的风格提示词、内容类型、素材、适合讲什么、技术标签、参考链接。提示词只描述做法，生成素材的提示词见样片的 `assets.json`。

<a id="G-001"></a>

## G-001 编辑部纸拼贴讲解

![编辑部纸拼贴讲解](../images/G-001.jpg)

```text
用「编辑部纸拼贴讲解」：先生成两三张纸拼贴质感的插图（撕边彩纸、半调网点、旧报纸纹理），主体单独一张、背景干净，代码把它们叠成前后几层，慢慢错开移动出纵深；旁白讲到哪里，就在画面上用荧光笔划线、红笔圈出、贴上手写标签和箭头，关键数字用剪报拼字的样子砸进来，字幕跟着旁白逐句出现。
```

- 内容类型：知识科普讲解
- 素材：生图 · 语音合成
- 技术类型：生图加代码动画 · 语音合成驱动
- 适合：科普、冷知识、观点解读
- 技术（已验证）：Canvas 2D · Playwright · ffmpeg
- 样片代码：[samples/G-001/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/G-001)
- 技术（建议）：Canvas 2D · Playwright · ffmpeg
- 参考：[vox-director](https://github.com/Alisa0808/vox-director)

<a id="G-002"></a>

## G-002 虚拟主播口播

![虚拟主播口播](../images/G-002.jpg)

```text
用「虚拟主播口播」：先生成一张原创卡通主播的定妆照（不像任何真人），再用它当首帧生成一段面对镜头说话、点头、比手势的视频；代码把主播放进演播室式的版面——一侧是主播，另一侧是随旁白逐条弹出的要点卡、关键词高亮和小图标，底部一条滚动字幕，角落是节目名牌。旁白用公开音色合成，字幕时刻取自语音的逐字时间。
```

- 内容类型：口播 / 数字人
- 素材：生图 · 生视频 · 语音合成
- 技术类型：图生视频与首尾帧 · 语音合成驱动 · 数字人口播
- 适合：知识口播、账号日更、产品说明
- 技术（已验证）：Canvas 2D · Playwright · ffmpeg
- 样片代码：[samples/G-002/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/G-002)
- 技术（建议）：Canvas 2D · Playwright · ffmpeg
- 参考：—

<a id="G-003"></a>

## G-003 电影感产品广告

![电影感产品广告](../images/G-003.jpg)

```text
用「电影感产品广告」：生成一张产品的棚拍主图（虚构品牌、暗色石台、一束侧光、薄雾），再用它当首帧生成一段镜头缓缓推近、雾气流动的视频；代码在镜头上做宽银幕黑边、慢速推拉、产品卖点的细线标注（线从产品上的点伸出，文字逐字打出），最后一屏落版：品牌名、一句口号、价格牌和购买按钮弹出。
```

- 内容类型：产品广告和带货
- 素材：生图 · 生视频
- 技术类型：图生视频与首尾帧
- 适合：新品发布、电商主图视频、广告片
- 技术（已验证）：Canvas 2D · Playwright · ffmpeg
- 样片代码：[samples/G-003/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/G-003)
- 技术（建议）：Canvas 2D · Playwright · ffmpeg
- 参考：[@abxxai](https://x.com/abxxai/status/2102775755646337530)

<a id="G-004"></a>

## G-004 大字品牌片

![大字品牌片](../images/G-004.jpg)

```text
用「大字品牌片」：生成两三段没有人脸的空镜（清晨的海岸、手和器物的特写、光线穿过窗），每段几秒；代码把它们按节拍剪在一起，镜头上压整屏的超大品牌字——字只显出一部分、随镜头慢慢滑动，或者把字当成遮罩让画面从字里透出来；一句一句的品牌口号用细衬线体淡入，结尾是标志和一句话的落版。
```

- 内容类型：品牌宣传片
- 素材：生视频
- 技术类型：图生视频与首尾帧
- 适合：品牌片、招募片、活动开场
- 技术（已验证）：Canvas 2D · Playwright · ffmpeg
- 样片代码：[samples/G-004/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/G-004)
- 技术（建议）：Canvas 2D · Playwright · ffmpeg
- 参考：—

<a id="G-005"></a>

## G-005 动漫短剧分镜

![动漫短剧分镜](../images/G-005.jpg)

```text
用「动漫短剧分镜」：先生成主角的定妆图和一两张场景图（同一种日式动画画风），再用定妆图当首帧生成一段主角的表演镜头；代码把它们排成漫画分格——格子一格一格滑进来、镜头在格子里推拉，台词用对白气泡和竖排字，心里话用旁白合成，关键一格整屏放大、加速度线和闪白，结尾打片名和「下集」字卡。
```

- 内容类型：短剧 / 动漫剧 / 故事
- 素材：生图 · 生视频 · 语音合成
- 技术类型：角色一致性 · 图生视频与首尾帧 · 语音合成驱动
- 适合：动漫短剧、小说推文、剧情预告
- 技术（已验证）：Canvas 2D · Playwright · ffmpeg
- 样片代码：[samples/G-005/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/G-005)
- 技术（建议）：Canvas 2D · Playwright · ffmpeg
- 参考：[@ruinolab](https://x.com/ruinolab/status/2103120880796873091)

<a id="G-006"></a>

## G-006 无限放大拼贴

![无限放大拼贴](../images/G-006.jpg)

```text
用「无限放大拼贴」：生成三四张画面，每张正中都有一个圆形的「洞口」（窗、井口、镜头、月亮），下一张画就是从这个洞口里看到的世界；代码一直往画面中心推近，把下一张画缩小后用羽化的圆形遮罩嵌进上一张的洞口，推到洞口铺满画面时无缝换成下一张，如此一层层钻进去；歌词跟着节拍一个字一个字地亮起。
```

- 内容类型：音乐 MV
- 素材：生图
- 技术类型：扩图与局部重绘
- 适合：MV、歌词视频、片头
- 技术（已验证）：Canvas 2D · Playwright · ffmpeg
- 样片代码：[samples/G-006/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/G-006)
- 技术（建议）：Canvas 2D · Playwright · ffmpeg
- 参考：[@koldo2k](https://x.com/koldo2k/status/2103129343253778767)

<a id="G-007"></a>

## G-007 插画新闻解说

![插画新闻解说](../images/G-007.jpg)

```text
用「插画新闻解说」：每个要点生成一张扁平插画式的示意图（不画真实人物、不冒充现场照片，画面角落标「示意图 · AI 生成」），代码排成新闻台的版面：顶部栏目条，中间插画慢慢推近、需要对比时左右分屏，旁边的数据卡用代码画（示意温度计、进出的箭头、旁白说到就打勾的清单），底部滚动标题和逐句字幕；换要点时用色块擦过画面。旁白用新闻播报风格的公开音色。
```

- 内容类型：新闻资讯解说
- 素材：生图 · 语音合成
- 技术类型：生图加代码动画 · 语音合成驱动
- 适合：资讯解读、政策和科学新闻、行业简报
- 技术（已验证）：Canvas 2D · Playwright · ffmpeg
- 样片代码：[samples/G-007/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/G-007)
- 技术（建议）：Canvas 2D · Playwright · ffmpeg
- 参考：[bang-motion](https://github.com/bangtutorial/bang-motion#style-gallery)

<a id="G-008"></a>

## G-008 伪纪录片

![伪纪录片](../images/G-008.jpg)

```text
用「伪纪录片」：给一个一看就是虚构的题材（会迁徙的纸鹤、住在路灯里的萤火虫）生成一张「野外笔记」式的照片和一段手持摄影感的视频，旁白用纪录片解说的口吻一本正经地讲；代码加上纪录片的包装：取景器框线、REC 和走动的时间码、手持晃动和由虚到实的拉焦，下三分之一的物种名和拉丁学名、「观察第 37 天」的场记、数量估计，轻微颗粒；结尾跟着起飞的镜头落在片名上。
```

- 内容类型：纪录片和纪实
- 素材：生图 · 生视频 · 语音合成
- 技术类型：图生视频与首尾帧 · 语音合成驱动
- 适合：伪纪录片、品牌故事、创意短片
- 技术（已验证）：Canvas 2D · Playwright · ffmpeg
- 样片代码：[samples/G-008/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/G-008)
- 技术（建议）：Canvas 2D · Playwright · ffmpeg
- 参考：[@gavinpurcell](https://x.com/gavinpurcell/status/2103304514329854102)

<a id="G-009"></a>

## G-009 俯拍步骤教程

![俯拍步骤教程](../images/G-009.jpg)

```text
用「俯拍步骤教程」：每一步生成一张同一张桌面、同一种光线的俯拍图（只露出手和工具），代码把它们按步骤切换：大号步骤编号从侧边滑入，要点用虚线圆圈和箭头指在图上，用量和时间做成会跳动的电子秤读数和倒计时圆环，底部一条步骤进度条；最后一屏用大字写出关键配比。可以不要旁白，靠大字和计数讲清楚。
```

- 内容类型：教程和录屏演示
- 素材：生图
- 技术类型：生图加代码动画
- 适合：做菜、手工、开箱和安装步骤
- 技术（已验证）：Canvas 2D · Playwright · ffmpeg
- 样片代码：[samples/G-009/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/G-009)
- 技术（建议）：Canvas 2D · Playwright · ffmpeg
- 参考：—

<a id="G-010"></a>

## G-010 旅行手账 vlog

![旅行手账 vlog](../images/G-010.jpg)

```text
用「旅行手账 vlog」：生成两三段旅行地的空镜（街巷、水边、夜市），代码把画面放进手账本：胶带贴住、微微歪着的照片框，代码画的手绘路线图上一个小点跟着旁白沿虚线走到下一站，说到的地方像盖章一样印上去，手写体的日期和字幕；换镜头时新照片落下来压住旧的，结尾盖一个「第一天」大章。旁白用轻松的口吻讲见闻，字幕跟着走。
```

- 内容类型：旅行和城市
- 素材：生视频 · 语音合成
- 技术类型：图生视频与首尾帧 · 语音合成驱动
- 适合：旅行 vlog、城市推荐、文旅宣传
- 技术（已验证）：Canvas 2D · Playwright · ffmpeg
- 样片代码：[samples/G-010/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/G-010)
- 技术（建议）：Canvas 2D · Playwright · ffmpeg
- 参考：—

<a id="G-011"></a>

## G-011 高光慢放集锦

![高光慢放集锦](../images/G-011.jpg)

```text
用「高光慢放集锦」：生成一段没有真实球员、没有队标的运动镜头（虚构球队的扣篮、射门或冲线），代码把它做成赛事集锦：先常速，到动作最高点变成慢放再定格，定格时闪一下、画面去色变暗，圈出球、拉一条标注线，旁边弹出高度、滞空这类数据卡（标明示意），比分牌和比赛时钟一直在角落；扣进时闪白、比分翻牌，最后打出「本周最佳」。
```

- 内容类型：体育赛事
- 素材：生视频
- 技术类型：图生视频与首尾帧
- 适合：赛事集锦、运动品牌、校园比赛
- 技术（已验证）：Canvas 2D · Playwright · ffmpeg
- 样片代码：[samples/G-011/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/G-011)
- 技术（建议）：Canvas 2D · Playwright · ffmpeg
- 参考：—

<a id="G-012"></a>

## G-012 水彩绘本朗读

![水彩绘本朗读](../images/G-012.jpg)

```text
用「水彩绘本朗读」：生成三四页同一个角色、同一种水彩画风的绘本插图，代码把它们排成摊开的书（竖版上图下文）：画面在页里慢慢推近，翻页时纸页绕书脊转过去、带明暗，文字跟着朗读一个字一个字变色，结尾一个手写的「完」。朗读用温和的公开音色，配乐是轻柔的摇篮曲。
```

- 内容类型：儿童绘本动画
- 素材：生图 · 语音合成
- 技术类型：角色一致性 · 生图加代码动画 · 语音合成驱动
- 适合：睡前故事、儿童教育、绘本推广
- 技术（已验证）：Canvas 2D · Playwright · ffmpeg
- 样片代码：[samples/G-012/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/G-012)
- 技术（建议）：Canvas 2D · Playwright · ffmpeg
- 参考：—

<a id="G-013"></a>

## G-013 食谱动效卡

![食谱动效卡](../images/G-013.jpg)

```text
用「食谱动效卡」：奶油色卡片上，生成的成品菜照片和食材平铺照片做主图，四个做菜步骤的线条图标由语言模型写成 SVG，代码按笔画顺序把它们一笔一笔描出来，再弹出步骤编号和一句话；旁白用亲切的公开音色报步骤，字幕跟着旁白走，图标和照片的切换卡在旁白的句子上；结尾成品照片推近，写上菜名和用时。
```

- 内容类型：美食
- 素材：生图 · 语音合成
- 技术类型：生成矢量与动效素材 · 语音合成驱动
- 适合：菜谱短视频、餐饮门店的菜品卡、生活方式类账号
- 技术（已验证）：SVG · Canvas 2D · Playwright · ffmpeg
- 样片代码：[samples/G-013/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/G-013)
- 技术（建议）：SVG · Canvas 2D · Playwright · ffmpeg
- 参考：—

<a id="G-014"></a>

## G-014 虚构电竞集锦

![虚构电竞集锦](../images/G-014.jpg)

```text
用「虚构电竞集锦」：两段视频模型连声音一起生成的原创科幻竞技镜头（滑铲躲光束、护盾反打），代码做成电竞集锦的包装——开场队伍对阵牌、比分条和击杀提示、关键一秒的慢放和定格描边、解说字幕条；声音用生成镜头自带的音效和欢呼，配乐卡在镜头切换上，慢放时压低。队伍、角色、游戏全部虚构，画面里不出现真实游戏和战队的名字、标志。
```

- 内容类型：游戏和电竞
- 素材：生视频
- 技术类型：音画同生视频 · 生成音乐与音效
- 适合：电竞集锦、游戏宣传片、直播精彩回放
- 技术（已验证）：Canvas 2D · Playwright · ffmpeg
- 样片代码：[samples/G-014/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/G-014)
- 技术（建议）：Canvas 2D · Playwright · ffmpeg
- 参考：—

<a id="G-015"></a>

## G-015 三维产品展台

![三维产品展台](../images/G-015.jpg)

```text
用「三维产品展台」：一个开放许可（CC0）的三维产品模型放进 Three.js 转台，产品表面的花纹和摄影棚背景用生图做——生一张能平铺的纹样，按圆柱投影包到瓶身上（镜像平铺，接缝处花纹连续），再生一张空的产品摄影棚当背景，三维画面用透明底叠上去，地面只留影子。着色器里一道发光的「上釉线」从瓶底走到瓶口，白坯一路变成青花瓷；中段推近，三条细线标出高度、釉面、纹样；结尾拉回让出位置，出虚构瓷器品牌的落版。以后有三维生成服务，可以把模型也换成生成的。
```

- 内容类型：产品广告和带货
- 素材：生图 · 三维模型
- 技术类型：生成三维资产加代码渲染
- 适合：电商主图视频、新品发布、产品配色和花纹的批量展示
- 技术（已验证）：Three.js · WebGL · GLSL · Canvas 2D · Playwright · ffmpeg
- 样片代码：[samples/G-015/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/G-015)
- 技术（建议）：Three.js · WebGL · GLSL · Canvas 2D · Playwright · ffmpeg
- 参考：[Poly Haven 模型](https://polyhaven.com/models)

<a id="G-016"></a>

## G-016 分镜表短片

![分镜表短片](../images/G-016.jpg)

```text
用「分镜表短片」：先写一张分镜表（镜号、景别、时长、画面、旁白），按表生成每个镜头的关键帧，挑两个镜头用图生视频让它动起来，再合成一段旁白；代码先把分镜表本身铺在画面上——四格草图、镜号和景别、时长条——然后一格一格放大成真正的镜头：静帧做缓慢推拉，动的镜头直接播，镜头之间按表上的时长切，旁白字幕按句对齐。四个镜头用同一句画风描述，保证看起来是同一部片子；故事和画面全部原创，不出现人物。
```

- 内容类型：短剧 / 动漫剧 / 故事
- 素材：生图 · 生视频 · 语音合成
- 技术类型：分镜到成片编排 · 图生视频与首尾帧
- 适合：短片提案、广告样片、绘本动画、故事类短视频
- 技术（已验证）：Canvas 2D · Playwright · ffmpeg
- 样片代码：[samples/G-016/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/G-016)
- 风格包：[packs/style-swap/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/packs/style-swap)
- 技术（建议）：Canvas 2D · Playwright · ffmpeg
- 参考：—

<a id="G-017"></a>

## G-017 情景安全演练

![情景安全演练](../images/G-017.jpg)

```text
用「情景安全演练」：生成一张有安全隐患的办公室场景图（电线横穿过道、纸箱堵住消防通道），代码在图上逐个圈出隐患、拉出编号标签；接着弹出一道选择题，先选错的那个——选项变红、轻轻一抖，再亮出正确答案打勾；最后切到同一间办公室整改后的图（以第一张为参考图生成），画面左右滑动对比，写上「整改完成」。旁白用沉稳的公开音色讲解，圈出隐患、出题、揭晓答案的时刻都卡在旁白的句子上。
```

- 内容类型：企业培训和课件
- 素材：生图 · 语音合成
- 技术类型：生图加代码动画 · 语音合成驱动
- 适合：安全培训、新员工入职课件、合规考试的情景题
- 技术（已验证）：Canvas 2D · Playwright · ffmpeg
- 样片代码：[samples/G-017/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/G-017)
- 技术（建议）：Canvas 2D · Playwright · ffmpeg
- 参考：—

<a id="G-018"></a>

## G-018 双人播客声波

![双人播客声波](../images/G-018.jpg)

```text
用「双人播客声波」：两位虚构主持人的插画头像（生图）一左一右，两段公开音色的语音合成一问一答；代码在浏览器里解码音频算出音量包络，谁在说话谁的头像外圈跟着声波起伏、亮起，另一位变暗；下面是逐字点亮的字幕，答到金句时弹出一张金句卡，结尾落节目名和期数。
```

- 内容类型：播客和访谈可视化
- 素材：生图 · 语音合成
- 技术类型：语音合成驱动 · 生图加代码动画
- 适合：播客切片、音频节目的视频版、访谈金句卡
- 技术（已验证）：Canvas 2D · Web Audio · Playwright · ffmpeg
- 样片代码：[samples/G-018/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/G-018)
- 技术（建议）：Canvas 2D · Web Audio · Playwright · ffmpeg
- 参考：—

<a id="G-019"></a>

## G-019 十二月插画回顾

![十二月插画回顾](../images/G-019.jpg)

```text
用「十二月插画回顾」：生成一张 4 列 3 行的拼图插画，每格是一家虚构咖啡馆一个月的样子（雪天、樱花、梅雨、盛夏、落叶……），代码按格子切开，一月一张快速翻页；每页套同一个数字卡模板，写这个月卖了多少杯、最受欢迎的饮品，数字滚动到位；最后十二张缩回原位拼成总览墙，最忙的那个月描边，写出全年总数。旁白用轻快的公开音色报全年数字。
```

- 内容类型：年度回顾和数据总结
- 素材：生图 · 语音合成
- 技术类型：生图加代码动画 · 模板化批量生成
- 适合：年终总结、门店和账号的年度回顾、月报合集
- 技术（已验证）：Canvas 2D · Playwright · ffmpeg
- 样片代码：[samples/G-019/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/G-019)
- 技术（建议）：Canvas 2D · Playwright · ffmpeg
- 参考：—

<a id="G-020"></a>

## G-020 拉伸跟练

![拉伸跟练](../images/G-020.jpg)

```text
用「拉伸跟练」：生成一位虚构教练的定妆图当首帧，图生视频让教练做一个侧腰拉伸，来回放慢衔接成跟练镜头；代码在旁边叠动作名、要点清单（逐条随旁白点亮）、保持阶段的倒计时圆环和组数；旁白用温和的公开音色带练，数到「三、二、一」时圆环走完、亮起「完成」。
```

- 内容类型：健康和运动指导
- 素材：生图 · 生视频 · 语音合成
- 技术类型：图生视频与首尾帧 · 语音合成驱动
- 适合：健身跟练、康复动作指导、办公室微运动
- 技术（已验证）：Canvas 2D · Playwright · ffmpeg
- 样片代码：[samples/G-020/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/G-020)
- 技术（建议）：Canvas 2D · Playwright · ffmpeg
- 参考：—

<a id="G-021"></a>

## G-021 伪监控录像

![伪监控录像](../images/G-021.jpg)

```text
用「伪监控录像」：生成一张后院监控探头视角的夜景图（高机位俯拍、广角、低清、没有人），再以它为首帧图生视频，让动物做一件一看就不可能的事（浣熊站在烧烤架前用锅铲给肉饼翻面）；代码把它包装成家用监控的样子：红外夜视的黑白偏绿、鱼眼桶形畸变、暗角、跳动的噪点和横向扫描线，左上角走动的时间戳和摄像头编号，偶尔卡住几帧、跳一下画面，动作发生时右上角弹出「检测到移动」的框；画面角落一直挂着「AI 生成 · 虚构」的标识。题材要荒诞到一眼看出是编的，不写真实地址、人名，不做成新闻的样子。
```

- 内容类型：短剧 / 动漫剧 / 故事
- 素材：生图 · 生视频
- 技术类型：图生视频与首尾帧 · 生图加代码动画
- 适合：搞笑短片、虚构的「监控拍到」系列、品牌创意彩蛋
- 技术（已验证）：Canvas 2D · WebGL · GLSL · Playwright · ffmpeg
- 样片代码：[samples/G-021/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/G-021)
- 技术（建议）：Canvas 2D · WebGL · GLSL · Playwright · ffmpeg
- 参考：—

<a id="G-022"></a>

## G-022 玻璃水果 ASMR 切割

![玻璃水果 ASMR 切割](../images/G-022.jpg)

```text
用「玻璃水果 ASMR 切割」：先生成几张微距特写图，案板上放着现实里不存在的材质——玻璃做的猕猴桃、晶体做的苹果，透光、带折射；再以它们为首帧图生视频，一刀慢慢切下去、切面裂开，让视频模型连声音一起生成（刀刃划过玻璃的细响、切开时清脆的碎裂声）；代码负责慢放切开的那一下、在切口上开一个放大的特写框，每段首尾做淡入淡出接成可以循环的一组，角落写「AI 生成」。声音就用生成的原声，不另配乐。
```

- 内容类型：美食
- 素材：生图 · 生视频
- 技术类型：音画同生视频 · 图生视频与首尾帧
- 适合：ASMR 切割短视频、解压类循环片、美食账号的创意片
- 技术（已验证）：Canvas 2D · Playwright · ffmpeg
- 样片代码：[samples/G-022/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/G-022)
- 技术（建议）：Canvas 2D · Playwright · ffmpeg
- 参考：—

<a id="G-023"></a>

## G-023 水果拟人小剧场

![水果拟人小剧场](../images/G-023.jpg)

```text
用「水果拟人小剧场」：先生成一张两三个拟人水果角色的定妆图（大眼睛、小手小脚、各自一个鲜明的特征），之后每个镜头都拿它当参考图生成，保证角色长得一样；按一张三四个镜头的分镜表排一段温和的小剧情（比如雨天里一个角色把叶子借给另一个挡雨），挑一两个镜头图生视频让它动起来，其余静帧做推拉；台词不对口型，用字幕条加角色名，旁白用一个公开音色讲故事，镜头的切点和字幕都按旁白的逐字时间排。不要暴力、狗血和低俗的情节。
```

- 内容类型：短剧 / 动漫剧 / 故事
- 素材：生图 · 生视频 · 语音合成
- 技术类型：角色一致性 · 语音合成驱动 · 分镜到成片编排
- 适合：拟人短剧、儿童故事、品牌吉祥物小剧场
- 技术（已验证）：Canvas 2D · Playwright · ffmpeg
- 样片代码：[samples/G-023/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/G-023)
- 技术（建议）：Canvas 2D · Playwright · ffmpeg
- 参考：—

<a id="G-024"></a>

## G-024 首尾帧变装卡点

![首尾帧变装卡点](../images/G-024.jpg)

```text
用「首尾帧变装卡点」：生成一个虚构的卡通角色（不是真人，也不像任何真人）穿日常衣服的全身图当「变装前」，再以它为参考图生成同一个角色、同一个姿势和背景、换上一套新衣服的「变装后」；两张图分别当首帧和尾帧，用首尾帧生视频生成中间转一圈换装的过程；代码按配乐的节拍剪：前几拍是变装前的定格和小幅推拉，抬手的一拍接上变装视频、转身的瞬间闪白，落拍定格在变装后，弹出这套衣服的单品标签和价格牌。
```

- 内容类型：产品广告和带货
- 素材：生图 · 生视频
- 技术类型：图生视频与首尾帧 · 节拍对齐剪辑 · 角色一致性
- 适合：服装带货、换装挑战、穿搭推荐
- 技术（已验证）：Canvas 2D · Playwright · ffmpeg
- 样片代码：[samples/G-024/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/G-024)
- 技术（建议）：Canvas 2D · Playwright · ffmpeg
- 参考：—

<a id="G-025"></a>

## G-025 实拍产品 AI 换景重打光

![实拍产品 AI 换景重打光](../images/G-025.jpg)

```text
用「实拍产品 AI 换景重打光」：保留棚拍产品原图的本体结构与细节不变，以它为参考图通过 AI 换景重打光生成极光冰川与赛博雨夜两套环境版本，使金属机身真实反射新环境的冷暖光影；再用首尾帧生视频衔接两套场景的动态流光迁移；代码先展示棚拍原图，随后一道青色发光扫光线横向擦除切换进重打光画面，并叠加实时环境色温 HUD 与「AI 生成 · 虚构」标注。
```

- 内容类型：产品广告和带货
- 素材：生图 · 生视频
- 技术类型：图生视频与首尾帧 · 扩图与局部重绘
- 适合：高溢价电商广告、3C 与腕表新品宣发、零外景成本商业换景大片
- 技术（已验证）：NumPy · Skia · ffmpeg
- 样片代码：[samples/G-025/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/G-025)
- 技术（建议）：NumPy · Skia · ffmpeg
- 参考：—

<a id="G-026"></a>

## G-026 历史人物第一视角自拍 Vlog

![历史人物第一视角自拍 Vlog](../images/G-026.jpg)

```text
用「历史人物第一视角自拍 Vlog」：主角是原创虚构的古代手艺人（动画角色，非真人）。画面就是手机前置镜头看到的样子：手臂从镜头边伸出去，人脸占画面中间，背后是夜市灯街；横版、竖版各生成一张首帧，再各自生成一段视频，中途转身让观众看街景，结尾挥手。代码叠加直播间那一层：口播字幕跟着合成语音逐字亮起，毛笔大字落下地名，网友留言在画面里往上叠（性别称呼和出镜人物一致、不出界），说到「点赞过万」时计数刚好冲过一万，爱心一路飘上去。
```

- 内容类型：旅行和城市
- 素材：生图 · 生视频 · 语音合成
- 技术类型：角色一致性 · 图生视频与首尾帧
- 适合：文旅创意宣传、历史趣味科普、品牌玩梗与原生 AI IP 连载
- 技术（已验证）：Canvas 2D · Playwright · ffmpeg
- 样片代码：[samples/G-026/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/G-026)
- 技术（建议）：Canvas 2D · Playwright · ffmpeg
- 参考：—

<a id="G-027"></a>

## G-027 穿物一镜到底微距穿越

![穿物一镜到底微距穿越](../images/G-027.jpg)

```text
用「穿物一镜到底微距穿越」：分别生成微距拿铁咖啡液面首帧与液面之下的奇幻微观星云城市尾帧，由首尾帧视频模型生成无剪辑感的 FPV 俯冲穿入一镜到底画面；代码按钟形曲线对穿入液面瞬间施加 3.0x 俯冲变速、多帧快门运动模糊与微缩放冲击，上下加电影宽银幕黑边与实时微距深度读数。
```

- 内容类型：品牌宣传片
- 素材：生图 · 生视频
- 技术类型：图生视频与首尾帧 · 节拍对齐剪辑
- 适合：品牌高概念创意大片、饮品与科技新品视觉钩子、文旅奇幻转场
- 技术（已验证）：NumPy · Skia · ffmpeg
- 样片代码：[samples/G-027/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/G-027)
- 技术（建议）：NumPy · Skia · ffmpeg
- 参考：—

<a id="G-028"></a>

## G-028 实景转粘土定格微缩重绘

![实景转粘土定格微缩重绘](../images/G-028.jpg)

```text
用「实景转粘土定格微缩重绘」：先准备一张海滨铁道街角的写实画面，再以它为参考图，保持构图和主体位置不变，整幅重绘成真正的橡皮泥微缩景（看得见指纹、捏痕和圆钝的边），用这张图当首帧生成视频：电车开走、栏杆抬起、小人挥手。代码先让粘土从电车身上一团团长出来，边沿带一圈压实的厚边，每秒 12 格跳着铺满照片；粘土视频也按每秒 12 格取帧，保留手工定格的顿挫；结尾粘土街倒放回原位，照片从一侧推回来，同一辆电车一半是照片、一半是粘土。
```

- 内容类型：短剧 / 动漫剧 / 故事
- 素材：生图 · 生视频
- 技术类型：视频转视频与风格重绘 · 图生视频与首尾帧
- 适合：风格化短片、城市微缩宣传、治愈系社交媒体短视频与前后对比玩法
- 技术（已验证）：Canvas 2D · Playwright · ffmpeg
- 样片代码：[samples/G-028/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/G-028)
- 技术（建议）：Canvas 2D · Playwright · ffmpeg
- 参考：—

<a id="G-029"></a>

## G-029 文字闪切

![文字闪切](../images/G-029.jpg)

```text
用「文字闪切」：以红（#E01A14）、黑（#0A0908）、纸白（#F5F3EE）严格三色构图，绿幕生成平涂硬阴影角色背影、回头半身与眼部大特写并收敛三色；代码把建筑压成单点透视走廊与无限楼梯，踩着 150 BPM 节拍交替插切 2–6 帧带砸入震动的大字闪卡、左右定色竖排发言边栏、按拍跳步剪影、剪影甩头残影切平涂加 2 帧红黑对调反相（绝非 RGB 反色），最终以红色光隙与非对称标题卡收束。
```

- 内容类型：短剧 / 动漫剧 / 故事
- 素材：生图
- 技术类型：生图加代码动画 · 节拍对齐剪辑
- 适合：悬疑动漫预告、倒计时宣言片、强冲突对话短剧与概念片头
- 技术（已验证）：Canvas 2D · Playwright · ffmpeg
- 样片代码：[samples/G-029/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/G-029)
- 技术（建议）：Canvas 2D · Playwright · ffmpeg
- 参考：[Lemo 说明](https://github.com/lemomo-ai/lemo-opuscar/blob/main/styles/text-flash-cuts/STYLE.md)

<a id="G-030"></a>

## G-030 黑白漫画分格

![黑白漫画分格](../images/G-030.jpg)

```text
用「黑白漫画分格」：准备手绘 G 笔墨线与平灰阶原画并保留唯一一件道具为朱红色（#F03C1E），由 Python 把中间灰阶转印成 45° 圆形 AM 网点并给破格角色加暖纸「白フチ」外框；代码按漫画阅读顺序（右→左、上→下）让斜切黑框分格踩拍擦开，叠 10fps 抖动拟声字、集中线与角色跨沟出格飞跃，在 1→2→4→8→16 爆裂分格与反白冲击帧后骤然切入静默留白的「間」落针格，以奥付版权格收尾。
```

- 内容类型：短剧 / 动漫剧 / 故事
- 素材：生图
- 技术类型：生图加代码动画 · 节拍对齐剪辑
- 适合：漫画化动漫预告、产品拟漫画发布、潮牌与街拍音乐 MV
- 技术（已验证）：Canvas 2D · Playwright · ffmpeg
- 样片代码：[samples/G-030/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/G-030)
- 技术（建议）：Canvas 2D · Playwright · ffmpeg
- 参考：[Lemo 说明](https://github.com/lemomo-ai/lemo-opuscar/blob/main/styles/manga-panels/STYLE.md)

<a id="G-031"></a>

## G-031 搞笑历史卡通

![搞笑历史卡通](../images/G-031.jpg)

```text
用「搞笑历史卡通」：在程序生成的暖米色雕版印刷地图底上，导入绿幕抠像并带撕纸白边的原创剪纸人偶，以 12fps 一拍二弹簧过冲与黄铜「割ピン」关节铆钉驱动动作；通过红柄剪刀沿虚线剪图、高空带大投射阴影飞落并在落地拍平的纸贴、掀角卷边与 2.5D 纸层堆叠倾斜演绎变迁，配诙谐语音合成旁白与淡黄墨框字幕条，片尾拉远露出木桌上的四格完整漫画页。
```

- 内容类型：知识科普讲解
- 素材：生图 · 语音合成
- 技术类型：生图加代码动画 · 角色一致性 · 语音合成驱动
- 适合：历史与地理趣闻科普、度量衡与制度演变、企业发展轻喜剧与品牌玩梗
- 技术（已验证）：Canvas 2D · Playwright · ffmpeg
- 样片代码：[samples/G-031/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/G-031)
- 技术（建议）：Canvas 2D · Playwright · ffmpeg
- 参考：[Lemo 说明](https://github.com/lemomo-ai/lemo-opuscar/blob/main/styles/comic-history/STYLE.md)

<a id="G-032"></a>

## G-032 MG 科学原理动画

![MG 科学原理动画](../images/G-032.jpg)

```text
用「MG 科学原理动画」：深海蓝扁平矢量，画面正中一座大水箱，中间立着一片膜。活塞压下去，自来水一侧的水分子被推向膜，另一侧的纯净水慢慢涨起来。再推进一枚占满画面高度的圆形放大镜：膜是缠在一起的高分子网络，没有筛网那样的圆孔，水分子从缝隙里挤过去，裹着水的钠离子、氯离子大部分被挡下，随浓水流走。厚度取自公开论文，粒子标明放大示意。
```

- 内容类型：知识科普讲解
- 素材：生图 · 语音合成
- 技术类型：生成矢量与动效素材 · 语音合成驱动
- 适合：物理与化学机制科普、工艺流程动画、独立知识短片
- 技术（已验证）：SVG · Canvas 2D · Playwright · ffmpeg
- 样片代码：[samples/G-032/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/G-032)
- 技术（建议）：SVG · Canvas 2D · Playwright · ffmpeg
- 参考：[Wang 等 2023，Science Advances](https://pmc.ncbi.nlm.nih.gov/articles/PMC10104469)

<a id="G-033"></a>

## G-033 双人写实剧情短剧

![双人写实剧情短剧](../images/G-033.jpg)

```text
用「双人写实剧情短剧」：基于两位原创写实角色定妆参考图，以参考图音画同生视频与双人清晨首帧音画同生视频保持服装发色、光影与口型完全一致；直接使用视频生成的原声对白而非后期配音，采用 2.39:1 电影遮幅与场次时间标，串联「场次一雨夜会议室正反打对峙」与「场次二清晨落地窗双人对话与悬念收尾」，配轻柔底乐、环境雨声与电影字幕条。
```

- 内容类型：短剧 / 动漫剧 / 故事
- 素材：生图 · 生视频
- 技术类型：角色一致性 · 音画同生视频 · 图生视频与首尾帧
- 适合：AI 写实短剧分集示范、多镜头正反打对白、职场/都市连续剧情片
- 技术（已验证）：HTML/CSS · Canvas 2D · Playwright · ffmpeg
- 样片代码：[samples/G-033/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/G-033)
- 技术（建议）：HTML/CSS · Canvas 2D · Playwright · ffmpeg
- 参考：[AI Coding Video](https://github.com/Chans-gh/AI-Coding-Video)

<a id="G-034"></a>

## G-034 原创二维动漫连续叙事

![原创二维动漫连续叙事](../images/G-034.jpg)

```text
用「原创二维动漫连续叙事」：先生成原创二维赛璐璐风角色定妆三视图与表情设定表，再以同一设定表作为参考链连续生成海边石阶远景建立、木桥飞跃中景动漫视频与夕阳微笑近景特写；代码层以设定卡开场衔接远/中/近三镜推拉运镜、漫画速度线与飘落光斑，配少女公开音色独白与风铃音效。
```

- 内容类型：短剧 / 动漫剧 / 故事
- 素材：生图 · 生视频 · 语音合成
- 技术类型：角色一致性 · 图生视频与首尾帧 · 分镜到成片编排
- 适合：原创二维番剧预告、动漫短剧连续叙事、角色 IP 设定展示
- 技术（已验证）：HTML/CSS · Canvas 2D · SVG · Playwright · ffmpeg
- 样片代码：[samples/G-034/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/G-034)
- 技术（建议）：HTML/CSS · Canvas 2D · SVG · Playwright · ffmpeg
- 参考：[AI Coding Video](https://github.com/Chans-gh/AI-Coding-Video)

<a id="G-035"></a>

## G-035 数字人口播与知识图解

![数字人口播与知识图解](../images/G-035.jpg)

```text
用「数字人口播与知识图解」：先生成两段首尾衔接的原创讲师半身口播，声音和口型同时生成，直接用原声。开场讲师全屏、大字抛出问题，随后画面收成左右分屏：左边讲师，右边浅紫灰底的图解。例句排成一行词块，先问「它」指谁，每个词长出查询、键、值三色格子，再从「它」拉出弧线，线越粗权重越大，最粗的落到答案上，下方用柱子显示权重并写明示意。竖版改成上讲师下图解，字幕条夹在中间。
```

- 内容类型：口播 / 数字人
- 素材：生图 · 生视频
- 技术类型：数字人口播 · 音画同生视频 · 图生视频与首尾帧
- 适合：AI 数字人知识博主、课程概念讲解口播、企业虚拟讲师短视频
- 技术（已验证）：Canvas 2D · Playwright · ffmpeg
- 样片代码：[samples/G-035/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/G-035)
- 技术（建议）：Canvas 2D · Playwright · ffmpeg
- 参考：[AI Coding Video](https://github.com/Chans-gh/AI-Coding-Video)

<a id="G-036"></a>

## G-036 虚构品牌定位与场景宣传片

![虚构品牌定位与场景宣传片](../images/G-036.jpg)

```text
用「虚构品牌定位与场景宣传片」：以原创虚构清洁能源品牌「青澜储能」为例，区别于纯抽象片头，在 15 秒内完整走完「品牌定位开场（风光微电网航拍视频）→ 核心研发与场景依据（固态储能实验室与零碳港口充电枢纽）→ 指标背书与品牌落版」四段式叙事；搭配瑞士编辑部冷峻排版与稳健男声公开音色旁白。
```

- 内容类型：品牌宣传片
- 素材：生图 · 生视频 · 语音合成
- 技术类型：分镜到成片编排 · 语音合成驱动
- 适合：科技企业品牌形象片、组织使命与业务场景介绍、新品生态发布会暖场片
- 技术（已验证）：HTML/CSS · Canvas 2D · Playwright · ffmpeg
- 样片代码：[samples/G-036/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/G-036)
- 技术（建议）：HTML/CSS · Canvas 2D · Playwright · ffmpeg
- 参考：[AI Coding Video](https://github.com/Chans-gh/AI-Coding-Video)

<a id="G-037"></a>

## G-037 活动宣传与会后回顾双版联展

![活动宣传与会后回顾双版联展](../images/G-037.jpg)

```text
用「活动宣传与会后回顾双版联展」：同一场活动剪成会前、会后两版连着放。前半是会前海报：日期数字撑满画面，三条色栏依次推出主会场、工作坊、互动展台三轨议程，最后递出一张门票；门票被撕开就切到会后：现场照片带着参会人数等成果数字扑上来，再铺成一整面拼贴墙。前后两版共用一套几何色块和字体，画面始终填满，不留大片空白。
```

- 内容类型：品牌宣传片
- 素材：生图 · 语音合成
- 技术类型：分镜到成片编排 · 语音合成驱动
- 适合：峰会/工作坊会前预热与会后复盘、社区活动双阶段宣传、品牌线下沙龙回顾
- 技术（已验证）：Canvas 2D · Playwright · ffmpeg
- 样片代码：[samples/G-037/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/G-037)
- 技术（建议）：HTML/CSS · Canvas 2D · Playwright · ffmpeg
- 参考：[AI Coding Video](https://github.com/Chans-gh/AI-Coding-Video)

<a id="G-038"></a>

## G-038 同脚本三画风独立对照演绎

![同脚本三画风独立对照演绎](../images/G-038.jpg)

```text
用「同脚本三画风独立对照演绎」：同一份脚本、同一套构图画三遍：扁平矢量、分层纸艺、写实影像，人行道、花丛和土层的位置对齐。镜头始终跟着同一滴雨往下落，每次换画风都由这滴雨完成：雨滴放大成镜片，里面先露出下一个世界，再铺满画面。扁平段讲雨流进花园，纸艺段讲根系和土层让水渗下去，写实段给出有出处的实测数字，结尾三个世界并排，同一滴雨穿过三格。第一帧就有画面，不放标题页。
```

- 内容类型：知识科普讲解
- 素材：生图 · 生视频 · 语音合成
- 技术类型：生图加代码动画 · 分镜到成片编排 · 语音合成驱动
- 适合：多风格视觉提案比稿、同脚本跨渠道风格改版教学、AI 影像表达方法对照课程
- 技术（已验证）：Canvas 2D · Playwright · ffmpeg
- 样片代码：[samples/G-038/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/G-038)
- 技术（建议）：Canvas 2D · Playwright · ffmpeg
- 参考：[USGS SIR 2010-5077](https://pubs.usgs.gov/sir/2010/5077/)

<a id="G-039"></a>

## G-039 沉浸式短剧发布宣传片

![沉浸式短剧发布宣传片](../images/G-039.jpg)

```text
用「沉浸式短剧发布宣传片」：围绕原创黑金悬疑微短剧《鎏金暗局》（28 秒加长案例样片），以多视角数字人角色资产为一致性锚点，通过生图模型合成横竖双画幅四人官方主视觉海报与角色剧照，再用视频模型生成双画幅 16 段高清动态镜头——含白昼纯白西装到暗夜黑色礼服的首尾帧一镜换装、以及三段 1:1 原生中文口型同步对白实拍；代码层全程以 2.39:1 电影宽银幕、零点实时倒计时 HUD、杂志感破框人物档案卡、SVG 红金四人关系拓扑网动态拉丝、角色专属色标双语字幕、光刃快切与 0.25 秒骤停（Silence Drop），最终推入 2.5D 视差烫金流光官方海报与「全网预约开启」印章落版。
```

- 内容类型：短剧 / 动漫剧 / 故事
- 素材：生图 · 生视频 · 语音合成
- 技术类型：角色一致性 · 音画同生视频 · 分镜到成片编排
- 适合：精品微短剧定档宣发预告、漫剧/AI 短剧项目发布会片花、数字人角色群像与世界观首发宣传片
- 技术（已验证）：HTML/CSS · Canvas 2D · SVG · Playwright · ffmpeg
- 样片代码：[samples/G-039/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/G-039)
- 技术（建议）：HTML/CSS · Canvas 2D · SVG · Playwright · ffmpeg
- 参考：[AI Coding Video](https://github.com/Chans-gh/AI-Coding-Video)

<a id="G-040"></a>

## G-040 影视剧片尾曲与滚动演职员表

![影视剧片尾曲与滚动演职员表](../images/G-040.jpg)

```text
用「影视剧片尾曲与滚动演职员表」：围绕原创黑金悬疑微短剧《鎏金暗局》32 秒终章片尾（加长高画质案例样片），采用公开许可 CC BY 3.0 人声主题曲《Stay (for this Moment)》（unreal_dm ft. Snowflake）与横竖双画幅共 10 段原生 1080p 主演余韵慢镜（沈清晏、林微澜、苏绯、陆昭与破晓天际线空镜）；代码层由一份结构化 CREDITS_DATA JSON 统一驱动四幕复杂视频与文字编排——第一幕全屏余韵定格、呼吸片名与由实测五频段歌曲能量驱动的实时音频频谱悬浮卡；第二幕视频视口丝滑缩放为黄金比例分屏并轮播四位领衔主演档案卡；第三幕平滑切入画中画慢镜回放窗、同步双语歌词台与天鹅绒渐隐遮罩下的亚像素匀速双列对齐演职员表（职衔右对齐、姓名左对齐，含 CC BY 3.0 音乐完整署名）；第四幕在终章电吉他和弦中重回全屏破晓空镜与烫金落版。改一行演职员配置即可双画幅精准重渲，把过去传统后期软件里极耗时的片尾文字与视频组合变得极其简单。
```

- 内容类型：短剧 / 动漫剧 / 故事
- 素材：生视频
- 技术类型：图生视频与首尾帧 · 剪辑与字幕 · 分镜到成片编排
- 适合：影视剧与微短剧片尾曲（ED）包装、电影滚动演职员表与彩蛋分屏、纪录片与动漫番剧终章字幕与版权署名
- 技术（已验证）：HTML/CSS · Canvas 2D · SVG · Playwright · ffmpeg
- 样片代码：[samples/G-040/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/G-040)
- 技术（建议）：HTML/CSS · Canvas 2D · SVG · Playwright · ffmpeg
- 参考：[AI Coding Video](https://github.com/Chans-gh/AI-Coding-Video)

<a id="G-041"></a>

## G-041 双人多机位专业访谈

![双人多机位专业访谈](../images/G-041.jpg)

```text
用「双人多机位专业访谈」：22 秒广播级演播室双人专业问答样片（加长高画质档），锚定两位差异化原创数字人角色资产，先经生图模型生成光影、胡桃木格栅背景与桌面电容麦完全一致的 A/B/C 三机位定妆帧，再用视频模型生成 5 段原生 1080p 音画同生中文问答实拍镜头；代码层按导播时间轴在 A 机双人全景、B 机主持人单机位、C 机嘉宾单机位与双机位交锋分屏间精准切换，基于实测音频 RMS 包络实时点亮当前说话人的声纹识别胶囊（HOST / GUEST），利用逐帧人脸追踪坐标驱动 9:16 竖屏丝滑跟焦裁切（Auto Reframing），底部配合双色 Q&A 问答徽标与关键词高亮字幕。
```

- 内容类型：播客和访谈可视化
- 素材：生视频
- 技术类型：多机位同步 · 自动改画幅 · 音画同生视频
- 适合：行业大咖双人访谈、播客视频化切片、专业对话栏目多机位剪辑与横转竖自动跟焦示范
- 技术（已验证）：Canvas 2D · Playwright · ffmpeg
- 样片代码：[samples/G-041/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/G-041)
- 技术（建议）：Canvas 2D · Playwright · ffmpeg
- 参考：[AI Coding Video](https://github.com/Chans-gh/AI-Coding-Video)

<a id="G-042"></a>

## G-042 生活知识口播与 B-roll 混剪

![生活知识口播与 B-roll 混剪](../images/G-042.jpg)

```text
用「生活知识口播与 B-roll 混剪」：20 秒居家生活科普口播样片《手冲咖啡 92℃ 黄金法则》（加长高画质档），以两段末帧无缝衔接的 1080p 原生中文口型口播为主线（A-roll），搭配三段高质感微距实拍风格 B-roll（鹅颈壶蒸汽测温、V60 闷蒸鼓泡、琥珀咖啡滴落）；代码层以语义映射表 BROLL_CUES 驱动四种主辅切换语法——全屏 A-roll 抛悬念、L-cut 声画延续切入全屏 B-roll、圆角主播画中画（PiP）叠大幅微距镜头、1:1 主辅双屏同步对照及回归全屏三点速记收尾，同步叠出 92℃ 温区条、30s 环形闷蒸计时、1:15 粉水比卡与逐词弹性高亮动态字幕。
```

- 内容类型：口播 / 数字人
- 素材：生视频
- 技术类型：数字人口播 · 音画同生视频 · 剪辑与字幕
- 适合：生活技巧科普、美食饮品知识口播、居家好物经验分享与短视频 A/B-roll 节奏混剪
- 技术（已验证）：Canvas 2D · Playwright · ffmpeg
- 样片代码：[samples/G-042/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/G-042)
- 技术（建议）：Canvas 2D · Playwright · ffmpeg
- 参考：[AI Coding Video](https://github.com/Chans-gh/AI-Coding-Video)

<a id="G-043"></a>

## G-043 职场观点多景别情境讲解

![职场观点多景别情境讲解](../images/G-043.jpg)

```text
用「职场观点多景别情境讲解」：20 秒纪录片质感职场洞察个人独白样片《定义交付标准》（加长高画质档），同一位写实数字人讲者在现代高空写字楼空间内连续跨越三档电影景别——WS 远景落地窗长廊跟拍行走、MS 中景玻璃会议室条理阐释、CU 夕阳落地窗近景特写直视压轴，三段 1080p 原生中文口型与环境声 1:1 严格同步；代码层平滑编排「单屏人物屏 → 58/42 人物屏 + 办公场景屏双屏联动（含思维对照卡）→ 纯场景屏都市暮色全幅（配交付三要素依次点亮与画外音延续）→ 近景人物屏压轴落版」，兼顾横竖双画幅高级杂志质感。
```

- 内容类型：口播 / 数字人
- 素材：生视频
- 技术类型：角色一致性 · 音画同生视频 · 分镜到成片编排
- 适合：职业成长经验分享、行业观察与高管观点专栏、商业纪录片风个人 IP 深度表达
- 技术（已验证）：Canvas 2D · Playwright · ffmpeg
- 样片代码：[samples/G-043/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/G-043)
- 技术（建议）：Canvas 2D · Playwright · ffmpeg
- 参考：[AI Coding Video](https://github.com/Chans-gh/AI-Coding-Video)

<a id="G-044"></a>

## G-044 企业综合宣传片

![企业综合宣传片](../images/G-044.jpg)

```text
用「企业综合宣传片」：直接读取真实企业官网（以环球青藤 hqwx.com 为例），截取无弹窗的品牌升级顶栏、五大战略入口、云私塾 7.0 智慧平台产品矩阵与八大课程类目导航等真实页面资产，与四段原生 1080p 商业大片级 AI 实景镜头（建工晨光大桥、AI 科技工作室、暖光学习成长、日出城市航拍）虚实融合；代码层提炼官网翡翠绿、科技蓝与云私塾紫蓝品牌 VI，五幕 TVC 快切编排依次展开 23 周年品牌升级、云私塾 7.0 四大能力卡片联动、八大课程导航实时扫描高亮、以科技赋能奋斗者与双叶萌芽 Logo 烫光落版，配行政男声高清旁白与弦乐大片配乐。
```

- 内容类型：品牌宣传片
- 素材：照片 · 生视频
- 技术类型：图生视频与首尾帧 · 语音合成驱动 · 分镜到成片编排
- 适合：企业官网品牌升级宣传片、科技与教育公司形象 TVC、年度战略发布片与虚实结合商业广告
- 技术（已验证）：Canvas 2D · Playwright · ffmpeg
- 样片代码：[samples/G-044/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/G-044)
- 技术（建议）：Canvas 2D · Playwright · ffmpeg
- 参考：[环球青藤](https://www.hqwx.com/)

<a id="G-045"></a>

## G-045 活动现场回顾

![活动现场回顾](../images/G-045.jpg)

```text
用「活动现场回顾」：22 秒高燃行业峰会暨科技展览 Aftermovie（加长高画质档），先由脚本自动计算六路 1080p 现场与人物素材（千人曲面主舞台、白色西装主旨演讲、AI 机械臂展区、现场探馆走播、圆桌思辨、压轴礼花欢呼）的帧间运动能量高光窗口，并用节拍检测算法提取配乐精确 133.78 BPM 的 49 拍时间网格；代码层开场以 6 格实时素材池逐拍扫描打分并锁定高光区间，随后严丝合缝踩在 4 拍重拍切入人物×现场大镜头混剪，中段提速为 2 拍斜切双分屏高燃连击并叠实时音频 EQ 脉冲条，尾声一拍一卡弹射四张滚屏数据总结卡（参会人数、论坛场次、展商规模与全网触达）定格收尾。
```

- 内容类型：年度回顾和数据总结
- 素材：生视频 · 数据
- 技术类型：节拍对齐剪辑 · 高光切片 · 图生视频与首尾帧
- 适合：行业峰会与大型展览会后回顾（Aftermovie）、发布会快闪燃剪、品牌线下活动数据总结片
- 技术（已验证）：Canvas 2D · Playwright · ffmpeg
- 样片代码：[samples/G-045/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/G-045)
- 技术（建议）：Canvas 2D · Playwright · ffmpeg
- 参考：[AI Coding Video](https://github.com/Chans-gh/AI-Coding-Video)

<a id="G-046"></a>

## G-046 实拍岗位操作培训

![实拍岗位操作培训](../images/G-046.jpg)

```text
用「实拍岗位操作培训」：22.5 秒门店标准作业（SOP）实操教学片（以精品咖啡门店 4 步出品流程为例），锚定同一咖啡师角色跨「称粉布粉 → 15kg 水平压粉 → 9 Bar 恒压萃取 → 60℃ 奶泡拉花」四道工序保持一致光照与吧台动线，并由视觉追踪脚本逐帧导出粉碗、压粉锤、双流萃取口与拉花杯口的归一化坐标轨迹；代码层顶部布置四步操作识别进度条，画内叠加精密拐角对象追踪靶框、2.2× 圆形光学局部放大镜（压粉步内置 0.0° 水平参考线）、侧边实时勾选质检单与底部无框分步字幕，尾声呈现四步微缩实证条与「SOP 4/4 核查通过 · 准予出品」认证印章。
```

- 内容类型：企业培训和课件
- 素材：生视频 · 数据
- 技术类型：追踪与姿态叠加 · 角色一致性 · 语音合成驱动
- 适合：餐饮茶饮门店岗位 SOP 培训、零售/制造标准作业指导书（WI）、新人入职实操考核与质检复核
- 技术（已验证）：Canvas 2D · Playwright · ffmpeg
- 样片代码：[samples/G-046/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/G-046)
- 技术（建议）：Canvas 2D · Playwright · ffmpeg
- 参考：[AI Coding Video](https://github.com/Chans-gh/AI-Coding-Video)

<a id="G-047"></a>

## G-047 正误对比与纠错教学

![正误对比与纠错教学](../images/G-047.jpg)

```text
用「正误对比与纠错教学」：24.8 秒物品组装排错教学片（以摄影三脚架快装板防滑脱组装为例），同机位同布光生成「错误平推虚搭并最终侧滑跌落」「正确 30° 斜卡入槽拧紧锁止」与「讲师轻提复检」三段实拍感视频，并按红阳极氧化快装板色域逐帧追踪导出运动轨迹；代码层四幕依次完成：50/50 实时双屏正误对照与滑脱定格警示、追踪光学聚光灯局部高亮叠加 0.5× 慢动作回放与红色错因折线标注、纯 Canvas 2D 45° 燕尾槽力学剖面动画解析单侧悬空倾覆原理，以及 2.2× 局部放大镜三步正确操作示范与轻提复检防滑脱口诀落版。
```

- 内容类型：教程和录屏演示
- 素材：生视频 · 数据
- 技术类型：批注与前后对比 · 追踪与姿态叠加 · 语音合成驱动
- 适合：硬件与器材组装纠错、安全隐患警示教学、产品使用避坑指南、售后客服高频误操作排查
- 技术（已验证）：Canvas 2D · Playwright · ffmpeg
- 样片代码：[samples/G-047/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/G-047)
- 技术（建议）：Canvas 2D · Playwright · ffmpeg
- 参考：[AI Coding Video](https://github.com/Chans-gh/AI-Coding-Video)

<a id="G-048"></a>

## G-048 聊天对话式短剧

![聊天对话式短剧](../images/G-048.jpg)

```text
用「聊天对话式短剧」拍一段 20 秒的父女重逢故事《爸，你回头》。生成同一座车站的五张剧情照，保持父亲的红围巾、女儿的米色围巾和蓝调暮色一致。女儿问爸爸有没有来接站，爸爸说正在家看《新闻联播》。让取景框锁住提着橘子的背影，快门一响，照片缩进对话框。女儿问「那你咋上电视了？」爸爸的输入提示亮起又消失。等女儿发出「爸，你回头」，再放大照片，切到笑脸和拥抱。横版把气泡放在人物右侧，竖版放在下方。让钢琴在转身前停顿，保留车站的环境声。
```

- 内容类型：短剧 / 动漫剧 / 故事
- 素材：生图
- 技术类型：生图加代码动画 · 角色一致性 · 分镜到成片编排
- 适合：亲情微短剧、聊天记录叙事、照片揭晓的反转故事
- 技术（已验证）：Canvas 2D · Playwright · ffmpeg
- 样片代码：[samples/G-048/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/G-048)
- 技术（建议）：Canvas 2D · Playwright · ffmpeg
- 参考：[《爸，你回头》分镜与对白](https://github.com/Chans-gh/AI-Coding-Video/blob/main/samples/G-048/story.json)

<a id="G-049"></a>

## G-049 反转小短剧

![反转小短剧](../images/G-049.jpg)

```text
用「反转小短剧」拍一条 25 秒的双人误会戏：先生成一张两人同框的剧照，后面每个镜头都照着它生成，长相、发型、衣服才能前后一致。一处场景、六个镜头：同框交代关系，道具特写埋下误会，两人各一个近景各说一句台词，开门揭晓反转，最后停在被打脸的人脸上。对白用生视频自带的原声，字幕按说话时间对齐。牌子上的字、开合的门和彩纸由代码画，配乐在反转处换曲，在尴尬处骤停。
```

- 内容类型：短剧 / 动漫剧 / 故事
- 素材：生图 · 生视频
- 技术类型：角色一致性 · 图生视频与首尾帧 · 音画同生视频
- 适合：职场喜剧短剧、反转段子、品牌剧情广告
- 技术（已验证）：Canvas 2D · Playwright · ffmpeg · Python 合成音频
- 样片代码：[samples/G-049/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/G-049)
- 技术（建议）：Canvas 2D · Playwright · ffmpeg
- 参考：[指令与两版成片的实跑记录](https://github.com/Chans-gh/AI-Coding-Video/tree/main/cases/before-after/E12-elevator)

<a id="G-050"></a>

## G-050 晚霞动画短片

![晚霞动画短片](../images/G-050.jpg)

```text
用「晚霞动画短片」做一条 25 秒、没有旁白的日系动画：原创少女在傍晚的天台扔出一只纸飞机，纸飞机依次飞过几处风景，落在另一扇窗前。扔出去的一下用生视频，其余用同一画风的背景图，由代码加慢推镜头、闪动的海面、交替的道口灯和飘动的头发。纸飞机由代码画，每段的飞行方向都接得上。整片光线从金色夕阳慢慢转到紫蓝黄昏，相邻镜头色温要连得住，最后只出一行字。
```

- 内容类型：短剧 / 动漫剧 / 故事
- 素材：生图 · 生视频
- 技术类型：图生视频与首尾帧 · 生图加代码动画 · 分镜到成片编排
- 适合：情绪短片、音乐短片、节日祝福动画
- 技术（已验证）：Canvas 2D · Playwright · ffmpeg · Python 合成音频
- 样片代码：[samples/G-050/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/G-050)
- 技术（建议）：Canvas 2D · Playwright · ffmpeg
- 参考：[指令与两版成片的实跑记录](https://github.com/Chans-gh/AI-Coding-Video/tree/main/cases/before-after/E13-paperplane)

<a id="G-051"></a>

## G-051 系列新品上新片

![系列新品上新片](../images/G-051.jpg)

```text
用「系列新品上新片」给同一系列的下一款产品做 20 秒上新：先看上一支片子的底色、字体、分栏和切镜节奏，照着它换产品。把一张产品图抠成杯身和吸管两层，由代码推近、摆动、翻吸管，图上的像素不改。容量用新旧两款的刻度对比，倒进去的饮料没过旧款那条线。讲提手时画两道刻度线标出厚度，再让产品自己离开桌面。每屏一个卖点，切镜踩在鼓点上，结尾列清卖点、价格和上市时间。
```

- 内容类型：产品广告和带货
- 素材：生图 · 数据
- 技术类型：生图加代码动画 · 节拍对齐剪辑
- 适合：系列产品换款、电商主图视频、新品预热
- 技术（已验证）：Canvas 2D · Playwright · ffmpeg · Python 合成音频 · NumPy · SciPy · Pillow
- 样片代码：[samples/G-051/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/G-051)
- 技术（建议）：Canvas 2D · Playwright · ffmpeg
- 参考：[指令与两版成片的实跑记录](https://github.com/Chans-gh/AI-Coding-Video/tree/main/cases/before-after/G3-cup2)

<a id="G-052"></a>

## G-052 插画新闻快讯

![插画新闻快讯](../images/G-052.jpg)

```text
用「插画新闻快讯」把一条科技新闻讲给外行听：先生成三四张同一画风的社论插画，横版左字右图，竖版上下排。开头第一句先说结果，再依次讲出了什么事、怎么修好、有多远、还差什么。数据通断画成信号波形，时间画成两点连线，讲距离时让镜头跟着一束信号从地球飞出去，地球缩成小点，飞满一天才到，再反着飞回来。字幕跟旁白逐句对齐，结尾写清原文标题、网站和日期。
```

- 内容类型：新闻资讯解说
- 素材：生图 · 语音合成
- 技术类型：生图加代码动画 · 语音合成驱动
- 适合：科技快讯、航天科普、机构新闻的短视频版
- 技术（已验证）：Canvas 2D · Playwright · ffmpeg · Python 合成音频
- 样片代码：[samples/G-052/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/G-052)
- 技术（建议）：Canvas 2D · Playwright · ffmpeg
- 参考：[指令与两版成片的实跑记录](https://github.com/Chans-gh/AI-Coding-Video/tree/main/cases/before-after/E6-voyager)

<a id="G-053"></a>

## G-053 卡通主播讲知识

![卡通主播讲知识](../images/G-053.jpg)

```text
用「卡通主播讲知识」让一个原创卡通动物当主播，25 秒讲清一条生活常识。先生成一张半身定妆图，再用它当首帧生成一段边说边比划的视频，挑出手势自然的几段往返拼接，接点藏在右边换画面的一刻，旁白结束时收成闭嘴微笑。横版主播在左、讲解卡片在右，竖版卡片在上、主播在下。卡片里用代码画实物和分类桶，讲到哪样哪样就飞进对应颜色的桶，字幕逐句对齐旁白，最后一屏汇总并写明以当地规定为准。
```

- 内容类型：口播 / 数字人
- 素材：生图 · 生视频 · 语音合成
- 技术类型：数字人口播 · 图生视频与首尾帧 · 语音合成驱动
- 适合：生活常识科普、社区宣传、品牌吉祥物讲解
- 技术（已验证）：Canvas 2D · Playwright · ffmpeg · NumPy · Python 合成音频
- 样片代码：[samples/G-053/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/G-053)
- 技术（建议）：Canvas 2D · Playwright · ffmpeg
- 参考：[指令与两版成片的实跑记录](https://github.com/Chans-gh/AI-Coding-Video/tree/main/cases/before-after/E7-takeout)

<a id="G-054"></a>

## G-054 App 新功能演示

![App 新功能演示](../images/G-054.jpg)

```text
用「App 新功能演示」介绍一个还没有录屏的功能：按功能说明用代码画出整部手机和界面，先演旧办法有多麻烦，再让一个触点依次点开新功能，走完三步，步骤条跟着打勾。每次点按把镜头推近到手指按的位置，点完再拉回来，标题始终露在外面。界面动作对准合成旁白的逐字时间，最后回到首页看总数更新，用一句口号收尾。
```

- 内容类型：教程和录屏演示
- 素材：语音合成 · 数据
- 技术类型：语音合成驱动 · 剪辑与字幕
- 适合：应用商店预览、功能上线通知、产品原型讲解
- 技术（已验证）：Canvas 2D · Playwright · ffmpeg · Python 合成音频
- 样片代码：[samples/G-054/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/G-054)
- 技术（建议）：Canvas 2D · Playwright · ffmpeg
- 参考：[指令与两版成片的实跑记录](https://github.com/Chans-gh/AI-Coding-Video/tree/main/cases/before-after/E8-ledger)

<a id="G-055"></a>

## G-055 季节活动预热片

![季节活动预热片](../images/G-055.jpg)

```text
用「季节活动预热片」给线下活动做 20 秒出头的预告：生成四张同一季节、同一地点的实景感画面，分别对应开场、主打内容、市集和傍晚演出。开头两秒内把活动名、日期和地点都写出来，日期和名字差不多醒目。代码在静图上加慢速运镜、飘落的花瓣、水面闪光和依次点亮的串灯，信息写在纸牌和吊牌上，最后一屏逐条列出时间、地点、入场方式和优惠。
```

- 内容类型：品牌宣传片
- 素材：生图 · 数据
- 技术类型：生图加代码动画 · 分镜到成片编排
- 适合：市集和节庆预热、社区活动邀请、现场大屏循环播放
- 技术（已验证）：Canvas 2D · Playwright · ffmpeg · Python 合成音频
- 样片代码：[samples/G-055/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/G-055)
- 技术（建议）：Canvas 2D · Playwright · ffmpeg
- 参考：[指令与两版成片的实跑记录](https://github.com/Chans-gh/AI-Coding-Video/tree/main/cases/before-after/E9-coffeefest)

<a id="G-056"></a>

## G-056 卡通安全操作培训

![卡通安全操作培训](../images/G-056.jpg)

```text
用「卡通安全操作培训」教一套几步就能记住的动作：粗描边的扁平卡通办公室里，一个小人带着看完全程，画面一直留着口诀的几个字，讲到哪步亮哪个，做完打勾。先列动手前要确认的条件，再逐步特写手部动作。最容易做错的一步先演错的，打红叉，再演对的，打绿勾，差别只在一处。末尾说清拿不准时该怎么办，并列出资料出处。
```

- 内容类型：企业培训和课件
- 素材：语音合成
- 技术类型：语音合成驱动 · 剪辑与字幕
- 适合：新员工入职、消防和安全培训、设备使用须知
- 技术（已验证）：Canvas 2D · Playwright · ffmpeg
- 样片代码：[samples/G-056/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/G-056)
- 技术（建议）：Canvas 2D · Playwright · ffmpeg
- 参考：[指令与两版成片的实跑记录](https://github.com/Chans-gh/AI-Coding-Video/tree/main/cases/before-after/E10-extinguisher)

<a id="G-057"></a>

## G-057 单图新品上新

![单图新品上新](../images/G-057.jpg)

```text
用「单图新品上新」只凭一张产品图做 15 秒上新片：抠出产品，由代码推近、扫光、落进杯架，图上的像素不改。浅灰底、左对齐大字、细线和编号标签，只用一种橙色点重点。每镜讲一个卖点，都用看得见的动作演：时钟快转说保温，咖啡倒满玻璃杯的那一刻数字正好数到容量，圈出按钮说一键开盖。切镜落在 120 拍的鼓点上，结尾用四张小卡收齐卖点。
```

- 内容类型：产品广告和带货
- 素材：生图
- 技术类型：生图加代码动画 · 节拍对齐剪辑
- 适合：新品上架、电商主图视频、小店只有一张产品图时
- 技术（已验证）：Canvas 2D · Playwright · ffmpeg · Python 合成音频 · NumPy · SciPy · Pillow
- 样片代码：[samples/G-057/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/G-057)
- 技术（建议）：Canvas 2D · Playwright · ffmpeg
- 参考：[指令与两版成片的实跑记录](https://github.com/Chans-gh/AI-Coding-Video/tree/main/cases/before-after/E2-cup)

<a id="G-058"></a>

## G-058 剖开机器钻进微观

![剖开机器钻进微观](../images/G-058.jpg)

```text
用「剖开机器钻进微观」：浅白底、水蓝和珊瑚色，把一台厨下净水器立体剖开，镜头一路钻进去：水龙头、加压水泵、卷起来的膜、膜的断面，直到缠在一起的高分子网络。膜不画成带圆孔的筛网，而是致密薄层：水分子在缝隙里一步步挤过去，裹着水的盐离子进不来，随浓水流走。最后一口气退回整机，纯水和浓水从两根管分开出去。厚度等数字注明来源，粒子标为放大示意。
```

- 内容类型：知识科普讲解
- 素材：生图 · 语音合成
- 技术类型：生成矢量与动效素材 · 语音合成驱动
- 适合：家电与设备原理科普、材料和膜技术讲解、工厂工艺介绍
- 技术（已验证）：Three.js · SVG · Canvas 2D · Playwright · ffmpeg
- 样片代码：[samples/G-058/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/G-058)
- 技术（建议）：Three.js · SVG · Canvas 2D · Playwright · ffmpeg
- 参考：[Wang 等 2023，Science Advances](https://pmc.ncbi.nlm.nih.gov/articles/PMC10104469)

<a id="G-059"></a>

## G-059 讲师站进黑板图解

![讲师站进黑板图解](../images/G-059.jpg)

```text
用「讲师站进黑板图解」：先生成一段原创讲师半身口播，声音和口型同时生成，再把人物抠出来站进深绿黑板的图解里。例句拆成一张张纸卡绕在人物身边，按讲解依次贴上 Q、K、V 标签；讲师抬手时，一条黄色粗弧线从代词连到它指的那个词，线越粗权重越大，权重写明示意。竖版重排卡片，不让手和脸挡住关键词。字幕压在讲台边沿，关键词加下划线。
```

- 内容类型：口播 / 数字人
- 素材：生图 · 生视频
- 技术类型：数字人口播 · 音画同生视频 · 图生视频与首尾帧
- 适合：课程概念讲解口播、虚拟讲师短视频、语言与逻辑类知识图解
- 技术（已验证）：Canvas 2D · Playwright · ffmpeg
- 样片代码：[samples/G-059/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/G-059)
- 技术（建议）：Canvas 2D · Playwright · ffmpeg
- 参考：[AI Coding Video](https://github.com/Chans-gh/AI-Coding-Video)

<a id="G-060"></a>

## G-060 剪纸立体书通知

![剪纸立体书通知](../images/G-060.jpg)

```text
用「剪纸立体书通知」把一页通知拍成 15 秒短片：先生成一张层层卡纸叠出的活动场地全景和一组同画风的剪纸贴纸，再用代码把贴纸立在景里，像翻开的立体书。镜头跟着当天的行程走：开头两秒日期和地点最大，接着集合时间和地点，再沿一条画出来的路线依次弹出活动项目，最后是报名截止时间和在手机上怎么报。日期、时间、地点全部由代码排字，一个字不改原文；最后一段一直留着活动日期和地点，不开声音也看得懂。旁白像同事说话，不念公告。
```

- 内容类型：企业培训和课件
- 素材：生图 · 语音合成
- 技术类型：生图加代码动画 · 语音合成驱动
- 适合：公司团建和活动通知、班级和社区告知、前台电视和工作群
- 技术（已验证）：Canvas 2D · Playwright · ffmpeg
- 样片代码：[samples/G-060/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/G-060)
- 技术（建议）：Canvas 2D · Playwright · ffmpeg
- 参考：[指令与成片的实跑记录](https://github.com/Chans-gh/AI-Coding-Video/tree/main/cases/before-after/M1-notice)

<a id="G-061"></a>

## G-061 价目表变活动片

![价目表变活动片](../images/G-061.jpg)

```text
用「价目表变活动片」把一张套餐价目表做成 15 秒活动片：头两秒只说优惠和日期。每个套餐一屏，一边是照菜单内容生成的菜品图，碗数、杯数对得上，热气用代码画；另一边的价格牌踩着拍子落下，把第一份、第二份、两份一共、省多少当场算给人看。再用真实月历逐个圈出能用的日子，每条限制和正文一样大，逐条上屏，最后是店名、地址和营业时间。价格、日期、规则全部由代码排字，照价目表一个不改，不加表里没有的「限量」「原价」；结尾滑回开头，店里电视可以循环放。
```

- 内容类型：美食
- 素材：生图 · 数据
- 技术类型：生图加代码动画
- 适合：餐馆套餐上新、周末和节日优惠、门店电视循环播放
- 技术（已验证）：Canvas 2D · Playwright · ffmpeg
- 样片代码：[samples/G-061/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/G-061)
- 技术（建议）：Canvas 2D · Playwright · ffmpeg
- 参考：[指令与成片的实跑记录](https://github.com/Chans-gh/AI-Coding-Video/tree/main/cases/before-after/N1-menu)

<a id="G-062"></a>

## G-062 深夜一碗朋友圈短片

![深夜一碗朋友圈短片](../images/G-062.jpg)

```text
用「深夜一碗朋友圈短片」给一段朋友圈文案配 10 秒画面：不念文案，也不把文案打在画面上，只补文字没说出来的感觉。先生成一张手绘厚涂的场景，拆成前后几层，按真实透视重新摆开，镜头像人一样走过去、坐下、低头凑近。变化只有几处：两边窗灯一盏盏灭掉，只剩一只灯泡；碗口冒热气，凑近时糊了一下眼镜再慢慢清楚。人物只留背影，画面上最多几个字。声音以脚步、锅里的咕嘟、拉凳子这些环境声为主，配乐很轻。
```

- 内容类型：短剧 / 动漫剧 / 故事
- 素材：生图
- 技术类型：生图加代码动画
- 适合：朋友圈和小红书的个人日常、有情绪的短文案、店铺故事
- 技术（已验证）：WebGL2 · GLSL · Canvas 2D · Python 合成音频 · ffmpeg
- 样片代码：[samples/G-062/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/G-062)
- 技术（建议）：WebGL2 · GLSL · Canvas 2D · Playwright · ffmpeg
- 参考：[指令与成片的实跑记录](https://github.com/Chans-gh/AI-Coding-Video/tree/main/cases/before-after/N2-moments)

<a id="G-063"></a>

## G-063 羽毛球婚礼请柬

![羽毛球婚礼请柬](../images/G-063.jpg)

```text
用「羽毛球婚礼请柬」把婚礼的时间、地点和两个人的事做成 15 秒电子请柬：从他们的故事里挑一个东西贯穿全片，这里是一只羽毛球，从相识的球场一路飞到湖边的婚礼草坪。生成一张同一画风的人物动作表，抠成几个角色，礼服、球场、花门和文字都用代码画，保证前后是同一对人。三个时间像球场翻分牌一样逐块翻出来，姓名、日期、时间、地点同在最后一屏，出齐后停住四秒以上，方便截图。颜色用珊瑚红、奶油黄、草绿和湖蓝，不用大红大金；文字全部由代码排，照原文一个字不改。
```

- 内容类型：短剧 / 动漫剧 / 故事
- 素材：生图 · 数据
- 技术类型：生图加代码动画
- 适合：婚礼和订婚请柬、生日和满月邀请、周年聚会
- 技术（已验证）：Canvas 2D · Playwright · ffmpeg · Python 合成音频
- 样片代码：[samples/G-063/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/G-063)
- 技术（建议）：Canvas 2D · Playwright · ffmpeg
- 参考：[指令与成片的实跑记录](https://github.com/Chans-gh/AI-Coding-Video/tree/main/cases/before-after/O2-invite)

<a id="G-064"></a>

## G-064 宠物夺冠搞笑片

![宠物夺冠搞笑片](../images/G-064.jpg)

```text
用「宠物夺冠搞笑片」把几张宠物照片做成 15 秒小片：给它一个一本正经的场面，再让它做最像自己的事，这里是体育总决赛，发令枪一响，猫直接躺倒，解说激动宣布新纪录。用照片当参考图，生成它在赛场上的首帧，再生成躺倒的视频；眼神特写、评委、领奖直接用原照片或让原照片动起来。逐帧对照照片查花色，多长出来的斑块改回去，保证认识它的人一眼认得出。计时器、慢放角度线、评分牌、奖牌和彩纸用代码画，剪辑卡着解说。最后一句落到看视频的人身上，让人想转给朋友。
```

- 内容类型：短剧 / 动漫剧 / 故事
- 素材：生图 · 生视频 · 语音合成 · 照片 · 数据
- 技术类型：图生视频与首尾帧 · 角色一致性
- 适合：宠物主人发群和朋友圈、宠物账号日常、宠物用品店的轻松内容
- 技术（已验证）：Canvas 2D · Playwright · ffmpeg
- 样片代码：[samples/G-064/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/G-064)
- 技术（建议）：Canvas 2D · Playwright · ffmpeg
- 参考：[指令与成片的实跑记录](https://github.com/Chans-gh/AI-Coding-Video/tree/main/cases/before-after/O3-cat)

<a id="G-065"></a>

## G-065 宠物领养短片

![宠物领养短片](../images/G-065.jpg)

```text
用「宠物领养短片」把几张宠物照片做成 25 秒的领养短片：空荡荡的家里，沙发、窗台、门口各有一圈宠物形状的虚线。它用第一人称介绍自己，每说一句，一张真照片飞过来，去掉背景，正好填进那圈虚线；最后一圈留在你家门口，一直空着。宠物只用真照片抠图，不让 AI 重画，花色才不会走样；空房间可以生成。照片没拍全的地方用毯子、藤窝自然挡住，边缘清干净，颜色和房间统一。性格和经历照实写，结尾留领养联系方式。
```

- 内容类型：产品广告和带货
- 素材：生图 · 语音合成 · 照片 · 数据
- 技术类型：生图加代码动画 · 抠像合成 · 语音合成驱动
- 适合：救助站和领养平台、帮宠物找新家的人、宠物到家纪念
- 技术（已验证）：Canvas 2D · Playwright · ffmpeg
- 样片代码：[samples/G-065/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/G-065)
- 技术（建议）：Canvas 2D · Playwright · ffmpeg
- 参考：[同一组猫照片做的搞笑片](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/G-064)

<a id="G-066"></a>

## G-066 老相册里的三代人

![老相册里的三代人](../images/G-066.jpg)

```text
用「老相册里的三代人」做一条 34 秒的家庭纪念片，不要旁白：翻开一本旧相册，每一页一张照片，都有同一件老物件，这里是一辆自行车。镜头推进照片，颜色从车上的红布条慢慢漫开，照片里的人动几秒，再定格、褪回旧照片。先定一张老物件的参考图，每张照片都照着它生成，车、院子、树要一年年对得上；静态照片满意了，再拿去生视频。相册、翻页、年份和手写字用代码画。最后四张照片排在一起，落一句话。用自家老照片时，先问清年代和人物，要不要上色、动起来由家里人定。
```

- 内容类型：短剧 / 动漫剧 / 故事
- 素材：生图 · 生视频
- 技术类型：图生视频与首尾帧 · 角色一致性
- 适合：家庭聚会、长辈生日和纪念日、讲老物件的品牌故事
- 技术（已验证）：Canvas 2D · Playwright · ffmpeg · Python 合成音频
- 样片代码：[samples/G-066/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/G-066)
- 技术（建议）：Canvas 2D · Playwright · ffmpeg · Python 合成音频
- 参考：[用真实老照片做的纪录片](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/T-008)

<a id="G-067"></a>

## G-067 看房小短剧

![看房小短剧](../images/G-067.jpg)

```text
用「看房小短剧」拍一条 42 秒的家庭短剧：女儿带妈妈看新买的房子，妈妈一路挑毛病，走到最后一扇门前问「这间给谁住」，门一开，答案不用多说。先生成一张两人的定妆照，每个镜头的首帧都照着它生成，长相和衣服才能前后一致。每个镜头只说一句短台词，用生视频自带的原声，字幕按说话时间对齐。角落放一张小户型图，走到哪间亮哪间，最后一间先写问号，女儿回答后才写上名字。情绪靠动作和停顿，不靠旁白解释。竖版单独取景，跟着说话的人移。
```

- 内容类型：短剧 / 动漫剧 / 故事
- 素材：生图 · 生视频 · 数据
- 技术类型：角色一致性 · 图生视频与首尾帧 · 音画同生视频
- 适合：楼盘和家居品牌的剧情广告、家庭题材短剧、节日情感短片
- 技术（已验证）：Canvas 2D · Playwright · ffmpeg · Python 合成音频
- 样片代码：[samples/G-067/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/G-067)
- 技术（建议）：Canvas 2D · Playwright · ffmpeg · Python 合成音频
- 参考：[同类做法：反转小短剧](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/G-049)

<a id="G-068"></a>

## G-068 真人发布会

![真人发布会](../images/G-068.jpg)

```text
用「真人发布会」把几条顾客评价做成 52 秒的线下发布会：商场中庭，主讲人说「今天我不介绍」，记者只问三件事：好不好用、会不会出问题、有没有缺点。台下的人站起来，一字不改地念出评价原话，画面下方的评价卡跟着说话逐字亮起，星级照原评价给，说缺点的 4 星也照放；中间插入评价里说的使用画面。人物用 AI 生成，先定产品和人物的参考图，每个镜头照着做，台词用镜头原声，大屏幕上的字由代码写。用在真实产品上，评价要是真的、经本人同意，AI 演的人不能当成真顾客，要向观众说明是演绎。
```

- 内容类型：产品广告和带货
- 素材：生图 · 生视频 · 数据
- 技术类型：音画同生视频 · 角色一致性 · 图生视频与首尾帧
- 适合：新品发布和预热、商品页和直播间、把顾客评价演出来的广告
- 技术（已验证）：Canvas 2D · Playwright · ffmpeg · Python 合成音频
- 样片代码：[samples/G-068/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/G-068)
- 技术（建议）：Canvas 2D · Playwright · ffmpeg · Python 合成音频
- 参考：[同一组评价做的情景短片](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/T-061)、[材料](https://github.com/Chans-gh/AI-Coding-Video/tree/main/cases/before-after/N4-reviews)
