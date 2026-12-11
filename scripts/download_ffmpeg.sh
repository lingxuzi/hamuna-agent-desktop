#!/usr/bin/env bash
# 把 ffmpeg / ffprobe 静态二进制装进 src-tauri/binaries/，命名遵循 Tauri 的
# externalBin 约定（<name>-<target-triple>[.exe]）。
#
# 为什么随包而不是要求用户装：视频拼接（`hamuna media concat`）是产品能力，
# 不能因为用户系统没装 ffmpeg 就不可用。本项目红线：不依赖用户系统运行时。
#
# 为什么是 ffmpeg 而不是纯 JS：见 src/server/utils/videoConcat.ts 头部注释
# （纯 JS 只能 -c copy，混分辨率时静默产出错乱画面）。
#
# 来源：
#   macOS          —— ffmpeg.martin-riedl.de 的静态构建，每个平台版本化 URL
#                     旁挂 `.sha256`，可校验且可复现（它不发 Windows）。
#   Windows / Linux —— BtbN/FFmpeg-Builds 的 gpl 构建。release 根目录有
#                     `checksums.sha256` 一并校验，一次下载同时拿到 ffmpeg 与 ffprobe。
#
# 许可证提示：上面两家都是 GPL 构建（含 libx264）。作为独立可执行文件随包分发、
# 经子进程调用，属于"聚合"而非链接；发行包里需同时附上 ffmpeg 的 LICENSE。
# 若要换成 LGPL 构建，代价是失去 libx264 —— 那就没法编码 H.264 了。
#
# 用法：
#   ./scripts/download_ffmpeg.sh                       # 按宿主平台下载
#   ./scripts/download_ffmpeg.sh --target aarch64-apple-darwin
#   ./scripts/download_ffmpeg.sh --force               # 已存在也重下
#   ./scripts/download_ffmpeg.sh --clean               # 先删掉已有文件
#
# 环境变量：
#   HAMUNA_SKIP_FFMPEG_DOWNLOAD=1  —— 直接退出 0（无网 CI / 已有系统 ffmpeg 的开发机）

set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
BINARIES_DIR="${PROJECT_DIR}/src-tauri/binaries"

RED='\033[0;31m'; GREEN='\033[0;32m'; YELLOW='\033[1;33m'; BLUE='\033[0;34m'; NC='\033[0m'
log_info()  { echo -e "${BLUE}[ffmpeg]${NC} $1"; }
log_ok()    { echo -e "${GREEN}[ffmpeg]${NC} $1"; }
log_warn()  { echo -e "${YELLOW}[ffmpeg]${NC} $1"; }
log_error() { echo -e "${RED}[ffmpeg]${NC} $1"; }

# ── 参数 ──────────────────────────────────────────────────────────────────

TARGET=""
FORCE=false
CLEAN=false

while [[ $# -gt 0 ]]; do
    case "$1" in
        --target) TARGET="$2"; shift 2 ;;
        --force)  FORCE=true; shift ;;
        --clean)  CLEAN=true; shift ;;
        --help|-h) sed -n '2,32p' "$0"; exit 0 ;;
        *) log_error "未知参数: $1"; exit 1 ;;
    esac
done

if [[ "${HAMUNA_SKIP_FFMPEG_DOWNLOAD:-}" == "1" ]]; then
    log_warn "HAMUNA_SKIP_FFMPEG_DOWNLOAD=1，跳过 ffmpeg 下载"
    exit 0
fi

# ── 平台映射 ──────────────────────────────────────────────────────────────
#
# 每个 triple 映射到：来源站点、远端平台标识、归档内二进制所在路径模式。

if [[ -z "$TARGET" ]]; then
    case "$(uname -s)-$(uname -m)" in
        Darwin-arm64)  TARGET="aarch64-apple-darwin" ;;
        Darwin-x86_64) TARGET="x86_64-apple-darwin" ;;
        Linux-x86_64)  TARGET="x86_64-unknown-linux-gnu" ;;
        Linux-aarch64|Linux-arm64) TARGET="aarch64-unknown-linux-gnu" ;;
        *) log_error "无法识别宿主平台，请用 --target 指定"; exit 1 ;;
    esac
fi

case "$TARGET" in
    aarch64-apple-darwin)      SOURCE="riedl"; RIDEL_PLATFORM="macos/arm64"; EXE_SUFFIX="" ;;
    x86_64-apple-darwin)       SOURCE="riedl"; RIDEL_PLATFORM="macos/amd64"; EXE_SUFFIX="" ;;
    x86_64-unknown-linux-gnu)  SOURCE="btbn";  BTBN_PATTERN='-linux64-gpl\.tar\.xz$'; EXE_SUFFIX="" ;;
    aarch64-unknown-linux-gnu) SOURCE="btbn";  BTBN_PATTERN='-linuxarm64-gpl\.tar\.xz$'; EXE_SUFFIX="" ;;
    # Windows 两个架构都走 BtbN。
    #
    # 一度想用 gyan.dev essentials（106MB/个，BtbN 的 win64 是 173MB/个），
    # 2026-12-04 实测否掉了：gyan 单连接 ~11KB/s，119MB 要三小时，构建脚本
    # 不可用；BtbN 走 GitHub CDN 实测 18MB/s，11 秒下完。体积小 39% 换三小时
    # 等待不划算。两者都是 GPL 构建、都含 libx264。
    x86_64-pc-windows-msvc)    SOURCE="btbn";  BTBN_PATTERN='-win64-gpl\.zip$'; EXE_SUFFIX=".exe" ;;
    aarch64-pc-windows-msvc)   SOURCE="btbn";  BTBN_PATTERN='-winarm64-gpl\.zip$'; EXE_SUFFIX=".exe" ;;
    *) log_error "不支持的 target triple: $TARGET"; exit 1 ;;
esac

FFMPEG_OUT="${BINARIES_DIR}/ffmpeg-${TARGET}${EXE_SUFFIX}"
FFPROBE_OUT="${BINARIES_DIR}/ffprobe-${TARGET}${EXE_SUFFIX}"

# ── 预检 ──────────────────────────────────────────────────────────────────

for cmd in curl; do
    command -v "$cmd" &>/dev/null || { log_error "缺少必需工具: $cmd"; exit 1; }
done
# 校验工具：macOS 自带 shasum、Linux 自带 sha256sum，两条都接受。
if command -v shasum &>/dev/null; then
    sha256_of() { shasum -a 256 "$1" | awk '{print $1}'; }
elif command -v sha256sum &>/dev/null; then
    sha256_of() { sha256sum "$1" | awk '{print $1}'; }
else
    log_error "缺少 SHA-256 工具（shasum 或 sha256sum）"
    exit 1
fi

case "$SOURCE" in
    riedl) command -v unzip &>/dev/null || { log_error "缺少必需工具: unzip"; exit 1; } ;;
    btbn)
        if [[ "$BTBN_PATTERN" == *zip* ]]; then
            command -v unzip &>/dev/null || { log_error "缺少必需工具: unzip"; exit 1; }
        else
            command -v tar &>/dev/null || { log_error "缺少必需工具: tar"; exit 1; }
        fi
        ;;
esac

mkdir -p "$BINARIES_DIR"
# 清掉上次被 kill 留下的 per-PID 临时文件（Tauri externalBin 按精确文件名匹配，
# 这些是惰性的，但不清会一直堆）。
rm -f "${BINARIES_DIR}"/ffmpeg-*.tmp.* "${BINARIES_DIR}"/ffprobe-*.tmp.* 2>/dev/null || true

if [[ "$CLEAN" == true ]]; then
    log_info "清理已有 ffmpeg/ffprobe ($TARGET)..."
    rm -f "$FFMPEG_OUT" "$FFPROBE_OUT"
fi

# ── 已就绪短路 ────────────────────────────────────────────────────────────
#
# 只查"文件存在"不够：上次下载中断可能留下截断的文件。跑一次 -version 确认
# 它真的是能执行的 ffmpeg。宿主架构不匹配时这里会失败 → 重新下载，行为正确。

verify_binary() {
    local bin="$1" name="$2"
    [[ -f "$bin" ]] || return 1
    # 静态 ffmpeg / ffprobe 不可能小于 10MB —— 拦截断文件。
    [[ $(wc -c < "$bin") -gt 10485760 ]] || return 1
    # 能执行就真跑一次（架构不匹配会失败，此时信任上面的体积检查 ——
    # 在 Linux 上准备 macOS 产物属于正常场景，不能因此判成损坏）。
    "$bin" -hide_banner -version 2>/dev/null | head -1 | grep -qi "$name version" || return 0
}

if [[ "$FORCE" != true && -f "$FFMPEG_OUT" && -f "$FFPROBE_OUT" ]]; then
    if verify_binary "$FFMPEG_OUT" ffmpeg && verify_binary "$FFPROBE_OUT" ffprobe; then
        log_ok "ffmpeg/ffprobe ($TARGET) 已就绪，跳过下载（--force 可重下）"
        exit 0
    fi
    log_warn "已有文件校验不通过，重新下载"
fi

# ── 下载 + 校验 ───────────────────────────────────────────────────────────

TMP_DIR=$(mktemp -d)
trap 'rm -rf "$TMP_DIR"' EXIT

# 把归档解到 $TMP_DIR/extract。zip 与 tar.xz 两种都要支持：
# macOS 走 zip，Windows / Linux 走 BtbN（zip / tar.xz）。
extract_archive() {
    local archive="$1"
    rm -rf "$TMP_DIR/extract"; mkdir -p "$TMP_DIR/extract"
    case "$archive" in
        *.zip)    unzip -oq "$archive" -d "$TMP_DIR/extract" ;;
        *.tar.xz) tar -xJf "$archive" -C "$TMP_DIR/extract" ;;
        *) log_error "不认识的归档格式: $archive"; return 1 ;;
    esac
}

# 从已解包的目录里抽出指定二进制并安装到目标路径（原子 mv）。
install_binary() {
    local bin_name="$1" dest="$2"
    local found
    found=$(find "$TMP_DIR/extract" -type f -name "${bin_name}${EXE_SUFFIX}" -print -quit)
    if [[ -z "$found" ]]; then
        log_error "归档里找不到 ${bin_name}${EXE_SUFFIX}"
        log_error "  解包内容: $(find "$TMP_DIR/extract" -maxdepth 3 -type f | head -8 | tr '\n' ' ')"
        return 1
    fi
    local tmp_dest="${dest}.tmp.$$"
    cp "$found" "$tmp_dest"
    chmod +x "$tmp_dest"
    mv -f "$tmp_dest" "$dest"
}

if [[ "$SOURCE" == "riedl" ]]; then
    for pair in "ffmpeg:${FFMPEG_OUT}" "ffprobe:${FFPROBE_OUT}"; do
        bin_name="${pair%%:*}"; dest="${pair#*:}"

        # 先把 redirect/latest 解析成版本化 URL —— 只有版本化 URL 旁边有 .sha256，
        # 而且它把"这次下到的到底是哪个构建"钉死，不随上游发版漂移。
        redirect_url="https://ffmpeg.martin-riedl.de/redirect/latest/${RIDEL_PLATFORM}/release/${bin_name}.zip"
        versioned_url=$(curl -sSL --retry 3 --retry-delay 2 --max-time 60 \
            -o /dev/null -w '%{url_effective}' "$redirect_url" 2>/dev/null || true)
        if [[ -z "$versioned_url" || "$versioned_url" == "$redirect_url" ]]; then
            log_error "解析 ${bin_name} 下载地址失败: $redirect_url"
            exit 1
        fi

        log_info "下载 ${bin_name}（$(basename "$(dirname "$versioned_url")")）..."
        if ! curl -fsSL --retry 3 --retry-delay 2 --max-time 600 \
                -o "${TMP_DIR}/${bin_name}.zip" "$versioned_url"; then
            log_error "下载失败: $versioned_url"
            exit 1
        fi

        expected=$(curl -fsSL --retry 3 --retry-delay 2 --max-time 60 \
            "${versioned_url}.sha256" 2>/dev/null | awk '{print $1}' || true)
        if [[ ! "$expected" =~ ^[a-fA-F0-9]{64}$ ]]; then
            log_error "校验文件格式异常（期望 64 位十六进制，实得: '${expected:0:80}'）"
            exit 1
        fi
        actual=$(sha256_of "${TMP_DIR}/${bin_name}.zip")
        if [[ "$expected" != "$actual" ]]; then
            log_error "SHA-256 不匹配！"
            log_error "  期望: $expected"
            log_error "  实得: $actual"
            exit 1
        fi
        log_ok "${bin_name} SHA-256 校验通过"

        extract_archive "${TMP_DIR}/${bin_name}.zip"
        install_binary "$bin_name" "$dest"
        log_ok "已安装 $(basename "$dest")"
    done
else
    # BtbN：release 根目录的 checksums.sha256 覆盖同批所有资产。
    #
    # 归档名不再写死 `ffmpeg-master-latest-<plat>-gpl.*` 别名：上游会时有时无
    # （2026-12-10 实测别名 URL 404）。checksums 每行是 `<sha256>  <真名>`，
    # 按平台模式挑出当前 master 构建的唯一一行，名字和校验值一并拿到；
    # 挑不到就 fail-closed，绝不下载一个不知道校验值的 165MB 二进制。
    base="https://github.com/FFmpeg-Builds/FFmpeg-Builds/releases/latest/download"
    checksums=$(curl -fsSL --retry 3 --retry-delay 2 --max-time 120 \
        "${base}/checksums.sha256" 2>/dev/null || true)
    # 模式经 env 传给 awk 而非 `-v p=...`：awk 的 -v 会吃掉单反斜杠（`\.` → `.`
    # 并打 warning），文件名后缀里的字面点就不能保证只匹配点。
    line=$(echo "$checksums" | BTBN_PATTERN="$BTBN_PATTERN" awk '$2 ~ ENVIRON["BTBN_PATTERN"] {print; exit}')
    BTBN_ASSET=$(echo "$line" | awk '{print $2}')
    expected=$(echo "$line" | awk '{print $1}')
    if [[ -z "$BTBN_ASSET" || ! "$expected" =~ ^[a-fA-F0-9]{64}$ ]]; then
        log_error "checksums.sha256 里找不到匹配 ${BTBN_PATTERN} 的归档"
        log_error "  上游可能再次改了命名，见 https://github.com/FFmpeg-Builds/FFmpeg-Builds/releases"
        exit 1
    fi
    log_info "选中 ${BTBN_ASSET}"

    log_info "下载 ${BTBN_ASSET}..."
    if ! curl -fsSL --retry 3 --retry-delay 2 --max-time 900 \
            -o "${TMP_DIR}/${BTBN_ASSET}" "${base}/${BTBN_ASSET}"; then
        log_error "下载失败: ${base}/${BTBN_ASSET}"
        exit 1
    fi

    actual=$(sha256_of "${TMP_DIR}/${BTBN_ASSET}")
    if [[ "$expected" != "$actual" ]]; then
        log_error "SHA-256 不匹配！期望 $expected，实得 $actual"
        exit 1
    fi
    log_ok "归档 SHA-256 校验通过"

    extract_archive "${TMP_DIR}/${BTBN_ASSET}"
    install_binary ffmpeg "$FFMPEG_OUT"
    install_binary ffprobe "$FFPROBE_OUT"

    # GPL 构建要求随分发附许可证。放在 binaries/ 下，发行时随资源一起进包。
    license=$(find "$TMP_DIR/extract" -type f -name "LICENSE*" -print -quit)
    if [[ -n "$license" ]]; then
        cp "$license" "${BINARIES_DIR}/FFMPEG-LICENSE.txt"
        log_ok "已安装 FFMPEG-LICENSE.txt"
    else
        log_warn "归档里没有 LICENSE，发行前请按 https://ffmpeg.org/legal.html 手工补 FFMPEG-LICENSE.txt"
    fi
fi

log_ok "ffmpeg/ffprobe ($TARGET) 安装完成："
log_ok "  $FFMPEG_OUT"
log_ok "  $FFPROBE_OUT"
