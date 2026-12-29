/// Expand a leading `~` the way a POSIX shell would: `~`, `~/x`, `~\x`.
///
/// The tilde is a shell verb, not part of any real path — but CLI argv reaches
/// Rust literally whenever the caller quoted it or spawned the CLI without a
/// shell (agents and scripts do exactly that). Hashing the literal made
/// `~/.hamuna/projects/sino` a *different* workspace than
/// `<home>/.hamuna/projects/sino`: the collector opened its own empty browser
/// profile (key `d065d3b1…`, unified log 2026-12-25) and showed a login page
/// while the panel was still logged in. Any other `~` form (`~user/x`) is not
/// a home reference and is left untouched.
fn expand_home_prefix(path: &str) -> String {
    let rest = if path == "~" {
        ""
    } else if let Some(rest) = path.strip_prefix("~/").or_else(|| path.strip_prefix("~\\")) {
        rest
    } else {
        return path.to_string();
    };
    let Some(home) = dirs::home_dir() else {
        return path.to_string();
    };
    let home = home.to_string_lossy();
    if rest.is_empty() {
        home.into_owned()
    } else {
        format!("{}/{}", home.trim_end_matches(['/', '\\']), rest)
    }
}

/// Stable lexical workspace identity shared by Rust domains.
///
/// This intentionally does not canonicalize because historical tasks and
/// sessions may reference workspaces that are not currently mounted.
pub(crate) fn normalize_workspace_path_identity(path: &str) -> String {
    let expanded = expand_home_prefix(path);
    let path = expanded.as_str();
    let windows_style = (path.len() >= 2 && path.as_bytes()[1] == b':')
        || path.starts_with("\\\\")
        || path.starts_with("//");
    let mut normalized = if windows_style {
        path.replace('\\', "/")
    } else {
        path.to_string()
    };
    if normalized.is_empty() {
        return normalized;
    }

    let bytes = normalized.as_bytes();
    let min_len = if bytes.len() >= 3 && bytes[1] == b':' && bytes[2] == b'/' {
        3
    } else if normalized.starts_with("//") {
        2
    } else if normalized.starts_with('/') {
        1
    } else {
        0
    };
    while normalized.len() > min_len && normalized.ends_with('/') {
        normalized.pop();
    }

    if (normalized.len() >= 2 && normalized.as_bytes()[1] == b':') || normalized.starts_with("//") {
        normalized.make_ascii_lowercase();
    }
    normalized
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn tilde_is_expanded_before_normalizing() {
        let home = dirs::home_dir().unwrap().to_string_lossy().into_owned();
        assert_eq!(
            normalize_workspace_path_identity("~/.hamuna/projects/sino"),
            normalize_workspace_path_identity(&format!("{home}/.hamuna/projects/sino"))
        );
        assert_eq!(
            normalize_workspace_path_identity("~"),
            normalize_workspace_path_identity(&home)
        );
        // 不是「~ + 分隔符」开头的字符串不是家目录引用，原样保留。
        assert_eq!(normalize_workspace_path_identity("~weird/x"), "~weird/x");
    }
}
