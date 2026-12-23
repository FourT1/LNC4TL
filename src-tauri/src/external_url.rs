#[cfg(target_os = "windows")]
use std::process::Command;

/// Kiểm tra URL mở trình duyệt ngoài: chỉ cho phép http:// hoặc https://, chặn RCE qua rundll32 / file:// / SMB
/// Cho phép ký tự `&` trong query string URL vì `rundll32` chạy trực tiếp qua CreateProcessW (không qua cmd.exe).
fn validate_external_url(url: &str) -> Result<String, String> {
    let u = url.trim();
    let ok_scheme = u.starts_with("https://") || u.starts_with("http://");
    let has_forbidden = u.chars().any(|c| {
        c.is_whitespace()
            || c.is_control()
            || matches!(c, '"' | '\'' | '`' | '$' | ';' | '|' | '<' | '>' | '\\')
    });
    if ok_scheme && !has_forbidden && u.len() < 2048 {
        Ok(u.to_string())
    } else {
        Err("URL không hợp lệ: chỉ cho phép liên kết http:// hoặc https:// an toàn.".to_string())
    }
}

/// Mở liên kết http/https an toàn bằng trình duyệt mặc định của hệ điều hành
#[tauri::command]
pub fn open_external_url(url: String) -> Result<(), String> {
    let safe_url = validate_external_url(&url)?;
    #[cfg(target_os = "windows")]
    {
        Command::new("rundll32")
            .args(["url.dll,FileProtocolHandler", &safe_url])
            .spawn()
            .map_err(|e| e.to_string())?;
        Ok(())
    }
    // Hệ khác không mở được từ đây: báo lỗi để giao diện dùng cách khác, không báo thành công giả
    #[cfg(not(target_os = "windows"))]
    {
        Err(format!("Chưa hỗ trợ mở liên kết trên hệ điều hành này: {}", safe_url))
    }
}
