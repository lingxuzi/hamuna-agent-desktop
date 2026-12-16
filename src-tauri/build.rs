use std::{
    collections::HashMap,
    env, fs,
    path::{Path, PathBuf},
};

const SPACE_BUILD_ENV_KEYS: &[&str] = &[
    "HAMUNA_SPACE_ENABLED",
    "HAMUNA_SPACE_BASE_URL",
    "HAMUNA_SPACE_DEV_BASE_URL",
    "HAMUNA_SPACE_PUBLIC_CLIENT_ID",
    "HAMUNA_SPACE_CLIENT_ID",
];
const MANAGED_CODEX_RUNTIME_LOCK_PATH: &str = "../src/shared/managed-codex-runtime.json";
const MEDIA_RUNTIME_LOCK_PATH: &str = "../src/shared/media-runtime.json";

fn main() {
    expose_managed_codex_runtime_lock();
    expose_media_runtime_lock();
    expose_space_build_env();
    refresh_system_skills_const();
    stage_agent_templates();
    // Layer A+: managed_codex.rs uses option_env!() for these. Without the
    // rerun-if-env-changed hints, changing them and re-running cargo build
    // would NOT trigger a recompile, so the build would still bake in the
    // previous env values.
    println!("cargo:rerun-if-env-changed=RUNTIME_SETS_BASE_URL");
    println!("cargo:rerun-if-env-changed=DOWNLOAD_HOST");
    tauri_build::build()
}

/// SYSTEM_SKILLS is auto-derived from bundled-skills/ by
/// scripts/generate-system-skills.mjs. Re-emit on any change in the dir or
/// the generator itself; spawn node so a bare `cargo build` (no npm hooks)
/// still produces a fresh generated file. The npm `prebuild:*` / `pretest` /
/// `prelint` hooks are the primary path; this is the safety net for direct
/// cargo invocations.
fn refresh_system_skills_const() {
    let manifest_dir = env::var_os("CARGO_MANIFEST_DIR")
        .map(PathBuf::from)
        .expect("CARGO_MANIFEST_DIR is required");
    let repo_root = manifest_dir.parent().expect("repo root").to_path_buf();
    let bundled_skills_dir = repo_root.join("bundled-skills");
    let generator_script = repo_root.join("scripts/generate-system-skills.mjs");

    println!("cargo:rerun-if-changed={}", bundled_skills_dir.display());
    println!("cargo:rerun-if-changed={}", generator_script.display());

    // `crate::process_cmd::new()` 是 lib crate 的封装，build script 是另一个
    // crate，够不着——而这条 lint 的本意是「运行期 GUI 起子进程不要闪黑窗」。
    // build script 跑在 cargo 自己的控制台里，没有 GUI 场景，所以逐行放行。
    #[allow(clippy::disallowed_methods)]
    let status = std::process::Command::new("node")
        .arg(&generator_script)
        .current_dir(&repo_root)
        .status();
    match status {
        Ok(s) if s.success() => {}
        Ok(s) => panic!("generate-system-skills exited {s}"),
        Err(error) => panic!(
            "failed to spawn generate-system-skills: {error}. Node.js is required for the Rust build."
        ),
    }
}

/// 把 `agent-templates/` 过滤式暂存到 `src-tauri/resources/agent-templates/`。
///
/// 为什么不能直接把 `../agent-templates/<id>` 写进 `tauri.conf.json::bundle.resources`：
/// tauri-build 用 walkdir **无过滤**遍历资源目录（tauri-utils `resources.rs`），
/// 遍历到的错误（不可读文件）会冒泡成 build script panic
/// （`Permission denied (os error 13)`），而遍历到的全部内容都会被复制进安装包
/// —— 同一个遍历既是构建崩溃的根因，也是「仓库 clone 进模板目录 ⇒ 整套 git
/// 历史进安装包」的泄漏面。暂存把这两件事一起解决。
///
/// 暂存脚本逐文件 emit `cargo:rerun-if-changed`（子进程 stdout 直接进 cargo 的
/// 指令流），所以源文件被删除也会触发重建，不会留下过期副本。目标键仍是
/// `mino` / `sino`，包内布局不变，运行期代码不用动。
fn stage_agent_templates() {
    let manifest_dir = env::var_os("CARGO_MANIFEST_DIR")
        .map(PathBuf::from)
        .expect("CARGO_MANIFEST_DIR is required");
    let repo_root = manifest_dir.parent().expect("repo root").to_path_buf();
    let script = repo_root.join("scripts/prepare_agent_templates.mjs");

    println!("cargo:rerun-if-changed={}", script.display());

    // 同上：build script 是独立 crate，够不着 `crate::process_cmd`，且这里没有
    // GUI 场景（build script 跑在 cargo 自己的控制台里）。
    #[allow(clippy::disallowed_methods)]
    let status = std::process::Command::new("node")
        .arg(&script)
        .current_dir(&repo_root)
        .env("HAMUNA_EMIT_CARGO_DIRECTIVES", "1")
        .env("HAMUNA_BUNDLE_RESOURCE_DIR", bundle_resource_dir())
        .status();
    match status {
        Ok(s) if s.success() => {}
        Ok(s) => panic!("prepare_agent_templates exited {s}"),
        Err(error) => panic!(
            "failed to spawn prepare_agent_templates: {error}. Node.js is required for the Rust build."
        ),
    }
}

/// tauri-build 把 `bundle.resources` 复制到 `<target>/<profile>/` 下。OUT_DIR 是
/// `<target>/<profile>/build/<pkg>-<hash>/out`，所以往上找到名为 `build` 的那一级，
/// 它的父目录就是资源落地目录。tauri-build 只覆盖、不删除，上一轮漏进去的内容
/// 会一直留在包里 —— 暂存脚本靠这个路径把残留清掉。
fn bundle_resource_dir() -> PathBuf {
    let out_dir = PathBuf::from(env::var_os("OUT_DIR").expect("OUT_DIR is required"));
    let build_dir = out_dir
        .ancestors()
        .find(|path| path.file_name().is_some_and(|name| name == "build"))
        .expect("OUT_DIR must live under a build directory");
    build_dir
        .parent()
        .expect("build directory must have a parent")
        .to_path_buf()
}

fn expose_managed_codex_runtime_lock() {
    let manifest_dir = env::var_os("CARGO_MANIFEST_DIR")
        .map(PathBuf::from)
        .expect("CARGO_MANIFEST_DIR is required");
    let lock_path = manifest_dir.join(MANAGED_CODEX_RUNTIME_LOCK_PATH);
    println!("cargo:rerun-if-changed={}", lock_path.display());

    let content = fs::read_to_string(&lock_path).unwrap_or_else(|error| {
        panic!(
            "Failed to read Managed Codex runtime lock {}: {error}",
            lock_path.display()
        )
    });
    let lock: serde_json::Value = serde_json::from_str(&content).unwrap_or_else(|error| {
        panic!(
            "Invalid Managed Codex runtime lock {}: {error}",
            lock_path.display()
        )
    });
    let version = required_runtime_lock_string(&lock, "version", &lock_path, "Managed Codex");

    if !is_canonical_runtime_version(version) {
        panic!("Managed Codex version must be canonical semver without surrounding whitespace: {version:?}");
    }
    let runtime_set = format!("codex-{version}");

    println!("cargo:rustc-env=HAMUNA_MANAGED_CODEX_VERSION={version}");
    println!("cargo:rustc-env=HAMUNA_MANAGED_CODEX_RUNTIME_SET={runtime_set}");
}

/// 媒体运行时锁文件（`src/shared/media-runtime.json`）→ 编译期 env。
///
/// 与 Managed Codex 那套的差别：**不自带签名/远端 manifest**，也没有"runtime set"
/// 概念 —— 载荷只随 App 版本变，sha256 全部在构建期算好钉在锁文件里就够了。
/// `artifacts` 整表一起 emit，平台键的判断只存在 `media_runtime.rs` 一处
/// （build script 是独立 crate，拿不到那里的 cfg 映射）。
///
/// 表为空 / 缺当前平台都**不是编译错误**：那意味着「这个平台还没发布产物」，
/// 由运行期返回 `unsupported`。让编译期 panic 会因为一台只在 macOS 上打过包的
/// 机器就直接掐死 Linux 构建。
fn expose_media_runtime_lock() {
    let manifest_dir = env::var_os("CARGO_MANIFEST_DIR")
        .map(PathBuf::from)
        .expect("CARGO_MANIFEST_DIR is required");
    let lock_path = manifest_dir.join(MEDIA_RUNTIME_LOCK_PATH);
    println!("cargo:rerun-if-changed={}", lock_path.display());

    let content = fs::read_to_string(&lock_path).unwrap_or_else(|error| {
        panic!(
            "Failed to read media runtime lock {}: {error}",
            lock_path.display()
        )
    });
    let lock: serde_json::Value = serde_json::from_str(&content).unwrap_or_else(|error| {
        panic!(
            "Invalid media runtime lock {}: {error}",
            lock_path.display()
        )
    });
    let version = required_runtime_lock_string(&lock, "version", &lock_path, "media");
    if !is_canonical_runtime_version(version) {
        panic!("media runtime version must be canonical semver without surrounding whitespace: {version:?}");
    }
    let artifacts = lock
        .get("artifacts")
        .cloned()
        .unwrap_or_else(|| serde_json::Value::Object(Default::default()));
    let artifacts_json = serde_json::to_string(&artifacts)
        .expect("media runtime artifacts must serialize");

    println!("cargo:rustc-env=HAMUNA_MEDIA_RUNTIME_VERSION={version}");
    println!("cargo:rustc-env=HAMUNA_MEDIA_RUNTIME_ARTIFACTS={artifacts_json}");
}

fn is_canonical_runtime_version(version: &str) -> bool {
    if version.is_empty() || version.trim() != version {
        return false;
    }
    let (core, prerelease) = match version.split_once('-') {
        Some((core, prerelease)) => (core, Some(prerelease)),
        None => (version, None),
    };
    let mut core_parts = core.split('.');
    let core_valid = (0..3).all(|_| {
        core_parts
            .next()
            .map(|part| !part.is_empty() && part.bytes().all(|byte| byte.is_ascii_digit()))
            .unwrap_or(false)
    }) && core_parts.next().is_none();
    let prerelease_valid = prerelease
        .map(|value| {
            !value.is_empty()
                && value
                    .bytes()
                    .all(|byte| byte.is_ascii_alphanumeric() || matches!(byte, b'.' | b'-'))
        })
        .unwrap_or(true);
    core_valid && prerelease_valid
}

fn required_runtime_lock_string<'a>(
    lock: &'a serde_json::Value,
    key: &str,
    path: &Path,
    label: &str,
) -> &'a str {
    lock.get(key)
        .and_then(serde_json::Value::as_str)
        .filter(|value| !value.is_empty())
        .unwrap_or_else(|| {
            panic!(
                "{label} runtime lock {} requires non-empty string field {key}",
                path.display()
            )
        })
}

fn expose_space_build_env() {
    for key in SPACE_BUILD_ENV_KEYS {
        println!("cargo:rerun-if-env-changed={key}");
    }

    let root_env_path = env::var_os("CARGO_MANIFEST_DIR")
        .map(PathBuf::from)
        .and_then(|manifest_dir| manifest_dir.parent().map(|root| root.join(".env")));

    let file_env = root_env_path
        .as_ref()
        .map(|path| {
            println!("cargo:rerun-if-changed={}", path.display());
            read_space_env_file(path)
        })
        .unwrap_or_default();

    let mut resolved_env = SPACE_BUILD_ENV_KEYS
        .iter()
        .filter_map(|key| {
            env::var(key)
                .ok()
                .or_else(|| file_env.get(*key).cloned())
                .map(|value| ((*key).to_string(), value))
        })
        .collect::<HashMap<_, _>>();

    if env::var("PROFILE").as_deref() == Ok("release") {
        // An inherited process env is visible to `option_env!` even when it is
        // absent from our resolved map. Emit an explicit empty value so a
        // release rustc invocation cannot accidentally bake in the Dev origin.
        resolved_env.insert("HAMUNA_SPACE_DEV_BASE_URL".to_string(), String::new());
    } else if resolved_env
        .get("HAMUNA_SPACE_DEV_BASE_URL")
        .map(|value| value.trim().is_empty())
        .unwrap_or(false)
    {
        resolved_env.remove("HAMUNA_SPACE_DEV_BASE_URL");
    }

    normalize_space_build_env(&mut resolved_env);

    for key in SPACE_BUILD_ENV_KEYS {
        if let Some(value) = resolved_env.get(*key) {
            println!("cargo:rustc-env={key}={value}");
        }
    }
}

fn read_space_env_file(path: &Path) -> HashMap<String, String> {
    let Ok(content) = fs::read_to_string(path) else {
        return HashMap::new();
    };

    content
        .lines()
        .filter_map(parse_space_env_line)
        .collect::<HashMap<_, _>>()
}

fn parse_space_env_line(line: &str) -> Option<(String, String)> {
    let trimmed = line.trim();
    if trimmed.is_empty() || trimmed.starts_with('#') {
        return None;
    }

    let trimmed = trimmed
        .strip_prefix("export ")
        .unwrap_or(trimmed)
        .trim_start();
    let (key, value) = trimmed.split_once('=')?;
    let key = key.trim();
    if !SPACE_BUILD_ENV_KEYS.contains(&key) {
        return None;
    }

    Some((key.to_string(), parse_env_value(value)))
}

fn parse_env_value(value: &str) -> String {
    let value = strip_unquoted_comment(value.trim()).trim();
    if let Some(unquoted) = value
        .strip_prefix('"')
        .and_then(|inner| inner.strip_suffix('"'))
    {
        return unquoted.to_string();
    }
    if let Some(unquoted) = value
        .strip_prefix('\'')
        .and_then(|inner| inner.strip_suffix('\''))
    {
        return unquoted.to_string();
    }

    value.to_string()
}

fn strip_unquoted_comment(value: &str) -> &str {
    let mut quote: Option<char> = None;
    for (index, ch) in value.char_indices() {
        match ch {
            '"' | '\'' if quote == Some(ch) => quote = None,
            '"' | '\'' if quote.is_none() => quote = Some(ch),
            '#' if quote.is_none() => return value[..index].trim_end(),
            _ => {}
        }
    }
    value
}

fn normalize_space_build_env(values: &mut HashMap<String, String>) {
    let enabled = values
        .get("HAMUNA_SPACE_ENABLED")
        .map(String::as_str)
        .map(space_enabled_flag)
        .unwrap_or(false);
    if !enabled {
        return;
    }

    let base_url = values
        .get("HAMUNA_SPACE_BASE_URL")
        .map(String::as_str)
        .unwrap_or("")
        .trim();
    match normalize_space_base_url("HAMUNA_SPACE_BASE_URL", base_url) {
        Ok(normalized) => {
            values.insert("HAMUNA_SPACE_BASE_URL".to_string(), normalized);
        }
        Err(error) => panic!("Invalid Space build configuration: {error}"),
    }

    if let Some(dev_url) = values
        .get("HAMUNA_SPACE_DEV_BASE_URL")
        .map(String::as_str)
        .map(str::trim)
        .filter(|value| !value.is_empty())
    {
        match normalize_space_base_url("HAMUNA_SPACE_DEV_BASE_URL", dev_url) {
            Ok(normalized) => {
                values.insert("HAMUNA_SPACE_DEV_BASE_URL".to_string(), normalized);
            }
            Err(error) => panic!("Invalid Space Dev build configuration: {error}"),
        }
    }
}

fn space_enabled_flag(value: &str) -> bool {
    matches!(
        value.trim().to_ascii_lowercase().as_str(),
        "1" | "true" | "yes" | "on"
    )
}

fn normalize_space_base_url(key: &str, raw: &str) -> Result<String, String> {
    if raw.is_empty() {
        return Err(format!("{key} is required when HAMUNA_SPACE_ENABLED=true"));
    }
    let mut url = url::Url::parse(raw).map_err(|error| format!("Invalid {key}: {error}"))?;
    if url.scheme() != "https" {
        return Err(format!("{key} must use https"));
    }
    if url.host_str().is_none() {
        return Err(format!("{key} must include a host"));
    }
    if !url.username().is_empty() || url.password().is_some() {
        return Err(format!("{key} must not include credentials"));
    }
    if url.path() != "/" {
        return Err(format!("{key} must not include a path"));
    }
    url.set_query(None);
    url.set_fragment(None);
    Ok(url.to_string().trim_end_matches('/').to_string())
}
