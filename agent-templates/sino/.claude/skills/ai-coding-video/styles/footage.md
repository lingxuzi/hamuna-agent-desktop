# T 类：公共领域素材（69 种）

[← 选风格索引](../index.md) · [提示词方法](../prompting.md) · [用素材做视频](../materials.md) · [技术标签](../tags.md)

画面里用到真实的录像、录屏、照片或数据。本仓库的样片只用公共领域素材（NASA、美国国会图书馆、NOAA、Natural Earth、Project Gutenberg、archive.org 上标为公共领域的），出处和许可逐份记在样片的 `assets.json` 里；你自己做时换成自己的素材即可。按内容类型排列，每个条目标出用到了哪几种素材。

每个条目依次是：样片缩略图、一句可直接复制的风格提示词、内容类型、素材、适合讲什么、技术标签、参考链接。提示词只描述做法，素材换成你手上的那份。

<a id="T-001"></a>

## T-001 数据实体化

![数据实体化](../images/T-001.jpg)

```text
用「数据实体化」做法：一张真实照片先铺满画面慢慢推近，再退到一侧让出空间；另一侧把真实数据表的每一行变成一根立体方柱（正面、顶面、侧面三种明度），按时间顺序一根根落下长高，颜色随数值从冷变暖，大号等宽数字跟着当前那根计数，旁白说到关键数字时正好长到那里，结尾打出变化幅度，角落小字写清照片和数据的出处。
```

- 内容类型：知识科普讲解
- 素材：照片 · 数据
- 技术类型：数据可视化 · 照片运镜
- 适合：科普、气候和环境、长期趋势
- 技术（已验证）：Canvas 2D · Playwright · ffmpeg
- 样片代码：[samples/T-001/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/T-001)
- 技术（建议）：Canvas 2D · Playwright · ffmpeg
- 参考：[Lemo 说明](https://github.com/lemomo-ai/lemo-opuscar/blob/main/styles/data-physical/STYLE.md)

<a id="T-002"></a>

## T-002 口播剪辑 + 花字

![口播剪辑 + 花字](../images/T-002.jpg)

```text
用「口播剪辑 + 花字」：把一段访谈或口播的原片按句子剪成几段跳切，每换一句交替推近和拉回景别，像两台机位来回切，切点闪一帧白；每句挑一个关键词做成弹出的超粗大字（黑色粗描边、轻微倾斜和晃动、颜色一句一换），底部是逐句的描边字幕，顶部一条标题牌和进度条。原声为主，配乐压得很低。
```

- 内容类型：口播 / 数字人
- 素材：录像
- 技术类型：剪辑与字幕
- 适合：知识口播、访谈切片、短视频带观点
- 技术（已验证）：Canvas 2D · Playwright · ffmpeg
- 样片代码：[samples/T-002/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/T-002)
- 技术（建议）：Canvas 2D · Playwright · ffmpeg
- 参考：[原帖 @sab8a](https://x.com/sab8a/status/2103144778481475686)

<a id="T-003"></a>

## T-003 复古产品广告

![复古产品广告](../images/T-003.jpg)

```text
用复古印刷广告的版式做带货短片：米色纸底，产品的老照片加白边和投影贴在版面上缓慢推镜，手绘感的红圈圈住产品，引线拉出黄底黑字的圆角卖点贴纸并弹出；旁边是一大一小两行卖点文案，接一段「今天还这么用」的录像，最后是圆形裁切的产品卡和锯齿星形「上新」标，底部跑马灯滚卖点。
```

- 内容类型：产品广告和带货
- 素材：照片 · 录像
- 技术类型：照片运镜 · 剪辑与字幕
- 适合：产品介绍、老物件新卖点、品牌历史
- 技术（已验证）：Canvas 2D · Playwright · ffmpeg
- 样片代码：[samples/T-003/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/T-003)
- 技术（建议）：Canvas 2D · Playwright · ffmpeg
- 参考：—

<a id="T-004"></a>

## T-004 倒计时分屏

![倒计时分屏](../images/T-004.jpg)

```text
用「倒计时分屏」：画面从中间劈开，一边是事件现场的录像，一边是照片上压着几乎占满半屏的倒计时数字，每过一秒数字放大一下再换；归零时打出大号英文口号，录像铺满全屏；接着画面分成三格依次滚进来，每格一个关键数字从 0 数到真值；最后一张照片压暗，落两行口号和日期。
```

- 内容类型：品牌宣传片
- 素材：录像 · 照片 · 数据
- 技术类型：剪辑与字幕 · 数据可视化
- 适合：发布会、发射和开幕、品牌节点
- 技术（已验证）：Canvas 2D · Playwright · ffmpeg
- 样片代码：[samples/T-004/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/T-004)
- 技术（建议）：Canvas 2D · Playwright · ffmpeg
- 参考：[Lemo 说明](https://github.com/lemomo-ai/lemo-opuscar/blob/main/styles/countdown/STYLE.md)

<a id="T-005"></a>

## T-005 默片字幕卡重剪

![默片字幕卡重剪](../images/T-005.jpg)

```text
用默片字幕卡重剪老电影讲一个小故事：镜头之间插入深底双线花边的中文字幕卡，衬线大字，一张卡只说一句；影片段落可以加速或放慢，统一加棕褐色调、每帧亮度轻微闪烁、片门上下晃一两个像素、随机划痕灰尘和暗角，竖屏时影片放中间、上下黑边写第几幕；配乐用钢琴，加放映机的咔哒声。
```

- 内容类型：短剧 / 动漫剧 / 故事
- 素材：录像
- 技术类型：剪辑与字幕
- 适合：老电影新讲、短故事、历史趣闻
- 技术（已验证）：Canvas 2D · Playwright · ffmpeg
- 样片代码：[samples/T-005/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/T-005)
- 技术（建议）：Canvas 2D · Playwright · ffmpeg
- 参考：—

<a id="T-006"></a>

## T-006 轨道 MV

![轨道 MV](../images/T-006.jpg)

```text
用电影感音乐 MV 的剪法：两三段风景录像和一张照片按节拍切换，切点闪一帧暖白、叠一层缓慢移动的橙色漏光，横屏加 2.39:1 遮幅；歌词左下对齐（竖屏居中），一字一字从下往上浮出，主句粗、副句细，句尾慢慢淡掉；结尾在照片上落中英文片名，全片加细颗粒。
```

- 内容类型：音乐 MV
- 素材：录像 · 照片
- 技术类型：节拍对齐剪辑 · 剪辑与字幕
- 适合：歌曲、氛围短片、旅行和风景剪辑
- 技术（已验证）：Canvas 2D · Playwright · ffmpeg
- 样片代码：[samples/T-006/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/T-006)
- 技术（建议）：Canvas 2D · Playwright · ffmpeg
- 参考：—

<a id="T-007"></a>

## T-007 卫星地图简报

![卫星地图简报](../images/T-007.jpg)

```text
用「卫星地图简报」：深蓝底上用真实海岸线数据画出底图和经纬网，事件的真实轨迹数据一点点画出来，线宽和颜色随强度变化，当前点画成旋转的符号、关键地点有脉冲圈；旁边的读数卡跟着轨迹刷新时间、数值和等级标签，后半段换成卫星或现场照片滑进来；外框是新闻台式的红色标签、标题条、出处跑马灯和跟旁白走的字幕。
```

- 内容类型：新闻资讯解说
- 素材：照片 · 数据
- 技术类型：数据可视化
- 适合：灾害和天气新闻、航线和迁徙、事件复盘
- 技术（已验证）：Canvas 2D · Playwright · ffmpeg
- 样片代码：[samples/T-007/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/T-007)
- 风格包：[packs/news-brief/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/packs/news-brief)
- 技术（建议）：Canvas 2D · Playwright · ffmpeg
- 参考：[Lemo 说明](https://github.com/lemomo-ai/lemo-opuscar/blob/main/styles/satellite-briefing/STYLE.md)

<a id="T-008"></a>

## T-008 档案灯箱

![档案灯箱](../images/T-008.jpg)

```text
用「档案灯箱」：几张历史底片或照片加白边，略微歪斜地摆在中间亮、四周暗的乳白色灯箱上，镜头在它们之间平移；每张停下时一枚黑框放大镜慢慢滑到细节上，镜片里是放大两倍的画面；左上角一张档案卡用打字机效果打出馆藏编号、年份和摄影者，底部衬线字幕跟着旁白。
```

- 内容类型：纪录片和纪实
- 素材：照片
- 技术类型：批注与前后对比 · 照片运镜
- 适合：历史纪录、人物和档案、博物馆藏品
- 技术（已验证）：Canvas 2D · Playwright · ffmpeg
- 样片代码：[samples/T-008/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/T-008)
- 技术（建议）：Canvas 2D · Playwright · ffmpeg
- 参考：[Lemo 说明](https://github.com/lemomo-ai/lemo-opuscar/blob/main/styles/archive-lighttable/STYLE.md)

<a id="T-009"></a>

## T-009 活体录屏

![活体录屏](../images/T-009.jpg)

```text
用「活体录屏」讲一次完整操作。把实录画面放进浏览器窗口，按原始轨迹绘制鼠标和点击涟漪。点击前平滑推近，另取录屏原帧放大目标控件。大号步骤和进度条随操作推进，关窗后拉回列表，字幕跟随讲解。
```

- 内容类型：教程和录屏演示
- 素材：录屏
- 技术类型：录屏增强
- 适合：软件教程、产品演示、操作说明
- 技术（已验证）：Canvas 2D · Playwright · ffmpeg
- 样片代码：[samples/T-009/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/T-009)
- 技术（建议）：Canvas 2D · Playwright · ffmpeg
- 参考：[Lemo 说明](https://github.com/lemomo-ai/lemo-opuscar/blob/main/styles/living-screencast/STYLE.md)

<a id="T-010"></a>

## T-010 延时城市交响

![延时城市交响](../images/T-010.jpg)

```text
用「延时城市交响」：开场是夜间城市灯火的延时录像，加速播放并叠一层光晕；一道暖色光带扫过后切到一张城市的老照片，棕褐色调加慢推；再一道光带扫过，切到黑底的世界地图，按真实的城市数据从大到小一颗颗点亮光点，亮度和大小跟人口走，最大的几座标上英文名，底部数出合计人口。
```

- 内容类型：旅行和城市
- 素材：录像 · 照片 · 数据
- 技术类型：数据可视化 · 剪辑与字幕
- 适合：城市、旅行目的地、人口和发展
- 技术（已验证）：Canvas 2D · Playwright · ffmpeg
- 样片代码：[samples/T-010/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/T-010)
- 技术（建议）：Canvas 2D · Playwright · ffmpeg
- 参考：[Lemo 说明](https://github.com/lemomo-ai/lemo-opuscar/blob/main/styles/city-symphony/STYLE.md)

<a id="T-011"></a>

## T-011 体育战术板

![体育战术板](../images/T-011.jpg)

```text
用「体育战术板」：深绿网格底板上，把连拍照片的每一格切出来当动画播，像转播里的回放——先正常速度，再标「慢动作」放慢，最后「定格」在关键一格；定格后用黄色白板笔画出虚线地面、圈住要看的部位、画箭头，旁边的解说板先抛问题再给答案和几个数字；结尾把所有格排成一条胶片，关键格加黄框。
```

- 内容类型：体育赛事
- 素材：照片
- 技术类型：批注与前后对比
- 适合：体育动作分析、比赛复盘、运动科普
- 技术（已验证）：Canvas 2D · Playwright · ffmpeg
- 样片代码：[samples/T-011/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/T-011)
- 技术（建议）：Canvas 2D · Playwright · ffmpeg
- 参考：[Lemo 说明](https://github.com/lemomo-ai/lemo-opuscar/blob/main/styles/telestrator/STYLE.md)

<a id="T-012"></a>

## T-012 绘本翻页

![绘本翻页](../images/T-012.jpg)

```text
用儿童绘本的翻页做法：奶油色纸底上摊开一本书，左页放插图、右页放一行童趣字体的大字（竖屏上图下字）；插图轻轻呼吸、左右摇摆，像纸偶；翻页时书页绕中线横向翻转一次；文字跟着旁白一字一字从浅灰变成橘色并轻轻跳动，页脚写页码。
```

- 内容类型：儿童绘本动画
- 素材：照片
- 技术类型：照片运镜
- 适合：儿童故事、睡前故事、亲子科普
- 技术（已验证）：Canvas 2D · Playwright · ffmpeg
- 样片代码：[samples/T-012/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/T-012)
- 技术（建议）：Canvas 2D · Playwright · ffmpeg
- 参考：—

<a id="T-013"></a>

## T-013 发射多机位同步

![发射多机位同步](../images/T-013.jpg)

```text
用「发射多机位同步」：同一次发射的几路机位录像各自从不同时刻开始，先用各路的现场声音做互相关，算出每路差几秒，把它们放到同一条时间线上（片头把几条声波对齐的过程画出来，标出算得的偏移）；然后按统一的倒计时切换机位：近景点火、塔架冲出火焰、远景升空，右上角一直是同一个任务时钟；最后换到跟踪镜头，叠上飞船的真实飞行轨迹（地月之间的路线、距地距离和速度读数随轨迹走），时间压缩着播完整个任务。
```

- 内容类型：纪录片和纪实
- 素材：录像 · 数据
- 技术类型：多机位同步 · 传感器与轨迹叠加
- 适合：发射和赛事的多机位回放、纪录片的重大时刻、带数据的活动回顾
- 技术（已验证）：Canvas 2D · Playwright · ffmpeg
- 样片代码：[samples/T-013/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/T-013)
- 技术（建议）：Canvas 2D · Playwright · ffmpeg
- 参考：[NASA 影像库：Artemis I Isolated Launch Views](https://images.nasa.gov/details/KSC-20221116-MH-AJN01-0001-Artemis_I_Isolated_Launch_Views-3314595) · [JPL Horizons](https://ssd.jpl.nasa.gov/horizons/)

<a id="T-014"></a>

## T-014 讲义转片

![讲义转片](../images/T-014.jpg)

```text
用「讲义转片」：把一份公开手册的几页做成培训短片——页面像纸一样放在浅灰工作台上，代码读这一页的文字层，找到要讲的那句话在页面上的位置，荧光笔从左到右划过去，镜头推近；接着把这句话抽出来做成大号引文卡（原文加中文译文，注明页码）；图示页按讲解顺序逐块圈出、编号，旁边配一行中文要点；结尾三条要点和出处。
```

- 内容类型：企业培训和课件
- 素材：照片 · 数据
- 技术类型：文稿转片
- 适合：新人培训、制度和手册解读、论文和报告速读
- 技术（已验证）：Canvas 2D · Playwright · ffmpeg
- 样片代码：[samples/T-014/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/T-014)
- 技术（建议）：Canvas 2D · Playwright · ffmpeg
- 参考：[NASA Systems Engineering Handbook Rev 2（NTRS）](https://ntrs.nasa.gov/citations/20170001761)

<a id="T-015"></a>

## T-015 年度数据回顾

![年度数据回顾](../images/T-015.jpg)

```text
用「年度数据回顾」：一套模板加一张数据表，每一行出一条「年度回顾」短片——太空中的地平线照片做底，大号年份翻牌，全球气温距平的数字滚动到位、写出「有记录以来第几热」，下面一条 1880 年以来的柱状图把这一年点亮，旁边是这一年的二氧化碳浓度；换一行数据就是另一条。样片里依次播三条，最后把三条排成一排，标出「同一模板，3 行数据」。
```

- 内容类型：年度回顾和数据总结
- 素材：数据 · 照片
- 技术类型：模板化批量生成 · 数据可视化
- 适合：年度报告、年终总结、按城市或门店批量出片
- 技术（已验证）：Canvas 2D · Playwright · ffmpeg
- 样片代码：[samples/T-015/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/T-015)
- 技术（建议）：Canvas 2D · Playwright · ffmpeg
- 参考：[NASA GISS GISTEMP](https://data.giss.nasa.gov/gistemp/) · [NOAA Mauna Loa CO₂](https://gml.noaa.gov/ccgg/trends/data.html)

<a id="T-016"></a>

## T-016 访谈金句竖屏

![访谈金句竖屏](../images/T-016.jpg)

```text
用「访谈金句竖屏」：一段一分钟左右的横屏访谈，先做语音转文字拿到逐词时间，再给每句打分（金句词、长度合适、口头禅少），挑出最好的三句；句子里的「嗯」「你知道」「有点像」和句首的「所以」按词的时间段删掉，剩下的词连成剪辑表。画面先过一遍文字稿：选中的句子高亮、删掉的词划红线；再出竖屏成片——人脸检测的轨迹带着 9:16 裁切框跟着人走，每个跳剪处交替放大一点遮住接缝，逐词弹出的大字幕下面配一行中文翻译，最后一张金句卡收尾。
```

- 内容类型：播客和访谈可视化
- 素材：录像 · 数据
- 技术类型：文字稿剪辑 · 高光切片 · 自动改画幅
- 适合：播客切片、访谈短视频、发布会金句、课程精华
- 技术（已验证）：Canvas 2D · Playwright · ffmpeg
- 样片代码：[samples/T-016/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/T-016)
- 技术（建议）：Canvas 2D · Playwright · ffmpeg
- 参考：[faster-whisper](https://github.com/SYSTRAN/faster-whisper) · [MediaPipe 人脸检测](https://ai.google.dev/edge/mediapipe/solutions/vision/face_detector) · [NASA 影像库](https://images.nasa.gov/)

<a id="T-017"></a>

## T-017 体操骨骼示范

![体操骨骼示范](../images/T-017.jpg)

```text
用「体操骨骼示范」：一段老的体能训练示范片，逐帧跑人体姿态估计，拿到骨骼点和人像分割遮罩；画面里有两个人时取身体最横的那个（做俯卧撑的人）。人像按遮罩抠出来放进代码画的训练室，叠上骨骼线、肘部角度弧、按「肩—髋—踝」直不直变色的躯干线；肘角先低于 100° 再回到 150° 以上记一次，计数牌跟着跳，下方一条肘角曲线画出两条阈值线，动作走样时弹出纠正提示，结尾给出次数和平均幅度的小结。
```

- 内容类型：健康和运动指导
- 素材：录像 · 数据
- 技术类型：追踪与姿态叠加 · 抠像合成
- 适合：健身教学、动作纠正、体育课件、康复训练示范
- 技术（已验证）：Canvas 2D · Playwright · ffmpeg
- 样片代码：[samples/T-017/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/T-017)
- 技术（建议）：Canvas 2D · Playwright · ffmpeg
- 参考：[MediaPipe Pose Landmarker](https://ai.google.dev/edge/mediapipe/solutions/vision/pose_landmarker) · [Internet Archive：DoD 影片](https://archive.org/details/gov.dod.dimoc.614892)

<a id="T-018"></a>

## T-018 照片深景推镜

![照片深景推镜](../images/T-018.jpg)

```text
用「照片深景推镜」：一张老的风景照，先用单目深度估计出一张深度图（白近黑远），片元着色器按每个像素的深度反推它在镜头移动后该在的位置——近处挪得多、远处挪得少，迭代几次补上遮挡——一张静照就有了推近加环绕的立体运镜。品牌标题放在天空和山峰之间那一层，从山后升起、被山尖挡住；中段一道扫光把画面换成深度图，让人看到照片被拆成了远近层；结尾回拉，压暗出虚构户外品牌的落版。横屏加 2.39 电影遮幅。
```

- 内容类型：品牌宣传片
- 素材：照片 · 数据
- 技术类型：分层视差与投影
- 适合：品牌片开场、文旅宣传、老照片纪录片、相册回忆
- 技术（已验证）：WebGL2 · GLSL · Canvas 2D · Playwright · ffmpeg
- 样片代码：[samples/T-018/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/T-018)
- 技术（建议）：WebGL2 · GLSL · Canvas 2D · Playwright · ffmpeg
- 参考：[Depth Anything V2](https://github.com/DepthAnything/Depth-Anything-V2) · [美国国家档案馆 Ansel Adams 照片](https://catalog.archives.gov/id/519904)

<a id="T-019"></a>

## T-019 营养成分对比

![营养成分对比](../images/T-019.jpg)

```text
用「营养成分对比」：三张公共领域、CC0 的食物照片（苹果、香蕉、牛油果）各占一栏，缓慢推近；下面套同一套条形图，数据取自美国农业部 FoodData Central 的每 100 克营养成分——热量、脂肪、碳水、膳食纤维、蛋白质、钾逐项长出来，每一项最高的那栏亮起；最后一项写出一句结论，角落注明数据来源。
```

- 内容类型：美食
- 素材：照片 · 数据
- 技术类型：数据可视化 · 照片运镜
- 适合：营养科普、菜单和食材对比、健康饮食账号
- 技术（已验证）：Canvas 2D · Playwright · ffmpeg
- 样片代码：[samples/T-019/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/T-019)
- 技术（建议）：Canvas 2D · Playwright · ffmpeg
- 参考：[USDA FoodData Central](https://fdc.nal.usda.gov/)

<a id="T-020"></a>

## T-020 对局复盘

![对局复盘](../images/T-020.jpg)

```text
用「对局复盘」：用 CC0 三维模型（木箱、油桶）在 Three.js 里搭一块俯视的竞技场，按一份虚构的对局数据表回放两队六名选手的走位，身后拖着轨迹；击杀发生时标出位置、时间线上落下一个点、数据面板的击杀和伤害跳动；关键一刻暂停，像解说用的战术板一样画圈、画箭头，再把「实际走位」和「建议走位」左右对比。
```

- 内容类型：游戏和电竞
- 素材：三维模型 · 数据
- 技术类型：数据可视化 · 批注与前后对比
- 适合：电竞复盘、战术教学、比赛数据解说
- 技术（已验证）：Three.js · WebGL · Canvas 2D · Playwright · ffmpeg
- 样片代码：[samples/T-020/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/T-020)
- 技术（建议）：Three.js · WebGL · Canvas 2D · Playwright · ffmpeg
- 参考：[Poly Haven](https://polyhaven.com)

<a id="T-021"></a>

## T-021 环绕实景重建

![环绕实景重建](../images/T-021.jpg)

```text
用「环绕实景重建」：绕着一件雕塑或建筑平稳拍一圈（样片用 CC0 大理石半身像渲染的 8 秒环绕镜头），用相邻画面两两做双目匹配，多个角度都认可的点才留下，融合成约九十万个带颜色和法线的点。成片先放原视频，跟踪点一个个亮起；镜头退出画面，拍摄时的每一帧立在当时的机位上围成一圈；点从这些画面里飞出来，落成雕像，计数同步上涨；再贴近看清每一个点，最后从视频没拍过的低角度升起来。
```

- 内容类型：旅行和城市
- 素材：录像 · 数据
- 技术类型：实景三维重建 · 相机反求与 AR 叠加
- 适合：城市地标与博物馆文物展示、文旅空间巡礼、建筑与展陈 AR 导览、3DGS 技术演示
- 技术（已验证）：Blender · OpenCV · SciPy · Three.js · WebGL · Canvas 2D · Playwright · ffmpeg
- 样片代码：[samples/T-021/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/T-021)
- 技术（建议）：Blender · OpenCV · SciPy · Three.js · WebGL · Canvas 2D · Playwright · ffmpeg
- 参考：[Poly Haven：Marble Bust 01](https://polyhaven.com/a/marble_bust_01)

<a id="T-022"></a>

## T-022 文字穿插主体景深

![文字穿插主体景深](../images/T-022.jpg)

```text
用「文字穿插主体景深」：保留真实动态实拍底片，按逐帧人物前景遮罩做羽化处理，在「原实拍背景 → 巨型动态粗体排版大字 → 真实前景主体」之间进行三层夹心合成；巨型英文字与中文大标题从主体背后缓缓升起并伴随柔和微光，运动员起落动作实时干净地遮挡背后文字，营造电影感景深开场。
```

- 内容类型：健康和运动指导
- 素材：录像 · 数据
- 技术类型：抠像合成 · 剪辑与字幕
- 适合：电影感开场、运动与健身大片、人物纪录片片头、短视频爆款钩子
- 技术（已验证）：NumPy · Skia · ffmpeg
- 样片代码：[samples/T-022/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/T-022)
- 技术（建议）：NumPy · Skia · ffmpeg
- 参考：[FedFlix 公共领域体能训练片（Internet Archive）](https://archive.org/details/gov.dod.dimoc.302559)

<a id="T-023"></a>

## T-023 实拍物体追踪呼出标注

![实拍物体追踪呼出标注](../images/T-023.jpg)

```text
用「实拍物体追踪呼出标注」分析火箭夜间升空的实拍画面。读取平滑后的尾焰亮区坐标，用圆环跟随亮区，画出最近的路径。引线连到完整轨迹图，同步显示当前位置和每秒像素位移。裁切竖版时按同一比例换算标记位置。
```

- 内容类型：知识科普讲解
- 素材：录像 · 数据
- 技术类型：追踪与姿态叠加 · 数据可视化
- 适合：汽车与硬件拆解测评、航天与工业科普、建筑与探店实拍 AR 标注
- 技术（已验证）：NumPy · Skia · ffmpeg
- 样片代码：[samples/T-023/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/T-023)
- 技术（建议）：NumPy · Skia · ffmpeg
- 参考：[NASA Artemis I 影像库](https://images.nasa.gov/details/KSC-20221116-MH-AJN01-0001-Artemis_I_Isolated_Launch_Views-3314595)

<a id="T-024"></a>

## T-024 文献与财报 3D 荧光笔扫读

![文献与财报 3D 荧光笔扫读](../images/T-024.jpg)

```text
用「文献与财报 3D 荧光笔扫读」：把真实公共领域文献扫描页在 CSS 3D 透视景深桌面上斜向错落铺开，虚拟镜头平滑做 3D 俯仰推近与段落摇移；亮黄色半透明正片叠底荧光笔笔触实时从左到右划过原文核心条款，画面左下角同步浮起 Vox 调查风炭黑亮黄边框中文批注卡与出处页码。
```

- 内容类型：新闻资讯解说
- 素材：照片
- 技术类型：文稿转片 · 照片运镜
- 适合：深度调查与新闻解说、上市公司财报与研报精读、历史档案与论文拆解
- 技术（已验证）：HTML/CSS · Motion · Playwright · ffmpeg
- 样片代码：[samples/T-024/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/T-024)
- 技术（建议）：HTML/CSS · Motion · Playwright · ffmpeg
- 参考：[NASA Systems Engineering Handbook Rev 2（NTRS）](https://ntrs.nasa.gov/citations/20170001761)

<a id="T-025"></a>

## T-025 曲线变速卡点混剪

![曲线变速卡点混剪](../images/T-025.jpg)

```text
用「曲线变速卡点混剪」处理空间站俯瞰地球的实拍录像。从 0.35 倍慢放切入三次加速，按曲线逐帧积分决定素材位置。峰值时叠加多帧运动模糊、推近和短促倾斜。大号实时倍速、下方曲线和胶片格共用播放时间。
```

- 内容类型：旅行和城市
- 素材：录像
- 技术类型：节拍对齐剪辑 · 剪辑与字幕
- 适合：旅行航拍混剪、汽车与极限运动卡点片、品牌情绪大片与节奏感转场
- 技术（已验证）：NumPy · Skia · ffmpeg
- 样片代码：[samples/T-025/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/T-025)
- 技术（建议）：NumPy · Skia · ffmpeg
- 参考：[NASA ISS 地球轨道实拍影像](https://eol.jsc.nasa.gov/)

<a id="T-026"></a>

## T-026 视觉调查

![视觉调查](../images/T-026.jpg)

```text
用「视觉调查」：搭建冷峻炭黑多源取证桌面（#0B0C0E），用同一工程时间轴串联真实实拍航拍录像（平陆运河马道枢纽 5000 吨实船过闸）、干地开挖与通水起点照片、以及 134.2 km 全线三级船闸落差 CSV 数据；所有真实影像统一冷峻灰阶微颗粒质感，唯一信号红（#FF4A2E）负责白闪定格圆环与 ×2 像素放大镜、水位剖面红游标、纸面摘录卡正片叠底荧光红划线与跨框虚线指引，从实拍冷开场倒带切入多源同步网格与省水船闸示意，最后汇入证据总览图并配 Kokoro 沉稳旁白与出处。
```

- 内容类型：纪录片和纪实
- 素材：录像 · 照片 · 数据
- 技术类型：批注与前后对比 · 数据可视化 · 文稿转片
- 适合：深度调查报道、航天与工业复盘、科学争议核查与多信源纪实片
- 技术（已验证）：Canvas 2D · Playwright · ffmpeg
- 样片代码：[samples/T-026/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/T-026)
- 技术（建议）：Canvas 2D · Playwright · ffmpeg
- 参考：[Lemo 说明](https://github.com/lemomo-ai/lemo-opuscar/blob/main/styles/visual-investigation/STYLE.md)

<a id="T-027"></a>

## T-027 立体地图解说

![立体地图解说](../images/T-027.jpg)

```text
用「立体地图解说」：在 Three.js 里用真实高程瓦片网格（AWS SRTM）抬起 3D 起伏地形，辅以自然海岸线与按深浅分级的海水着色及暖低角太阳光影；镜头从外太空 3D 地球无缝俯冲进实拍卫星参考区，沿暗边琥珀发光运河路线低空掠过，再倾斜推入剖面展示船闸水位水阶与拔地而起的 3D 数据标柱，屏幕 2D 层通过精确世界坐标投影叠加中文地标引线、纵剖面水阶图与解说旁白。
```

- 内容类型：新闻资讯解说
- 素材：照片 · 数据
- 技术类型：数据可视化 · 分层视差与投影
- 适合：地理与工程巨构解说、航道与地缘新闻、国家公园与山地地形科普
- 技术（已验证）：WebGL · Three.js · Canvas 2D · Playwright · ffmpeg
- 样片代码：[samples/T-027/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/T-027)
- 技术（建议）：WebGL · Three.js · Canvas 2D · Playwright · ffmpeg
- 参考：[Lemo 说明](https://github.com/lemomo-ai/lemo-opuscar/blob/main/styles/map-explainer/STYLE.md)

<a id="T-028"></a>

## T-028 字幕新闻

![字幕新闻](../images/T-028.jpg)

```text
用「字幕新闻」：以静音可读的社交信息流新闻为准绳，第 4 帧即在公共领域实拍影像上砸出亮黄（#FFC21A）巨型钩子数字；画面按块级砸入带亮黄底块关键词高亮的特大无衬线中文大字与单行英文辅助，顺次串起自上而下压暗的占比扫描（仅留极窄亮条）、红双线账本对比分屏赛跑计数器、种群折线图、报告正片叠底荧光划线与轮廓蒙版切回实拍录像，兼顾横竖两版与快节奏旁白。
```

- 内容类型：新闻资讯解说
- 素材：录像 · 照片 · 数据
- 技术类型：剪辑与字幕 · 数据可视化 · 批注与前后对比
- 适合：社交媒体热点快讯、数据反转式新闻短视频、报告拆解与信息流传播
- 技术（已验证）：Canvas 2D · Playwright · ffmpeg
- 样片代码：[samples/T-028/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/T-028)
- 技术（建议）：Canvas 2D · Playwright · ffmpeg
- 参考：[Lemo 说明](https://github.com/lemomo-ai/lemo-opuscar/blob/main/styles/caption-news/STYLE.md)

<a id="T-029"></a>

## T-029 企业经营汇报

![企业经营汇报](../images/T-029.jpg)

```text
用「企业经营汇报」：黑色大厅里立着四面发光的大屏，地面映出倒影，镜头一口气从一面推到下一面，不切不叠化。四面屏依次放全年营收和四季柱、客户留存曲线、三季度毛利、下季度计划；每面只留一个铺满半屏的琥珀金大数字。毛利跌破时整面屏转红，写明少了几个百分点和原因。数字全部从季度经营 CSV 读，跟着旁白落定，最后拉回全景。
```

- 内容类型：年度回顾和数据总结
- 素材：数据
- 技术类型：数据可视化 · 文稿转片
- 适合：企业季度/年度经营总结、业务复盘简报、管理层汇报开场
- 技术（已验证）：Three.js · Canvas 2D · Playwright · ffmpeg
- 样片代码：[samples/T-029/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/T-029)
- 技术（建议）：Three.js · Canvas 2D · Playwright · ffmpeg
- 参考：[AI Coding Video](https://github.com/Chans-gh/AI-Coding-Video)

<a id="T-030"></a>

## T-030 代码运行与调试讲解

![代码运行与调试讲解](../images/T-030.jpg)

```text
用「代码运行与调试讲解」还原一次订单均价调试。根据真实代码与运行日志，在编辑器和终端里定位除零异常，逐行加入零值判断，再复跑四个用例。让金额、件数和均价随当前用例演算，高亮对应的代码分支与终端结果。
```

- 内容类型：教程和录屏演示
- 素材：数据
- 技术类型：批注与前后对比 · 文稿转片
- 适合：编程课程讲解、Bug 复盘教学、开源项目 PR/修复演示
- 技术（已验证）：HTML/CSS · Canvas 2D · Playwright · ffmpeg
- 样片代码：[samples/T-030/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/T-030)
- 技术（建议）：HTML/CSS · Canvas 2D · Playwright · ffmpeg
- 参考：[AI Coding Video](https://github.com/Chans-gh/AI-Coding-Video)

<a id="T-031"></a>

## T-031 软件功能发布录屏

![软件功能发布录屏](../images/T-031.jpg)

```text
用「软件功能发布录屏」：先写一个能真操作的演示页面，用脚本点一遍并逐帧录成 2K 高清，桌面布局和手机布局各录一份，横竖版各用各的录屏，不裁切不放大。录屏做成一块悬在浅桃色影棚里的白色薄板，镜头只跟关键动作：导入、排序、找到最慢的一行、导出；最慢那行从屏幕里抬起来，导出的文件飞到镜头前。大字只说用户能得到什么，不写制作说明。
```

- 内容类型：教程和录屏演示
- 素材：录屏 · 数据
- 技术类型：录屏增强 · 剪辑与字幕
- 适合：SaaS 新版本发布、工具软件实操宣讲、功能边界透明说明
- 技术（已验证）：Three.js · Canvas 2D · Playwright · ffmpeg
- 样片代码：[samples/T-031/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/T-031)
- 技术（建议）：Three.js · Canvas 2D · Playwright · ffmpeg
- 参考：[AI Coding Video](https://github.com/Chans-gh/AI-Coding-Video)

<a id="T-032"></a>

## T-032 多图表数据更新复验

![多图表数据更新复验](../images/T-032.jpg)

```text
用「多图表数据更新复验」：采用《经济学人/NYT》暖纸面编辑部红线报头美学，宽裕呈现区域排名竞速柱、季度 SVG 趋势面积图与占比圆环；中段主图表优雅让位，右侧滑出印刷账本风源 CSV 审计抽屉并用荧光黄笔划亮华东 Q3 单格，单格从 320 修订至 465 瞬间驱动四图实时重算与华东物理超车登顶。
```

- 内容类型：年度回顾和数据总结
- 素材：数据
- 技术类型：数据可视化 · 批注与前后对比
- 适合：数据新闻与业务分析、多图表口径说明、数据变更可复现演示
- 技术（已验证）：HTML/CSS · SVG · Playwright · ffmpeg
- 样片代码：[samples/T-032/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/T-032)
- 技术（建议）：HTML/CSS · SVG · Playwright · ffmpeg
- 参考：[AI Coding Video](https://github.com/Chans-gh/AI-Coding-Video)

<a id="T-033"></a>

## T-033 实物使用与对比测评

![实物使用与对比测评](../images/T-033.jpg)

```text
用「实物使用与对比测评」：炭黑影棚里两台无标机器左右对峙，一边香槟金光，一边冰蓝光。先推到接口和转轴的微距，再把两台按同一比例画成厚度截面并标出毫米数；接着一张四行的大字参数表，两侧的条往中间对拉，每行标出占优的一边。参数从规格 CSV 读，照片只当道具图，不写「实测」。结尾两台回到台上，各给一句适合谁。
```

- 内容类型：产品广告和带货
- 素材：照片 · 数据
- 技术类型：批注与前后对比 · 数据可视化
- 适合：数码与消费品横评、两款产品参数对比、选购指南
- 技术（已验证）：Canvas 2D · Playwright · ffmpeg
- 样片代码：[samples/T-033/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/T-033)
- 技术（建议）：Canvas 2D · Playwright · ffmpeg
- 参考：[AI Coding Video](https://github.com/Chans-gh/AI-Coding-Video)

<a id="T-034"></a>

## T-034 三维结构与机制讲解

![三维结构与机制讲解](../images/T-034.jpg)

```text
用「三维结构与机制讲解」展示单缸往复柱塞泵。把 Blender 导出的模型放进 Three.js，随视角转动逐步切开金属外壳。用同一组曲柄连杆参数驱动活塞和位移曲线，进液用蓝色、排液用橙色。让流向箭头、阀球和引线随冲程换向。
```

- 内容类型：知识科普讲解
- 素材：三维模型 · 数据
- 技术类型：数据可视化 · 批注与前后对比
- 适合：机械与工业结构科普、产品内部原理拆解、工程教学演示
- 技术（已验证）：WebGL · Three.js · Blender · Canvas 2D · Playwright · ffmpeg
- 样片代码：[samples/T-034/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/T-034)
- 技术（建议）：WebGL · Three.js · Blender · Canvas 2D · Playwright · ffmpeg
- 参考：[AI Coding Video](https://github.com/Chans-gh/AI-Coding-Video)

<a id="T-035"></a>

## T-035 真人口播与知识图解

![真人口播与知识图解](../images/T-035.jpg)

```text
用「真人口播与知识图解」：面向知识口播账号，以公共领域专家出镜录像与醒目提问钩子开场；随后将口播画面优雅收束至侧栏/上栏，另一侧联动展开与讲稿同步的动态 SVG 知识图解 B-roll（火箭发射过载曲线、深空全向宇宙辐射屏蔽剖面），配静音可读大字关键词高亮字幕、实时声波条与收尾三点总结卡。
```

- 内容类型：口播 / 数字人
- 素材：录像 · 数据
- 技术类型：剪辑与字幕 · 批注与前后对比
- 适合：知识科普口播号、专家访谈可视化拆解、静音信息流教育短视频
- 技术（已验证）：HTML/CSS · Canvas 2D · SVG · Playwright · ffmpeg
- 样片代码：[samples/T-035/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/T-035)
- 技术（建议）：HTML/CSS · Canvas 2D · SVG · Playwright · ffmpeg
- 参考：[NASA](https://images.nasa.gov/details/What%20Are%20the%20Dangers%20of%20Going%20to%20Space)

<a id="T-036"></a>

## T-036 个性化年度报告批量生成

![个性化年度报告批量生成](../images/T-036.jpg)

```text
用「个性化年度报告批量生成」：同一套参数化视频模板接两份虚构的个人年度数据（晨光读者和代码夜行者），开场用整屏的大数字报出全年最亮眼的一项；52 周×7 天的热力格铺满画面一格格点亮，峰值月份放大跳出，专属成就徽章盖章落下；随后数据一换，配色、热力图、数字和徽章整套跟着换成另一个人的年报；结尾多份年报并排铺开，说明一套模板能批量出 N 份。每一屏只讲一个数字，字要大到手机上一眼看清。
```

- 内容类型：年度回顾和数据总结
- 素材：数据
- 技术类型：数据可视化 · 批注与前后对比
- 适合：App 用户年度盘点批量出片、学习/运动个人成长回顾、团队成员个性化年终卡
- 技术（已验证）：Canvas 2D · Playwright · ffmpeg
- 样片代码：[samples/T-036/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/T-036)
- 技术（建议）：HTML/CSS · SVG · Playwright · ffmpeg
- 参考：[AI Coding Video](https://github.com/Chans-gh/AI-Coding-Video)

<a id="T-037"></a>

## T-037 研究报告与制度文档转视频

![研究报告与制度文档转视频](../images/T-037.jpg)

```text
用「研究报告与制度文档转视频」说明一项结论如何修订。先在报告原页标出关键句，再翻到第二页，放大同一行的两个单元格。把回滚率和降幅分行显示，突出修订前后的数字，最后回到原文的适用范围。
```

- 内容类型：企业培训和课件
- 素材：照片 · 数据
- 技术类型：批注与前后对比 · 数据可视化
- 适合：企业研究报告速览、内部制度修订宣贯、政策白皮书与论文要点解读
- 技术（已验证）：HTML/CSS · Canvas 2D · Playwright · ffmpeg
- 样片代码：[samples/T-037/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/T-037)
- 技术（建议）：HTML/CSS · Canvas 2D · Playwright · ffmpeg
- 参考：[AI Coding Video](https://github.com/Chans-gh/AI-Coding-Video)

<a id="T-038"></a>

## T-038 新闻更正与持续事件追踪

![新闻更正与持续事件追踪](../images/T-038.jpg)

```text
用「新闻更正与持续事件追踪」复盘旅行者一号的遥测故障。用 20 秒、十个短镜头串起初报、信号往返、内存解码和代码分段迁移。用亮起的波形区分工程数据与科学仪器的恢复进度，结尾保留初报日期和两次后续记录，划掉原稿中错误的说法并给出更正。
```

- 内容类型：新闻资讯解说
- 素材：数据
- 技术类型：批注与前后对比 · 数据可视化
- 适合：科技与财经事件追踪、新闻核查与更正通报、版本演进时间线复盘
- 技术（已验证）：Canvas 2D · Playwright · ffmpeg
- 样片代码：[samples/T-038/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/T-038)
- 技术（建议）：Canvas 2D · Playwright · ffmpeg
- 参考：[NASA JPL](https://www.jpl.nasa.gov/news/nasas-voyager-1-resumes-sending-engineering-updates-to-earth/)

<a id="T-039"></a>

## T-039 企业岗位 SOP 操作与纠错培训

![企业岗位 SOP 操作与纠错培训](../images/T-039.jpg)

```text
用「企业岗位 SOP 操作与纠错培训」：讲「改生产配置，先过 4 道闸」。开场用安全黄整屏大字立规矩；中段把 Playwright 真实录下的发布控制台放成大窗，每做完一步就亮起步骤号和绿色检查条，画面下方一只配置箱子同步通过一道闸门：拉取快照、Diff 校验、5% 灰度、回滚基线；接着转成红色，演示跳过校验直接全量推送的后果，箱子撞闸、错误率飙升、盖上「禁止直接推送」；最后红绿两栏对照错误做法和标准动作。
```

- 内容类型：企业培训和课件
- 素材：录屏 · 数据
- 技术类型：录屏增强 · 批注与前后对比
- 适合：企业新员工岗位培训、研发/运维标准操作流程（SOP）宣导、合规与纠错演练
- 技术（已验证）：Canvas 2D · Playwright · ffmpeg
- 样片代码：[samples/T-039/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/T-039)
- 技术（建议）：HTML/CSS · Canvas 2D · SVG · Playwright · ffmpeg
- 参考：[AI Coding Video](https://github.com/Chans-gh/AI-Coding-Video)

<a id="T-040"></a>

## T-040 长访谈多主题切片短视频

![长访谈多主题切片短视频](../images/T-040.jpg)

```text
用「长访谈多主题切片短视频」：亮黄底上铺一条长胶片，画格取自访谈原片，波形印在片边。剪刀沿话题的起止点剪下三段，分别落进三台手机，讲到哪一段哪台就推近并播放该段原声，其余两台静音等待。三段字幕各用一种样式：逐词点亮的粗体、报纸标题条、手写贴纸，都带中英对照。每段保留整句话，人物画面只按人脸轨迹取景，不改动；结尾三台并排同时播放。
```

- 内容类型：播客和访谈可视化
- 素材：录像 · 数据
- 技术类型：高光切片 · 自动改画幅 · 剪辑与字幕
- 适合：播客与深度访谈矩阵拆条、创始人专访金句系列、发布会长录像多主题分发
- 技术（已验证）：Canvas 2D · Playwright · ffmpeg
- 样片代码：[samples/T-040/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/T-040)
- 技术（建议）：Canvas 2D · Playwright · ffmpeg
- 参考：[NASA](https://images.nasa.gov/details/jsc2020m000133_Bob_Behnken_shares_thoughts_of_the_future_prior_to_SpaceX_Demo-2_mission)

<a id="T-041"></a>

## T-041 PPT/PDF 课程转视频

![PPT/PDF 课程转视频](../images/T-041.jpg)

```text
用「PPT/PDF 课程转视频」：把一份公开报告精读成三步课。开场从封面里扇形抽出三页，顶部放三步进度；之后左边是原页，镜头推到要讲的那几行，荧光笔正片叠底划出原文；右边是讲义，划到的数字飞过来画成图：时间轴和五次报警、装了用了剩了多少燃料的同比例柱子、余量还能烧几秒的长条。白底方格纸加钴蓝，竖版改成上原页下讲义。结尾三张总结卡各带一条原文。
```

- 内容类型：企业培训和课件
- 素材：照片
- 技术类型：文稿转片 · 批注与前后对比 · 数据可视化
- 适合：公开报告和论文精读、PPT 或 PDF 课件转讲解视频、长文档拆解与企业内训
- 技术（已验证）：Canvas 2D · Playwright · ffmpeg
- 样片代码：[samples/T-041/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/T-041)
- 技术（建议）：Canvas 2D · Playwright · ffmpeg
- 参考：[NASA《Apollo 11 Mission Report》](https://ntrs.nasa.gov/citations/19700008096)

<a id="T-042"></a>

## T-042 插画式个人年度手记

![插画式个人年度手记](../images/T-042.jpg)

```text
用「插画式个人年度手记」呈现两个人的年度故事。清晨翻开的书页陪衬读者的活跃天数，星夜里层叠的代码页托出程序员的提交次数。让插画、主数字和徽章随档案一起切换，每页用一条 52 周热力图交代节奏，结尾并排翻回两张封面。
```

- 内容类型：年度回顾和数据总结
- 素材：数据
- 技术类型：数据可视化 · 批注与前后对比
- 适合：阅读和开发工具的用户年报、个人成长手记、年终分享短片
- 技术（已验证）：Canvas 2D · Playwright · ffmpeg
- 样片代码：[samples/T-042/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/T-042)
- 技术（建议）：Canvas 2D · Playwright · ffmpeg
- 参考：[AI Coding Video](https://github.com/Chans-gh/AI-Coding-Video)

<a id="T-043"></a>

## T-043 黑板跟谱

![黑板跟谱](../images/T-043.jpg)

```text
用「黑板跟谱」做一段能跟着弹唱的音乐短片。按录音标出小节、和弦、各声部的音高与时值，把每个字对到旋律起音。让五线谱在墨绿黑板上匀速左移，经过固定的金色竖线时，音符、歌词和对应琴键一同亮起。前奏只写钢琴双谱表，主旋律与低音进来时再展开对应的谱行，尾声收回双谱表。用粉笔线画一只随乐句起伏的纸船，横屏把曲名、当前和弦和拍点留在左侧，竖屏移到谱面上方。
```

- 内容类型：音乐 MV
- 素材：数据
- 技术类型：数据可视化 · 节拍对齐剪辑 · 剪辑与字幕
- 适合：歌曲跟唱、钢琴跟练、乐队分谱示范、编曲教学
- 技术（已验证）：Canvas 2D · Playwright · ffmpeg
- 样片代码：[samples/T-043/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/T-043)
- 技术（建议）：Canvas 2D · Playwright · ffmpeg
- 参考：[Emotional piano loop](https://opengameart.org/content/emotional-piano-loop) · [Happy Lullaby](https://opengameart.org/content/happy-lullaby-song17)

<a id="T-044"></a>

## T-044 户型图转室内漫游

![户型图转室内漫游](../images/T-044.jpg)

```text
用一张平面图做室内设计效果片。把墙线、开口与阳台的尺寸记成坐标，按同一比例重绘平面和搭建三维户型。让线稿逐步显出材质与家具，镜头从俯视图进入客厅，沿餐桌、书桌和床头展示木作与采光，最后回到灯光亮起的客厅。保留原图的入户方向、相邻关系和窗位，横竖版分别取景。
```

- 内容类型：建筑与室内设计
- 素材：数据 · 三维模型 · 录像
- 技术类型：数据可视化 · 分层视差与投影 · 节拍对齐剪辑
- 适合：户型方案展示、室内设计提案、精装样板间漫游
- 技术（已验证）：Blender · Canvas 2D · Playwright · ffmpeg
- 样片代码：[samples/T-044/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/T-044)
- 技术（建议）：Blender · Canvas 2D · Playwright · ffmpeg
- 参考：[AI Coding Video](https://github.com/Chans-gh/AI-Coding-Video)

<a id="T-045"></a>

## T-045 手绘小店年度小结

![手绘小店年度小结](../images/T-045.jpg)

```text
用「手绘小店年度小结」把一张年度数据表做成 25 秒的暖色插画片：以墨绿门脸、暖黄灯和趴在收银台上的橘猫开场和收尾，中间一个数字配一个店里的画面，营业天数画成格子日历，卖出的书排成书架，会员画成一群小人，活动画成大人小孩围坐听故事、座位一个个坐满。数字从表里读出，跟着音乐往上数，每屏只讲一个数。
```

- 内容类型：年度回顾和数据总结
- 素材：数据
- 技术类型：数据可视化 · 节拍对齐剪辑
- 适合：小店年终总结、会员感谢片、社区机构年报
- 技术（已验证）：Canvas 2D · Playwright · ffmpeg · Python 合成音频
- 样片代码：[samples/T-045/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/T-045)
- 技术（建议）：Canvas 2D · Playwright · ffmpeg
- 参考：[指令与两版成片的实跑记录](https://github.com/Chans-gh/AI-Coding-Video/tree/main/cases/before-after/E3-bookstore)

<a id="T-046"></a>

## T-046 奶茶杯销量周报

![奶茶杯销量周报](../images/T-046.jpg)

```text
用「奶茶杯销量周报」把一张每日销量表做成 22 秒的店铺周报：开头一杯奶茶边装满边数出全周总数，接着用横条赛跑选出卖得最好的一款，再排开七只杯子，一天一杯，卖得越多装得越满，最忙那天满到加盖插吸管，最后用品名乘日期的色块表和三张小结卡收尾。奶油白、焦糖棕配一点抹茶绿，所有数字都从表里算，换一张表就是下一周的片子。
```

- 内容类型：年度回顾和数据总结
- 素材：数据
- 技术类型：数据可视化 · 节拍对齐剪辑
- 适合：餐饮门店周报、加盟商晨会、商品销量复盘
- 技术（已验证）：Canvas 2D · Playwright · ffmpeg · Python 合成音频
- 样片代码：[samples/T-046/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/T-046)
- 技术（建议）：Canvas 2D · Playwright · ffmpeg
- 参考：[指令与两版成片的实跑记录](https://github.com/Chans-gh/AI-Coding-Video/tree/main/cases/before-after/E5-milktea)

<a id="T-047"></a>

## T-047 周报换数与环比

![周报换数与环比](../images/T-047.jpg)

```text
用「周报换数与环比」接着上一期的数据片做下一期：版式、颜色和配乐沿用，只换数据表，把上一期的表留作对照。总数落定后弹出「比上周多多少、涨跌百分之几」的标签，涨用绿色向上箭头，跌用红褐色向下箭头；排行榜每一款后面标出比上周多卖或少卖多少，并点出上周的第一名。所有结论由两张表算出，下一期只要再放一张新表。
```

- 内容类型：年度回顾和数据总结
- 素材：数据
- 技术类型：数据可视化 · 节拍对齐剪辑
- 适合：每周经营例会、连载数据栏目、门店环比播报
- 技术（已验证）：Canvas 2D · Playwright · ffmpeg · Python 合成音频
- 样片代码：[samples/T-047/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/T-047)
- 技术（建议）：Canvas 2D · Playwright · ffmpeg
- 参考：[指令与两版成片的实跑记录](https://github.com/Chans-gh/AI-Coding-Video/tree/main/cases/before-after/G4-milktea-next)

<a id="T-048"></a>

## T-048 表情贴纸科普

![表情贴纸科普](../images/T-048.jpg)

```text
用「表情贴纸科普」把一份资料讲成 23 秒的科普短片：粗描边、放射光底色、字和图像贴纸一样弹出来，一个会冒火冒汗的辣椒宝宝从头演到尾。先抛出喝水还是喝牛奶的问题，再画小分子飞进细胞膜把通道撞开，说明辣其实是烫的感觉。实验不列步骤，让它坐在桌前把七杯饮料挨个喝过去，旁边放一块秒表，人数用小人数出来。结果排上领奖台，推测的部分盖一枚章说明还没有定论，结尾列出处。
```

- 内容类型：知识科普讲解
- 素材：数据
- 技术类型：数据可视化 · 剪辑与字幕
- 适合：生活冷知识、实验结果解读、小红书和视频号科普
- 技术（已验证）：Canvas 2D · Playwright · ffmpeg · Python 合成音频
- 样片代码：[samples/T-048/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/T-048)
- 技术（建议）：Canvas 2D · Playwright · ffmpeg
- 参考：[指令与两版成片的实跑记录](https://github.com/Chans-gh/AI-Coding-Video/tree/main/cases/before-after/E4-chili)

<a id="T-049"></a>

## T-049 立体纸楼年报

![立体纸楼年报](../images/T-049.jpg)

```text
用「立体纸楼年报」：把一本摊开的纸质年报放在奶油色桌面上，四个季度的营收从印好的格子里长成四座纸楼，楼高按 CSV 里的数算，楼上亮灯的窗数等于留存率。镜头贴着书页走：先看全年最高的一座，再绕到毛利回落的那一季，楼角按跌幅切掉一块；下一季计划以朱红砖块补回缺口。宋体大标题印在纸上，字幕压在纸边，数字与旁白同时出现。
```

- 内容类型：年度回顾和数据总结
- 素材：数据
- 技术类型：数据可视化 · 文稿转片
- 适合：年报和季报的开场短片、经营数据复盘、公益或机构年度总结
- 技术（已验证）：Three.js · Canvas 2D · Playwright · ffmpeg
- 样片代码：[samples/T-049/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/T-049)
- 技术（建议）：Three.js · Canvas 2D · Playwright · ffmpeg
- 参考：[AI Coding Video](https://github.com/Chans-gh/AI-Coding-Video)

<a id="T-050"></a>

## T-050 三维实物动作对比

![三维实物动作对比](../images/T-050.jpg)

```text
用「三维实物动作对比」：浅灰白摄影棚加信号橙，两台机器按规格表里的尺寸建模，开场先拍两个微距特写，再拉开并排登场。每个差别用一个动作证明：贴地侧看并叠上第二台比厚度，多个窗口从屏幕飞出看多任务，放上两台秤比重量，手写笔当场在平板上批注。规格从表格读，超大黑体数字直接立在机器旁边，结尾给两句谁该选哪台。
```

- 内容类型：产品广告和带货
- 素材：数据
- 技术类型：批注与前后对比 · 数据可视化
- 适合：数码与消费品横评、两款产品逐项对比、新品卖点演示
- 技术（已验证）：Three.js · Canvas 2D · Playwright · ffmpeg
- 样片代码：[samples/T-050/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/T-050)
- 技术（建议）：Three.js · Canvas 2D · Playwright · ffmpeg
- 参考：[AI Coding Video](https://github.com/Chans-gh/AI-Coding-Video)

<a id="T-051"></a>

## T-051 原页长出图表的一镜讲解

![原页长出图表的一镜讲解](../images/T-051.jpg)

```text
用「原页长出图表的一镜讲解」：把公开报告的原页放在桌面上，不重排不改写。镜头一次不断地从封面移到时间表、燃料表和结论页，先用荧光笔划出原文所在的一行，再让这些数字从纸面立起来长成图表：下降过程的时间轴与五次报警、燃料装了多少用了多少、还能悬停几秒。每个数字能在同一画面里找到出处行，角上写报告名和页码。
```

- 内容类型：企业培训和课件
- 素材：照片
- 技术类型：文稿转片 · 批注与前后对比 · 数据可视化
- 适合：公开报告和论文精读、档案与史料讲解、长文档里的关键数字拆解
- 技术（已验证）：Three.js · Canvas 2D · Playwright · ffmpeg
- 样片代码：[samples/T-051/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/T-051)
- 技术（建议）：Three.js · Canvas 2D · Playwright · ffmpeg
- 参考：[NASA《Apollo 11 Mission Report》](https://ntrs.nasa.gov/citations/19700008096)

<a id="T-052"></a>

## T-052 不出镜旁白解说

![不出镜旁白解说](../images/T-052.jpg)

```text
用「不出镜旁白解说」：全片没有主持人，也没有人对着镜头说话，只靠一条旁白带着真实录像往前讲。开头两句先摆出反差，再抛出一个具体的小问题；中间按步骤回答，说到什么就切到什么，剪辑点落在每句话的开头；录像铺满全屏，字幕逐句跟着念，屏上只留一个会变的关键数字和「第几步」的刻度；结尾用一句话把前面几步合成一个答案，最后留一个安静的长镜头。竖版重新取景，让主体始终在画面里。
```

- 内容类型：知识科普讲解
- 素材：录像
- 技术类型：剪辑与字幕
- 适合：不想露脸的知识短视频、纪实录像解说、课程导入片段
- 技术（已验证）：Canvas 2D · Playwright · ffmpeg
- 样片代码：[samples/T-052/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/T-052)
- 技术（建议）：Canvas 2D · Playwright · ffmpeg
- 参考：[NASA 猎户座舱内再入录像](https://images.nasa.gov/details/GP011149) · [NASA 溅落录像](https://images.nasa.gov/details/KSC-20260410-MH-JBP01-0001-Artemis_II_Splashdown_GSS_Visual_60fps-M19183)

<a id="T-053"></a>

## T-053 老产品复古广告

![老产品复古广告](../images/T-053.jpg)

```text
用「老产品复古广告」：一条片子只围着一件老产品拍。先从黑暗里的局部特写开始，刻度盘亮起来，指针滑过去找到台；镜头拉开，产品的抠图站上 1940 年代末杂志广告那样的平涂色块，声波一圈圈推开；再换正面、斜侧、背面几个角度一格一格地转，每个角度只说一个卖点；最后收成一张完整的印刷海报。全片用三四种专色、粗网点、轻微套印错位和纸纹，字体又大又圆，文案自己写，不冒充历史原话，不突出仍在使用的品牌名。
```

- 内容类型：产品广告和带货
- 素材：照片
- 技术类型：抠像合成 · 照片运镜
- 适合：老物件和二手店推广、怀旧新品预热、博物馆藏品宣传
- 技术（已验证）：Canvas 2D · Playwright · ffmpeg
- 样片代码：[samples/T-053/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/T-053)
- 技术（建议）：Canvas 2D · Playwright · ffmpeg
- 参考：[史密森尼藏 1948 年台式收音机](https://nmaahc.si.edu/object/nmaahc_2012.155.9)

<a id="T-054"></a>

## T-054 手机随手拍剪成片

![手机随手拍剪成片](../images/T-054.jpg)

```text
用「手机随手拍剪成片」：把几段手机随手拍的短录像剪成一条十几秒的小片。先挑一条有明显拍子的轻音乐，量出每分钟多少拍，所有切点都落在拍子上；安静的画面停四五拍，热闹的画面一拍切一段。开头先定住一格，第二拍再动起来。镜头里的动作带转场：往上抬头，下一个画面就从上面接下来；低头，就从下面接上来。几段统一调色，保留手抖和街头原声，不加滤镜外框和贴纸。每个画面最多两行大字，用拍的人自己的口气，最后一句回应第一句。竖拍素材做横版时不裁切，三格并排，其中一格换成取自画面的纯色、专门放字。车牌、门牌和路名逐帧遮掉。
```

- 内容类型：旅行和城市
- 素材：录像
- 技术类型：剪辑与字幕 · 节拍对齐剪辑
- 适合：散步和周末日常、旅行碎片合集、宠物和街头小事
- 技术（已验证）：Canvas 2D · Playwright · ffmpeg · OpenCV
- 样片代码：[samples/T-054/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/T-054)
- 技术（建议）：Canvas 2D · Playwright · ffmpeg
- 参考：维护者自摄的手机录像

<a id="T-055"></a>

## T-055 真人动手教程

![真人动手教程](../images/T-055.jpg)

```text
用「真人动手教程」：把一条从头拍到尾的动手录像剪成 7 步以内的跟做教程。先放一眼成品，再从第一步讲起；每步只留手上动作最关键的两三秒，把画面重新框到手和工具上。浅色字板固定在一边，写大号步骤数字、两个字的步骤名和一句怎么判断做对了；容易做错的地方换成橙色单独提醒。关键动作做前后定格并排，圈出差别；看不清的小地方用放大镜拉出来。用量和时间只写原片里能确认的，没有就写判断方法。保留倒料、机器和水声，配乐在机器响的时候让低。最后停在成品上，把所有步骤列一遍，方便截图。
```

- 内容类型：教程和录屏演示
- 素材：录像
- 技术类型：剪辑与字幕 · 批注与前后对比
- 适合：做饭和冲咖啡、手工和维修、器材使用说明
- 技术（已验证）：Canvas 2D · Playwright · ffmpeg · OpenCV
- 样片代码：[samples/T-055/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/T-055)
- 技术（建议）：Canvas 2D · Playwright · ffmpeg
- 参考：维护者自摄的第一人称录像

<a id="T-056"></a>

## T-056 景点照片走近式短片

![景点照片走近式短片](../images/T-056.jpg)

```text
用「景点照片走近式短片」把同一个地方的几张照片连成一段走过去的路，不做一张张翻的相册。先按远近排顺序，主体几乎一直在画面里；把主体从照片里抠出一层，云在后面慢慢移，标题字从它身后走出来。镜头之间用照片里的东西接：树叶掠过、主体轮廓变成一扇窗、主体不动只换周围。中段把几张照片并排拼在一起，结尾从底部一路仰到顶，落地名和一句短话。切点对着音乐的拍子，只裁切、调色、分层，不重画、不放大到发虚，全片文字不超过三处。
```

- 内容类型：旅行和城市
- 素材：照片
- 技术类型：照片运镜 · 抠像合成 · 节拍对齐剪辑
- 适合：景点和城市宣传、门店和民宿照片、旅行照片合集
- 技术（已验证）：Canvas 2D · WebGL2 · GLSL · Pillow · NumPy · SciPy · Playwright · ffmpeg
- 样片代码：[samples/T-056/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/T-056)
- 技术（建议）：Canvas 2D · WebGL2 · Playwright · ffmpeg
- 参考：[指令与成片的实跑记录](https://github.com/Chans-gh/AI-Coding-Video/tree/main/cases/before-after/M2-photos)

<a id="T-057"></a>

## T-057 官网变品牌宣传片

![官网变品牌宣传片](../images/T-057.jpg)

```text
用「官网变品牌宣传片」只凭一个网址做 30 秒品牌片：先读官网，挑出最能说明公司做什么的四五件事，每个数字记下出自哪一页。开头演客户的麻烦，纸张越堆越高，再被吸进官网真实的搜索框，弹出真实的课程卡；之后一条取自标志的藤蔓一镜到底，依次长出服务对象、业务范围和发展年份。大数字用点阵铺开，写明一个点代表多少，最后所有点聚成标志，下面是网址。标志和网页部件用原样截图，其余画面用品牌色重画；不出现人物照片，不写官网没有的承诺。
```

- 内容类型：品牌宣传片
- 素材：照片
- 技术类型：文稿转片 · 剪辑与字幕
- 适合：公司品牌介绍、官网首屏视频、招商和展会开场
- 技术（已验证）：Canvas 2D · Playwright · ffmpeg
- 样片代码：[samples/T-057/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/T-057)
- 技术（建议）：Canvas 2D · Playwright · ffmpeg
- 参考：[指令与成片的实跑记录](https://github.com/Chans-gh/AI-Coding-Video/tree/main/cases/before-after/M3-website)

<a id="T-058"></a>

## T-058 多选题式 App 宣传片

![多选题式 App 宣传片](../images/T-058.jpg)

```text
用「多选题式 App 宣传片」介绍整个 App，而不是一个功能：开头出一道题，四个选项就是用户最关心的四个问题。每个选项的圆圈放大成一整屏色块，讲一个答案；官方截图裁成斜放的手机和浮起的卡片，手指点按、模式切换、圆环走数用代码画在截图上。讲完一项打一个勾，四个勾打满后落「答案：全选」，再合成 App 图标，接应用商店的搜索词。功能说法和截图只取官方页面，会员专享的功能保留标记。
```

- 内容类型：产品广告和带货
- 素材：照片
- 技术类型：剪辑与字幕 · 文稿转片
- 适合：应用商店预览、App 拉新广告、学习和工具类产品介绍
- 技术（已验证）：HTML/CSS · SVG · Playwright · ffmpeg
- 样片代码：[samples/T-058/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/T-058)
- 技术（建议）：HTML/CSS · SVG · Playwright · ffmpeg
- 参考：[指令与成片的实跑记录](https://github.com/Chans-gh/AI-Coding-Video/tree/main/cases/before-after/M4-app)

<a id="T-059"></a>

## T-059 长详情页变介绍片

![长详情页变介绍片](../images/T-059.jpg)

```text
用「长详情页变介绍片」把一张很长的商品详情页讲成 28 秒：先替观众挑，只留三个最能打消顾虑的卖点，其余不放。开头画出他的处境，一张日程表被一件件事占满；一条金线从乱团里拉直，把课程卡切成三级台阶，再绕成手机外的 24 小时表盘、两期保障的 8 字，最后环住落版。原图太小就只当内容依据，文字和图形全部重画。有条件的承诺把条件写在同一屏；价格不放。
```

- 内容类型：产品广告和带货
- 素材：照片
- 技术类型：文稿转片 · 剪辑与字幕
- 适合：课程和服务介绍、电商详情页转视频、招生和咨询落地页
- 技术（已验证）：Canvas 2D · Playwright · ffmpeg
- 样片代码：[samples/T-059/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/T-059)
- 技术（建议）：Canvas 2D · Playwright · ffmpeg
- 参考：[指令与成片的实跑记录](https://github.com/Chans-gh/AI-Coding-Video/tree/main/cases/before-after/M5-detail)

<a id="T-060"></a>

## T-060 书架式简历自我介绍

![书架式简历自我介绍](../images/T-060.jpg)

```text
用「书架式简历自我介绍」把一页简历做成 41 秒的求职自我介绍：先看应聘的岗位，只留有关的三四件事，其余不讲。选一个跟本人经历有关的东西贯穿全片，这里是书：书脊拼出名字，书页打卡，一格格书涂出复购率。每个数字都按真实数量一个个画出来，群有多少就画多少个气泡，人有多少就画多少个点。第一人称旁白，全程字幕；「协助」「参与」照原样写，不说成「负责」。不出现人脸，电话和住址不放，结尾只留应聘岗位和邮箱。
```

- 内容类型：品牌宣传片
- 素材：数据
- 技术类型：文稿转片 · 数据可视化
- 适合：求职邮件附件、个人主页、竞聘和转岗介绍
- 技术（已验证）：Canvas 2D · ffmpeg
- 样片代码：[samples/T-060/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/T-060)
- 技术（建议）：Canvas 2D · Playwright · ffmpeg
- 参考：[指令与成片的实跑记录](https://github.com/Chans-gh/AI-Coding-Video/tree/main/cases/before-after/N3-resume)

<a id="T-061"></a>

## T-061 顾客好评情景短片

![顾客好评情景短片](../images/T-061.jpg)

```text
用「顾客好评情景短片」把几张好评截图做成 15 秒短片：不翻截图，把产品图里的商品抠出来当主角，让同一件商品连着走过每位顾客说的场景，他说保温就从清晨走到深夜，他说不漏就倒着塞进包里。原话跟着动作一句句出现，关键词划线，逐字照抄，不改字也不拼接；只取前半句会变成断章取义的好评就不用。头像、昵称、订单号一律不出现，也不写进代码。不编评分和销量，最后落商品名和规格。
```

- 内容类型：产品广告和带货
- 素材：照片 · 数据
- 技术类型：抠像合成 · 文稿转片
- 适合：电商商品页和店铺首页、口碑投放素材、门店评价展示
- 技术（已验证）：Canvas 2D · OpenCV · Playwright · ffmpeg · Python 合成音频
- 样片代码：[samples/T-061/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/T-061)
- 技术（建议）：Canvas 2D · OpenCV · Playwright · ffmpeg
- 参考：[指令与成片的实跑记录](https://github.com/Chans-gh/AI-Coding-Video/tree/main/cases/before-after/N4-reviews)

<a id="T-062"></a>

## T-062 错题讲解短片

![错题讲解短片](../images/T-062.jpg)

```text
用「错题讲解短片」把一道做错的题讲给孩子看，42 秒，带旁白：先把几道题都算一遍，找准错的是哪一题、错在哪一步。从练习纸照片上揭下那一题贴到方格纸上，数量按真实比例画成纸条：半条加上一块，肯定比半条多，可他写的答案连半条都不到。这时停一下，让他自己看出不对劲，再说他是怎么加的、为什么两块不一样大不能放在一起数，切成一样大的份数数给他看。最后回到原来那张纸，用他自己做对的另一题改正这一题。不先念规则，不批评人；姓名、班级从照片上裁掉。
```

- 内容类型：知识科普讲解
- 素材：照片
- 技术类型：批注与前后对比
- 适合：家长辅导作业、老师讲错题、家校群分享
- 技术（已验证）：Canvas 2D · Playwright · ffmpeg
- 样片代码：[samples/T-062/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/T-062)
- 技术（建议）：Canvas 2D · Playwright · ffmpeg
- 参考：[指令与成片的实跑记录](https://github.com/Chans-gh/AI-Coding-Video/tree/main/cases/before-after/O1-mistake)

<a id="T-063"></a>

## T-063 客户案例故事片

![客户案例故事片](../images/T-063.jpg)

```text
用「客户案例故事片」把一份项目复盘做成 43 秒的客户案例：不做数据汇报，讲客户店里的一个晚上。先演以前有多累，谁在什么时候做什么、为什么白忙；再演用上产品以后同一群人怎么做；结尾把问题抛给观众。画面是暖色手绘插画，几乎每一幕都有人在干活。前后对比的数字做成店里的吊牌，由店员一张张翻过来，写清统计口径，不把功劳全算给产品。动手前先把复盘分成能对外和不能对外两堆：合同金额、续约、报价、出过的错和人名都不用，客户原话一字不改。全程字幕，关掉声音也看得懂。
```

- 内容类型：品牌宣传片
- 素材：数据
- 技术类型：文稿转片
- 适合：销售拜访客户、展会循环播放、官网案例页
- 技术（已验证）：Canvas 2D · Python 合成音频 · Playwright · ffmpeg
- 样片代码：[samples/T-063/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/T-063)
- 技术（建议）：Canvas 2D · Playwright · ffmpeg
- 参考：[指令与成片的实跑记录](https://github.com/Chans-gh/AI-Coding-Video/tree/main/cases/before-after/O4-case)

<a id="T-064"></a>

## T-064 现场复原

![现场复原](../images/T-064.jpg)

```text
用「现场复原」把一件几秒钟的事讲清楚，约 30 秒，带旁白：按现场平面图和经过搭一份三维场景，所有人和车只跟一条时间线走。先俯视按原速放一遍，再倒回去，分别坐到每一方的位置慢放一遍，标出这一刻他看得见什么。看不看得见由位置算出来：从眼睛连线到对方，被车身挡住就算看不见，再把算出来的盲区涂成黄色，标签变化要和黄色边缘对上。最后左右对照「实际」和「早一秒刹车」，写出两边相差多少米。写明按给定条件推演，不判责任；只演到停住，不出现伤亡。
```

- 内容类型：企业培训和课件
- 素材：数据
- 技术类型：数据可视化 · 批注与前后对比
- 适合：安全培训、事故经过说明、赛事判罚解说
- 技术（已验证）：Three.js · WebGL · Canvas 2D · Playwright · ffmpeg
- 样片代码：[samples/T-064/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/T-064)
- 技术（建议）：Three.js · WebGL · Canvas 2D · Playwright · ffmpeg
- 参考：[路口碰撞](https://x.com/isisi_1023/status/2137360237074223479)、[争议进球](https://x.com/lucent0x/status/2137353646044279284)

<a id="T-065"></a>

## T-065 建筑分步搭起来

![建筑分步搭起来](../images/T-065.jpg)

```text
用「建筑分步搭起来」讲一栋楼是怎么盖起来的，约 26 秒，带旁白：平面图铺在桌上，镜头从俯看落到斜角，地基、首层地面、柱子、楼板、外墙、门窗、坡屋顶按施工顺序从图上长出来。这一步新加的构件是红色，下一步变回白色，旁边写第几步、叫什么、包括什么。每个构件记在一份清单里，写明第几步、位置和尺寸，换一栋楼只改清单。屋顶盖好时下一阵雨，看水顺着坡面流走；最后天黑，一层一层亮灯，开门迎人。施工先后要讲得通，横竖版分别取景。
```

- 内容类型：建筑与室内设计
- 素材：数据
- 技术类型：数据可视化
- 适合：建筑方案汇报、施工交底、楼盘介绍
- 技术（已验证）：Three.js · WebGL · Canvas 2D · Playwright · ffmpeg
- 样片代码：[samples/T-065/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/T-065)
- 技术（建议）：Three.js · WebGL · Canvas 2D · Playwright · ffmpeg
- 参考：[图书馆搭建](https://x.com/shio_vinyl/status/2137257589532725608)

<a id="T-066"></a>

## T-066 身体小知识

![身体小知识](../images/T-066.jpg)

```text
用「身体小知识」讲清一个身体上的小疑问，约 36 秒，带旁白。先演一件人人碰到过的事，这里是胳膊肘磕到桌角、连小指都麻；皮肤随即变透明，只亮出和答案有关的那一条神经，亮点从手肘一路跑到小指。再切开两处横截面，用同一个桌角各压一下：上臂有肌肉垫着，手肘那里神经贴着骨头，外面只隔一层皮，一比就懂。骨头和神经的位置照两处以上可靠的医学资料画，写明是简化示意，片尾列出处；只讲原理，不给诊断和治疗建议。
```

- 内容类型：知识科普讲解
- 素材：数据
- 技术类型：数据可视化 · 文稿转片
- 适合：诊所和体检机构的科普、健康账号、生物课和急救培训
- 技术（已验证）：Three.js · WebGL · Canvas 2D · Playwright · ffmpeg
- 样片代码：[samples/T-066/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/T-066)
- 技术（建议）：Three.js · WebGL · Canvas 2D · Playwright · ffmpeg
- 参考：[手肘的神经](https://x.com/0xEronn/status/2135433007712354560)

<a id="T-067"></a>

## T-067 三个角色演新品

![三个角色演新品](../images/T-067.jpg)

```text
用「三个角色演新品」把产品说明和常见问题演成一段小剧情，约 46 秒。三个原创卡通角色各管一件事：一个不懂就问，一个负责回答，一个专挑毛病；各用一个公开音色，嘴形跟着声音开合，眼睛看着说话的人。旁边立一块画板，说到哪里就画到哪里，先画怎么用，再画为什么管用。产品的缺点和不适合谁，由挑毛病的角色当面说出来，不藏着。角色和画板全部用代码画，换一件新品主要改台词和画板这几页。
```

- 内容类型：产品广告和带货
- 素材：数据
- 技术类型：文稿转片
- 适合：新品介绍、门店和内部培训、品牌账号的常见问题
- 技术（已验证）：Canvas 2D · Playwright · ffmpeg · Python 合成音频
- 样片代码：[samples/T-067/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/T-067)
- 技术（建议）：Canvas 2D · Playwright · ffmpeg · Python 合成音频
- 参考：[角色短剧](https://x.com/8co28/status/2137176343494459450)

<a id="T-068"></a>

## T-068 产品自己长出来

![产品自己长出来](../images/T-068.jpg)

```text
用「产品自己长出来」把制作过程拍成 20 秒产品广告，不要旁白：一根线从画面外飞进来，先松松地绕出鞋的样子，镜头贴近看它一针针织紧，拉远时整只鞋面已经织好；鞋底滑进来合上，踩一脚，压扁又弹回原样，最后落品牌名和一句话。针脚要做成真实的线圈，经得起特写；特写时镜头斜着看，让人看得出从头到尾是同一根线。踩下去时鞋底、鞋面、鞋带一起变形，不能穿模。背景干净，横竖版分别取景。换成别的产品，就换成它自己的工序。
```

- 内容类型：产品广告和带货
- 素材：数据
- 技术类型：数据可视化
- 适合：鞋服和针织品牌、手工和家居产品、讲工艺的新品预告
- 技术（已验证）：Three.js · WebGL · Playwright · ffmpeg
- 样片代码：[samples/T-068/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/T-068)
- 技术（建议）：Three.js · WebGL · Playwright · ffmpeg
- 参考：[织鞋广告](https://x.com/chetaslua/status/2135152253741011212)

<a id="T-069"></a>

## T-069 复盘棋盘

![复盘棋盘](../images/T-069.jpg)

```text
用「复盘棋盘」把一份项目复盘做成 42 秒的桌游，给自己团队看，带旁白：整个项目是一张棋盘，一格是一周，棋子从起点的 2 家试点店出发，掷骰子往前走；踩中出错的那一格就退两格，写清错在哪、补了多久。走到终点再立出结果牌，数字写明统计口径，别的原因也照实说，不把功劳全算给自己。最后翻开三张「下次先做什么」的卡片，每张只写一件能照做的事。讲事不点名，合同和报价不放。骰子点数、走的格数和旁白要对得上，字幕不压棋盘上的字。
```

- 内容类型：企业培训和课件
- 素材：数据
- 技术类型：文稿转片 · 数据可视化
- 适合：团队内部复盘会、新人培训、项目经验分享
- 技术（已验证）：Three.js · WebGL · Canvas 2D · Playwright · ffmpeg
- 样片代码：[samples/T-069/](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/T-069)
- 技术（建议）：Three.js · WebGL · Canvas 2D · Playwright · ffmpeg
- 参考：[同一份复盘做给客户看的版本](https://github.com/Chans-gh/AI-Coding-Video/tree/main/samples/T-063)、[材料](https://github.com/Chans-gh/AI-Coding-Video/tree/main/cases/before-after/O4-case)
