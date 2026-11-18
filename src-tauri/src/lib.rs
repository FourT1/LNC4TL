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

/// Tự động khởi chạy Local AI Gateway (scripts/ai-gateway/server.mjs) nếu chưa bật
fn try_spawn_local_gateway() {
    let candidates = [
        "scripts/ai-gateway/server.mjs",
        "../scripts/ai-gateway/server.mjs",
        "D:/4Tech/LNC4TL/scripts/ai-gateway/server.mjs",
    ];
    for rel in candidates {
        let p = std::path::Path::new(rel);
        if p.exists() {
            let mut cmd = std::process::Command::new("node");
            cmd.arg(p);
            #[cfg(target_os = "windows")]
            {
                use std::os::windows::process::CommandExt;
                const CREATE_NO_WINDOW: u32 = 0x0800_0000;
                cmd.creation_flags(CREATE_NO_WINDOW);
            }
            let _ = cmd.spawn();
            std::thread::sleep(std::time::Duration::from_millis(650));
            break;
        }
    }
}

fn validate_gateway_url(url: &str) -> Result<(), String> {
    let u = url.trim();
    // Cho phép mọi Gateway OpenAI-compatible: 9Router (http://localhost:20128/v1, LAN), OpenRouter (https), Custom
    let ok_scheme = u.starts_with("https://") || u.starts_with("http://");
    let no_space = !u.chars().any(|c| c.is_whitespace() || c.is_control());
    if ok_scheme && no_space && u.len() < 2048 {
        Ok(())
    } else {
        Err("Gateway URL phải bắt đầu bằng http:// hoặc https:// và không chứa khoảng trắng".to_string())
    }
}

/// Header bổ sung theo chuẩn OpenRouter (xếp hạng ứng dụng) — vô hại với Gateway khác
fn extra_gateway_headers(url: &str) -> Vec<String> {
    if url.contains("openrouter.ai") {
        vec![
            "HTTP-Referer: https://lnc4tl.app".to_string(),
            "X-Title: Luu Nhat Cac".to_string(),
        ]
    } else {
        Vec::new()
    }
}

/// Gọi HTTP tổng quát tới bất kỳ Gateway OpenAI-compatible (GET /models, POST /chat/completions).
/// Key truyền qua header, body qua stdin; chạy nền để không đứng giao diện.
#[tauri::command]
async fn ai_http_request(
    url: String,
    api_key: String,
    method: String,
    body_json: String,
) -> Result<String, String> {
    validate_gateway_url(&url)?;
    let clean_key: String = api_key.chars().filter(|c| !c.is_control()).collect();
    let http_method = if method.eq_ignore_ascii_case("POST") { "POST" } else { "GET" };

    tauri::async_runtime::spawn_blocking(move || {
        use std::io::Write;
        use std::process::{Command, Stdio};

        let mut cmd = Command::new("curl.exe");
        cmd.args(["-sS", "-L", "--max-time", "90", "-X", http_method]);
        if !clean_key.is_empty() {
            cmd.args(["-H", &format!("Authorization: Bearer {}", clean_key)]);
        }
        for h in extra_gateway_headers(&url) {
            cmd.args(["-H", &h]);
        }
        if http_method == "POST" {
            cmd.args([
                "-H",
                "Content-Type: application/json; charset=utf-8",
                "--data-binary",
                "@-",
            ]);
        }
        // Ghi kèm mã HTTP ở dòng cuối để phía TS phân biệt lỗi
        cmd.args(["-w", "\n__HTTP_STATUS__:%{http_code}"]);
        cmd.arg(&url);
        cmd.stdin(Stdio::piped()).stdout(Stdio::piped()).stderr(Stdio::piped());

        #[cfg(target_os = "windows")]
        {
            use std::os::windows::process::CommandExt;
            const CREATE_NO_WINDOW: u32 = 0x0800_0000;
            cmd.creation_flags(CREATE_NO_WINDOW);
        }

        let mut child = cmd.spawn().map_err(|e| format!("Không chạy được curl: {}", e))?;
        if let Some(mut stdin) = child.stdin.take() {
            if http_method == "POST" {
                let _ = stdin.write_all(body_json.as_bytes());
            }
        }
        let output = child
            .wait_with_output()
            .map_err(|e| format!("Lỗi đọc phản hồi Gateway: {}", e))?;
        let stdout_str = String::from_utf8_lossy(&output.stdout).into_owned();
        if !output.status.success() && stdout_str.trim().is_empty() {
            let stderr_str = String::from_utf8_lossy(&output.stderr);
            return Err(format!("Không kết nối được Gateway: {}", stderr_str.trim()));
        }
        Ok(stdout_str)
    })
    .await
    .map_err(|e| e.to_string())?
}

/// Gọi AI Proxy/Gateway (/v1/chat/completions) qua luồng nền, truyền JSON UTF-8 qua stdin.
#[tauri::command]
async fn call_ai_gateway(
    gateway_url: String,
    virtual_key: String,
    payload_json: String,
) -> Result<String, String> {
    validate_gateway_url(&gateway_url)?;
    let clean_key: String = virtual_key
        .chars()
        .filter(|c| !c.is_control())
        .collect();

    tauri::async_runtime::spawn_blocking(move || {
        use std::io::Write;
        use std::process::{Command, Stdio};

        let run_once = |url: &str, key: &str, body: &str| -> Result<std::process::Output, String> {
            let mut cmd = Command::new("curl.exe");
            cmd.args([
                "-sS",
                "-L",
                "--max-time",
                "65",
                "-X",
                "POST",
                "-H",
                "Content-Type: application/json; charset=utf-8",
            ]);
            if !key.is_empty() {
                cmd.args(["-H", &format!("Authorization: Bearer {}", key)]);
            }
            cmd.args(["--data-binary", "@-", url]);
            cmd.stdin(Stdio::piped())
                .stdout(Stdio::piped())
                .stderr(Stdio::piped());

            #[cfg(target_os = "windows")]
            {
                use std::os::windows::process::CommandExt;
                const CREATE_NO_WINDOW: u32 = 0x0800_0000;
                cmd.creation_flags(CREATE_NO_WINDOW);
            }

            let mut child = cmd
                .spawn()
                .map_err(|e| format!("Không khởi chạy được curl: {}", e))?;
            if let Some(mut stdin) = child.stdin.take() {
                let _ = stdin.write_all(body.as_bytes());
            }
            child
                .wait_with_output()
                .map_err(|e| format!("Lỗi chờ phản hồi từ AI Gateway: {}", e))
        };

        let mut output = run_once(&gateway_url, &clean_key, &payload_json)?;
        if !output.status.success()
            && (gateway_url.starts_with("http://127.0.0.1:")
                || gateway_url.starts_with("http://localhost:"))
        {
            try_spawn_local_gateway();
            output = run_once(&gateway_url, &clean_key, &payload_json)?;
        }

        let stdout_str = String::from_utf8_lossy(&output.stdout).into_owned();
        if !output.status.success() && stdout_str.trim().is_empty() {
            let stderr_str = String::from_utf8_lossy(&output.stderr);
            return Err(format!("Không kết nối được AI Gateway: {}", stderr_str.trim()));
        }
        Ok(stdout_str)
    })
    .await
    .map_err(|e| e.to_string())?
}

/// Truy vấn quản trị AI Gateway (/health, /v1/models, /auth/setup)
#[tauri::command]
async fn query_ai_gateway(
    gateway_base_url: String,
    virtual_key: String,
    method: String,
    sub_path: String,
    body_json: String,
) -> Result<String, String> {
    validate_gateway_url(&gateway_base_url)?;
    let base = gateway_base_url
        .trim()
        .trim_end_matches('/')
        .trim_end_matches("/v1/chat/completions")
        .trim_end_matches("/chat/completions")
        .trim_end_matches("/v1")
        .trim_end_matches('/');
    let path = if sub_path.starts_with('/') {
        sub_path
    } else {
        format!("/{}", sub_path)
    };
    let full_url = format!("{}{}", base, path);
    let clean_key: String = virtual_key.chars().filter(|c| !c.is_control()).collect();
    let http_method = if method.eq_ignore_ascii_case("POST") {
        "POST"
    } else {
        "GET"
    };

    tauri::async_runtime::spawn_blocking(move || {
        use std::io::Write;
        use std::process::{Command, Stdio};

        let run_once = |url: &str| -> Result<std::process::Output, String> {
            let mut cmd = Command::new("curl.exe");
            cmd.args(["-sS", "-L", "--max-time", "25", "-X", http_method]);
            if !clean_key.is_empty() {
                cmd.args(["-H", &format!("Authorization: Bearer {}", clean_key)]);
            }
            if http_method == "POST" {
                cmd.args([
                    "-H",
                    "Content-Type: application/json; charset=utf-8",
                    "--data-binary",
                    "@-",
                ]);
            }
            cmd.arg(url);
            cmd.stdin(Stdio::piped())
                .stdout(Stdio::piped())
                .stderr(Stdio::piped());

            #[cfg(target_os = "windows")]
            {
                use std::os::windows::process::CommandExt;
                const CREATE_NO_WINDOW: u32 = 0x0800_0000;
                cmd.creation_flags(CREATE_NO_WINDOW);
            }

            let mut child = cmd
                .spawn()
                .map_err(|e| format!("Không chạy được curl: {}", e))?;
            if http_method == "POST" {
                if let Some(mut stdin) = child.stdin.take() {
                    let _ = stdin.write_all(body_json.as_bytes());
                }
            }
            child
                .wait_with_output()
                .map_err(|e| format!("Lỗi đọc phản hồi Gateway: {}", e))
        };

        let mut output = run_once(&full_url)?;
        if !output.status.success()
            && (full_url.starts_with("http://127.0.0.1:")
                || full_url.starts_with("http://localhost:"))
        {
            try_spawn_local_gateway();
            output = run_once(&full_url)?;
        }

        let stdout_str = String::from_utf8_lossy(&output.stdout).into_owned();
        if !output.status.success() && stdout_str.trim().is_empty() {
            let stderr_str = String::from_utf8_lossy(&output.stderr);
            return Err(format!("Gateway chưa phản hồi: {}", stderr_str.trim()));
        }
        Ok(stdout_str)
    })
    .await
    .map_err(|e| e.to_string())?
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
            fetch_news_feed,
            fetch_gold_prices,
            call_ai_gateway,
            query_ai_gateway,
            ai_http_request
        ])
        .setup(|app| {
            // Khởi động sẵn Local AI Gateway ở nền nếu đang trên máy tính
            try_spawn_local_gateway();
            // Mặc định mở cửa sổ toàn màn hình (maximized) khi khởi động ứng dụng
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.maximize();
            }
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
