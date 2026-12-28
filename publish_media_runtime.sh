#!/bin/bash
# 把 媒体运行时归档发布到 Cloudflare R2。
#
# 与 publish_release.sh 分离：运行时产物独立于 App 版本，发错/漏发时可以
# 单独重发，不用重打一个 700MB 的安装包。
#
# 与 publish_managed_codex_runtime.sh 的区别：**没有签名段**。媒体运行时的信任根
# 是仓库内的 src/shared/media-runtime.json（编译期进产物），所以这里只负责
# 「把已验证的字节原样搬上去，并回读确认」。
#
# 最关键的一条：上传前 MUST 校验本地产物的 sha256/sizeBytes 与锁文件逐字节一致。
# 不一致时传上去的是「客户端一定校验失败」的东西 —— 用户点下载、等 10 分钟、
# 最后报 sha 不匹配，是这条流水线能造成的最坏体验。

set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ENV_FILE="${PROJECT_DIR}/.env"
LOCK_FILE="${PROJECT_DIR}/src/shared/media-runtime.json"
# R2_BUCKET / DOWNLOAD_BASE_URL 在 `source .env` 之后才解析（见 [2/6]）：
# 提前求值会让 .env 里的值永远不生效，回读校验打到一个本机解析不到的域名上。
DEFAULT_OUT_DIR="${PROJECT_DIR}/dist/media"

RED='\033[0;31m'; GREEN='\033[0;32m'; YELLOW='\033[1;33m'; BLUE='\033[0;34m'; CYAN='\033[0;36m'; NC='\033[0m'

PLATFORMS=""
OUT_DIR="$DEFAULT_OUT_DIR"
YES=0
NO_PURGE=0
NO_VERIFY=0
FORCE_REPUBLISH=0
RCLONE_CONFIG=""

usage() {
    cat <<EOF
用法: ./publish_media_runtime.sh [options]

上传到: ${DOWNLOAD_BASE_URL:-https://pub-2d5b7e0153e94f999bdfea020fb31629.r2.dev}/runtimes/media/<version>/

选项:
  --platforms LIST      逗号分隔的平台键；默认 = 锁文件里的全部条目
  --out DIR             本地产物目录。默认 dist/media
  --force-republish     允许覆盖远端已存在的同一版本文件
  -y, --yes             跳过交互确认
  --no-purge            跳过 Cloudflare CDN 缓存清除
  --no-verify           跳过上传后的 HEAD 回读校验
  -h, --help

.env 必需: R2_ACCESS_KEY_ID / R2_SECRET_ACCESS_KEY / R2_ACCOUNT_ID
.env 推荐: CF_ZONE_ID / CF_API_TOKEN
EOF
}

require_command() {
    if ! command -v "$1" >/dev/null 2>&1; then
        echo -e "${RED}错误: 缺少 $1${NC}"; echo "$2"; exit 1
    fi
}

cleanup() { [ -n "$RCLONE_CONFIG" ] && rm -f "$RCLONE_CONFIG" 2>/dev/null || true; }
trap cleanup EXIT INT TERM

while [ "$#" -gt 0 ]; do
    case "$1" in
        --platforms)       PLATFORMS="${2:-}"; shift 2 ;;
        --out)             OUT_DIR="${2:-}"; [[ "$OUT_DIR" == /* ]] || OUT_DIR="${PROJECT_DIR}/${OUT_DIR}"; OUT_DIR="${OUT_DIR%/}"; shift 2 ;;
        --force-republish) FORCE_REPUBLISH=1; shift ;;
        -y|--yes)          YES=1; shift ;;
        --no-purge)        NO_PURGE=1; shift ;;
        --no-verify)       NO_VERIFY=1; shift ;;
        -h|--help)         usage; exit 0 ;;
        *)                 echo -e "${RED}未知参数: $1${NC}"; usage; exit 1 ;;
    esac
done

require_command node "请先安装 Node.js。"
require_command rclone "macOS 可执行: brew install rclone"
require_command curl "请先安装 curl。"
require_command shasum "shasum 随 macOS / coreutils 提供。"

VERSION=$(node -e 'const l=require(process.argv[1]);process.stdout.write(l.version)' "$LOCK_FILE")
if [[ ! "$VERSION" =~ ^[0-9A-Za-z][0-9A-Za-z._-]*$ ]]; then
    echo -e "${RED}错误: 锁文件 version 不能作为 URL 段: ${VERSION}${NC}"; exit 1
fi

if [ -z "$PLATFORMS" ]; then
    PLATFORMS=$(node -e 'const l=require(process.argv[1]);process.stdout.write(Object.keys(l.artifacts).join(","))' "$LOCK_FILE")
fi
if [ -z "$PLATFORMS" ]; then
    echo -e "${RED}错误: 锁文件里没有任何产物条目 —— 先跑 scripts/package_media_runtime.mjs${NC}"; exit 1
fi

echo ""
echo -e "${CYAN}媒体运行时发布${NC}  version=${BLUE}${VERSION}${NC}  platforms=${BLUE}${PLATFORMS}${NC}"
echo ""

echo -e "${BLUE}[1/6] 校验本地产物与锁文件一致...${NC}"
IFS=',' read -r -a PLATFORM_ARRAY <<< "$PLATFORMS"
for p in "${PLATFORM_ARRAY[@]}"; do
    file="${OUT_DIR}/${p}.tar.zst"
    if [ ! -f "$file" ]; then
        echo -e "${RED}错误: 缺产物 ${file}（先跑 node scripts/package_media_runtime.mjs --platform ${p}）${NC}"; exit 1
    fi
    expected_sha=$(node -e 'const l=require(process.argv[1]);const a=l.artifacts[process.argv[2]];if(!a){process.exit(3)}process.stdout.write(a.sha256)' "$LOCK_FILE" "$p") || {
        echo -e "${RED}错误: 锁文件里没有 ${p} 的条目${NC}"; exit 1; }
    expected_size=$(node -e 'const l=require(process.argv[1]);process.stdout.write(String(l.artifacts[process.argv[2]].sizeBytes))' "$LOCK_FILE" "$p")
    actual_size=$(wc -c < "$file" | tr -d ' ')
    actual_sha=$(shasum -a 256 "$file" | awk '{print $1}')
    if [ "$actual_size" != "$expected_size" ] || [ "$actual_sha" != "$expected_sha" ]; then
        echo -e "${RED}错误: ${p} 产物与锁文件不一致 —— 客户端会校验失败${NC}"
        echo "  锁文件: ${expected_size} bytes / ${expected_sha}"
        echo "  本地:   ${actual_size} bytes / ${actual_sha}"
        exit 1
    fi
    echo -e "  ${GREEN}✓${NC} ${p} ($((expected_size / 1024 / 1024)) MB)"
done

echo -e "${BLUE}[2/6] 加载配置...${NC}"
if [ ! -f "$ENV_FILE" ]; then echo -e "${RED}错误: 缺少 ${ENV_FILE}${NC}"; exit 1; fi
set +u; set -a; # shellcheck disable=SC1090
source "$ENV_FILE"; set +a; set -u
if [ -z "${R2_ACCESS_KEY_ID:-}" ] || [ -z "${R2_SECRET_ACCESS_KEY:-}" ] || [ -z "${R2_ACCOUNT_ID:-}" ]; then
    echo -e "${RED}错误: R2_ACCESS_KEY_ID / R2_SECRET_ACCESS_KEY / R2_ACCOUNT_ID 不完整${NC}"; exit 1
fi
echo -e "${GREEN}✓${NC}"

# .env 允许覆盖 R2_BUCKET / DOWNLOAD_BASE_URL（发布脚本与 App 共用同一组变量）。
# 必须在 source 之后解析：提前 `${VAR:-默认}` 会让 .env 里的值静默失效，
# 于是一次本该只读本地的回读校验打到了一个解析不了的公网域名。
# 真实桶名是 hamuna-agent（见 .github/workflows/*-release.yml 的同名默认值）。
# 旧默认 hamuna-releases 是 2026 年改桶前的残留，S3 会直接回 NoSuchBucket。
R2_BUCKET="${R2_BUCKET:-hamuna-agent}"
DOWNLOAD_BASE_URL="${DOWNLOAD_BASE_URL:-https://pub-2d5b7e0153e94f999bdfea020fb31629.r2.dev}"
DOWNLOAD_BASE_URL="$(printf '%s' "$DOWNLOAD_BASE_URL" | tr -d '[:space:]')"
DOWNLOAD_BASE_URL="${DOWNLOAD_BASE_URL%/}"
R2_TARGET="r2:${R2_BUCKET}/runtimes/media/${VERSION}/"
PUBLIC_BASE_URL="${DOWNLOAD_BASE_URL}/runtimes/media/${VERSION}"

if [ "$FORCE_REPUBLISH" -ne 1 ]; then
    echo -e "${BLUE}[3/6] 确认远端未占用...${NC}"
    for p in "${PLATFORM_ARRAY[@]}"; do
        url="${PUBLIC_BASE_URL}/${p}.tar.zst"
        code=$(curl -sS -o /dev/null -w "%{http_code}" -I "$url" || echo "000")
        case "$code" in
            404) echo -e "  ${GREEN}✓${NC} ${p} 可用" ;;
            200) echo -e "${RED}错误: 远端已存在 ${url}${NC}"; echo "确认要覆盖时加 --force-republish。"; exit 1 ;;
            *)   echo -e "${RED}错误: 无法确认 ${url} 状态（HTTP ${code}）${NC}"; exit 1 ;;
        esac
    done
else
    echo -e "${BLUE}[3/6] --force-republish，跳过占用检查${NC}"
fi

echo ""
echo -e "  ${CYAN}将上传到:${NC} ${PUBLIC_BASE_URL}/"
for p in "${PLATFORM_ARRAY[@]}"; do
    echo -e "    • ${p}.tar.zst ($(du -h "${OUT_DIR}/${p}.tar.zst" | cut -f1))"
done
echo ""
if [ "$YES" -ne 1 ]; then
    read -p "确认上传? (Y/n): " -n 1 -r; echo ""
    if [[ $REPLY =~ ^[Nn]$ ]]; then echo -e "${RED}已取消${NC}"; exit 1; fi
fi

echo ""
echo -e "${BLUE}[4/6] 上传...${NC}"
RCLONE_CONFIG=$(mktemp); chmod 600 "$RCLONE_CONFIG"
cat > "$RCLONE_CONFIG" <<EOF
[r2]
type = s3
provider = Cloudflare
access_key_id = ${R2_ACCESS_KEY_ID}
secret_access_key = ${R2_SECRET_ACCESS_KEY}
endpoint = https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com
acl = private
EOF
COPY_ARGS=(--config="$RCLONE_CONFIG" copy "${OUT_DIR}/" "$R2_TARGET" --s3-no-check-bucket --progress --include "*.tar.zst")
if [ "$FORCE_REPUBLISH" -ne 1 ]; then COPY_ARGS+=(--immutable); fi
rclone "${COPY_ARGS[@]}"
echo -e "${GREEN}✓ 已上传${NC}"

if [ "$NO_PURGE" -eq 0 ] && [ -n "${CF_ZONE_ID:-}" ] && [ -n "${CF_API_TOKEN:-}" ]; then
    echo -e "${BLUE}[5/6] 清除 CDN 缓存...${NC}"
    PURGE_JSON='{"files":['
    first=1
    for p in "${PLATFORM_ARRAY[@]}"; do
        if [ "$first" -eq 1 ]; then first=0; else PURGE_JSON+=','; fi
        PURGE_JSON+="\"${PUBLIC_BASE_URL}/${p}.tar.zst\""
    done
    PURGE_JSON+=']}'
    resp=$(curl -s -X POST "https://api.cloudflare.com/client/v4/zones/${CF_ZONE_ID}/purge_cache" \
        -H "Authorization: Bearer ${CF_API_TOKEN}" -H "Content-Type: application/json" -d "$PURGE_JSON")
    if echo "$resp" | grep -q '"success":true'; then
        echo -e "${GREEN}✓${NC}"
    else
        echo -e "${YELLOW}⚠️ 缓存清除可能失败: $(echo "$resp" | head -c 200)${NC}"
    fi
else
    echo -e "${BLUE}[5/6] 跳过 CDN 缓存清除${NC}"
fi

if [ "$NO_VERIFY" -eq 0 ]; then
    echo -e "${BLUE}[6/6] HEAD 回读校验 Content-Length...${NC}"
    failed=0
    for p in "${PLATFORM_ARRAY[@]}"; do
        url="${PUBLIC_BASE_URL}/${p}.tar.zst"
        expected=$(wc -c < "${OUT_DIR}/${p}.tar.zst" | tr -d ' ')
        actual=$(curl -sS -I "$url" | tr -d '\r' | awk 'tolower($1)=="content-length:"{print $2}' | tail -1)
        if [ "$actual" = "$expected" ]; then
            echo -e "  ${GREEN}✓${NC} ${p} (${actual} bytes)"
        else
            echo -e "  ${RED}✗${NC} ${p}: 期望 ${expected}，远端 ${actual:-无 Content-Length}"
            failed=1
        fi
    done
    if [ "$failed" -ne 0 ]; then echo -e "${RED}回读校验失败${NC}"; exit 1; fi
else
    echo -e "${BLUE}[6/6] 跳过回读校验${NC}"
fi

echo ""
echo -e "${GREEN}发布完成${NC}  ${PUBLIC_BASE_URL}/"
echo ""
