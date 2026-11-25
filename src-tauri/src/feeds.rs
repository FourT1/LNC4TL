use crate::curl_runner::run_simple_get;

/// Tải nội dung RSS tin tức (chỉ cho phép nguồn VnExpress) bằng curl.exe có sẵn trên Windows 10+.
/// Chạy phía Rust để tránh lỗi CORS của WebView; ẩn cửa sổ console.
#[tauri::command]
pub fn fetch_news_feed(url: String) -> Result<String, String> {
    if !url.starts_with("https://vnexpress.net/rss/") {
        return Err("Nguồn tin không được phép".to_string());
    }
    run_simple_get(&url, 12, "Không tải được nguồn tin")
}

/// Tải giá vàng từ Vang Today API (miễn phí, không cần key) bằng curl.exe.
/// Chỉ cho phép đúng endpoint `/api/prices`; query chỉ gồm chữ, số, `=`, `&` để chống chèn tham số.
/// Chạy trên luồng nền (spawn_blocking) để không làm đứng giao diện khi mạng chậm.
#[tauri::command]
pub async fn fetch_gold_prices(query: String) -> Result<String, String> {
    if !query
        .chars()
        .all(|c| c.is_ascii_alphanumeric() || c == '=' || c == '&')
    {
        return Err("Tham số giá vàng không hợp lệ".to_string());
    }
    let url = if query.is_empty() {
        "https://www.vang.today/api/prices".to_string()
    } else {
        format!("https://www.vang.today/api/prices?{}", query)
    };
    tauri::async_runtime::spawn_blocking(move || run_simple_get(&url, 12, "Không tải được giá vàng"))
        .await
        .map_err(|e| e.to_string())?
}
