//! 物料图片编辑：旋转、翻转、缩放、色温/亮度/对比度/饱和度调整后原地写回。
//!
//! 为什么放在 Rust 而不是 renderer canvas 导出：工作区文件写入必须经过
//! `workspace_files` 的路径校验与原子写（symlink 逃逸、tmp+rename），并且原图
//! 可能是 1080p 级大图，走 IPC 传 base64 既慢又容易把 WebView 堆撑爆。这里
//! 只接收编辑参数，解码/处理/编码/落盘都在 Rust 完成。
//!
//! 支持格式与 `image` crate 启用的编解码器一致：jpeg / png / webp。输出按原
//! 扩展名编码；jpeg 质量 92，png/webp 保留透明通道。处理顺序固定为：
//! 翻转 → 旋转 → 缩放 → 颜色调整（色温 → 亮度 → 对比度 → 饱和度），与前端
//! 预览的 canvas 变换顺序保持一致。

use std::fs;
use std::io::{Cursor, Read};
use std::path::Path;

use image::{ImageFormat, RgbaImage};
use serde::Deserialize;

use super::path_safety::{
    atomic_write_file, resolve_existing_inside_workspace, validate_workspace_root,
};
use super::thumbnail::{decode_semaphore, MAX_DECODE_ALLOC, MAX_SOURCE_BYTES};

const JPEG_QUALITY: u8 = 92;
const MIN_SCALE_PERCENT: f32 = 10.0;
const MAX_SCALE_PERCENT: f32 = 400.0;

fn default_scale() -> f32 {
    100.0
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ImageEditOps {
    /// 顺时针旋转角度，必须是 90 的倍数（支持负值，内部归一化到 0/90/180/270）。
    #[serde(default)]
    pub rotate: i32,
    #[serde(default)]
    pub flip_horizontal: bool,
    #[serde(default)]
    pub flip_vertical: bool,
    /// 缩放百分比（100 = 保持原尺寸）。输出尺寸按旋转后的宽高乘以该比例。
    #[serde(default = "default_scale")]
    pub scale: f32,
    /// 色温 -100（冷）..100（暖）。
    #[serde(default)]
    pub temperature: f32,
    /// 亮度 -100..100。
    #[serde(default)]
    pub brightness: f32,
    /// 对比度 -100..100。
    #[serde(default)]
    pub contrast: f32,
    /// 饱和度 -100..100。
    #[serde(default)]
    pub saturation: f32,
}

fn format_for_extension(path: &Path) -> Result<ImageFormat, String> {
    let ext = path
        .extension()
        .and_then(|e| e.to_str())
        .map(|e| e.to_ascii_lowercase())
        .unwrap_or_default();
    match ext.as_str() {
        "jpg" | "jpeg" => Ok(ImageFormat::Jpeg),
        "png" => Ok(ImageFormat::Png),
        "webp" => Ok(ImageFormat::WebP),
        _ => Err("Unsupported image format".to_string()),
    }
}

fn normalize_rotation(rotate: i32) -> Result<u32, String> {
    let deg = ((rotate % 360) + 360) % 360;
    match deg {
        0 | 90 | 180 | 270 => Ok(deg as u32),
        _ => Err("Rotate must be a multiple of 90 degrees".to_string()),
    }
}

fn apply_color_ops(rgba: &mut RgbaImage, ops: &ImageEditOps) {
    let temp = ops.temperature.clamp(-100.0, 100.0) / 100.0;
    let r_mul = 1.0 + 0.30 * temp;
    let b_mul = 1.0 - 0.30 * temp;
    let brightness = ops.brightness.clamp(-100.0, 100.0) / 100.0 * 96.0;
    let contrast = 1.0 + ops.contrast.clamp(-100.0, 100.0) / 100.0;
    let saturation = 1.0 + ops.saturation.clamp(-100.0, 100.0) / 100.0;

    for px in rgba.pixels_mut() {
        let mut r = px[0] as f32 * r_mul;
        let mut g = px[1] as f32;
        let mut b = px[2] as f32 * b_mul;

        r += brightness;
        g += brightness;
        b += brightness;

        r = (r - 127.5) * contrast + 127.5;
        g = (g - 127.5) * contrast + 127.5;
        b = (b - 127.5) * contrast + 127.5;

        let lum = 0.299 * r + 0.587 * g + 0.114 * b;
        r = lum + (r - lum) * saturation;
        g = lum + (g - lum) * saturation;
        b = lum + (b - lum) * saturation;

        px[0] = r.round().clamp(0.0, 255.0) as u8;
        px[1] = g.round().clamp(0.0, 255.0) as u8;
        px[2] = b.round().clamp(0.0, 255.0) as u8;
    }
}

fn transform(mut rgba: RgbaImage, ops: &ImageEditOps, rotate: u32) -> RgbaImage {
    if ops.flip_horizontal {
        image::imageops::flip_horizontal_in_place(&mut rgba);
    }
    if ops.flip_vertical {
        image::imageops::flip_vertical_in_place(&mut rgba);
    }
    rgba = match rotate {
        90 => image::imageops::rotate90(&rgba),
        180 => image::imageops::rotate180(&rgba),
        270 => image::imageops::rotate270(&rgba),
        _ => rgba,
    };

    let scale = ops.scale.clamp(MIN_SCALE_PERCENT, MAX_SCALE_PERCENT) / 100.0;
    if (scale - 1.0).abs() > 0.001 {
        let nw = ((rgba.width() as f32 * scale).round() as u32).max(1);
        let nh = ((rgba.height() as f32 * scale).round() as u32).max(1);
        rgba = image::imageops::resize(&rgba, nw, nh, image::imageops::FilterType::Lanczos3);
    }

    apply_color_ops(&mut rgba, ops);
    rgba
}

fn encode(rgba: RgbaImage, format: ImageFormat) -> Result<Vec<u8>, String> {
    let mut out = Vec::new();
    match format {
        ImageFormat::Jpeg => {
            let rgb = image::DynamicImage::ImageRgba8(rgba).to_rgb8();
            image::codecs::jpeg::JpegEncoder::new_with_quality(&mut out, JPEG_QUALITY)
                .encode_image(&rgb)
                .map_err(|e| format!("Encode failed: {e}"))?;
        }
        ImageFormat::Png | ImageFormat::WebP => {
            image::DynamicImage::ImageRgba8(rgba)
                .write_to(Cursor::new(&mut out), format)
                .map_err(|e| format!("Encode failed: {e}"))?;
        }
        _ => return Err("Unsupported image format".to_string()),
    }
    Ok(out)
}

fn decode(resolved: &Path) -> Result<(RgbaImage, ImageFormat), String> {
    let metadata = fs::metadata(resolved).map_err(|_| "File not found".to_string())?;
    if !metadata.is_file() {
        return Err("Not a regular file".to_string());
    }
    if metadata.len() > MAX_SOURCE_BYTES {
        return Err("File too large to edit".to_string());
    }

    let mut bytes = Vec::with_capacity(metadata.len() as usize);
    fs::File::open(resolved)
        .map_err(|e| format!("Open failed: {e}"))?
        .by_ref()
        .take(MAX_SOURCE_BYTES + 1)
        .read_to_end(&mut bytes)
        .map_err(|e| format!("Read failed: {e}"))?;
    if bytes.len() as u64 > MAX_SOURCE_BYTES {
        return Err("File too large to edit".to_string());
    }

    let mut reader = image::ImageReader::new(Cursor::new(&bytes))
        .with_guessed_format()
        .map_err(|e| format!("Format sniff failed: {e}"))?;
    let format = reader
        .format()
        .ok_or_else(|| "Unrecognized image format".to_string())?;
    if !matches!(format, ImageFormat::Jpeg | ImageFormat::Png | ImageFormat::WebP) {
        return Err("Unsupported image format".to_string());
    }
    let mut limits = image::Limits::default();
    limits.max_alloc = Some(MAX_DECODE_ALLOC);
    reader.limits(limits);
    let image = reader
        .decode()
        .map_err(|e| format!("Decode failed: {e}"))?;
    Ok((image.to_rgba8(), format))
}

#[tauri::command]
pub async fn cmd_workspace_edit_image(
    workspace: String,
    path: String,
    ops: ImageEditOps,
) -> Result<(), String> {
    let trimmed = path.trim();
    if trimmed.is_empty() {
        return Err("path is required".to_string());
    }
    let rotate = normalize_rotation(ops.rotate)?;
    let workspace_root = validate_workspace_root(&workspace)?;
    let resolved = resolve_existing_inside_workspace(&workspace_root, trimmed)?;
    let metadata = fs::symlink_metadata(&resolved).map_err(|_| "File not found".to_string())?;
    if !metadata.is_file() {
        return Err("Not a regular file".to_string());
    }
    let output_format = format_for_extension(&resolved)?;

    let _permit = decode_semaphore()
        .acquire()
        .await
        .map_err(|_| "image decoder closed".to_string())?;

    tauri::async_runtime::spawn_blocking(move || {
        let (rgba, source_format) = decode(&resolved)?;
        if output_format != source_format {
            return Err("Image extension does not match file format".to_string());
        }
        let edited = transform(rgba, &ops, rotate);
        let bytes = encode(edited, output_format)?;
        atomic_write_file(&resolved, &bytes)
    })
    .await
    .map_err(|e| format!("image edit task failed: {e}"))?
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::workspace_files::test_support::make_test_workspace;
    use image::{Rgba, RgbaImage};

    fn write_png(dir: &Path, name: &str, img: &RgbaImage) {
        img.save(dir.join(name)).unwrap();
    }

    #[tokio::test]
    async fn rotates_and_scales_image() {
        let ws = make_test_workspace("edit_rotate_scale");
        let mut img = RgbaImage::new(4, 2);
        for (x, y, px) in img.enumerate_pixels_mut() {
            *px = Rgba([(x * 40) as u8, (y * 80) as u8, 100, 255]);
        }
        write_png(&ws, "a.png", &img);

        cmd_workspace_edit_image(
            ws.to_string_lossy().to_string(),
            "a.png".to_string(),
            ImageEditOps {
                rotate: 90,
                flip_horizontal: false,
                flip_vertical: false,
                scale: 50.0,
                temperature: 0.0,
                brightness: 0.0,
                contrast: 0.0,
                saturation: 0.0,
            },
        )
        .await
        .unwrap();

        let out = image::open(ws.join("a.png")).unwrap();
        assert_eq!((out.width(), out.height()), (1, 2));
        let _ = fs::remove_dir_all(&ws);
    }

    #[tokio::test]
    async fn warms_image_temperature() {
        let ws = make_test_workspace("edit_warm");
        let mut img = RgbaImage::new(1, 1);
        img.put_pixel(0, 0, Rgba([100, 100, 100, 255]));
        write_png(&ws, "a.png", &img);

        cmd_workspace_edit_image(
            ws.to_string_lossy().to_string(),
            "a.png".to_string(),
            ImageEditOps {
                rotate: 0,
                flip_horizontal: false,
                flip_vertical: false,
                scale: 100.0,
                temperature: 100.0,
                brightness: 0.0,
                contrast: 0.0,
                saturation: 0.0,
            },
        )
        .await
        .unwrap();

        let out = image::open(ws.join("a.png")).unwrap().to_rgba8();
        let px = out.get_pixel(0, 0);
        assert!(px[0] > px[2], "warm temp should raise R above B: {:?}", px);
        let _ = fs::remove_dir_all(&ws);
    }

    #[tokio::test]
    async fn rejects_traversal_and_unsupported_format() {
        let ws = make_test_workspace("edit_reject");
        fs::write(ws.join("a.gif"), b"GIF89a").unwrap();
        let ws_str = ws.to_string_lossy().to_string();
        let ops = ImageEditOps {
            rotate: 0,
            flip_horizontal: false,
            flip_vertical: false,
            scale: 100.0,
            temperature: 0.0,
            brightness: 0.0,
            contrast: 0.0,
            saturation: 0.0,
        };
        assert!(
            cmd_workspace_edit_image(ws_str.clone(), "../etc/hosts".to_string(), ops).await.is_err()
        );
        let ops2 = ImageEditOps {
            rotate: 0,
            flip_horizontal: false,
            flip_vertical: false,
            scale: 100.0,
            temperature: 0.0,
            brightness: 0.0,
            contrast: 0.0,
            saturation: 0.0,
        };
        assert!(
            cmd_workspace_edit_image(ws_str, "a.gif".to_string(), ops2).await.is_err()
        );
        let _ = fs::remove_dir_all(&ws);
    }
}
