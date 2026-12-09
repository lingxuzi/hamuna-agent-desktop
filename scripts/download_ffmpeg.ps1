#Requires -Version 5.1
<#
.SYNOPSIS
    把 ffmpeg / ffprobe 静态二进制装进 src-tauri\binaries\，命名遵循 Tauri 的
    externalBin 约定（<name>-<target-triple>.exe）。

.DESCRIPTION
    视频拼接（`hamuna media concat`）是产品能力，不能依赖用户系统装 ffmpeg ——
    这是本项目红线。来源是 BtbN/FFmpeg-Builds 的 win64 gpl 构建：该 release
    根目录有 checksums.sha256，可校验；ffmpeg 与 ffprobe 在同一个归档里，
    一次下载装两个文件。

    许可证：gpl 构建含 libx264（H.264 编码必需）。脚本会把归档里的 LICENSE
    抽到 binaries\FFMPEG-LICENSE.txt，但那只是本地参考 —— binaries\ 被 gitignore，
    进不了安装包。**真正随包的是 src-tauri\resources\FFMPEG-LICENSE.txt**（已提交，
    在 tauri.conf.json 的 bundle.resources 里声明）。分开两份是因为 macOS 的
    martin-riedl 包内压根没有 LICENSE，只靠下载脚本抽取的话 macOS 包一份都不带。

.EXAMPLE
    .\scripts\download_ffmpeg.ps1
    .\scripts\download_ffmpeg.ps1 -Force
    .\scripts\download_ffmpeg.ps1 -Clean
#>
[CmdletBinding()]
param(
    [string]$Target = "x86_64-pc-windows-msvc",
    [switch]$Force,
    [switch]$Clean
)

$ErrorActionPreference = 'Stop'

$ScriptDir   = Split-Path -Parent $MyInvocation.MyCommand.Path
$ProjectDir  = Split-Path -Parent $ScriptDir
$BinariesDir = Join-Path $ProjectDir "src-tauri\binaries"

switch ($Target) {
    "x86_64-pc-windows-msvc"  { $Asset = "ffmpeg-master-latest-win64-gpl.zip" }
    "aarch64-pc-windows-msvc" { $Asset = "ffmpeg-master-latest-winarm64-gpl.zip" }
    default {
        Write-Host "[ffmpeg] 不支持的 target: $Target" -ForegroundColor Red
        exit 1
    }
}

$BaseUrl      = "https://github.com/FFmpeg-Builds/FFmpeg-Builds/releases/latest/download"
$FfmpegOut    = Join-Path $BinariesDir "ffmpeg-$Target.exe"
$FfprobeOut   = Join-Path $BinariesDir "ffprobe-$Target.exe"
$LicenseOut   = Join-Path $BinariesDir "FFMPEG-LICENSE.txt"

function Write-Info  { param($msg) Write-Host "[ffmpeg] $msg" -ForegroundColor Cyan }
function Write-Ok    { param($msg) Write-Host "[ffmpeg] $msg" -ForegroundColor Green }
function Write-Warn2 { param($msg) Write-Host "[ffmpeg] $msg" -ForegroundColor Yellow }
function Write-Err   { param($msg) Write-Host "[ffmpeg] $msg" -ForegroundColor Red }

# ── Preflight ─────────────────────────────────────────────────────────────

# PS 5.1 默认 SSL3/TLS1.0，GitHub 拒绝；PS 7+ 已默认 TLS1.2+。
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

if (-not (Test-Path $BinariesDir)) {
    New-Item -ItemType Directory -Path $BinariesDir -Force | Out-Null
}

Get-ChildItem $BinariesDir -Filter "ffmpeg-*.tmp.*" -ErrorAction SilentlyContinue | Remove-Item -Force -ErrorAction SilentlyContinue
Get-ChildItem $BinariesDir -Filter "ffprobe-*.tmp.*" -ErrorAction SilentlyContinue | Remove-Item -Force -ErrorAction SilentlyContinue

if ($Clean) {
    Write-Info "清理已有 ffmpeg/ffprobe ($Target)..."
    Remove-Item $FfmpegOut, $FfprobeOut -Force -ErrorAction SilentlyContinue
}

# ── 已就绪短路 ────────────────────────────────────────────────────────────
#
# 只查存在不够：中断的下载会留下截断文件。静态 ffmpeg 不可能小于 10MB，
# 用它兜底（无法在此执行 PE 二进制做 -version 检查，架构也未必匹配）。

function Test-FfmpegBinary {
    param([string]$Path)
    if (-not (Test-Path $Path)) { return $false }
    if ((Get-Item $Path).Length -lt 10MB) { return $false }
    # PE 魔数 MZ
    try {
        $fs = [System.IO.File]::OpenRead($Path)
        $buf = New-Object byte[] 2
        $read = $fs.Read($buf, 0, 2)
        $fs.Close()
        return ($read -eq 2 -and $buf[0] -eq 0x4D -and $buf[1] -eq 0x5A)
    } catch { return $false }
}

if (-not $Force -and (Test-FfmpegBinary $FfmpegOut) -and (Test-FfmpegBinary $FfprobeOut)) {
    Write-Ok "ffmpeg/ffprobe ($Target) 已就绪，跳过下载（-Force 可重下）"
    exit 0
}

# ── 下载 + 校验 ───────────────────────────────────────────────────────────

$TmpDir = Join-Path ([System.IO.Path]::GetTempPath()) "hamuna-ffmpeg-$(Get-Random)"
New-Item -ItemType Directory -Path $TmpDir -Force | Out-Null

try {
    $ArchivePath   = Join-Path $TmpDir $Asset
    $ChecksumsPath = Join-Path $TmpDir "checksums.sha256"

    Write-Info "下载 $Asset（约 200MB）..."
    $oldProgress = $ProgressPreference
    $ProgressPreference = 'SilentlyContinue'
    try {
        Invoke-WebRequest -Uri "$BaseUrl/$Asset" -OutFile $ArchivePath -UseBasicParsing -TimeoutSec 900 -ErrorAction Stop
        Invoke-WebRequest -Uri "$BaseUrl/checksums.sha256" -OutFile $ChecksumsPath -UseBasicParsing -TimeoutSec 120 -ErrorAction Stop
    } catch {
        Write-Err "下载失败: $($_.Exception.Message)"
        Write-Err "  URL: $BaseUrl/$Asset"
        exit 1
    } finally {
        $ProgressPreference = $oldProgress
    }

    Write-Info "校验 SHA-256..."
    $expected = $null
    foreach ($line in Get-Content $ChecksumsPath) {
        $parts = $line -split '\s+'
        if ($parts.Count -ge 2 -and $parts[1] -eq $Asset) { $expected = $parts[0].ToLower(); break }
    }
    if ($expected -notmatch '^[a-f0-9]{64}$') {
        Write-Err "checksums.sha256 里找不到 $Asset 的有效哈希"
        exit 1
    }
    $actual = (Get-FileHash $ArchivePath -Algorithm SHA256).Hash.ToLower()
    if ($expected -ne $actual) {
        Write-Err "SHA-256 不匹配！期望 $expected，实得 $actual"
        exit 1
    }
    Write-Ok "归档 SHA-256 校验通过"

    Write-Info "解包..."
    $ExtractDir = Join-Path $TmpDir "extract"
    Expand-Archive -Path $ArchivePath -DestinationPath $ExtractDir -Force

    foreach ($pair in @(@{ Name = "ffmpeg.exe"; Dest = $FfmpegOut }, @{ Name = "ffprobe.exe"; Dest = $FfprobeOut })) {
        $src = Get-ChildItem $ExtractDir -Recurse -Filter $pair.Name -File | Select-Object -First 1 -ExpandProperty FullName
        if (-not $src) {
            Write-Err "归档里找不到 $($pair.Name)"
            exit 1
        }
        $tmpTarget = "$($pair.Dest).tmp.$PID"
        Copy-Item $src $tmpTarget -Force
        Move-Item -Path $tmpTarget -Destination $pair.Dest -Force
        Write-Ok "已安装 $(Split-Path -Leaf $pair.Dest)"
    }

    # GPL 构建要求随分发附许可证。
    $license = Get-ChildItem $ExtractDir -Recurse -Filter "LICENSE*" -File | Select-Object -First 1 -ExpandProperty FullName
    if ($license) {
        Copy-Item $license $LicenseOut -Force
        Write-Ok "已安装 FFMPEG-LICENSE.txt"
    } else {
        Write-Warn2 "归档里没有 LICENSE，发行前请手工补 FFMPEG-LICENSE.txt"
    }

    Write-Ok "ffmpeg/ffprobe ($Target) 安装完成："
    Write-Ok "  $FfmpegOut"
    Write-Ok "  $FfprobeOut"
} finally {
    if (Test-Path $TmpDir) {
        Remove-Item $TmpDir -Recurse -Force -ErrorAction SilentlyContinue
    }
}
