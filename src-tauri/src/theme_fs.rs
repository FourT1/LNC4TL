//! Lưu trữ ảnh giao diện tuỳ biến (tab "Giao diện") tại `$APPCONFIG/custom-themes/`.
//!
//! - Chỉ chấp nhận đúng 36 ô (12 tháng + 24 linh vật Nam/Nữ) → chặn path traversal.
//! - Tên tệp: `<slot>.webp` (biến thể `main`) và `<slot>.mobile.webp` (biến thể `mobile`).
//! - Hộp chọn tệp/thư mục mở phía Rust; đường dẫn người dùng đã chọn được ghi vào
//!   allowlist phiên, `theme_read_external_data_url` chỉ đọc đường dẫn trong allowlist
//!   (command tự viết không đi qua capability nên phải tự giới hạn).
//! - Ảnh trả về frontend dưới dạng `data:` URI (CSP `img-src 'self' data: https:`).

use base64::{engine::general_purpose::STANDARD as BASE64, Engine as _};
use serde::Serialize;
use std::collections::HashSet;
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use std::time::UNIX_EPOCH;
use tauri::ipc::{InvokeBody, Request};
use tauri::{AppHandle, Manager, State, WebviewWindow};
use tauri_plugin_dialog::{DialogExt, FileDialogBuilder};

/// Giới hạn kích thước một ảnh đọc/ghi: 25 MB
const MAX_IMAGE_BYTES: u64 = 25 * 1024 * 1024;
/// Số tệp tối đa trả về khi quét một thư mục gói ảnh (gói chuẩn 36 ô × 2 biến thể)
const MAX_SCAN_FILES: usize = 400;
/// Thư mục con trong AppConfig chứa ảnh tuỳ biến
const CUSTOM_DIR: &str = "custom-themes";
/// Thư mục con tuỳ chọn trong gói ảnh chứa biến thể Mobile
const MOBILE_SUBDIR: &str = "mobile";
/// Đuôi ảnh được chấp nhận khi chọn từ máy người dùng
const IMAGE_EXTS: [&str; 4] = ["png", "jpg", "jpeg", "webp"];
/// 12 Địa Chi theo thứ tự Tý → Hợi (`tyj` = Tỵ, phân biệt với `ty` = Tý)
const BRANCH_SLUGS: [&str; 12] = [
    "ty", "suu", "dan", "mao", "thin", "tyj", "ngo", "mui", "than", "dau", "tuat", "hoi",
];

/// Tập đường dẫn (đã canonicalize) người dùng chọn qua hộp thoại trong phiên chạy hiện tại
#[derive(Default)]
pub struct ThemeAllowlist(pub Mutex<HashSet<PathBuf>>);

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PickedExternalFile {
    pub name: String,
    pub path: String,
    pub in_mobile_dir: bool,
    pub bytes: u64,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PickedSingleImage {
    pub name: String,
    pub path: String,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CustomSlotMeta {
    pub slot: String,
    pub variant: String,
    pub mtime_ms: u64,
    pub bytes: u64,
}

// ---------------------------------------------------------------------------
// Kiểm tra hợp lệ (thuần, có unit test)
// ---------------------------------------------------------------------------

/// Ô hợp lệ: `month-01..month-12` hoặc `mascot-<chi>-<male|female>`
fn is_valid_slot(slot: &str) -> bool {
    if let Some(mm) = slot.strip_prefix("month-") {
        return mm.len() == 2
            && mm.chars().all(|c| c.is_ascii_digit())
            && matches!(mm.parse::<u8>(), Ok(1..=12));
    }
    if let Some(rest) = slot.strip_prefix("mascot-") {
        if let Some((branch, gender)) = rest.rsplit_once('-') {
            return BRANCH_SLUGS.contains(&branch) && matches!(gender, "male" | "female");
        }
    }
    false
}

/// Biến thể ảnh: thiếu → `main`; chỉ chấp nhận `main` | `mobile`
fn parse_variant(variant: Option<&str>) -> Result<&'static str, String> {
    match variant.map(str::trim) {
        None | Some("") | Some("main") => Ok("main"),
        Some("mobile") => Ok("mobile"),
        Some(other) => Err(format!("Biến thể ảnh không hợp lệ: {}", other)),
    }
}

/// Tên tệp lưu trữ của một ô (đã kiểm whitelist)
fn slot_file_name(slot: &str, variant: &str) -> Result<String, String> {
    if !is_valid_slot(slot) {
        return Err(format!("Ô giao diện không hợp lệ: {}", slot));
    }
    Ok(match variant {
        "mobile" => format!("{}.mobile.webp", slot),
        _ => format!("{}.webp", slot),
    })
}

/// Tách tên tệp trong `custom-themes` thành (slot, variant); bỏ qua tệp lạ / `.tmp`
fn parse_stored_file_name(name: &str) -> Option<(String, &'static str)> {
    let (stem, variant) = if let Some(s) = name.strip_suffix(".mobile.webp") {
        (s, "mobile")
    } else if let Some(s) = name.strip_suffix(".webp") {
        (s, "main")
    } else {
        return None;
    };
    if is_valid_slot(stem) {
        Some((stem.to_string(), variant))
    } else {
        None
    }
}

/// Đuôi tệp có phải ảnh được hỗ trợ (không phân biệt hoa/thường)
fn has_image_ext(path: &Path) -> bool {
    path.extension()
        .and_then(|e| e.to_str())
        .map(|e| IMAGE_EXTS.contains(&e.to_ascii_lowercase().as_str()))
        .unwrap_or(false)
}

/// Nhận diện MIME theo magic bytes: PNG `89 50 4E 47 0D 0A 1A 0A`, JPEG `FF D8 FF`,
/// WEBP `RIFF....WEBP`
fn detect_image_mime(bytes: &[u8]) -> Option<&'static str> {
    if bytes.len() >= 8 && bytes[..8] == [0x89, b'P', b'N', b'G', 0x0D, 0x0A, 0x1A, 0x0A] {
        return Some("image/png");
    }
    if bytes.len() >= 3 && bytes[..3] == [0xFF, 0xD8, 0xFF] {
        return Some("image/jpeg");
    }
    if is_webp(bytes) {
        return Some("image/webp");
    }
    None
}

fn is_webp(bytes: &[u8]) -> bool {
    bytes.len() >= 12 && &bytes[..4] == b"RIFF" && &bytes[8..12] == b"WEBP"
}

fn to_data_url(mime: &str, bytes: &[u8]) -> String {
    format!("data:{};base64,{}", mime, BASE64.encode(bytes))
}

/// Thời điểm sửa đổi tệp tính bằng mili-giây Unix (dùng làm khoá cache palette `slot@mtime`)
fn mtime_ms(meta: &std::fs::Metadata) -> u64 {
    meta.modified()
        .ok()
        .and_then(|t| t.duration_since(UNIX_EPOCH).ok())
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

fn canonical(path: &Path) -> Option<PathBuf> {
    std::fs::canonicalize(path).ok()
}

fn allowlist_insert(state: &ThemeAllowlist, path: &Path) {
    if let Some(c) = canonical(path) {
        if let Ok(mut set) = state.0.lock() {
            set.insert(c);
        }
    }
}

fn allowlist_contains(state: &ThemeAllowlist, path: &Path) -> bool {
    match canonical(path) {
        Some(c) => state.0.lock().map(|set| set.contains(&c)).unwrap_or(false),
        None => false,
    }
}

fn custom_dir(app: &AppHandle) -> Result<PathBuf, String> {
    app.path()
        .app_config_dir()
        .map(|d| d.join(CUSTOM_DIR))
        .map_err(|e| format!("Không xác định được thư mục cấu hình ứng dụng: {}", e))
}

fn file_dialog(app: &AppHandle, window: &WebviewWindow) -> FileDialogBuilder<tauri::Wry> {
    let builder = app.dialog().file();
    #[cfg(desktop)]
    let builder = builder.set_parent(window);
    #[cfg(not(desktop))]
    let _ = window;
    builder
}

/// Liệt kê ảnh hợp lệ (đuôi + 0 < kích thước ≤ 25 MB) trong một thư mục, không đệ quy
fn scan_image_files(dir: &Path, in_mobile_dir: bool, out: &mut Vec<PickedExternalFile>) {
    let Ok(entries) = std::fs::read_dir(dir) else {
        return;
    };
    let mut found: Vec<PickedExternalFile> = entries
        .filter_map(|e| e.ok())
        .filter_map(|entry| {
            let path = entry.path();
            let meta = entry.metadata().ok()?;
            if !meta.is_file() || !has_image_ext(&path) {
                return None;
            }
            let bytes = meta.len();
            if bytes == 0 || bytes > MAX_IMAGE_BYTES {
                return None;
            }
            Some(PickedExternalFile {
                name: entry.file_name().to_string_lossy().into_owned(),
                path: path.to_string_lossy().into_owned(),
                in_mobile_dir,
                bytes,
            })
        })
        .collect();
    found.sort_by(|a, b| a.name.to_lowercase().cmp(&b.name.to_lowercase()));
    out.extend(found);
}

// ---------------------------------------------------------------------------
// Commands
// ---------------------------------------------------------------------------

/// Mở hộp chọn thư mục gói ảnh, quét 1 cấp + thư mục con `mobile/`.
/// Bắt buộc `async`: `blocking_pick_folder` không được chạy trên main thread.
#[tauri::command]
pub async fn theme_pick_folder(
    app: AppHandle,
    window: WebviewWindow,
    state: State<'_, ThemeAllowlist>,
) -> Result<Option<Vec<PickedExternalFile>>, String> {
    // Android/iOS: plugin dialog không có chọn thư mục, chỉ chọn được từng ảnh.
    #[cfg(mobile)]
    {
        let _ = (&app, &window, &state);
        return Err("Điện thoại chưa hỗ trợ chọn thư mục, hãy chọn từng ảnh.".into());
    }
    #[cfg(desktop)]
    {
        let picked = file_dialog(&app, &window)
            .set_title("Chọn thư mục gói ảnh giao diện")
            .blocking_pick_folder();
        let Some(picked) = picked else {
            return Ok(None);
        };
        let dir = picked
            .into_path()
            .map_err(|e| format!("Đường dẫn thư mục không hợp lệ: {}", e))?;

        let mut files = Vec::new();
        scan_image_files(&dir, false, &mut files);
        let mobile = dir.join(MOBILE_SUBDIR);
        if mobile.is_dir() {
            scan_image_files(&mobile, true, &mut files);
        }
        files.truncate(MAX_SCAN_FILES);
        for f in &files {
            allowlist_insert(&state, Path::new(&f.path));
        }
        Ok(Some(files))
    }
}

/// Mở hộp chọn một ảnh (png/jpg/jpeg/webp) để đổi lẻ một ô.
/// Bắt buộc `async`: `blocking_pick_file` không được chạy trên main thread.
#[tauri::command]
pub async fn theme_pick_image(
    app: AppHandle,
    window: WebviewWindow,
    state: State<'_, ThemeAllowlist>,
) -> Result<Option<PickedSingleImage>, String> {
    let picked = file_dialog(&app, &window)
        .set_title("Chọn ảnh giao diện")
        .add_filter("Ảnh", &IMAGE_EXTS)
        .blocking_pick_file();
    let Some(picked) = picked else {
        return Ok(None);
    };
    let path = picked
        .into_path()
        .map_err(|e| format!("Đường dẫn ảnh không hợp lệ: {}", e))?;
    if !has_image_ext(&path) {
        return Err("Chỉ hỗ trợ ảnh PNG, JPG hoặc WEBP.".to_string());
    }
    allowlist_insert(&state, &path);
    Ok(Some(PickedSingleImage {
        name: path
            .file_name()
            .map(|n| n.to_string_lossy().into_owned())
            .unwrap_or_default(),
        path: path.to_string_lossy().into_owned(),
    }))
}

/// Đọc ảnh người dùng vừa chọn (chỉ đường dẫn trong allowlist phiên) → `data:` URI
#[tauri::command]
pub async fn theme_read_external_data_url(
    path: String,
    state: State<'_, ThemeAllowlist>,
) -> Result<String, String> {
    let p = PathBuf::from(path.trim());
    if !allowlist_contains(&state, &p) {
        return Err("Ảnh chưa được chọn qua hộp thoại của ứng dụng.".to_string());
    }
    if !has_image_ext(&p) {
        return Err("Chỉ hỗ trợ ảnh PNG, JPG hoặc WEBP.".to_string());
    }
    let meta = std::fs::metadata(&p).map_err(|e| format!("Không đọc được ảnh: {}", e))?;
    if meta.len() == 0 || meta.len() > MAX_IMAGE_BYTES {
        return Err("Ảnh rỗng hoặc vượt quá 25 MB.".to_string());
    }
    let bytes = std::fs::read(&p).map_err(|e| format!("Không đọc được ảnh: {}", e))?;
    let mime = detect_image_mime(&bytes)
        .ok_or_else(|| "Nội dung tệp không phải ảnh PNG/JPG/WEBP hợp lệ.".to_string())?;
    Ok(to_data_url(mime, &bytes))
}

/// Ghi ảnh WEBP (raw body) vào ô `x-slot` / biến thể `x-variant`; ghi `.tmp` rồi đổi tên
#[tauri::command]
pub async fn theme_write_slot(
    app: AppHandle,
    request: Request<'_>,
) -> Result<CustomSlotMeta, String> {
    let header = |key: &str| -> Option<String> {
        request
            .headers()
            .get(key)
            .and_then(|v| v.to_str().ok())
            .map(|s| s.trim().to_string())
    };
    let slot = header("x-slot").ok_or_else(|| "Thiếu header x-slot.".to_string())?;
    let variant = parse_variant(header("x-variant").as_deref())?;
    let file_name = slot_file_name(&slot, variant)?;

    let InvokeBody::Raw(data) = request.body() else {
        return Err("Dữ liệu ảnh phải gửi dạng nhị phân (raw body).".to_string());
    };
    if data.is_empty() || data.len() as u64 > MAX_IMAGE_BYTES {
        return Err("Ảnh rỗng hoặc vượt quá 25 MB.".to_string());
    }
    if !is_webp(data) {
        return Err("Ảnh lưu trữ phải ở định dạng WEBP.".to_string());
    }

    let dir = custom_dir(&app)?;
    std::fs::create_dir_all(&dir)
        .map_err(|e| format!("Không thể tạo thư mục custom-themes: {}", e))?;
    let full = dir.join(&file_name);
    let tmp = dir.join(format!("{}.tmp", file_name));
    std::fs::write(&tmp, data).map_err(|e| format!("Không thể ghi ảnh tạm: {}", e))?;
    // std::fs::rename trên Windows thay thế tệp đích nếu đã tồn tại
    if let Err(e) = std::fs::rename(&tmp, &full) {
        let _ = std::fs::remove_file(&tmp);
        return Err(format!("Không thể lưu ảnh {}: {}", file_name, e));
    }
    let meta = std::fs::metadata(&full).map_err(|e| format!("Không đọc được ảnh vừa lưu: {}", e))?;
    Ok(CustomSlotMeta {
        slot,
        variant: variant.to_string(),
        mtime_ms: mtime_ms(&meta),
        bytes: meta.len(),
    })
}

/// Đọc ảnh tuỳ biến của một ô → `data:image/webp;base64,…` (None nếu chưa tuỳ biến)
#[tauri::command]
pub async fn theme_read_slot_data_url(
    app: AppHandle,
    slot: String,
    variant: Option<String>,
) -> Result<Option<String>, String> {
    let variant = parse_variant(variant.as_deref())?;
    let file_name = slot_file_name(&slot, variant)?;
    let full = custom_dir(&app)?.join(file_name);
    if !full.is_file() {
        return Ok(None);
    }
    let bytes = std::fs::read(&full).map_err(|e| format!("Không đọc được ảnh tuỳ biến: {}", e))?;
    let mime = detect_image_mime(&bytes).unwrap_or("image/webp");
    Ok(Some(to_data_url(mime, &bytes)))
}

/// Danh sách ô đã tuỳ biến (nguồn sự thật) kèm mtime để làm khoá cache palette
#[tauri::command]
pub async fn theme_list_slots(app: AppHandle) -> Result<Vec<CustomSlotMeta>, String> {
    let dir = custom_dir(&app)?;
    let Ok(entries) = std::fs::read_dir(&dir) else {
        return Ok(Vec::new());
    };
    let mut list: Vec<CustomSlotMeta> = entries
        .filter_map(|e| e.ok())
        .filter_map(|entry| {
            let meta = entry.metadata().ok()?;
            if !meta.is_file() {
                return None;
            }
            let name = entry.file_name().to_string_lossy().into_owned();
            let (slot, variant) = parse_stored_file_name(&name)?;
            Some(CustomSlotMeta {
                slot,
                variant: variant.to_string(),
                mtime_ms: mtime_ms(&meta),
                bytes: meta.len(),
            })
        })
        .collect();
    list.sort_by(|a, b| a.slot.cmp(&b.slot).then(a.variant.cmp(&b.variant)));
    Ok(list)
}

/// Bỏ tuỳ biến một ô; `variant` bỏ trống = xoá cả `main` và `mobile`
#[tauri::command]
pub async fn theme_remove_slot(
    app: AppHandle,
    slot: String,
    variant: Option<String>,
) -> Result<(), String> {
    let variants: Vec<&str> = match variant.as_deref().map(str::trim) {
        None | Some("") => vec!["main", "mobile"],
        v => vec![parse_variant(v)?],
    };
    let dir = custom_dir(&app)?;
    for v in variants {
        let full = dir.join(slot_file_name(&slot, v)?);
        if full.exists() {
            std::fs::remove_file(&full)
                .map_err(|e| format!("Không thể xoá ảnh tuỳ biến: {}", e))?;
        }
    }
    Ok(())
}

/// Khôi phục mặc định: xoá sạch thư mục `custom-themes`
#[tauri::command]
pub async fn theme_reset_all(app: AppHandle) -> Result<(), String> {
    let dir = custom_dir(&app)?;
    if dir.exists() {
        std::fs::remove_dir_all(&dir)
            .map_err(|e| format!("Không thể xoá thư mục custom-themes: {}", e))?;
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn slot_whitelist_accepts_exactly_36() {
        let mut count = 0;
        for m in 1..=12 {
            assert!(is_valid_slot(&format!("month-{:02}", m)));
            count += 1;
        }
        for b in BRANCH_SLUGS {
            for g in ["male", "female"] {
                assert!(is_valid_slot(&format!("mascot-{}-{}", b, g)));
                count += 1;
            }
        }
        assert_eq!(count, 36);
    }

    #[test]
    fn slot_whitelist_rejects_traversal_and_junk() {
        for bad in [
            "../x",
            "..\\x",
            "month-00",
            "month-13",
            "month-1",
            "month-+1",
            "month-01/../../win.ini",
            "mascot-ty-other",
            "mascot-ti-male",
            "mascot--male",
            "mascot-ty-male/..",
            "",
            "C:\\Windows\\win.ini",
        ] {
            assert!(!is_valid_slot(bad), "phải từ chối: {}", bad);
            assert!(slot_file_name(bad, "main").is_err());
        }
    }

    #[test]
    fn variant_and_file_names() {
        assert_eq!(parse_variant(None).unwrap(), "main");
        assert_eq!(parse_variant(Some("mobile")).unwrap(), "mobile");
        assert!(parse_variant(Some("../main")).is_err());
        assert_eq!(slot_file_name("month-05", "main").unwrap(), "month-05.webp");
        assert_eq!(
            slot_file_name("mascot-tyj-female", "mobile").unwrap(),
            "mascot-tyj-female.mobile.webp"
        );
        assert_eq!(
            parse_stored_file_name("month-05.mobile.webp"),
            Some(("month-05".to_string(), "mobile"))
        );
        assert_eq!(
            parse_stored_file_name("mascot-ty-male.webp"),
            Some(("mascot-ty-male".to_string(), "main"))
        );
        assert_eq!(parse_stored_file_name("month-05.webp.tmp"), None);
        assert_eq!(parse_stored_file_name("random.webp"), None);
    }

    #[test]
    fn magic_bytes() {
        assert_eq!(
            detect_image_mime(&[0x89, b'P', b'N', b'G', 0x0D, 0x0A, 0x1A, 0x0A, 0]),
            Some("image/png")
        );
        assert_eq!(detect_image_mime(&[0xFF, 0xD8, 0xFF, 0xE0]), Some("image/jpeg"));
        assert_eq!(detect_image_mime(b"RIFF\0\0\0\0WEBPVP8 "), Some("image/webp"));
        assert_eq!(detect_image_mime(b"[fonts]\r\n"), None);
        assert!(!is_webp(b"RIFF\0\0\0\0WAVE"));
    }

    #[test]
    fn allowlist_only_reads_picked_paths() {
        let dir = std::env::temp_dir().join(format!("lnc4tl-theme-test-{}", std::process::id()));
        std::fs::create_dir_all(&dir).unwrap();
        let picked = dir.join("b01.png");
        let other = dir.join("b02.png");
        std::fs::write(&picked, b"x").unwrap();
        std::fs::write(&other, b"x").unwrap();

        let state = ThemeAllowlist::default();
        allowlist_insert(&state, &picked);
        assert!(allowlist_contains(&state, &picked));
        // Cùng tệp nhưng viết đường dẫn vòng qua `..` vẫn khớp sau canonicalize
        let roundabout = dir.join("..").join(dir.file_name().unwrap()).join("b01.png");
        assert!(allowlist_contains(&state, &roundabout));
        assert!(!allowlist_contains(&state, &other));
        assert!(!allowlist_contains(&state, Path::new("C:\\Windows\\win.ini")));

        let _ = std::fs::remove_dir_all(&dir);
    }
}
