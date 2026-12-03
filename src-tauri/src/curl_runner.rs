use std::io::Write;
use std::path::PathBuf;
use std::process::{Command, Output, Stdio};
use std::sync::atomic::{AtomicU64, Ordering};

static CURL_CFG_COUNTER: AtomicU64 = AtomicU64::new(1);

/// Ẩn cửa sổ console khi thực thi tiến trình con trên Windows
pub fn apply_no_window(cmd: &mut Command) {
    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x0800_0000;
        cmd.creation_flags(CREATE_NO_WINDOW);
    }
    #[cfg(not(target_os = "windows"))]
    let _ = cmd;
}

/// Kiểm tra URL mở trình duyệt ngoài: chỉ cho phép http:// hoặc https://, chặn RCE qua rundll32 / file:// / SMB
/// Cho phép ký tự `&` trong query string URL vì `rundll32` chạy trực tiếp qua CreateProcessW (không qua cmd.exe).
pub fn validate_external_url(url: &str) -> Result<String, String> {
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

/// Kiểm tra URL của AI Gateway: chỉ cho phép http:// hoặc https://, không khoảng trắng / ký tự điều khiển
pub fn validate_gateway_url(url: &str) -> Result<(), String> {
    let u = url.trim();
    let ok_scheme = u.starts_with("https://") || u.starts_with("http://");
    let no_space = !u.chars().any(|c| c.is_whitespace() || c.is_control());
    if ok_scheme && no_space && u.len() < 2048 {
        Ok(())
    } else {
        Err("Gateway URL phải bắt đầu bằng http:// hoặc https:// và không chứa khoảng trắng".to_string())
    }
}

/// File cấu hình tạm cho curl (-K) giúp ẩn hoàn toàn API Key khỏi tham số dòng lệnh Windows, tự xóa khi Drop
pub struct TempCurlConfig {
    pub path: PathBuf,
}

impl TempCurlConfig {
    pub fn create(headers: &[String]) -> Result<Self, String> {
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

/// Tham số dùng chung cho mọi lời gọi HTTP tới AI Gateway qua curl.exe
pub struct GatewayCurlRequest<'a> {
    pub url: &'a str,
    pub method: &'a str,
    pub timeout_secs: u64,
    pub headers: &'a [String],
    pub body: Option<&'a str>,
    pub append_http_status: bool,
}

/// Thực thi GET đơn giản bằng curl.exe (dùng cho API giá vàng Vang Today & thời tiết)
pub fn run_simple_get(url: &str, timeout_secs: u64, empty_err: &str) -> Result<String, String> {
    let timeout_str = timeout_secs.to_string();
    let mut cmd = Command::new("curl.exe");
    cmd.args([
        "-sL",
        "--proto",
        "=http,https",
        "--proto-redir",
        "=http,https",
        "--max-time",
        &timeout_str,
        "-A",
        "Mozilla/5.0 LNC4TL",
        url,
    ]);
    apply_no_window(&mut cmd);

    let output = cmd.output().map_err(|e| format!("Không chạy được curl: {}", e))?;
    if !output.status.success() || output.stdout.is_empty() {
        return Err(empty_err.to_string());
    }
    Ok(String::from_utf8_lossy(&output.stdout).into_owned())
}

/// Thực thi GET cho các nguồn RSS/Atom/JSON quốc tế với User-Agent & Accept chuẩn trình duyệt desktop
pub fn run_feed_get(url: &str, timeout_secs: u64, empty_err: &str) -> Result<String, String> {
    let timeout_str = timeout_secs.to_string();
    let mut cmd = Command::new("curl.exe");
    cmd.args([
        "-sL",
        "--proto",
        "=http,https",
        "--proto-redir",
        "=http,https",
        "--max-time",
        &timeout_str,
        "-A",
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
        "-H",
        "Accept: application/rss+xml, application/atom+xml, application/xml, text/xml, application/json;q=0.9, */*;q=0.8",
        url,
    ]);
    apply_no_window(&mut cmd);

    let output = cmd.output().map_err(|e| format!("Không chạy được curl: {}", e))?;
    if !output.status.success() || output.stdout.is_empty() {
        return Err(empty_err.to_string());
    }
    Ok(String::from_utf8_lossy(&output.stdout).into_owned())
}

/// Thực thi HTTP tới Gateway bằng curl.exe: truyền header qua file tạm -K và JSON body qua stdin
pub fn run_gateway_curl(req: &GatewayCurlRequest<'_>) -> Result<Output, String> {
    let temp_cfg = if req.headers.is_empty() {
        None
    } else {
        Some(TempCurlConfig::create(req.headers)?)
    };

    let timeout_str = req.timeout_secs.to_string();
    let mut cmd = Command::new("curl.exe");
    cmd.args([
        "-sS",
        "-L",
        "--proto",
        "=http,https",
        "--proto-redir",
        "=http,https",
        "--max-time",
        &timeout_str,
        "-X",
        req.method,
    ]);
    if let Some(ref cfg) = temp_cfg {
        cmd.arg("-K").arg(&cfg.path);
    }
    if req.body.is_some() {
        cmd.args([
            "-H",
            "Content-Type: application/json; charset=utf-8",
            "--data-binary",
            "@-",
        ]);
    }
    if req.append_http_status {
        cmd.args(["-w", "\n__HTTP_STATUS__:%{http_code}"]);
    }
    cmd.arg(req.url);
    cmd.stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped());
    apply_no_window(&mut cmd);

    let mut child = cmd
        .spawn()
        .map_err(|e| format!("Không chạy được curl: {}", e))?;
    if let Some(body) = req.body {
        if let Some(mut stdin) = child.stdin.take() {
            let _ = stdin.write_all(body.as_bytes());
        }
    }
    let output = child
        .wait_with_output()
        .map_err(|e| format!("Lỗi đọc phản hồi Gateway: {}", e));
    drop(temp_cfg);
    output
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
    }
    #[cfg(not(target_os = "windows"))]
    {
        let _ = safe_url;
    }
    Ok(())
}
