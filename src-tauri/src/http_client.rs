use std::time::Duration;

/// GET qua HTTPS ngay trong app (thư viện `ureq` + rustls), chạy được trên Android lẫn máy tính.
/// Khác `curl_runner`: không gọi chương trình ngoài `curl.exe` (chỉ có trên Windows).
///
/// Hàm chặn luồng gọi → chỉ dùng trong `spawn_blocking`.
/// Lỗi trả về là `empty_err` kèm nguyên nhân; mã HTTP ngoài 2xx cũng tính là lỗi.
pub fn https_get(url: &str, timeout_secs: u64, empty_err: &str) -> Result<String, String> {
    let agent: ureq::Agent = ureq::Agent::config_builder()
        .timeout_global(Some(Duration::from_secs(timeout_secs)))
        .https_only(true)
        .user_agent("Mozilla/5.0 LNC4TL")
        .build()
        .into();
    let text = agent
        .get(url)
        .call()
        .and_then(|mut res| res.body_mut().read_to_string())
        .map_err(|e| format!("{} ({})", empty_err, e))?;
    if text.is_empty() {
        return Err(empty_err.to_string());
    }
    Ok(text)
}
