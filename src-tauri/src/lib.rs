// Learn more about Tauri commands at https://tauri.app/develop/calling-rust/

use std::path::PathBuf;
use tauri::Manager;

#[tauri::command]
fn open_external_url(url: String) -> Result<(), String> {
    #[cfg(target_os = "windows")]
    {
        std::process::Command::new("rundll32")
            .args(["url.dll,FileProtocolHandler", &url])
            .spawn()
            .map_err(|e| e.to_string())?;
    }
    #[cfg(not(target_os = "windows"))]
    {
        let _ = url;
    }
    Ok(())
}

#[tauri::command]
fn write_sync_json(dir_path: String, file_name: String, content: String) -> Result<(), String> {
    let mut path = PathBuf::from(&dir_path);
    std::fs::create_dir_all(&path).map_err(|e| format!("Không thể tạo thư mục đồng bộ: {}", e))?;
    path.push(&file_name);
    std::fs::write(&path, content.as_bytes())
        .map_err(|e| format!("Không thể ghi file đồng bộ {}: {}", file_name, e))?;
    Ok(())
}

#[tauri::command]
fn read_sync_json(dir_path: String, file_name: String) -> Result<Option<String>, String> {
    let mut path = PathBuf::from(&dir_path);
    path.push(&file_name);
    if !path.exists() {
        return Ok(None);
    }
    let content = std::fs::read_to_string(&path)
        .map_err(|e| format!("Không thể đọc file đồng bộ {}: {}", file_name, e))?;
    Ok(Some(content))
}

/// Tải nội dung RSS tin tức (chỉ cho phép nguồn VnExpress) bằng curl.exe có sẵn trên Windows 10+.
/// Chạy phía Rust để tránh lỗi CORS của WebView; ẩn cửa sổ console.
#[tauri::command]
fn fetch_news_feed(url: String) -> Result<String, String> {
    if !url.starts_with("https://vnexpress.net/rss/") {
        return Err("Nguồn tin không được phép".to_string());
    }
    let mut cmd = std::process::Command::new("curl.exe");
    cmd.args(["-sL", "--max-time", "12", "-A", "Mozilla/5.0 LNC4TL", &url]);
    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x0800_0000;
        cmd.creation_flags(CREATE_NO_WINDOW);
    }
    let output = cmd.output().map_err(|e| format!("Không chạy được curl: {}", e))?;
    if !output.status.success() || output.stdout.is_empty() {
        return Err("Không tải được nguồn tin".to_string());
    }
    Ok(String::from_utf8_lossy(&output.stdout).into_owned())
}

/// Tải giá vàng từ Vang Today API (miễn phí, không cần key) bằng curl.exe.
/// Chỉ cho phép đúng endpoint `/api/prices`; query chỉ gồm chữ, số, `=`, `&` để chống chèn tham số.
/// Chạy trên luồng nền (spawn_blocking) để không làm đứng giao diện khi mạng chậm.
#[tauri::command]
async fn fetch_gold_prices(query: String) -> Result<String, String> {
    if !query.chars().all(|c| c.is_ascii_alphanumeric() || c == '=' || c == '&') {
        return Err("Tham số giá vàng không hợp lệ".to_string());
    }
    let url = if query.is_empty() {
        "https://www.vang.today/api/prices".to_string()
    } else {
        format!("https://www.vang.today/api/prices?{}", query)
    };
    tauri::async_runtime::spawn_blocking(move || {
        let mut cmd = std::process::Command::new("curl.exe");
        cmd.args(["-sL", "--max-time", "12", "-A", "Mozilla/5.0 LNC4TL", &url]);
        #[cfg(target_os = "windows")]
        {
            use std::os::windows::process::CommandExt;
            const CREATE_NO_WINDOW: u32 = 0x0800_0000;
            cmd.creation_flags(CREATE_NO_WINDOW);
        }
        let output = cmd.output().map_err(|e| format!("Không chạy được curl: {}", e))?;
        if !output.status.success() || output.stdout.is_empty() {
            return Err("Không tải được giá vàng".to_string());
        }
        Ok(String::from_utf8_lossy(&output.stdout).into_owned())
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
fn get_device_owner() -> String {
    #[cfg(target_os = "windows")]
    {
        // 1. Kiểm tra Computer Name
        if let Ok(cname) = std::env::var("COMPUTERNAME") {
            if cname.trim().eq_ignore_ascii_case("DNI-SNN-D21-44") {
                return "T".to_string();
            }
        }
        // 2. Kiểm tra Địa chỉ MAC vật lý card mạng của T (d8:5e:d3:4a:63:c9)
        if let Ok(output) = std::process::Command::new("ipconfig").args(["/all"]).output() {
            let text = String::from_utf8_lossy(&output.stdout).to_uppercase();
            if text.contains("D8-5E-D3-4A-63-C9") || text.contains("D8:5E:D3:4A:63:C9") || text.contains("DNI-SNN-D21-44") {
                return "T".to_string();
            }
        }
    }
    // Mọi thiết bị khác (máy của L) tự động nhận diện là L
    "L".to_string()
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_sql::Builder::default().build())
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .invoke_handler(tauri::generate_handler![
            open_external_url,
            write_sync_json,
            read_sync_json,
            get_device_owner,
            fetch_news_feed,
            fetch_gold_prices
        ])
        .setup(|app| {
            // Mặc định mở cửa sổ toàn màn hình (maximized) khi khởi động ứng dụng
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.maximize();
            }
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
