#!/usr/bin/env python3
"""风格库的生成与自检。只用 Python 标准库；路径一律相对于本脚本所在位置。

    python3 scripts/build_index.py           # 由 styles/*.md 生成 data/styles.json 和 index.md 的风格目录，由 data/by-material.json 生成 index.md 的材料表
    python3 scripts/build_index.py --check   # 只校验、不写文件；有问题时退出码为 1

数据源是 styles/*.md；data/styles.json 和 index.md 里 <!-- catalog --> 之间的目录都是生成物，不要手改。
「按手上的材料找样片」的正本是 data/by-material.json，index.md 里 <!-- by-material --> 之间的表和介绍页（site/build.py）都从它生成。
「按用途分类」（介绍页的样片分类）和「按想做的片子备材料」的正本是 data/by-use.json，后者生成 index.md 里 <!-- by-use --> 之间的表；在本仓库里运行时核对每支样片正好归进一类，装好的 Skill 里不查。
技术标签、题材、内容类型和素材种类的合法取值在 data/tags.json。
C 类（纯代码）按题材分；T 类（公共领域素材）、G 类（AI 生成素材）按内容类型分，每条标出用到的素材种类。
T、G 类做过样片的，再核对 samples/<编号>/assets.json：素材种类和条目一致、每份素材有出处和许可（或模型和提示词）、合计不超过 20 MB。
在本仓库里运行时，还把仓库根目录 samples/、packs/ 的代码同步进 Skill 的 samples/、packs/（生成物，随 Skill 一起安装），--check 时核对是否同步。
"""
import glob
import json
import os
import re
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
STYLES_DIR = os.path.join(ROOT, 'styles')
JSON_PATH = os.path.join(ROOT, 'data', 'styles.json')
TAGS_MD_PATH = os.path.join(ROOT, 'tags.md')
TECH_START, TECH_END = '<!-- techniques:start -->', '<!-- techniques:end -->'
TAGS_PATH = os.path.join(ROOT, 'data', 'tags.json')
INDEX_PATH = os.path.join(ROOT, 'index.md')
MATERIAL_PATH = os.path.join(ROOT, 'data', 'by-material.json')
USE_PATH = os.path.join(ROOT, 'data', 'by-use.json')
# 样片代码、风格包放在仓库里 Skill 文件夹之外；条目里写成指向 GitHub 的链接，Skill 单独装进别的项目也能点开。
# 仓库地址只记在这里，samples/tools/mark.py 从这里取。
CODE_BASE = 'https://github.com/Chans-gh/AI-Coding-Video/tree/main/'
RAW_BASE = 'https://raw.githubusercontent.com/Chans-gh/AI-Coding-Video/main/'
REPO_ROOT = os.path.dirname(os.path.dirname(ROOT))  # 在本仓库里时才有 samples/、packs/，单独安装时跳过存在性检查
# 随 Skill 安装的代码：仓库里 samples/、packs/ 被 git 跟踪的文件，去掉截图、T/G 类样片的素材（assets/，只留 assets.json）和只给维护者用的文件。
# 同步到 Skill 里同名的 samples/、packs/，条目「样片代码」「风格包」链接文字里的路径（samples/C-044/）就是它在 Skill 里的位置。
BUNDLE = ('samples', 'packs')
BUNDLE_SKIP_DIRS = {'assets', 'node_modules', 'out', '__pycache__'}
BUNDLE_SKIP_FILES = {'samples/README.md', 'packs/README.md', 'samples/tools/mark.py', 'samples/tools/apidoc.py'}
BUNDLE_SKIP_EXT = ('.jpg', '.jpeg', '.png', '.gif', '.webp', '.mp4', '.webm', '.mp3', '.wav')
# 例外：风格包演示片的素材（packs/<名字>/demo/assets/）随 Skill 安装，拷出去不用下载、不用配生成服务就能出片；每个包合计不超过 20 MB
PACK_ASSET_RE = re.compile(r'packs/[^/]+/demo/assets/[^/]+$')
SKILL_IN_REPO = 'skills/ai-coding-video/'
CAT_START, CAT_END = '<!-- catalog:start -->', '<!-- catalog:end -->'
MAT_START, MAT_END = '<!-- by-material:start -->', '<!-- by-material:end -->'
PREP_START, PREP_END = '<!-- by-use:start -->', '<!-- by-use:end -->'
MEDIA_START, MEDIA_END = '<!-- media-compat:start -->', '<!-- media-compat:end -->'

ENTRY_RE = re.compile(r'<a id="([CTG]-\d{3})"></a>\s*\n\s*\n## ([CTG]-\d{3}) (.+?)\n(.*?)(?=\n<a id="[CTG]-\d{3}"></a>|\Z)', re.S)
IMG_RE = re.compile(r'^!\[[^\]]*\]\(\.\./images/([^)]+)\)', re.M)
CODE_RE = re.compile(r'```text\n(.*?)\n```', re.S)
FIELD_RE = re.compile(r'^- ([^：\n]+)：(.*)$', re.M)
MDLINK_RE = re.compile(r'\[([^\]]+)\]\(([^)\s]+)\)')
FENCE_RE = re.compile(r'^( *)(`{3,})[^\n]*\n.*?^\1\2[ \t]*$', re.S | re.M)
MEDIA_COMPAT_RE = re.compile(r'^(原生|条件)（([^（）]+)）$')
FIELDS = {'题材': 'theme', '素材兼容': 'media_compat', '内容类型': 'content_type', '素材': 'materials', '技术类型': 'techniques', '适合': 'fit', '技术（已验证）': 'verified', '技术（建议）': 'suggested',
          '样片代码': 'render_code', '风格包': 'pack', '参考': 'refs'}
REPO_LINKS = {'render_code': 'samples/', 'pack': 'packs/'}
CLASS_NAME = {'C': '纯代码', 'T': '公共领域素材', 'G': 'AI 生成素材'}
ASSET_LIMIT = 20_000_000          # 常规 T、G 样片的 assets/ 合计上限（20 MB，画质优先不强压）
ASSET_LIMIT_EXTENDED = 80_000_000 # meta.json 声明 extended: true 的加长/高画质案例样片上限（80 MB）
AUDIO_KINDS = {'旁白', '配乐', '音效', '原声'}   # assets.json 里声音的种类（不算素材种类）


def split_tags(value):
    return [t.strip() for t in value.split('·') if t.strip()]


def repo_link(value, prefix, where, errors):
    """「样片代码」「风格包」写成 [samples/C-044/](CODE_BASE + samples/C-044)，返回 {path, url}。"""
    m = re.fullmatch(r'\[([^\]]+)\]\(([^)\s]+)\)', value.strip())
    if not m or not m.group(1).startswith(prefix) or not m.group(1).endswith('/'):
        errors.append(f'{where}: 要写成 [{prefix}…/]({CODE_BASE}{prefix}…)')
        return None
    path, url = m.groups()
    if url != CODE_BASE + path.rstrip('/'):
        errors.append(f'{where}: 链接应为 {CODE_BASE}{path.rstrip("/")}')
    if os.path.isdir(os.path.join(REPO_ROOT, prefix)) and not os.path.isdir(os.path.join(REPO_ROOT, path)):
        errors.append(f'{where}: 仓库里没有 {path}')
    return {'path': path, 'url': url}


def check_assets(rel, where, kinds, errors, materials=None):
    """T、G 类样片（rel = samples/<编号>/）和它的风格包演示片（packs/<名字>/demo/）的 assets.json：
    每份素材的种类、出处、许可或模型和提示词，文件存在，合计不超过 20 MB；materials 给了就核对和条目的「素材」一致"""
    d = os.path.join(REPO_ROOT, rel)
    p = os.path.join(d, 'assets.json')
    if not os.path.isdir(os.path.join(REPO_ROOT, 'samples')):
        return                                   # Skill 单独安装时没有样片目录
    if not os.path.exists(p):
        errors.append(f'{where}: 缺 {rel}assets.json')
        return
    items = json.load(open(p, encoding='utf-8')).get('items', [])
    used, total, seen = set(), 0, set()
    for it in items:
        f, kind = it.get('file', ''), it.get('kind', '')
        if f in seen:                            # 同一个文件被几项引用（如一段原声分几处用）：出处、体积只查一次
            continue
        seen.add(f)
        w = f'{where} assets.json「{f}」'
        if kind not in kinds and kind not in AUDIO_KINDS:
            errors.append(f'{w}: 种类「{kind}」不认识（素材：{" / ".join(kinds)}；声音：{" / ".join(sorted(AUDIO_KINDS))}）')
        used.add(kind)
        if it.get('model'):
            if not it.get('prompt') and not it.get('text'):
                errors.append(f'{w}: 生成的素材要记提示词（语音记 text）')
        elif not (it.get('source', '').startswith('http') and it.get('license')):
            errors.append(f'{w}: 要记出处链接 source 和许可 license')
        fp = os.path.join(d, f)
        if not os.path.exists(fp):
            errors.append(f'{w}: 文件不存在')
        else:
            total += os.path.getsize(fp)
    if materials is not None and set(materials) != used & set(kinds):
        errors.append(f'{where}: 条目的素材（{" · ".join(materials)}）和 assets.json 里实际用到的（{" · ".join(sorted(used & set(kinds)))}）不一致')
    meta_p = os.path.join(d, 'meta.json')
    is_ext = os.path.exists(meta_p) and bool(json.load(open(meta_p, encoding='utf-8')).get('extended'))
    limit = ASSET_LIMIT_EXTENDED if is_ext else ASSET_LIMIT
    if total > limit:
        errors.append(f'{where}: {rel}assets/ 合计 {total / 1e6:.1f} MB，超过 {limit // 1_000_000} MB')


def parse(errors):
    tags = json.load(open(TAGS_PATH, encoding='utf-8'))
    themes = [t['name'] for t in tags['themes']]
    ctypes = [t['name'] for t in tags['content_types']]
    techs = {t['name']: t for t in tags['techniques']}
    diffs = [d['name'] for d in tags['difficulty']]
    media_fits = tags.get('media_fit', [])
    media_families = tags.get('media_family', [])
    for t in tags['techniques']:
        if t['difficulty'] not in diffs:
            errors.append(f'tags.json 技术类型「{t["name"]}」的难度「{t["difficulty"]}」不在 difficulty 里')
        if t['class'] not in 'TG':
            errors.append(f'tags.json 技术类型「{t["name"]}」的 class 只能是 T 或 G')
    if len(techs) != len(tags['techniques']):
        errors.append('tags.json 的 techniques 有重名')
    for k in tags.get('tags_en', {}):   # 不是英文的技术标签在这里登记英文名，介绍页切到英文时用
        if k not in tags['tags']:
            errors.append(f'tags.json 的 tags_en 里「{k}」不在 tags 里')
    mats = {c: [m['name'] for m in v] for c, v in tags['materials'].items()}
    mats['G'] = mats['G'] + mats['T']   # G 类可以搭配公开素材（如 CC0 三维模型），出处、许可照 T 类记
    styles = []
    for fname in sorted(os.listdir(STYLES_DIR)):
        if not fname.endswith('.md'):
            continue
        layer = fname[:-3]
        if layer not in tags['files']:
            errors.append(f'styles/{fname}: 文件名不在 tags.json 的 files 里')
            continue
        text = open(os.path.join(STYLES_DIR, fname), encoding='utf-8').read()
        found = ENTRY_RE.findall(text)
        m = re.match(r'# .+?（(\d+) 种）', text)
        if not m or int(m.group(1)) != len(found):
            errors.append(f'styles/{fname}: 标题里的种数和条目数（{len(found)}）不一致')
        for anchor, sid, name, body in found:
            where = f'styles/{fname} {sid}'
            if anchor != sid:
                errors.append(f'{where}: 锚点 {anchor} 和标题编号不一致')
            prompts = CODE_RE.findall(body)
            if len(prompts) != 1:
                errors.append(f'{where}: 应该正好有一个 text 代码块（风格提示词）')
            imgs = IMG_RE.findall(body)
            rec = {'id': sid, 'class': sid[0], 'name': name.strip(), 'file': f'styles/{fname}', 'layer': layer,
                   'image': f'images/{imgs[0]}' if imgs else None, 'prompt': prompts[0].strip() if prompts else '',
                   'theme': '', 'media_fit': None, 'media_family': None, 'content_type': '', 'materials': [], 'techniques': [], 'fit': '',
                   'verified': [], 'suggested': [], 'render_code': None, 'pack': None, 'refs': []}
            media_compat = None
            for key, value in FIELD_RE.findall(FENCE_RE.sub('', body)):
                if key not in FIELDS:
                    errors.append(f'{where}: 不认识的字段「{key}」')
                    continue
                k = FIELDS[key]
                if k == 'media_compat':
                    media_compat = value.strip()
                elif k in ('verified', 'suggested', 'materials', 'techniques'):
                    rec[k] = split_tags(value)
                elif k == 'refs':
                    rec[k] = [{'label': a, 'url': b} for a, b in MDLINK_RE.findall(value)]
                elif k in REPO_LINKS:
                    rec[k] = repo_link(value, REPO_LINKS[k], f'{where}「{key}」', errors)
                else:
                    rec[k] = value.strip()
            fcls = tags['files'][layer].get('class', 'C')
            if rec['class'] != fcls:
                errors.append(f'{where}: {rec["class"]} 类条目放进了 {fcls} 类的文件 {fname}')
            if rec['class'] == 'C':
                if rec['theme'] not in themes:
                    errors.append(f'{where}: 题材「{rec["theme"]}」不在 tags.json 的 themes 里')
                if rec['content_type'] or rec['materials'] or rec['techniques']:
                    errors.append(f'{where}: C 类按题材分，不写「内容类型」「素材」「技术类型」')
                if not media_compat:
                    errors.append(f'{where}: C 类必须写「素材兼容」（原生（族群）、条件（族群）或 闭环）')
                elif media_compat == '闭环':
                    if '闭环' not in media_fits:
                        errors.append(f'{where}: 素材兼容「闭环」不在 tags.json 的 media_fit 里')
                    rec['media_fit'] = '闭环'
                    rec['media_family'] = None
                elif media_compat.startswith('闭环'):
                    errors.append(f'{where}: 素材兼容为「闭环」时不允许带族群（写「闭环」即可）')
                else:
                    mc = MEDIA_COMPAT_RE.fullmatch(media_compat)
                    if not mc:
                        errors.append(f'{where}: 素材兼容「{media_compat}」格式不对（只允许 原生（族群）、条件（族群）或 闭环）')
                    else:
                        fit, fam = mc.groups()
                        if fit not in media_fits:
                            errors.append(f'{where}: 素材兼容档位「{fit}」不在 tags.json 的 media_fit 里')
                        if fam not in media_families:
                            errors.append(f'{where}: 素材兼容族群「{fam}」不在 tags.json 的 media_family 里（{" / ".join(media_families)}）')
                        rec['media_fit'] = fit
                        rec['media_family'] = fam
            else:
                if media_compat is not None:
                    errors.append(f'{where}: {rec["class"]} 类不允许写「素材兼容」')
                if rec['theme']:
                    errors.append(f'{where}: {rec["class"]} 类按内容类型分，不写「题材」')
                if rec['content_type'] not in ctypes:
                    errors.append(f'{where}: 内容类型「{rec["content_type"]}」不在 tags.json 的 content_types 里')
                if not rec['materials']:
                    errors.append(f'{where}: 缺「素材」')
                for mname in rec['materials']:
                    if mname not in mats[rec['class']]:
                        errors.append(f'{where}: 素材「{mname}」不是 {rec["class"]} 类的素材种类（{" / ".join(mats[rec["class"]])}）')
                if not 1 <= len(rec['techniques']) <= 3:
                    errors.append(f'{where}: 「技术类型」写 1–3 个')
                if len(set(rec['techniques'])) != len(rec['techniques']):
                    errors.append(f'{where}: 「技术类型」有重复')
                for tname in rec['techniques']:
                    if tname not in techs:
                        errors.append(f'{where}: 技术类型「{tname}」不在 tags.json 的 techniques 里')
                if rec['render_code']:
                    check_assets(rec['render_code']['path'], where, mats[rec['class']], errors, rec['materials'])
                if rec['pack'] and os.path.isdir(os.path.join(REPO_ROOT, rec['pack']['path'])):
                    check_assets(rec['pack']['path'] + 'demo/', where + ' 风格包', mats[rec['class']], errors)
            if not rec['fit']:
                errors.append(f'{where}: 缺「适合」')
            all_tags = rec['verified'] + rec['suggested']
            if not all_tags:
                errors.append(f'{where}: 至少要有一行技术标签')
            for t in all_tags:
                if t not in tags['tags']:
                    errors.append(f'{where}: 技术标签「{t}」不在 tags.json 里')
            if rec['class'] == 'C' and not set(all_tags) & set(tags['files'][layer]['needs']):
                errors.append(f'{where}: 放在 {fname} 里，但技术标签里没有 {" / ".join(tags["files"][layer]["needs"])}')
            if rec['image']:
                if not os.path.exists(os.path.join(ROOT, rec['image'])):
                    errors.append(f'{where}: 图片 {rec["image"]} 不存在')
                if not rec['verified'] or not rec['render_code']:
                    errors.append(f'{where}: 有缩略图（做过样片）就必须写「技术（已验证）」和「样片代码」')
            elif rec['verified']:
                errors.append(f'{where}: 写了「技术（已验证）」但没有样片缩略图')
            if rec['pack'] and not rec['render_code']:
                errors.append(f'{where}: 有「风格包」就必须先有样片')
            styles.append(rec)
    styles.sort(key=lambda r: (r['class'], r['id']))
    for cls in 'CTG':
        ids = [int(r['id'][2:]) for r in styles if r['class'] == cls]
        if ids != list(range(1, len(ids) + 1)):
            errors.append(f'{cls} 类编号不连续或重复：应为 1–{len(ids)}')
    used = {r['image'] for r in styles if r['image']}
    for f in sorted(os.listdir(os.path.join(ROOT, 'images'))):
        if f.startswith('.'):
            continue
        if f'images/{f}' not in used:
            errors.append(f'images/{f}: 没有条目引用这张图')
    return styles, tags


def catalog(styles, tags):
    out = []
    by_class = {c: [r for r in styles if r['class'] == c] for c in 'CTG'}
    n_img = sum(1 for r in styles if r['image'])
    out.append(f'共 {len(styles)} 种（' + '，'.join(f'{CLASS_NAME[c]} {len(v)} 种' for c, v in by_class.items() if v)
               + f'），其中 {n_img} 种已有样片。点名字跳到条目。')
    out.append('')
    link = lambda r: f'[{r["id"]} {r["name"]}]({r["file"]}#{r["id"]})'
    out.append('| 题材 | 风格 |')
    out.append('|---|---|')
    for th in tags['themes']:
        items = [r for r in by_class['C'] if r['theme'] == th['name']]
        if items:
            out.append(f'| {th["name"]}（{len(items)}） | {" · ".join(map(link, items))} |')
    if by_class['T'] or by_class['G']:
        out.append('')
        out.append('T 类（公共领域素材）、G 类（AI 生成素材）按内容类型分，括号里是用到的素材：')
        out.append('')
        out.append('| 内容类型 | T 类：公共领域素材 | G 类：AI 生成素材 |')
        out.append('|---|---|---|')
        for ct in tags['content_types']:
            cells = [' · '.join(f'{link(r)}（{"、".join(r["materials"])}）' for r in by_class[c] if r['content_type'] == ct['name']) or '—'
                     for c in 'TG']
            if cells != ['—', '—']:
                out.append(f'| {ct["name"]} | {cells[0]} | {cells[1]} |')
    out.append('')
    out.append('按技术分的文件：' + ' · '.join(
        f'[{v["name"]}](styles/{k}.md)（{sum(1 for r in styles if r["layer"] == k)}）'
        for k, v in tags['files'].items() if any(r['layer'] == k for r in styles)))
    return '\n'.join(out)


def media_compat_table(styles, tags):
    """C 类为主 + 穿插真实/AI 素材速查表：按融合族群列出「原生」「条件」分组，并提示「闭环」仅走 L2 客串"""
    c_styles = [r for r in styles if r['class'] == 'C']
    n_native = sum(1 for r in c_styles if r.get('media_fit') == '原生')
    n_cond = sum(1 for r in c_styles if r.get('media_fit') == '条件')
    n_closed = sum(1 for r in c_styles if r.get('media_fit') == '闭环')
    link = lambda r: f'[{r["id"]} {r["name"]}]({r["file"]}#{r["id"]})'
    out = [
        f'以 C 类为主风格、局部穿插 T（真实）或 G（AI 生成）素材时，按「素材兼容」分三档：'
        f'**原生** {n_native} 种（直接用主包 `media_slots.js` 内嵌）、**条件** {n_cond} 种（受控内嵌：G 类须锁伴生风格词，T 类须加框统一色调、忌裸贴实拍）；'
        f'其余 **{n_closed} 种「闭环」风格禁止开媒体插槽**，确需放实拍/AI 时只走 **L2 切镜客串**（见 [film.md](film.md) 与 [materials.md](materials.md)）。',
        '',
        '| 融合族群 | 原生适配（直接内嵌 T / G） | 条件适配（受控内嵌，忌全屏裸贴） |',
        '|---|---|---|',
    ]
    for fam in tags.get('media_family', []):
        nat = [r for r in c_styles if r.get('media_fit') == '原生' and r.get('media_family') == fam]
        cnd = [r for r in c_styles if r.get('media_fit') == '条件' and r.get('media_family') == fam]
        nat_s = ' · '.join(map(link, nat)) or '—'
        cnd_s = ' · '.join(map(link, cnd)) or '—'
        out.append(f'| {fam}（{len(nat) + len(cnd)}） | {nat_s} | {cnd_s} |')
    return '\n'.join(out)


def material_table(styles, errors):
    """「按手上的材料找样片」：data/by-material.json → index.md 的表；编号不存在、没有样片、缺字段都报错"""
    by, seen, shown, w0 = {r['id']: r for r in styles}, set(), set(), 'data/by-material.json'
    out = ['| 手上有什么 | 想做成什么，看哪支 | 可以这么说（以第一支为例） | 动手前确认 |', '|---|---|---|---|']

    def link(sid, where):
        r = by.get(sid)
        if not r:
            errors.append(f'{where}: 编号 {sid} 不存在')
            return sid
        if not r['image']:
            errors.append(f'{where}: {sid} 还没有样片')
        return f'[{sid} {r["name"]}]({r["file"]}#{sid})'

    for g in json.load(open(MATERIAL_PATH, encoding='utf-8'))['groups']:
        for k in ('name', 'en', 'items'):
            if not g.get(k):
                errors.append(f'{w0}: 有一组缺 {k}')
        for it in g.get('items', []):
            where = f'{w0}「{it.get("name") or it.get("key")}」'
            miss = [k for k in ('key', 'name', 'en', 'samples', 'check', 'check_en') if not it.get(k)]
            if miss:
                errors.append(f'{where}: 缺 {"、".join(miss)}')
                continue
            for k in ('key', 'name'):
                if it[k] in seen:
                    errors.append(f'{where}: {k}「{it[k]}」重复')
                seen.add(it[k])
            cells = []
            for x in it['samples']:
                miss = [k for k in ('id', 'want', 'want_en', 'say', 'say_en') if not x.get(k)]
                if miss:
                    errors.append(f'{where}: {x.get("id") or "有一支样片"} 缺 {"、".join(miss)}')
                    continue
                if x['id'] in shown:
                    errors.append(f'{where}: {x["id"]} 已经放在另一种材料里（一支只放一处）')
                shown.add(x['id'])
                cells.append(f'{x["want"]}：{link(x["id"], where)}')
            if it.get('also'):
                cells.append('想全用代码画：' + ' · '.join(link(x, where) for x in it['also']))
            out.append(f'| {it["name"]} | {"<br>".join(cells)} | {it["samples"][0].get("say", "")} | {it["check"]} |')
    return '\n'.join(out)


def prep_table(errors):
    """「按想做的片子备材料」：data/by-use.json 每类的 prep → index.md 的表；缺字段、材料 key 不存在、和 by-material.json 对不上都报错"""
    groups = json.load(open(USE_PATH, encoding='utf-8'))['groups']
    items = {it['key']: it for g in json.load(open(MATERIAL_PATH, encoding='utf-8'))['groups'] for it in g['items']}
    types = [t for g in groups for t in g['types']]
    home = {x['id']: t for t in types for x in t['samples']}
    listed = {t['id']: (t.get('prep') or {}).get('mats') or [] for t in types}
    out = ['| 想做哪类片子 | 最少要有 | 有了更好 | 没有怎么办 | 几样一起给，可以这么说 | 常用的材料 |', '|---|---|---|---|---|---|']
    for t in types:
        where, p = f'data/by-use.json「{t["id"]} {t["name"]}」', t.get('prep') or {}
        miss = [k for k in ('need', 'need_en', 'plus', 'plus_en', 'lack', 'lack_en', 'say', 'say_en', 'mats') if not p.get(k)]
        if miss:
            errors.append(f'{where}: prep 缺 {"、".join(miss)}')
            continue
        for k in p['mats']:
            if k not in items:
                errors.append(f'{where}: prep 的材料 {k} 不在 data/by-material.json')
        names = ' · '.join(items[k]['name'] for k in p['mats'] if k in items)
        out.append(f'| {t["id"]} {t["name"]} | {p["need"]} | {p["plus"]} | {p["lack"]} | {p["say"]} | {names} |')
    for k, it in items.items():
        t = home.get(it['samples'][0]['id']) if it.get('samples') else None
        if t and k not in listed[t['id']]:
            errors.append(f'data/by-use.json「{t["id"]} {t["name"]}」: prep 的 mats 漏了 {k}（「{it["name"]}」的第一支样片归在这一类）')
    return '\n'.join(out)


def check_uses(styles, errors):
    """data/by-use.json：每支有样片的编号正好归进一类。只在本仓库里查，用户在装好的 Skill 里自己加样片不用归类"""
    if not os.path.isfile(os.path.join(REPO_ROOT, 'site', 'build.py')):
        return
    w0, have, where, types = 'data/by-use.json', {r['id'] for r in styles if r['image']}, {}, set()
    try:
        groups = json.load(open(USE_PATH, encoding='utf-8'))['groups']
    except (OSError, ValueError, KeyError) as e:
        errors.append(f'{w0}: 读不了：{e}')
        return
    for g in groups:
        if not (g.get('name') and g.get('en') and g.get('types')):
            errors.append(f'{w0}: 有一组缺 name、en 或 types')
        for t in g.get('types', []):
            tid = t.get('id')
            if not (tid and t.get('name') and t.get('en') and t.get('samples')):
                errors.append(f'{w0}: 类型 {tid or t.get("name")} 缺 id、name、en 或 samples')
            if tid in types:
                errors.append(f'{w0}: 类型编号 {tid} 重复')
            types.add(tid)
            for x in t.get('samples', []):
                sid = x.get('id')
                if sid not in have:
                    errors.append(f'{w0}「{tid} {t.get("name")}」: {sid} 不存在或还没有样片')
                if sid in where:
                    errors.append(f'{w0}: {sid} 归了两次（{where[sid]} 和 {tid}），每支只归一类')
                if not (x.get('en_fit') or '').strip() or re.search('[\u4e00-\u9fff]', x['en_fit']):
                    errors.append(f'{w0}: {sid} 缺 en_fit（英文的「适合」短句，不能有中文）')
                where[sid] = tid
    for sid in sorted(have - set(where)):
        errors.append(f'{w0}: {sid} 还没归类，在合适的类型里加一行 {{"id": "{sid}", "en_fit": "…"}}')


def coverage(styles, tags):
    """T/G 技术类型 × 条目 × 样片 × 难度（从条目算出来）"""
    out = ['| 类型 | 难度 | 条目 | 有样片 |', '|---|---|---|---|']
    for cls in 'TG':
        out.append(f'| **{CLASS_NAME[cls]}** | | | |')
        for t in (t for t in tags['techniques'] if t['class'] == cls):
            rs = [r for r in styles if t['name'] in r['techniques']]
            ids = ' · '.join(f'[{r["id"]}](styles/{r["layer"]}.md#{r["id"]})' for r in rs) or '—'
            n = sum(1 for r in rs if r['image'])
            out.append(f'| {t["name"]} | {t["difficulty"]} | {ids} | {"是（%d）" % n if n else "否"} |')
    miss = sum(1 for t in tags['techniques'] if not any(t['name'] in r['techniques'] for r in styles))
    out += ['', f'{len(tags["techniques"])} 个类型中，{miss} 个还没有条目。']
    return '\n'.join(out)


def bundle_want():
    """仓库里要随 Skill 安装的文件：{在 Skill 里的相对路径: 内容}。不在本仓库里（Skill 单独安装）时返回 None"""
    if not all(os.path.isdir(os.path.join(REPO_ROOT, b)) for b in BUNDLE):
        return None
    try:
        out = subprocess.run(['git', '-C', REPO_ROOT, 'ls-files', '-z', '--', *BUNDLE], capture_output=True, check=True).stdout
    except (OSError, subprocess.CalledProcessError):
        return None
    files = [f for f in out.decode('utf-8').split('\0') if f]
    keep = [f for f in files if f not in BUNDLE_SKIP_FILES and os.path.isfile(os.path.join(REPO_ROOT, f)) and (
            PACK_ASSET_RE.match(f) or not f.lower().endswith(BUNDLE_SKIP_EXT) and not BUNDLE_SKIP_DIRS & set(f.split('/')[:-1]))]
    kept = set(keep)
    want = {}
    for f in keep:
        data = open(os.path.join(REPO_ROOT, f), 'rb').read()
        if f.endswith('.md'):
            data = relink(data.decode('utf-8'), f, kept).encode('utf-8')
        want[f] = data
    return want


def relink(text, src, kept):
    """拷进 Skill 的 .md 里的相对链接：目标也随 Skill 安装的，改成 Skill 里的相对路径；指向 Skill 本体的，改成相对 Skill；其余改成 GitHub 链接"""
    base = os.path.dirname(src)

    def fix(m):
        label, target = m.groups()
        if re.match(r'[a-z]+:', target) or target.startswith('#'):
            return m.group(0)
        path, sep, frag = target.partition('#')
        dest = os.path.normpath(os.path.join(base, path))
        if dest in kept or any(k.startswith(dest + '/') for k in kept):
            new = dest
        elif (dest + '/').startswith(SKILL_IN_REPO):
            new = dest[len(SKILL_IN_REPO):] or '.'
        else:                                     # 图片要用原始文件地址才显示得出来
            img = label.startswith('![') or (m.start() > 0 and m.string[m.start() - 1] == '!')
            return f'[{label}]({RAW_BASE if img else CODE_BASE}{dest}{sep}{frag})'
        rel = os.path.relpath(new, base) + ('/' if path.endswith('/') else '')
        return f'[{label}]({rel}{sep}{frag})'
    return MDLINK_RE.sub(fix, text)


def bundle_have():
    have = {}
    for b in BUNDLE:
        for d, dirs, files in os.walk(os.path.join(ROOT, b)):
            dirs[:] = [x for x in dirs if x not in ('node_modules', 'out', '__pycache__')]
            for f in files:
                p = os.path.join(d, f)
                have[os.path.relpath(p, ROOT).replace(os.sep, '/')] = p
    return have


def sync_bundle(check, errors):
    """把仓库的 samples/、packs/ 代码同步进 Skill；--check 时只核对"""
    want = bundle_want()
    if want is None:
        return None
    have = bundle_have()
    extra = sorted(set(have) - set(want))
    stale = sorted(f for f in want if f not in have or open(have[f], 'rb').read() != want[f])
    if check:
        if extra or stale:
            errors.append(f'Skill 里的 samples/、packs/ 和仓库不同步（{len(stale)} 个要更新、{len(extra)} 个多余，如 {(stale + extra)[0]}）：'
                          '先运行 python3 scripts/build_index.py')
        return len(want)
    for f in extra:
        os.remove(have[f])
    for f in stale:
        p = os.path.join(ROOT, f)
        os.makedirs(os.path.dirname(p), exist_ok=True)
        open(p, 'wb').write(want[f])
    for b in BUNDLE:                              # 删掉同步后变空的目录
        for d, _, _ in sorted(os.walk(os.path.join(ROOT, b)), key=lambda x: -len(x[0])):
            if not os.listdir(d):
                os.rmdir(d)
    return len(want)


def check_links(errors):
    anchors = {}
    md_files = []
    for d, dirs, files in os.walk(ROOT):
        dirs[:] = [x for x in dirs if x not in ('node_modules', 'out', '__pycache__')]
        for f in files:
            if f.endswith('.md'):
                p = os.path.join(d, f)
                md_files.append(p)
                anchors[p] = set(re.findall(r'<a id="([^"]+)"></a>', open(p, encoding='utf-8').read()))
    for p in md_files:
        text = FENCE_RE.sub('', open(p, encoding='utf-8').read())
        for _, target in MDLINK_RE.findall(text):
            if re.match(r'[a-z]+:', target):
                continue
            path, _, frag = target.partition('#')
            dest = os.path.normpath(os.path.join(os.path.dirname(p), path)) if path else p
            rel = os.path.relpath(p, ROOT)
            if not os.path.exists(dest):
                errors.append(f'{rel}: 链接目标不存在 {target}')
            elif frag and dest.endswith('.md') and frag not in anchors.get(dest, set()):
                heads = {h.strip().lower().replace(' ', '-') for h in re.findall(r'^#+ (.+)$', open(dest, encoding='utf-8').read(), re.M)}
                if frag.lower() not in heads:
                    errors.append(f'{rel}: 锚点不存在 {target}')


def check_versions(errors):
    """SKILL.md 的 version 是正本；skills/ 下各家插件清单（.claude-plugin、.codex-plugin）的 version 要和它一致"""
    m = re.search(r'^version:\s*(\S+)', open(os.path.join(ROOT, 'SKILL.md'), encoding='utf-8').read().split('\n---', 1)[0], re.M)
    if not m:
        errors.append('SKILL.md: frontmatter 缺 version（WorkBuddy 上传要求）')
        return
    for d in ('.claude-plugin', '.codex-plugin'):
        f = os.path.join(os.path.dirname(ROOT), d, 'plugin.json')
        if os.path.exists(f):
            v = json.load(open(f, encoding='utf-8')).get('version')
            if v != m.group(1):
                errors.append(f'skills/{d}/plugin.json: version {v} 和 SKILL.md 的 {m.group(1)} 不一致')


def check_lookups(errors):
    """风格包的 lookup.json（格式 5 定样式的查表）：15 个主角都有一行，部件在 sizes 里、在 pack.js 里，张力 1–3、节奏快中慢齐"""
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    from plan5 import LEADS, MOODS, PACES
    base = os.path.join(REPO_ROOT, 'packs') if os.path.isdir(os.path.join(REPO_ROOT, 'packs')) else os.path.join(ROOT, 'packs')
    for name in sorted(os.listdir(base)) if os.path.isdir(base) else []:
        d = os.path.join(base, name)
        if not os.path.exists(os.path.join(d, 'meta.json')):
            continue
        w = f'packs/{name}/lookup.json'
        f = os.path.join(d, 'lookup.json')
        if not os.path.exists(f):
            errors.append(f'{w}: 缺这个文件（格式 5 定样式的查表，规格见 making.md「样式查表」）')
            continue
        try:
            lk = json.load(open(f, encoding='utf-8'))
        except ValueError as x:
            errors.append(f'{w}: 不是合法的 JSON：{x}')
            continue
        src = ''
        for fn in ('pack.js', 'media_slots.js'):
            fp = os.path.join(d, fn)
            if os.path.exists(fp):
                src += '\n' + open(fp, encoding='utf-8').read()
        sizes = lk.get('sizes') if isinstance(lk.get('sizes'), dict) else {}
        for part, row in sizes.items():
            if not re.search(r'\b' + re.escape(part) + r'\b', src):
                errors.append(f'{w}: sizes 的部件 {part} 在 pack.js / media_slots.js 里找不到')
            if not isinstance(row, dict) or any(not isinstance(row.get(k), list) for k in ('top', 'mid', 'small')):
                errors.append(f'{w}: sizes.{part} 要有 top、mid、small 三个数组（o 的键）')
        lead = lk.get('lead') if isinstance(lk.get('lead'), dict) else {}
        miss = [x for x in LEADS if x not in lead]
        if miss:
            errors.append(f'{w}: lead 缺这几个主角：{"、".join(miss)}')
        for x, row in lead.items():
            parts = (row.get('part') or []) + (row.get('instead') or []) if isinstance(row, dict) else []
            if not parts:
                errors.append(f'{w}: lead「{x}」要写 part（包里有的部件）或 instead（代替的部件）')
            for p in parts:
                if p not in sizes:
                    errors.append(f'{w}: lead「{x}」的部件 {p} 不在 sizes 里')
        mo = lk.get('motion') if isinstance(lk.get('motion'), dict) else {}
        ten = mo.get('tension') if isinstance(mo.get('tension'), dict) else {}
        for k in ('1', '2', '3'):
            b = ten.get(k)
            if not (isinstance(b, dict) and isinstance(b.get('min'), (int, float)) and isinstance(b.get('max'), (int, float))
                    and b['min'] <= b['max']):
                errors.append(f'{w}: motion.tension.{k} 要写 min、max（每格秒数，min ≤ max）')
        if sorted((mo.get('pace') or {}).keys()) != sorted(PACES):
            errors.append(f'{w}: motion.pace 要写快、中、慢三档的倍数')
        if sorted((mo.get('mood') or {}).keys()) != sorted(MOODS):
            errors.append(f'{w}: motion.mood 要写紧、松、稳、扬四种')


SHOT_GROUPS = ('开场', '讲解', '画面', '数据', '对比', '收尾', '叠加')


def check_shots(errors):
    """官方风格包 meta.json 的 shots（介绍页的分镜名单和样帧墙用）：和 parts 里的分镜一一对应，每种都在完整演示片里出现过。
    只在本仓库里查（用户自建的包不写 shots）"""
    repo = os.path.dirname(os.path.dirname(ROOT))
    if not os.path.exists(os.path.join(repo, 'site', 'build.py')):
        return
    for f in sorted(glob.glob(os.path.join(repo, 'packs', '*', 'meta.json'))):
        d = os.path.dirname(f)
        w = f'packs/{os.path.basename(d)}/meta.json'
        m = json.load(open(f, encoding='utf-8'))
        shots = m.get('shots') or []
        if not shots:
            errors.append(f'{w}: 没写 shots（每种分镜一条：part、name、en、group、use、en_use，上墙的加 wall）')
            continue
        if not (isinstance(m.get('pitch'), list) and len(m['pitch']) == 2 and all(m['pitch'])):
            errors.append(f'{w}: 没写 pitch（页面上的一段介绍，[中文, 英文]）')
        want = sorted(p[0].replace('（叠加）', '') for p in m['parts'] if len(p) > 2 and p[2] == 'seg' and '（媒体' not in p[0])
        have = sorted(s.get('name', '') for s in shots)
        if want != have:
            errors.append(f'{w}: shots 和 parts 的分镜对不上：{"、".join(sorted(set(want) ^ set(have))) or "有重名或缺项"}')
        segs = json.load(open(os.path.join(d, 'demo', 'segments.json'), encoding='utf-8'))['segs']
        shown = {s['part'] for s in segs} | {o['part'] for s in segs for o in s.get('over') or []}
        seen = set()
        for s in shots:
            k = s.get('part', '')
            miss = [x for x in ('part', 'name', 'en', 'group', 'use', 'en_use') if not s.get(x)]
            if miss:
                errors.append(f'{w}: shots「{k}」缺 {"、".join(miss)}')
            if k in seen:
                errors.append(f'{w}: shots 的 {k} 写了两次')
            seen.add(k)
            if k not in shown:
                errors.append(f'{w}: shots 的 {k} 在 demo/segments.json 里没出现')
            if s.get('group') and s['group'] not in SHOT_GROUPS:
                errors.append(f'{w}: shots「{k}」的 group 只能是 {"、".join(SHOT_GROUPS)}')
            if not 0 < s.get('at', .5) < 1:
                errors.append(f'{w}: shots「{k}」的 at 是占这一段的比例，要在 0 和 1 之间')
        if not any(s.get('wall') for s in shots):
            errors.append(f'{w}: shots 里没有上墙的（wall: true）')


def run_tests(errors):
    """scripts/tests/ 下的离线测试（check_plan.py 等），只用标准库"""
    import io
    import unittest
    here = os.path.dirname(os.path.abspath(__file__))
    suite = unittest.defaultTestLoader.discover(os.path.join(here, 'tests'), top_level_dir=os.path.join(here, 'tests'))
    res = unittest.TextTestRunner(stream=io.StringIO(), verbosity=0).run(suite)
    for case, tb in res.failures + res.errors:
        errors.append(f'scripts/tests：{case.id()} 没通过：{tb.strip().splitlines()[-1]}')


def main():
    check = '--check' in sys.argv
    errors = []
    styles, tags = parse(errors)
    data = json.dumps({'count': len(styles), 'styles': styles}, ensure_ascii=False, indent=1) + '\n'
    index = open(INDEX_PATH, encoding='utf-8').read()
    new_index = index
    if CAT_START not in new_index or CAT_END not in new_index:
        errors.append('index.md: 缺少风格目录的起止标记')
    else:
        head, rest = new_index.split(CAT_START, 1)
        _, tail = rest.split(CAT_END, 1)
        new_index = f'{head}{CAT_START}\n{catalog(styles, tags)}\n{CAT_END}{tail}'
    if MEDIA_START not in new_index or MEDIA_END not in new_index:
        errors.append('index.md: 缺少素材兼容速查表的起止标记')
    else:
        head, rest = new_index.split(MEDIA_START, 1)
        _, tail = rest.split(MEDIA_END, 1)
        new_index = f'{head}{MEDIA_START}\n{media_compat_table(styles, tags)}\n{MEDIA_END}{tail}'
    if MAT_START not in new_index or MAT_END not in new_index:
        errors.append('index.md: 缺少「按手上的材料找样片」的起止标记')
    else:
        head, rest = new_index.split(MAT_START, 1)
        _, tail = rest.split(MAT_END, 1)
        new_index = f'{head}{MAT_START}\n{material_table(styles, errors)}\n{MAT_END}{tail}'
    if PREP_START not in new_index or PREP_END not in new_index:
        errors.append('index.md: 缺少「按想做的片子备材料」的起止标记')
    else:
        head, rest = new_index.split(PREP_START, 1)
        _, tail = rest.split(PREP_END, 1)
        new_index = f'{head}{PREP_START}\n{prep_table(errors)}\n{PREP_END}{tail}'
    tmd = open(TAGS_MD_PATH, encoding='utf-8').read()
    if TECH_START not in tmd or TECH_END not in tmd:
        errors.append('tags.md: 缺少技术类型表的起止标记')
        new_tmd = tmd
    else:
        head, rest = tmd.split(TECH_START, 1)
        _, tail = rest.split(TECH_END, 1)
        new_tmd = f'{head}{TECH_START}\n{coverage(styles, tags)}\n{TECH_END}{tail}'
    if check:
        if new_tmd != tmd:
            errors.append('tags.md 的技术类型表不是最新的：先运行 python3 scripts/build_index.py')
        if not os.path.exists(JSON_PATH) or open(JSON_PATH, encoding='utf-8').read() != data:
            errors.append('data/styles.json 不是最新的：先运行 python3 scripts/build_index.py')
        if new_index != index:
            errors.append('index.md 的风格目录、材料表、准备表或素材兼容速查表不是最新的：先运行 python3 scripts/build_index.py')
    else:
        open(JSON_PATH, 'w', encoding='utf-8').write(data)
        open(INDEX_PATH, 'w', encoding='utf-8').write(new_index)
        open(TAGS_MD_PATH, 'w', encoding='utf-8').write(new_tmd)
    bundled = sync_bundle(check, errors)
    check_uses(styles, errors)
    check_links(errors)
    check_versions(errors)
    check_lookups(errors)
    check_shots(errors)
    run_tests(errors)
    if errors:
        print(f'发现 {len(errors)} 个问题：')
        for e in errors:
            print(' -', e)
        sys.exit(1)
    print(f'通过：{len(styles)} 种风格，{sum(1 for r in styles if r["image"])} 种已有样片' + ('' if check else '，已写入 data/styles.json 和 index.md 目录')
          + ('' if bundled is None else f'；随 Skill 安装的样片和风格包代码 {bundled} 个文件' + ('' if check else '已同步')))


if __name__ == '__main__':
    main()
