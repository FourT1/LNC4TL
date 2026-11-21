// Learn more about Tauri commands at https://tauri.app/develop/calling-rust/

use std::path::{Component, Path, PathBuf};
use std::sync::atomic::{AtomicU64, Ordering};
use tauri::Manager;

static CURL_CFG_COUNTER: AtomicU64 = AtomicU64::new(1);

/// Kiểm tra URL mở trình duyệt ngoài: chỉ cho phép http:// hoặc https://, chặn RCE qua rundll32 / file:// / SMB
fn validate_external_url(url: &str) -> Result<String, String> {
    let u = url.trim();
    let ok_scheme = u.starts_with("https://") || u.starts_with("http://");
    let has_forbidden = u.chars().any(|c| {
        c.is_whitespace()
            || c.is_control()
            || matches!(c, '"' | '\'' | '`' | '$' | ';' | '|' | '&' | '<' | '>' | '\\')
    });
    if ok_scheme && !has_forbidden && u.len() < 2048 {
        Ok(u.to_string())
    } else {
        Err("URL không hợp lệ: chỉ cho phép liên kết http:// hoặc https:// an toàn.".to_string())
    }
}

/// Kiểm tra thư mục và tên file JSON đồng bộ: chặn Path Traversal (.., /, \) và chỉ cho phép đuôi .json
fn validate_sync_path(dir_path: &str, file_name: &str) -> Result<(PathBuf, PathBuf), String> {
    let dir_trim = dir_path.trim();
    let name_trim = file_name.trim();
    if dir_trim.is_empty() || dir_trim.chars().any(|c| c.is_control()) {
        return Err("Đường dẫn thư mục đồng bộ không hợp lệ.".to_string());
    }
    let dir = PathBuf::from(dir_trim);
    if dir.components().any(|c| matches!(c, Component::ParentDir)) {
        return Err("Đường dẫn thư mục đồng bộ không được chứa '..'.".to_string());
    }
    let valid_name = !name_trim.is_empty()
        && name_trim.len() <= 128
        && name_trim.to_ascii_lowercase().ends_with(".json")
        && !name_trim.contains("..")
        && name_trim
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || matches!(c, '.' | '_' | '-'));
    if !valid_name {
        return Err("Tên file đồng bộ không hợp lệ (chỉ chấp nhận [A-Za-z0-9._-] và đuôi .json).".to_string());
    }
    let full = dir.join(name_trim);
    Ok((dir, full))
}

/// File cấu hình tạm cho curl (-K) giúp ẩn hoàn toàn API Key khỏi tham số dòng lệnh Windows, tự xóa khi Drop
struct TempCurlConfig {
    path: PathBuf,
}

impl TempCurlConfig {
    fn create(headers: &[String]) -> Result<Self, String> {
        let seq = CURL_CFG_COUNTER.fetch_add(1, Ordering::Relaxed);
        let pid = std::process::id();
        let file_name = format!("lnc4tl_curl_{}_{}.cfg", pid, seq);
        let path = std::env::temp_dir().join(file_name);
        let mut buf = String::new();
        for h in headers {
            let safe = h
                .chars()
                .filter(|c| !c.is_control() && *c != '"' && *c != '\\')
                .collect::<String>();
            if !safe.is_empty() {
                buf.push_str(&format!("header = \"{}\"\n", safe));
            }
        }
        std::fs::write(&path, buf.as_bytes())
            .map_err(|e| format!("Không tạo được cấu hình bảo mật tạm cho HTTP: {}", e))?;
        Ok(Self { path })
    }
}

impl Drop for TempCurlConfig {
    fn drop(&mut self) {
        let _ = std::fs::remove_file(&self.path);
    }
}

#[tauri::command]
fn open_external_url(url: String) -> Result<(), String> {
    let safe_url = validate_external_url(&url)?;
    #[cfg(target_os = "windows")]
    {
        std::process::Command::new("rundll32")
            .args(["url.dll,FileProtocolHandler", &safe_url])
            .spawn()
            .map_err(|e| e.to_string())?;
    }
    #[cfg(not(target_os = "windows"))]
    {
        let _ = safe_url;
    }
    Ok(())
}

#[tauri::command]
fn write_sync_json(dir_path: String, file_name: String, content: String) -> Result<(), String> {
    let (dir, full) = validate_sync_path(&dir_path, &file_name)?;
    std::fs::create_dir_all(&dir).map_err(|e| format!("Không thể tạo thư mục đồng bộ: {}", e))?;
    std::fs::write(&full, content.as_bytes())
        .map_err(|e| format!("Không thể ghi file đồng bộ {}: {}", file_name, e))?;
    Ok(())
}

#[tauri::command]
fn read_sync_json(dir_path: String, file_name: String) -> Result<Option<String>, String> {
    let (_dir, full) = validate_sync_path(&dir_path, &file_name)?;
    if !full.exists() {
        return Ok(None);
    }
    let content = std::fs::read_to_string(&full)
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
    cmd.args([
        "-sL",
        "--proto",
        "=http,https",
        "--proto-redir",
        "=http,https",
        "--max-time",
        "12",
        "-A",
        "Mozilla/5.0 LNC4TL",
        &url,
    ]);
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
        cmd.args([
            "-sL",
            "--proto",
            "=http,https",
            "--proto-redir",
            "=http,https",
            "--max-time",
            "12",
            "-A",
            "Mozilla/5.0 LNC4TL",
            &url,
        ]);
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

/// Tự động khởi chạy Local AI Gateway (scripts/ai-gateway/server.mjs) theo đường dẫn tương đối ứng dụng (không gán cứng đường dẫn máy dev)
fn try_spawn_local_gateway() {
    let mut candidates: Vec<PathBuf> = vec![
        PathBuf::from("scripts/ai-gateway/server.mjs"),
        PathBuf::from("../scripts/ai-gateway/server.mjs"),
    ];
    if let Ok(exe_path) = std::env::current_exe() {
        let mut cur: Option<&Path> = exe_path.parent();
        for _ in 0..5 {
            if let Some(dir) = cur {
                candidates.push(dir.join("scripts/ai-gateway/server.mjs"));
                cur = dir.parent();
            } else {
                break;
            }
        }
    }
    for p in candidates {
        if p.exists() {
            let mut cmd = std::process::Command::new("node");
            cmd.arg(&p);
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
/// API Key được truyền qua file cấu hình tạm (-K, tự xóa khi Drop) để không lộ trên dòng lệnh Windows; body qua stdin.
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

        let mut cfg_headers: Vec<String> = Vec::new();
        if !clean_key.is_empty() {
            cfg_headers.push(format!("Authorization: Bearer {}", clean_key));
        }
        for h in extra_gateway_headers(&url) {
            cfg_headers.push(h);
        }
        let temp_cfg = if cfg_headers.is_empty() {
            None
        } else {
            Some(TempCurlConfig::create(&cfg_headers)?)
        };

        let mut cmd = Command::new("curl.exe");
        cmd.args([
            "-sS",
            "-L",
            "--proto",
            "=http,https",
            "--proto-redir",
            "=http,https",
            "--max-time",
            "90",
            "-X",
            http_method,
        ]);
        if let Some(ref cfg) = temp_cfg {
            cmd.arg("-K").arg(&cfg.path);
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
        drop(temp_cfg);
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

/// Gọi AI Proxy/Gateway (/v1/chat/completions) qua luồng nền, ẩn API Key qua file -K tạm & truyền JSON UTF-8 qua stdin.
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
            let temp_cfg = if key.is_empty() {
                None
            } else {
                Some(TempCurlConfig::create(&[format!("Authorization: Bearer {}", key)])?)
            };
            let mut cmd = Command::new("curl.exe");
            cmd.args([
                "-sS",
                "-L",
                "--proto",
                "=http,https",
                "--proto-redir",
                "=http,https",
                "--max-time",
                "65",
                "-X",
                "POST",
                "-H",
                "Content-Type: application/json; charset=utf-8",
            ]);
            if let Some(ref cfg) = temp_cfg {
                cmd.arg("-K").arg(&cfg.path);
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
            let out = child
                .wait_with_output()
                .map_err(|e| format!("Lỗi chờ phản hồi từ AI Gateway: {}", e));
            drop(temp_cfg);
            out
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

/// Truy vấn quản trị AI Gateway (/health, /v1/models, /auth/setup) — ẩn API Key qua file -K tạm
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
            let temp_cfg = if clean_key.is_empty() {
                None
            } else {
                Some(TempCurlConfig::create(&[format!("Authorization: Bearer {}", clean_key)])?)
            };
            let mut cmd = Command::new("curl.exe");
            cmd.args([
                "-sS",
                "-L",
                "--proto",
                "=http,https",
                "--proto-redir",
                "=http,https",
                "--max-time",
                "25",
                "-X",
                http_method,
            ]);
            if let Some(ref cfg) = temp_cfg {
                cmd.arg("-K").arg(&cfg.path);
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
            let out = child
                .wait_with_output()
                .map_err(|e| format!("Lỗi đọc phản hồi Gateway: {}", e));
            drop(temp_cfg);
            out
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
