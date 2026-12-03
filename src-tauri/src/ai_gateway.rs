use std::path::{Path, PathBuf};

use crate::curl_runner::{
    apply_no_window, run_gateway_curl, validate_gateway_url, GatewayCurlRequest,
};

/// Tự động khởi chạy Local AI Gateway (scripts/ai-gateway/server.mjs) theo đường dẫn tương đối ứng dụng
pub fn try_spawn_local_gateway() {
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
            apply_no_window(&mut cmd);
            let _ = cmd.spawn();
            std::thread::sleep(std::time::Duration::from_millis(650));
            break;
        }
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

fn is_local_gateway_url(url: &str) -> bool {
    url.starts_with("http://127.0.0.1:") || url.starts_with("http://localhost:")
}

fn sanitize_bearer_headers(api_key: &str, include_openrouter: bool, url: &str) -> Vec<String> {
    let clean_key: String = api_key.chars().filter(|c| !c.is_control()).collect();
    let mut headers = Vec::new();
    let lower_url = url.to_ascii_lowercase();
    if lower_url.contains("api.anthropic.com") {
        if !clean_key.is_empty() {
            headers.push(format!("x-api-key: {}", clean_key));
        }
        headers.push("anthropic-version: 2023-06-01".to_string());
        return headers;
    }
    if !clean_key.is_empty() {
        headers.push(format!("Authorization: Bearer {}", clean_key));
    }
    if include_openrouter {
        headers.extend(extra_gateway_headers(url));
    }
    headers
}

/// Thực thi yêu cầu Gateway; tự khởi chạy Local Gateway và thử lại 1 lần nếu kết nối local thất bại
fn execute_gateway_request(
    req: &GatewayCurlRequest<'_>,
    retry_local: bool,
    err_prefix: &str,
) -> Result<String, String> {
    let mut output = run_gateway_curl(req)?;
    if retry_local && !output.status.success() && is_local_gateway_url(req.url) {
        try_spawn_local_gateway();
        output = run_gateway_curl(req)?;
    }

    let stdout_str = String::from_utf8_lossy(&output.stdout).into_owned();
    if !output.status.success() && stdout_str.trim().is_empty() {
        let stderr_str = String::from_utf8_lossy(&output.stderr);
        return Err(format!("{}: {}", err_prefix, stderr_str.trim()));
    }
    Ok(stdout_str)
}

/// Gọi HTTP tổng quát tới bất kỳ Gateway OpenAI-compatible (GET /models, POST /chat/completions).
/// API Key được truyền qua file cấu hình tạm (-K, tự xóa khi Drop) để không lộ trên dòng lệnh Windows; body qua stdin.
#[tauri::command]
pub async fn ai_http_request(
    url: String,
    api_key: String,
    method: String,
    body_json: String,
) -> Result<String, String> {
    validate_gateway_url(&url)?;
    let http_method = if method.eq_ignore_ascii_case("POST") {
        "POST"
    } else {
        "GET"
    };

    tauri::async_runtime::spawn_blocking(move || {
        let headers = sanitize_bearer_headers(&api_key, true, &url);
        let req = GatewayCurlRequest {
            url: &url,
            method: http_method,
            timeout_secs: 90,
            headers: &headers,
            body: if http_method == "POST" {
                Some(body_json.as_str())
            } else {
                None
            },
            append_http_status: true,
        };
        execute_gateway_request(&req, false, "Không kết nối được Gateway")
    })
    .await
    .map_err(|e| e.to_string())?
}

/// Gọi AI Proxy/Gateway (/v1/chat/completions) qua luồng nền, ẩn API Key qua file -K tạm & truyền JSON UTF-8 qua stdin.
#[tauri::command]
pub async fn call_ai_gateway(
    gateway_url: String,
    virtual_key: String,
    payload_json: String,
) -> Result<String, String> {
    validate_gateway_url(&gateway_url)?;

    tauri::async_runtime::spawn_blocking(move || {
        let headers = sanitize_bearer_headers(&virtual_key, false, &gateway_url);
        let req = GatewayCurlRequest {
            url: &gateway_url,
            method: "POST",
            timeout_secs: 65,
            headers: &headers,
            body: Some(payload_json.as_str()),
            append_http_status: false,
        };
        execute_gateway_request(&req, true, "Không kết nối được AI Gateway")
    })
    .await
    .map_err(|e| e.to_string())?
}

/// Truy vấn quản trị AI Gateway (/health, /v1/models, /auth/setup) — ẩn API Key qua file -K tạm
#[tauri::command]
pub async fn query_ai_gateway(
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
    let http_method = if method.eq_ignore_ascii_case("POST") {
        "POST"
    } else {
        "GET"
    };

    tauri::async_runtime::spawn_blocking(move || {
        let headers = sanitize_bearer_headers(&virtual_key, false, &full_url);
        let req = GatewayCurlRequest {
            url: &full_url,
            method: http_method,
            timeout_secs: 25,
            headers: &headers,
            body: if http_method == "POST" {
                Some(body_json.as_str())
            } else {
                None
            },
            append_http_status: false,
        };
        execute_gateway_request(&req, true, "Gateway chưa phản hồi")
    })
    .await
    .map_err(|e| e.to_string())?
}
