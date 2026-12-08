//! Thumbnail generation for list surfaces (ops materials, future galleries).
//!
//! Why this lives in Rust: the renderer used to build previews by reading the
//! ORIGINAL file (`cmd_workspace_download_file`, up to 50MB, base64 over IPC),
//! `atob` + a byte-by-byte JS loop, then letting the webview decode a full
//! 4000×3000 bitmap down to 32 CSS pixels. A materials folder with 60 photos
//! meant hundreds of MB of string copies on the main thread and ~2GB of decoded
//! pixels — the panel froze. The work belongs to the layer that owns the file,
//! so the decode + downscale happens here and the renderer only ever receives a
//! few KB.
//!
//! Output is a JPEG (`image` crate's enabled codecs: png / jpeg / webp sources),
//! base64-encoded into a `data:` URL. Callers that get an error (unsupported
//! source format, oversized file, decode failure) fall back to a file-type icon.

use std::fs;
use std::io::Read;

use base64::{engine::general_purpose::STANDARD as BASE64, Engine as _};
use serde::Serialize;

use super::path_safety::resolve_existing_inside_workspace;

/// Source files above this are not decoded. A 64MB JPEG is ~10k×10k — far past
/// what a 64px thumbnail can represent, and decoding it costs more than the
/// thumbnail is worth. Callers fall back to the type icon.
const MAX_SOURCE_BYTES: u64 = 64 * 1024 * 1024;

/// Ceiling on the decoder's intermediate allocation. `image` decodes the whole
/// bitmap before downscaling, so a small file can still declare a huge canvas
/// (decompression bomb). 512MB covers a 11500×11500 RGBA photo; anything past
/// that is a preview, not a file we need to look at.
const MAX_DECODE_ALLOC: u64 = 512 * 1024 * 1024;

const DEFAULT_SIZE: u32 = 64;
const MAX_SIZE: u32 = 512;
const JPEG_QUALITY: u8 = 78;

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ThumbnailResult {
    /// Base64-encoded JPEG body. Caller wraps it in `data:<mimeType>;base64,…`.
    pub data: String,
    pub mime_type: String,
}

#[tauri::command]
pub async fn cmd_workspace_thumbnail(
    workspace: String,
    path: String,
    size: Option<u32>,
) -> Result<ThumbnailResult, String> {
    if path.trim().is_empty() {
        return Err("Missing path".to_string());
    }
    let workspace_root = super::path_safety::validate_workspace_root(&workspace)?;
    // Same canonicalize-and-prefix check as the download commands: a thumbnail
    // of a symlinked `/etc/shadow` would leak its pixels just as well as the
    // raw bytes would.
    let resolved = resolve_existing_inside_workspace(&workspace_root, &path)?;
    let edge = size.unwrap_or(DEFAULT_SIZE).clamp(16, MAX_SIZE);

    // Decoding is CPU-bound (50–150ms for a phone photo). Keep it off the async
    // runtime's worker threads so a burst of thumbnails cannot starve IPC.
    tauri::async_runtime::spawn_blocking(move || render(&resolved, edge))
        .await
        .map_err(|e| format!("thumbnail task failed: {e}"))?
}

fn render(resolved: &std::path::Path, edge: u32) -> Result<ThumbnailResult, String> {
    let metadata = fs::metadata(resolved).map_err(|_| "File not found".to_string())?;
    if !metadata.is_file() {
        return Err("Not a regular file".to_string());
    }
    if metadata.len() > MAX_SOURCE_BYTES {
        return Err("File too large to thumbnail".to_string());
    }

    let mut bytes = Vec::with_capacity(metadata.len() as usize);
    fs::File::open(resolved)
        .map_err(|e| format!("Open failed: {e}"))?
        .by_ref()
        .take(MAX_SOURCE_BYTES + 1)
        .read_to_end(&mut bytes)
        .map_err(|e| format!("Read failed: {e}"))?;
    if bytes.len() as u64 > MAX_SOURCE_BYTES {
        return Err("File too large to thumbnail".to_string());
    }

    let mut reader = image::ImageReader::new(std::io::Cursor::new(&bytes))
        .with_guessed_format()
        .map_err(|e| format!("Format sniff failed: {e}"))?;
    let mut limits = image::Limits::default();
    limits.max_alloc = Some(MAX_DECODE_ALLOC);
    reader.limits(limits);

    let image = reader
        .decode()
        .map_err(|e| format!("Decode failed: {e}"))?;
    // `thumbnail` keeps the aspect ratio but will happily UPSCALE: a 20×20 icon
    // passed through `thumbnail(64, 64)` comes back 64×64, which is both slower
    // and blurrier than the original. Small sources ship as-is.
    let thumb = if image.width() <= edge && image.height() <= edge {
        image.to_rgb8()
    } else {
        // Fast box filter: Lanczos on 12 megapixels costs ~10× for no visible
        // difference at this size.
        image.thumbnail(edge, edge).to_rgb8()
    };

    let mut out = Vec::new();
    image::codecs::jpeg::JpegEncoder::new_with_quality(&mut out, JPEG_QUALITY)
        .encode_image(&thumb)
        .map_err(|e| format!("Encode failed: {e}"))?;

    Ok(ThumbnailResult {
        data: BASE64.encode(&out),
        mime_type: "image/jpeg".to_string(),
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::workspace_files::test_support::make_test_workspace;
    use image::{Rgb, RgbImage};

    fn write_png(dir: &std::path::Path, name: &str, w: u32, h: u32) {
        let mut img = RgbImage::new(w, h);
        for (x, y, px) in img.enumerate_pixels_mut() {
            *px = Rgb([(x % 256) as u8, (y % 256) as u8, 128]);
        }
        img.save(dir.join(name)).unwrap();
    }

    #[tokio::test]
    async fn downscales_to_requested_edge() {
        let ws = make_test_workspace("thumb_ok");
        write_png(&ws, "big.png", 800, 400);

        let res = cmd_workspace_thumbnail(
            ws.to_string_lossy().to_string(),
            "big.png".to_string(),
            Some(64),
        )
        .await
        .unwrap();

        assert_eq!(res.mime_type, "image/jpeg");
        let decoded = BASE64.decode(&res.data).unwrap();
        let thumb = image::load_from_memory(&decoded).unwrap();
        // Aspect ratio preserved: 800×400 → 64×32.
        assert_eq!((thumb.width(), thumb.height()), (64, 32));
        let _ = fs::remove_dir_all(&ws);
    }

    #[tokio::test]
    async fn defaults_size_and_never_upscales() {
        let ws = make_test_workspace("thumb_small");
        write_png(&ws, "small.png", 20, 20);

        let res = cmd_workspace_thumbnail(
            ws.to_string_lossy().to_string(),
            "small.png".to_string(),
            None,
        )
        .await
        .unwrap();

        let decoded = BASE64.decode(&res.data).unwrap();
        let thumb = image::load_from_memory(&decoded).unwrap();
        assert_eq!((thumb.width(), thumb.height()), (20, 20));
        let _ = fs::remove_dir_all(&ws);
    }

    #[tokio::test]
    async fn rejects_non_image() {
        let ws = make_test_workspace("thumb_not_image");
        fs::write(ws.join("notes.txt"), b"hello").unwrap();

        let res = cmd_workspace_thumbnail(
            ws.to_string_lossy().to_string(),
            "notes.txt".to_string(),
            Some(64),
        )
        .await;
        assert!(res.is_err());
        let _ = fs::remove_dir_all(&ws);
    }

    #[tokio::test]
    async fn rejects_oversize_source() {
        let ws = make_test_workspace("thumb_oversize");
        let buf = vec![0u8; (MAX_SOURCE_BYTES + 1) as usize];
        fs::write(ws.join("huge.png"), &buf).unwrap();

        let res = cmd_workspace_thumbnail(
            ws.to_string_lossy().to_string(),
            "huge.png".to_string(),
            Some(64),
        )
        .await;
        assert!(res.is_err());
        let _ = fs::remove_dir_all(&ws);
    }

    #[tokio::test]
    async fn rejects_traversal() {
        let ws = make_test_workspace("thumb_traversal");
        let res = cmd_workspace_thumbnail(
            ws.to_string_lossy().to_string(),
            "../etc/hosts".to_string(),
            Some(64),
        )
        .await;
        assert!(res.is_err());
        let _ = fs::remove_dir_all(&ws);
    }

    // Same symlink-escape regression as download.rs: a link inside the workspace
    // must not let the renderer render pixels from outside it.
    #[cfg(unix)]
    #[tokio::test]
    async fn rejects_symlink_escape() {
        use std::os::unix::fs::symlink;
        let ws = make_test_workspace("thumb_symlink_escape");
        let outside = std::env::temp_dir().join(format!("thumb_outside_{}", std::process::id()));
        fs::create_dir_all(&outside).unwrap();
        let secret = outside.join("secret.png");
        write_png(&outside, "secret.png", 32, 32);
        symlink(&secret, ws.join("evil.png")).unwrap();

        let res = cmd_workspace_thumbnail(
            ws.to_string_lossy().to_string(),
            "evil.png".to_string(),
            Some(64),
        )
        .await;
        assert!(res.is_err());
        let _ = fs::remove_dir_all(&ws);
        let _ = fs::remove_dir_all(&outside);
    }
}
