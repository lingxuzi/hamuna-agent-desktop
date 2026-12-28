//! 媒体运行时的按需下载 / 校验 / 解包。
//!
//! 载荷（wheels / chromium / playwright-core / SenseVoice 模型）不随安装包分发 ——
//! 塞进 `bundle.resources` 会让 Windows 安装器超过 2GB（`makensis` 是 32 位进程，
//! mmap 输出文件时直接 `internal compiler error #12345`）。首次使用时从 R2 下载到
//! `~/.hamuna/runtimes/media/<version>/`。
//!
//! **信任模型与 Managed Codex 不同**：不做 minisign、不拉远端 manifest。载荷是
//! 上游固定 tag + 我们构建脚本的确定性产物，摘要全部在构建期算好钉在
//! `src/shared/media-runtime.json`（build.rs 烘进 `HAMUNA_MEDIA_RUNTIME_*`）。
//! 远端 manifest 是「运行时可变内容」的必需品，这里没有那个需求。
//!
//! **谁负责什么**：Rust 负责下载 → sha256 → 解包 → 原子发布；Python venv 的
//! 构建留在 Node（`src/server/media/runtime.ts`），它要读 `requirements.txt`。
//!
//! `.tar.zst` 而不是 zip：载荷里有 symlink（`node_modules/.bin/*`、wheel 里的
//! 平台目录等），zip 各解压器对 symlink 的处理不一致。
//!
//! ---
//! 对齐的既有实现（行为照抄，别重新发明）：
//! - 代理感知下载 + 直连回退：`managed_codex.rs:704-880`
//! - staging + 原子 rename：`managed_codex.rs:1586-1700`
//! - 进度事件节流：`updater.rs:640-684`
//! - 跨进程文件锁：`utils/file_lock.rs`

use std::collections::HashMap;
use std::fs::{self, File};
use std::io::{BufReader, Write};
use std::path::{Component, Path, PathBuf};
use std::sync::{Mutex, OnceLock};
use std::time::{Duration, Instant};

use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use tauri::{AppHandle, Emitter};

use crate::utils::file_lock::{with_file_lock_blocking, FileLockOptions};
use crate::{ulog_info, ulog_warn};

// 默认必须是**能解析的**主机。自定义域 `download.agent.hamuna.club` 目前没有 DNS
// 记录（权威 NS 返回 NXDOMAIN），指向它等于让每个用户的「下载」按钮直接解析失败。
// r2.dev 是同一个 bucket 的公网入口，updater（`updater.rs::get_updater_base_url`）
// 和 `.env.example` 已经用它 —— 三处必须一致，否则发出去的包请求不到已发布的载荷。
// 自建分发时用构建期 `DOWNLOAD_HOST` 覆盖。注意它同时是下载白名单，改这里等于改信任源。
const DOWNLOAD_HOST: &str = match option_env!("DOWNLOAD_HOST") {
    Some(v) => v,
    None => "pub-2d5b7e0153e94f999bdfea020fb31629.r2.dev",
};
const DOWNLOAD_PATH_PREFIX: &str = "/runtimes/media/";

const RUNTIME_VERSION: &str = env!("HAMUNA_MEDIA_RUNTIME_VERSION");
const RUNTIME_ARTIFACTS_JSON: &str = env!("HAMUNA_MEDIA_RUNTIME_ARTIFACTS");

/// **停滞**超时，不是总超时：两次收到数据之间超过这么久就判卡死。
///
/// 用停滞而不是总时长，是因为总时长必然二选一：要么短到弱网下正常慢速下载被
/// 砍掉，要么长到「代理配错」时用户干等十分钟才看到报错。停滞超时同时解决
/// 两头 —— 代理不通时 30s 就转直连，慢速但活着的连接不被打断。
const IDLE_TIMEOUT: Duration = Duration::from_secs(30);

/// 单次尝试的总预算（兜底「每秒几个字节」的僵尸连接）。546MB / 20min ≈ 455KB/s，
/// 低于这个速度的连接本来就该重来；而续传让跨尝试的进度不丢，所以砍掉不亏。
const ATTEMPT_BUDGET: Duration = Duration::from_secs(20 * 60);

/// 重试次数。代理链路只给 1 次：它更像「配置对不对」的一次性判断，失败就转
/// 直连（`.part` 保留，直连从断点续）。直连是主力链路，给 3 次。
const PROXY_ATTEMPTS: u32 = 1;
const DIRECT_ATTEMPTS: u32 = 3;
/// 退避基数：第 n 次失败后等 `n * RETRY_BACKOFF`。
const RETRY_BACKOFF: Duration = Duration::from_secs(3);

/// 安装锁的两档时间。**timeout 必须大于 stale** —— 回收只在锁龄超过 stale 后
/// 发生，等待窗口比它短就永远等不到回收。细节见 `install_locked` 里的注释。
const INSTALL_LOCK_TIMEOUT: Duration = Duration::from_secs(90);
const INSTALL_LOCK_STALE: Duration = Duration::from_secs(60);
const CONNECT_TIMEOUT: Duration = Duration::from_secs(30);

/// 条目数上限。实测 payload 数万条目（几百个 wheels + chromium 的文件树），
/// 20 万留足余量，同时挡住「头部撒谎的小归档解出天文数字文件」。
const MAX_ARCHIVE_ENTRIES: usize = 200_000;
/// 解包总字节上限的兜底倍数（锁文件没写 unpackedBytes 时用）。
const UNPACKED_BYTES_FALLBACK_FACTOR: u64 = 8;
/// 进度事件节流：percent 变化且距上次 ≥200ms 才发（上限 5 次/秒）。
const PROGRESS_THROTTLE: Duration = Duration::from_millis(200);

const EVENT_PROGRESS: &str = "media-runtime:progress";

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
struct MediaArtifact {
    sha256: String,
    size_bytes: u64,
    #[serde(default)]
    unpacked_bytes: u64,
}

fn artifacts() -> &'static HashMap<String, MediaArtifact> {
    static ARTIFACTS: OnceLock<HashMap<String, MediaArtifact>> = OnceLock::new();
    ARTIFACTS.get_or_init(|| {
        serde_json::from_str(RUNTIME_ARTIFACTS_JSON).unwrap_or_else(|e| {
            // build.rs 已经把 JSON 序列化过一次，这里解析失败说明 build.rs 被改坏了。
            // 不能 panic（那会把整个 App 打死），退化成「没有可下载产物」。
            ulog_warn!("[media-runtime] 无法解析构建期 artifacts 表: {}", e);
            HashMap::new()
        })
    })
}

fn platform_key() -> Option<&'static str> {
    match (std::env::consts::OS, std::env::consts::ARCH) {
        ("macos", "aarch64") => Some("darwin-arm64"),
        ("macos", "x86_64") => Some("darwin-x64"),
        ("windows", "x86_64") => Some("win32-x64"),
        ("linux", "x86_64") => Some("linux-x64"),
        ("linux", "aarch64") => Some("linux-arm64"),
        _ => None,
    }
}

fn runtime_root() -> Result<PathBuf, String> {
    crate::app_dirs::hamuna_data_dir()
        .map(|d| d.join("runtimes").join("media"))
        .ok_or_else(|| "[media-runtime] 无法解析 ~/.hamuna 目录".to_string())
}

fn target_dir(root: &Path) -> PathBuf {
    root.join(RUNTIME_VERSION)
}

fn marker_path(target: &Path) -> PathBuf {
    target.join(".hamuna-installed.json")
}

fn download_url(platform: &str) -> String {
    format!(
        "https://{}{}{}/{}.tar.zst",
        DOWNLOAD_HOST, DOWNLOAD_PATH_PREFIX, RUNTIME_VERSION, platform
    )
}

fn validate_download_url(raw: &str) -> Result<(), String> {
    let parsed =
        reqwest::Url::parse(raw).map_err(|e| format!("[media-runtime] 非法下载地址: {e}"))?;
    if parsed.scheme() != "https"
        || parsed.host_str() != Some(DOWNLOAD_HOST)
        || !parsed.path().starts_with(DOWNLOAD_PATH_PREFIX)
        || !parsed.username().is_empty()
        || parsed.password().is_some()
        || parsed.fragment().is_some()
    {
        return Err(format!("[media-runtime] 下载地址不在白名单内: {raw}"));
    }
    Ok(())
}

// ===== 对外状态 =====

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MediaRuntimeStatus {
    /// 本构建期望的载荷版本（`media-runtime.json` 的 version）。
    pub version: String,
    /// `None` = 当前 OS/ARCH 不在支持矩阵里。
    pub platform: Option<String>,
    /// `not-installed` / `installed` / `unsupported`
    pub state: String,
    pub install_path: Option<String>,
    pub size_bytes: Option<u64>,
    pub unpacked_bytes: Option<u64>,
    pub installed_at: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct MediaInstallProgress {
    phase: String,
    version: String,
    platform: String,
    downloaded_bytes: u64,
    total_bytes: u64,
    percent: u8,
    error: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct InstalledMarker {
    version: String,
    platform: String,
    sha256: String,
    size_bytes: u64,
    installed_at: String,
}

/// 单飞：同一次运行里只允许一个安装流程。第二次点「下载」直接告诉前端在装。
static INSTALLING: Mutex<bool> = Mutex::new(false);

fn begin_install() -> bool {
    let mut flag = INSTALLING.lock().unwrap_or_else(|e| e.into_inner());
    if *flag {
        return false;
    }
    *flag = true;
    true
}

fn end_install() {
    let mut flag = INSTALLING.lock().unwrap_or_else(|e| e.into_inner());
    *flag = false;
}

fn read_marker(target: &Path) -> Option<InstalledMarker> {
    let raw = fs::read_to_string(marker_path(target)).ok()?;
    serde_json::from_str(&raw).ok()
}

/// 已装判据：marker 与当前 version/platform/sha 全等，且 `manifest.json` 真的在。
/// 只判目录存在不够 —— 半截解包会留下空目录树。
fn installed_state(root: &Path, platform: &str, artifact: &MediaArtifact) -> Option<InstalledMarker> {
    let target = target_dir(root);
    let marker = read_marker(&target)?;
    if marker.version != RUNTIME_VERSION
        || marker.platform != platform
        || marker.sha256 != artifact.sha256
        || marker.size_bytes != artifact.size_bytes
    {
        return None;
    }
    if !target.join("manifest.json").is_file() {
        return None;
    }
    Some(marker)
}

fn status_from_disk() -> MediaRuntimeStatus {
    let platform = platform_key().map(str::to_string);
    let artifact = platform
        .as_deref()
        .and_then(|p| artifacts().get(p))
        .cloned();
    let root = runtime_root().ok();
    let installed = match (root.as_deref(), platform.as_deref(), artifact.as_ref()) {
        (Some(root), Some(p), Some(a)) => installed_state(root, p, a),
        _ => None,
    };
    let state = if installed.is_some() {
        "installed"
    } else if platform.is_none() || artifact.is_none() {
        "unsupported"
    } else {
        "not-installed"
    };
    let install_path = match (root.as_deref(), installed.is_some()) {
        (Some(r), true) => Some(
            crate::sidecar::normalize_external_path(target_dir(r))
                .to_string_lossy()
                .to_string(),
        ),
        _ => None,
    };
    MediaRuntimeStatus {
        version: RUNTIME_VERSION.to_string(),
        platform,
        state: state.to_string(),
        install_path,
        size_bytes: artifact.as_ref().map(|a| a.size_bytes),
        unpacked_bytes: artifact
            .as_ref()
            .map(|a| a.unpacked_bytes)
            .filter(|v| *v > 0),
        installed_at: installed.map(|m| m.installed_at),
    }
}

// ===== 命令 =====

#[tauri::command]
pub async fn cmd_media_runtime_status() -> Result<MediaRuntimeStatus, String> {
    Ok(status_from_disk())
}

#[tauri::command]
pub async fn cmd_media_runtime_install(app: AppHandle) -> Result<MediaRuntimeStatus, String> {
    let platform = platform_key()
        .ok_or_else(|| {
            format!(
                "[media-runtime] 不支持 {}-{}",
                std::env::consts::OS,
                std::env::consts::ARCH
            )
        })?
        .to_string();
    let artifact = artifacts().get(&platform).cloned().ok_or_else(|| {
        format!("[media-runtime] {platform} 在 v{RUNTIME_VERSION} 还没有已发布的载荷")
    })?;
    let root = runtime_root()?;

    if !begin_install() {
        return Err("[media-runtime] 已有一个安装在进行".to_string());
    }

    let runtime_handle = tokio::runtime::Handle::current();
    let app_for_task = app.clone();
    let platform_for_task = platform.clone();
    let joined = tauri::async_runtime::spawn_blocking(move || {
        install_locked(
            &runtime_handle,
            &root,
            &platform_for_task,
            &artifact,
            &app_for_task,
        )
    })
    .await;

    // 无论 join 成功与否都要释放单飞标记，否则一次 panic 会让按钮永久「安装中」。
    end_install();

    match joined {
        Ok(Ok(())) => Ok(status_from_disk()),
        Ok(Err(err)) => {
            emit_progress(
                &app,
                &MediaInstallProgress {
                    phase: "error".to_string(),
                    version: RUNTIME_VERSION.to_string(),
                    platform,
                    downloaded_bytes: 0,
                    total_bytes: 0,
                    percent: 0,
                    error: Some(err.clone()),
                },
            );
            Err(err)
        }
        Err(join_err) => Err(format!("[media-runtime] 安装任务异常退出: {join_err}")),
    }
}

fn install_locked(
    runtime_handle: &tokio::runtime::Handle,
    root: &Path,
    platform: &str,
    artifact: &MediaArtifact,
    app: &AppHandle,
) -> Result<(), String> {
    fs::create_dir_all(root)
        .map_err(|e| format!("[media-runtime] 无法创建 {}: {e}", root.display()))?;

    if installed_state(root, platform, artifact).is_some() {
        ulog_info!(
            "[media-runtime] 已安装 v{} ({platform})，跳过",
            RUNTIME_VERSION
        );
        return Ok(());
    }

    let lock_path = root.join("install.lock");
    let opts = FileLockOptions {
        // **timeout 必须大于 stale。** 回收判据是「锁龄 > stale」，等到超时都不会
        // 回收，于是 timeout 比 stale 短时，一次调用在能回收之前就失败了 ——
        // 崩溃留下的 install.lock 会让之后每一次「下载」都报 `[file-lock] File busy`。
        // 90s 覆盖 stale(60s) 再留 30s 余量；真正在下 700MB 的进程是活 pid，
        // 回收判据不会动它。这条不等式由 `install_lock_timing_allows_recovery` 钉住。
        timeout: INSTALL_LOCK_TIMEOUT,
        stale: INSTALL_LOCK_STALE,
        poll: Duration::from_millis(200),
    };

    let mut throttle = ProgressThrottle::new(app.clone(), platform, artifact.size_bytes);

    // mutator 的 T 用 `Result<(), String>` 承载业务错误：FileLockError 只有
    // Busy/Io 两个变体，把「sha256 不匹配」这类文案塞进 Io 会丢掉语义。
    let outcome = with_file_lock_blocking(&lock_path, opts, || {
        // 清理必须在锁内：锁外清理会删掉另一个进程正在写的 staging 目录。
        cleanup_abandoned(root);
        // 拿到锁后重查：另一个进程可能刚装完。
        if installed_state(root, platform, artifact).is_some() {
            return Ok(Ok(()));
        }
        Ok(download_and_publish(
            runtime_handle,
            root,
            platform,
            artifact,
            &mut throttle,
        ))
    });

    match outcome {
        Ok(business) => business,
        Err(lock_err) => Err(format!("[media-runtime] 获取安装锁失败: {lock_err}")),
    }
}

// ===== 下载 =====

fn emit_progress(app: &AppHandle, payload: &MediaInstallProgress) {
    let _ = app.emit(EVENT_PROGRESS, payload.clone());
}

struct ProgressThrottle {
    app: AppHandle,
    platform: String,
    total: u64,
    last_at: Instant,
    last_percent: u8,
}

impl ProgressThrottle {
    fn new(app: AppHandle, platform: &str, total: u64) -> Self {
        Self {
            app,
            platform: platform.to_string(),
            total,
            last_at: Instant::now() - PROGRESS_THROTTLE,
            last_percent: 255,
        }
    }

    fn downloading(&mut self, downloaded: u64) {
        let percent = if self.total == 0 {
            0
        } else {
            ((downloaded.saturating_mul(100) / self.total) as u8).min(100)
        };
        if percent == self.last_percent || self.last_at.elapsed() < PROGRESS_THROTTLE {
            return;
        }
        self.last_percent = percent;
        self.last_at = Instant::now();
        emit_progress(
            &self.app,
            &MediaInstallProgress {
                phase: "downloading".to_string(),
                version: RUNTIME_VERSION.to_string(),
                platform: self.platform.clone(),
                downloaded_bytes: downloaded,
                total_bytes: self.total,
                percent,
                error: None,
            },
        );
    }

    fn phase(&self, phase: &str) {
        emit_progress(
            &self.app,
            &MediaInstallProgress {
                phase: phase.to_string(),
                version: RUNTIME_VERSION.to_string(),
                platform: self.platform.clone(),
                downloaded_bytes: self.total,
                total_bytes: self.total,
                percent: 100,
                error: None,
            },
        );
    }
}

/// **不设 client 级 `.timeout()`**：那是对整个请求（含 body）的总时长限制，
/// 和「停滞超时」互斥 —— 设短了砍掉慢速正常下载，设长了代理配错时干等。
/// 时间约束全部交给 `IDLE_TIMEOUT`（停滞）+ `ATTEMPT_BUDGET`（单次上限）。
///
/// `reqwest::Client::new()` 被 clippy 封禁（系统代理会拦 localhost），这里本来就
/// 走 `proxy_config` 的 builder；`allow` 是为了 builder 那行在别的规则下不误报。
#[allow(clippy::disallowed_methods)]
fn external_http_client() -> Result<reqwest::Client, String> {
    let builder = reqwest::Client::builder().connect_timeout(CONNECT_TIMEOUT);
    crate::proxy_config::build_client_with_proxy(builder)
        .map_err(|e| format!("[media-runtime] 构建 HTTP 客户端失败: {e}"))
}

#[allow(clippy::disallowed_methods)]
fn direct_http_client() -> Result<reqwest::Client, String> {
    reqwest::Client::builder()
        .no_proxy()
        .redirect(reqwest::redirect::Policy::none())
        .connect_timeout(CONNECT_TIMEOUT)
        .build()
        .map_err(|e| format!("[media-runtime] 构建直连客户端失败: {e}"))
}

/// `bytes 1024-546199274/546199275` → `1024`。纯函数，便于单测。
fn parse_content_range_start(raw: &str) -> Option<u64> {
    raw.strip_prefix("bytes ")?.split('-').next()?.parse().ok()
}

/// `Content-Range: bytes 1024-546199274/546199275` → `1024`。
fn content_range_start(resp: &reqwest::Response) -> Option<u64> {
    parse_content_range_start(
        resp.headers()
            .get(reqwest::header::CONTENT_RANGE)?
            .to_str()
            .ok()?,
    )
}

/// 整文件 sha256。续传时增量哈希状态无法跨进程恢复，所以只能收完后重算一遍
/// （顺序读 546MB 约 1~2s，相比重传整段可以忽略）。
fn verify_sha256(path: &Path, expected: &str) -> Result<(), String> {
    let file = File::open(path).map_err(|e| format!("[media-runtime] 无法打开 {}: {e}", path.display()))?;
    let mut hasher = Sha256::new();
    std::io::copy(&mut BufReader::with_capacity(1 << 20, file), &mut hasher)
        .map_err(|e| format!("[media-runtime] 读取 {} 失败: {e}", path.display()))?;
    let actual = format!("{:x}", hasher.finalize());
    if actual != expected {
        // 内容不对就别留着 —— 否则下一次会在坏数据上「续传」出一个同样坏的完整文件。
        let _ = fs::remove_file(path);
        return Err(format!(
            "[media-runtime] sha256 不匹配：期望 {expected}，实得 {actual}"
        ));
    }
    Ok(())
}

/// 把 `.part` 补齐到锁文件大小，然后校验 sha256。可重入：文件已完整就直接校验。
///
/// **为什么要续传**：载荷 546MB，弱网下一次传完的概率很低；而 R2 支持
/// `Accept-Ranges: bytes`（实测 206）。断了从断点接着要，比从 0 重传省掉整段。
async fn download_once(
    client: &reqwest::Client,
    url: &str,
    part: &Path,
    artifact: &MediaArtifact,
    throttle: &mut ProgressThrottle,
) -> Result<(), String> {
    validate_download_url(url)?;

    let mut offset = fs::metadata(part).map(|m| m.len()).unwrap_or(0);
    if offset > artifact.size_bytes {
        // 比锁文件还大：不是同一份载荷（或上一次写坏了），别在垃圾上续。
        let _ = fs::remove_file(part);
        offset = 0;
    }

    if offset < artifact.size_bytes {
        let mut request = client.get(url);
        if offset > 0 {
            request = request.header(reqwest::header::RANGE, format!("bytes={offset}-"));
        }
        let mut resp = request
            .send()
            .await
            .map_err(|e| format!("[media-runtime] 请求失败: {e}"))?;

        let status = resp.status();
        if !status.is_success() {
            return Err(format!("[media-runtime] 下载失败: HTTP {status}"));
        }
        let resuming = status == reqwest::StatusCode::PARTIAL_CONTENT;

        // Content-Length 是**本次**要收的字节数：续传时是剩余量，不是总量。
        // 只有从头下（offset=0 或服务端忽略 Range）才能直接和锁文件比。
        if let Some(len) = resp.content_length() {
            let expected = artifact.size_bytes - if resuming { offset } else { 0 };
            if len != expected {
                return Err(format!(
                    "[media-runtime] 远端体积 {len} 与预期 {expected} 不一致"
                ));
            }
        }

        let mut file = if resuming {
            let start = content_range_start(&resp)
                .ok_or_else(|| "[media-runtime] 206 响应缺少合法的 Content-Range".to_string())?;
            if start != offset {
                let _ = fs::remove_file(part);
                return Err(format!(
                    "[media-runtime] 续传起点不符：本地 {offset}，服务端 {start}"
                ));
            }
            fs::OpenOptions::new()
                .append(true)
                .open(part)
                .map_err(|e| format!("[media-runtime] 无法打开 {}: {e}", part.display()))?
        } else {
            // 200 = 服务端忽略了 Range（或本来就没断点），只能从头写。
            offset = 0;
            File::create(part)
                .map_err(|e| format!("[media-runtime] 无法创建 {}: {e}", part.display()))?
        };

        let mut total = offset;
        throttle.downloading(total);
        loop {
            let chunk = match tokio::time::timeout(IDLE_TIMEOUT, resp.chunk()).await {
                // 停滞超时不是「下载失败」而是「这条连接死了」—— .part 已落盘，
                // 上层重试会从断点续，所以这里直接返回错误是对的。
                Err(_) => {
                    return Err(format!(
                        "[media-runtime] 下载停滞：{}s 没收到数据",
                        IDLE_TIMEOUT.as_secs()
                    ))
                }
                Ok(Ok(Some(chunk))) => chunk,
                Ok(Ok(None)) => break,
                Ok(Err(e)) => return Err(format!("[media-runtime] 读取响应失败: {e}")),
            };
            total += chunk.len() as u64;
            if total > artifact.size_bytes {
                return Err("[media-runtime] 下载体积超出锁文件上限".to_string());
            }
            file.write_all(&chunk)
                .map_err(|e| format!("[media-runtime] 写盘失败: {e}"))?;
            throttle.downloading(total);
        }
        file.sync_all()
            .map_err(|e| format!("[media-runtime] fsync 失败: {e}"))?;

        if total != artifact.size_bytes {
            return Err(format!(
                "[media-runtime] 下载体积 {total} 与锁文件 {} 不一致",
                artifact.size_bytes
            ));
        }
    }

    verify_sha256(part, &artifact.sha256)
}

/// 在一条链路上重试 `download_once`。每次重试都从 `.part` 当前长度续传，
/// 所以「下到 80% 断了」不会归零。
async fn fetch_with_retry(
    client: &reqwest::Client,
    url: &str,
    part: &Path,
    artifact: &MediaArtifact,
    throttle: &mut ProgressThrottle,
    label: &str,
    attempts: u32,
) -> Result<(), String> {
    let mut last = String::new();
    for attempt in 1..=attempts {
        match tokio::time::timeout(
            ATTEMPT_BUDGET,
            download_once(client, url, part, artifact, throttle),
        )
        .await
        {
            Ok(Ok(())) => return Ok(()),
            Ok(Err(err)) => last = err,
            Err(_) => {
                last = format!(
                    "[media-runtime] 单次尝试超过 {} 分钟",
                    ATTEMPT_BUDGET.as_secs() / 60
                )
            }
        }
        if attempt < attempts {
            let backoff = RETRY_BACKOFF * attempt;
            ulog_warn!(
                "[media-runtime] {label} 第 {attempt} 次失败，{}s 后续传: {last}",
                backoff.as_secs()
            );
            tokio::time::sleep(backoff).await;
        }
    }
    Err(last)
}

/// 下载（首选代理 → 直连回退）→ 解包到 staging → 原子 rename 发布。
/// 全程在同步上下文里跑（spawn_blocking 线程），异步段只在这里 block_on 一次。
fn download_and_publish(
    runtime_handle: &tokio::runtime::Handle,
    root: &Path,
    platform: &str,
    artifact: &MediaArtifact,
    throttle: &mut ProgressThrottle,
) -> Result<(), String> {
    let url = download_url(platform);
    // `.part` 而不是「临时文件」：它跨尝试、跨进程都是有效状态，断了就续。
    let part = root.join(format!(".download-{RUNTIME_VERSION}-{platform}.tar.zst.part"));

    runtime_handle
        .block_on(async {
            // 代理链路失败**不删** .part —— 直连要从同一个断点接着续。
            let preferred_err = match external_http_client() {
                Ok(client) => match fetch_with_retry(
                    &client,
                    &url,
                    &part,
                    artifact,
                    throttle,
                    "代理链路",
                    PROXY_ATTEMPTS,
                )
                .await
                {
                    Ok(()) => return Ok(()),
                    Err(e) => {
                        ulog_warn!("[media-runtime] 代理链路下载失败，改直连续传: {e}");
                        Some(e)
                    }
                },
                Err(e) => Some(e),
            };
            let client = direct_http_client()?;
            fetch_with_retry(
                &client,
                &url,
                &part,
                artifact,
                throttle,
                "直连",
                DIRECT_ATTEMPTS,
            )
            .await
            .map_err(|e| match preferred_err {
                Some(first) => format!("{first}; 直连: {e}"),
                None => e,
            })
        })?;

    throttle.phase("extracting");
    let staging = root.join(format!(".staging-{RUNTIME_VERSION}-{platform}"));
    let _ = remove_any(&staging);
    let extract_result = extract_archive(&part, &staging, artifact);
    if let Err(err) = extract_result {
        let _ = remove_any(&staging);
        // **保留 `.part`**：解包失败多半是磁盘满 / 权限问题，不是归档坏了。
        // 重解一次比重下 546MB 便宜得多；下次进来会先校验 sha256 再解。
        return Err(err);
    }
    let _ = fs::remove_file(&part);

    let marker = InstalledMarker {
        version: RUNTIME_VERSION.to_string(),
        platform: platform.to_string(),
        sha256: artifact.sha256.clone(),
        size_bytes: artifact.size_bytes,
        installed_at: chrono::Utc::now().to_rfc3339(),
    };
    if let Err(err) = fs::write(
        marker_path(&staging),
        serde_json::to_vec_pretty(&marker).unwrap_or_default(),
    ) {
        let _ = remove_any(&staging);
        return Err(format!("[media-runtime] 写安装标记失败: {err}"));
    }

    // 原子发布：staging 与 target 同父目录，同卷 rename 是瞬间的。
    // 不能用 `target.exists()` 探存在性：断链 symlink 返回 false，随后 rename 会
    // 因为「目录已存在」失败（`pit_of_success.md` 的 fs-utils 红线）。
    let target = target_dir(root);
    if fs::symlink_metadata(&target).is_ok() {
        if let Err(err) = remove_any(&target) {
            let _ = remove_any(&staging);
            return Err(format!(
                "[media-runtime] 替换旧版本目录失败（可能被占用）: {err}"
            ));
        }
    }
    if let Err(err) = fs::rename(&staging, &target) {
        let _ = remove_any(&staging);
        return Err(format!("[media-runtime] 发布安装目录失败: {err}"));
    }

    // 旧版本清理：只留当前。删不掉（Windows 句柄占用）就留着，下次再试。
    if let Ok(entries) = fs::read_dir(root) {
        for entry in entries.flatten() {
            let name = entry.file_name().to_string_lossy().to_string();
            if name == RUNTIME_VERSION || name.starts_with('.') || !entry.path().is_dir() {
                continue;
            }
            if remove_any(&entry.path()).is_err() {
                ulog_warn!("[media-runtime] 旧版本目录清理失败: {name}");
            }
        }
    }

    throttle.phase("installed");
    ulog_info!(
        "[media-runtime] 已安装 v{} ({platform}) → {}",
        RUNTIME_VERSION,
        target.display()
    );
    Ok(())
}

fn remove_any(path: &Path) -> std::io::Result<()> {
    match fs::symlink_metadata(path) {
        Ok(meta) if meta.is_dir() => fs::remove_dir_all(path),
        Ok(_) => fs::remove_file(path),
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(()),
        Err(e) => Err(e),
    }
}

/// 只清 `.staging-*`（半截解包目录，无法续用）。
///
/// **`.download-*.part` 不能删** —— 它是续传状态。以前这里连 `.download-*` 一起删，
/// 导致每次点「下载」都从 0 重传 546MB；弱网下这就是「永远下不完」的直接原因。
fn cleanup_abandoned(root: &Path) {
    let Ok(entries) = fs::read_dir(root) else {
        return;
    };
    for entry in entries.flatten() {
        let name = entry.file_name().to_string_lossy().to_string();
        if name.starts_with(".staging-") {
            let _ = remove_any(&entry.path());
        }
    }
}

// ===== 解包 =====

#[cfg_attr(not(windows), allow(dead_code))]
fn is_windows_reserved_segment(segment: &str) -> bool {
    let trimmed = segment.trim_end_matches([' ', '.']);
    if trimmed != segment {
        return true;
    }
    let upper = trimmed.to_ascii_uppercase();
    let stem = upper.split('.').next().unwrap_or("");
    matches!(stem, "CON" | "PRN" | "AUX" | "NUL")
        || (stem.len() == 4
            && (stem.starts_with("COM") || stem.starts_with("LPT"))
            && stem.as_bytes()[3].is_ascii_digit()
            && stem.as_bytes()[3] != b'0')
}

/// 归档内相对路径 → 校验后的相对路径。只允许 `Normal` 组件（前导 `./` 被忽略）。
///
/// **这是第一道防线**：`../../x`、`/etc/x`、`C:\x` 全部在这里拒绝。
/// 第二道是 `entry.unpack_in()`（它会 canonicalize 父目录再比对根），
/// 第三道是链接统一最后创建时对 target 的归一化复核。
fn validate_entry_path(raw: &Path) -> Result<PathBuf, String> {
    let text = raw.to_string_lossy();
    if text.contains('\\') || text.contains('\0') {
        return Err(format!("归档条目含非法字符: {text}"));
    }
    // 不按平台门控：同一个归档会被各平台客户端校验，严格度必须一致，
    // 否则「Linux 能装、Windows 拒绝」这类差异会变成难查的发布事故。
    if text.contains(':') {
        return Err(format!("归档条目含盘符或 ADS: {text}"));
    }
    let mut out = PathBuf::new();
    let mut depth = 0usize;
    for component in raw.components() {
        match component {
            Component::CurDir => {}
            Component::Normal(seg) => {
                let seg = seg.to_string_lossy();
                if seg.len() > 255 {
                    return Err(format!("归档条目段名过长: {text}"));
                }
                #[cfg(windows)]
                if is_windows_reserved_segment(&seg) {
                    return Err(format!("归档条目是 Windows 保留名: {text}"));
                }
                depth += 1;
                if depth > 64 {
                    return Err(format!("归档条目路径过深: {text}"));
                }
                out.push(seg.as_ref());
            }
            _ => return Err(format!("归档条目是绝对路径: {text}")),
        }
    }
    Ok(out)
}

/// 链接 target 归一化成一个「相对归档根」的路径。
///
/// tar 语义：符号链接的 target 相对**链接自身所在目录**；硬链接的 linkname
/// 相对**归档根**。任何逃出根的 `..` 一律返回 None —— 这就是拒绝「链接指向
/// 目录外」的地方。
fn normalize_link_target(base_rel: &Path, target: &Path) -> Option<PathBuf> {
    if target.is_absolute() {
        return None;
    }
    let target_text = target.to_string_lossy();
    if target_text.contains('\\') || target_text.contains('\0') {
        return None;
    }
    // 同 validate_entry_path：跨平台严格度一致。
    if target_text.contains(':') {
        return None;
    }
    let mut stack: Vec<std::ffi::OsString> = base_rel
        .components()
        .filter_map(|c| match c {
            Component::Normal(s) => Some(s.to_os_string()),
            _ => None,
        })
        .collect();
    for component in target.components() {
        match component {
            Component::Normal(s) => stack.push(s.to_os_string()),
            Component::CurDir => {}
            Component::ParentDir => {
                stack.pop()?;
            }
            _ => return None,
        }
    }
    Some(stack.iter().collect::<PathBuf>())
}

fn unpacked_limit(artifact: &MediaArtifact) -> u64 {
    if artifact.unpacked_bytes > 0 {
        artifact.unpacked_bytes
    } else {
        artifact
            .size_bytes
            .saturating_mul(UNPACKED_BYTES_FALLBACK_FACTOR)
    }
}

struct PendingLink {
    rel: PathBuf,
    /// tar 里原样的 target 字符串。符号链接按它创建，保留相对形式 ——
    /// 用绝对路径创建会在 staging → target 的 rename 后全部悬空。
    stored: PathBuf,
    /// 归一化后相对归档根的路径，用于校验与硬链接解析。
    resolved_rel: PathBuf,
    is_symlink: bool,
}

fn extract_archive(archive: &Path, staging: &Path, artifact: &MediaArtifact) -> Result<(), String> {
    fs::create_dir_all(staging)
        .map_err(|e| format!("无法创建暂存目录 {}: {e}", staging.display()))?;

    let file = File::open(archive).map_err(|e| format!("无法打开归档: {e}"))?;
    let decoder = zstd::stream::read::Decoder::new(BufReader::new(file))
        .map_err(|e| format!("zstd 解码器初始化失败: {e}"))?;
    let mut tar = tar::Archive::new(decoder);
    // 同路径重复条目直接失败：覆盖语义会让「后写的赢」，是解包攻击的常见落点。
    tar.set_overwrite(false);
    tar.set_preserve_permissions(false);
    tar.set_preserve_mtime(false);
    tar.set_unpack_xattrs(false);

    let limit = unpacked_limit(artifact);
    let mut written = 0u64;
    let mut count = 0usize;
    // 链接最后建：先建链接再解后续条目，等于把「链接指向树外 + 后续条目往里写」
    // 这条经典逃逸路径原样打开。
    let mut links: Vec<PendingLink> = Vec::new();

    let entries = tar
        .entries()
        .map_err(|e| format!("读取归档目录失败: {e}"))?;
    for entry in entries {
        let mut entry = entry.map_err(|e| format!("读取归档条目失败: {e}"))?;
        count += 1;
        if count > MAX_ARCHIVE_ENTRIES {
            return Err(format!("归档条目数超过上限 {MAX_ARCHIVE_ENTRIES}"));
        }
        let raw_path = entry
            .path()
            .map_err(|e| format!("条目路径不可读: {e}"))?
            .into_owned();
        let rel = validate_entry_path(&raw_path)?;
        let kind = entry.header().entry_type();

        if rel.as_os_str().is_empty() {
            // `tar -C dir .` 的归档首条目是 `./`（目录根标记），没有实体内容。
            if !kind.is_dir() {
                return Err("归档根条目不是目录".to_string());
            }
            continue;
        }

        if kind.is_dir() || kind.is_file() {
            let size = entry
                .header()
                .size()
                .map_err(|e| format!("条目大小不可读: {e}"))?;
            written = written
                .checked_add(size)
                .ok_or_else(|| "解包体积溢出".to_string())?;
            if written > limit {
                return Err(format!("解包体积超过上限 {limit} 字节"));
            }
            let ok = entry
                .unpack_in(staging)
                .map_err(|e| format!("解包 {} 失败: {e}", rel.display()))?;
            if !ok {
                return Err(format!("归档条目逃出目标目录: {}", rel.display()));
            }
        } else if kind.is_symlink() || kind.is_hard_link() {
            let Some(target) = entry
                .link_name()
                .map_err(|e| format!("链接目标不可读: {e}"))?
            else {
                return Err(format!("链接条目缺少目标: {}", rel.display()));
            };
            let base = if kind.is_symlink() {
                rel.parent().unwrap_or(Path::new("")).to_path_buf()
            } else {
                PathBuf::new()
            };
            let resolved_rel = normalize_link_target(&base, &target).ok_or_else(|| {
                format!(
                    "链接 {} 指向目录外: {}",
                    rel.display(),
                    target.display()
                )
            })?;
            links.push(PendingLink {
                rel,
                stored: target.into_owned(),
                resolved_rel,
                is_symlink: kind.is_symlink(),
            });
        } else {
            return Err(format!(
                "归档条目类型不受支持（fifo/device/socket）: {}",
                rel.display()
            ));
        }
    }

    for link in links {
        let dest = staging.join(&link.rel);
        let resolved = staging.join(&link.resolved_rel);
        // 硬链接只能指向归档内已落盘的常规文件。用 symlink_metadata 而不是
        // is_file()：后者会跟随链接，而我们要的正是「不跟随」。
        if !link.is_symlink {
            match fs::symlink_metadata(&resolved) {
                Ok(meta) if meta.is_file() => {}
                _ => {
                    return Err(format!(
                        "硬链接目标不存在或不是常规文件: {}",
                        link.rel.display()
                    ))
                }
            }
        }
        if let Some(parent) = dest.parent() {
            fs::create_dir_all(parent).map_err(|e| format!("创建链接父目录失败: {e}"))?;
        }
        create_link(&link, &resolved, &dest)?;
    }

    if !staging.join("manifest.json").is_file() {
        return Err("归档里没有 manifest.json —— 载荷布局与预期不符".to_string());
    }
    Ok(())
}

#[cfg(unix)]
fn create_link(link: &PendingLink, _resolved: &Path, dest: &Path) -> Result<(), String> {
    if fs::symlink_metadata(dest).is_ok() {
        return Err(format!("链接目标已存在: {}", dest.display()));
    }
    // 符号链接与硬链接都用 symlink：与 tar 的「target 是路径字符串」语义一致，
    // 且 `stored` 是相对形式，rename 到最终目录后依然有效。
    std::os::unix::fs::symlink(&link.stored, dest)
        .map_err(|e| format!("创建链接 {} 失败: {e}", dest.display()))
}

/// Windows 上普通用户建 symlink 需要开发者模式 / 组策略放行。降级链：
/// 符号链接 → 文件 hardlink → 拷贝；目录链接 → 跳过并记日志。
///
/// 目录链接只可能来自「在 macOS 上打的 win32 包」，而配包脚本会对 Windows
/// 目标用 `tar --dereference`，正常产物里不该有目录链接。真遇到了，跳过比
/// 递归拷贝一棵可能很大的子树安全。
#[cfg(not(unix))]
fn create_link(link: &PendingLink, resolved: &Path, dest: &Path) -> Result<(), String> {
    if fs::symlink_metadata(dest).is_ok() {
        return Err(format!("链接目标已存在: {}", dest.display()));
    }
    let is_dir = resolved.is_dir();
    let symlink_result = if is_dir {
        std::os::windows::fs::symlink_dir(&link.stored, dest)
    } else {
        std::os::windows::fs::symlink_file(&link.stored, dest)
    };
    if symlink_result.is_ok() {
        return Ok(());
    }
    if is_dir {
        ulog_warn!(
            "[media-runtime] 无法创建目录链接，已跳过: {}",
            dest.display()
        );
        return Ok(());
    }
    // 硬链接条目本来就该是硬链接；符号链接建不出来时用硬链接/拷贝顶上。
    fs::hard_link(resolved, dest).or_else(|_| {
        fs::copy(resolved, dest)
            .map(|_| ())
            .map_err(|e| format!("复制链接目标失败: {e}"))
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    /// 安装锁的等待窗口必须跨过回收阈值，否则崩溃留下的 install.lock 永远等不到回收。
    #[test]
    fn install_lock_timing_allows_recovery() {
        assert!(INSTALL_LOCK_TIMEOUT > INSTALL_LOCK_STALE);
    }

    #[test]
    fn rejects_escaping_entry_paths() {
        for bad in ["../x", "/etc/passwd", "a/../../x", "C:/x", "a\\b"] {
            assert!(
                validate_entry_path(Path::new(bad)).is_err(),
                "{bad} 必须被拒绝"
            );
        }
    }

    #[test]
    fn accepts_normal_and_dot_relative_paths() {
        assert_eq!(
            validate_entry_path(Path::new("./library/core/tts/x.onnx")).unwrap(),
            PathBuf::from("library/core/tts/x.onnx")
        );
        assert!(validate_entry_path(Path::new("./"))
            .unwrap()
            .as_os_str()
            .is_empty());
    }

    #[test]
    fn symlink_targets_resolve_against_their_own_directory() {
        // library/.venv/bin/python -> python3.12（同目录）
        assert_eq!(
            normalize_link_target(Path::new("library/.venv/bin"), Path::new("python3.12")),
            Some(PathBuf::from("library/.venv/bin/python3.12"))
        );
        // 逃出根：拒绝
        assert_eq!(
            normalize_link_target(Path::new("library"), Path::new("../../etc/passwd")),
            None
        );
        assert_eq!(
            normalize_link_target(Path::new("library"), Path::new("/etc/passwd")),
            None
        );
    }

    #[test]
    fn hardlink_targets_resolve_against_archive_root() {
        assert_eq!(
            normalize_link_target(Path::new(""), Path::new("library/x")),
            Some(PathBuf::from("library/x"))
        );
    }

    /// 载荷发布了、客户端却请求不到 = 白传。
    ///
    /// 2026-12 的实测故障：默认主机 `download.agent.hamuna.club` 在权威 NS 上是
    /// NXDOMAIN（发布脚本却已把 353MB 传到 r2.dev），用户点下载直接解析失败。
    /// 这条断言只钉「别再指回那个死域名」+「下载地址能过白名单」，
    /// 不钉具体主机 —— 自建分发用构建期 `DOWNLOAD_HOST` 覆盖是合法用法。
    #[test]
    fn download_host_is_not_the_dead_custom_domain() {
        assert_ne!(
            DOWNLOAD_HOST, "download.agent.hamuna.club",
            "该自定义域无 DNS 记录，请求必然失败"
        );
        let url = download_url("win32-x64");
        assert!(
            validate_download_url(&url).is_ok(),
            "download_url 产出的地址必须能通过自己的白名单: {url}"
        );
        assert!(url.starts_with("https://"));
    }

    /// 续传起点的解析必须严格：解析错的起点会让服务端从错误偏移返回数据，
    /// 拼出来的归档 sha256 必然不匹配（用户看到的是「下载失败」）。
    #[test]
    fn content_range_start_parses_only_well_formed_headers() {
        assert_eq!(
            parse_content_range_start("bytes 1024-546199274/546199275"),
            Some(1024)
        );
        assert_eq!(parse_content_range_start("bytes 0-99/*"), Some(0));
        assert_eq!(parse_content_range_start("1024-546199274/546199275"), None);
        assert_eq!(parse_content_range_start("bytes abc-1/2"), None);
        assert_eq!(parse_content_range_start("bytes -1/2"), None);
    }

    /// `.part` 是续传状态，**cleanup 不能删**。
    ///
    /// 2026-12 的实测故障：`cleanup_abandoned` 把 `.download-*` 当垃圾清掉，
    /// 于是每次点「下载」都从 0 重传 546MB —— 弱网下永远下不完。
    #[test]
    fn cleanup_keeps_resume_state_but_drops_staging() {
        let root = std::env::temp_dir().join(format!(
            "hamuna-media-cleanup-{}-{:?}",
            std::process::id(),
            std::thread::current().id()
        ));
        let _ = fs::remove_dir_all(&root);
        fs::create_dir_all(&root).unwrap();
        let part = root.join(".download-1.0.0-r3-win32-x64.tar.zst.part");
        let staging = root.join(".staging-1.0.0-r3-win32-x64");
        fs::write(&part, b"partial").unwrap();
        fs::create_dir_all(&staging).unwrap();

        cleanup_abandoned(&root);

        assert!(part.is_file(), ".part 是续传状态，cleanup 不能删");
        assert!(!staging.exists(), "半截 staging 必须清掉");
        let _ = fs::remove_dir_all(&root);
    }

    #[test]
    fn windows_reserved_names_are_recognized() {
        for name in ["CON", "nul", "COM1", "LPT9", "trail. "] {
            assert!(is_windows_reserved_segment(name), "{name} 应被识别");
        }
        for name in ["console", "COM0", "LPT", "library"] {
            assert!(!is_windows_reserved_segment(name), "{name} 不该被拦");
        }
    }
}
