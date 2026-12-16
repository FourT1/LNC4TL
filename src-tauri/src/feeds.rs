use std::process::Command;

use crate::curl_runner::apply_no_window;
use crate::curl_runner::{run_feed_get, run_simple_get};
use crate::http_client::https_get;

/// Danh sách tiền tố URL nguồn tin quốc tế & dự phòng được phép (strict allowlist chống SSRF)
const ALLOWED_FEED_PREFIXES: &[&str] = &[
    // Công nghệ (T)
    "https://www.gsmarena.com/",
    "https://9to5mac.com/",
    "https://9to5google.com/",
    "https://www.tomshardware.com/",
    "https://videocardz.com/",
    "https://www.theverge.com/",
    "https://techcrunch.com/",
    "https://feeds.arstechnica.com/",
    "https://hn.algolia.com/api/v1/",
    // Vàng, Kinh tế & Địa chính trị (L)
    "https://www.kitco.com/",
    "https://www.fxstreet.com/",
    "https://www.investing.com/",
    "https://www.mining.com/",
    "https://search.cnbc.com/",
    "https://feeds.bbci.co.uk/",
    "https://news.google.com/rss/",
    // Dự phòng Việt Nam
    "https://vnexpress.net/rss/",
];

/// Kiểm tra kinh độ và vĩ độ hợp lệ để chống chèn tham số URL / SSRF
fn validate_coords(lat: f64, lon: f64) -> Result<(), String> {
    if !lat.is_finite()
        || !(-90.0..=90.0).contains(&lat)
        || !lon.is_finite()
        || !(-180.0..=180.0).contains(&lon)
    {
        return Err("Tọa độ địa điểm thời tiết không hợp lệ".to_string());
    }
    Ok(())
}

/// Tải nội dung RSS/Atom/JSON tin tức quốc tế (theo allowlist nghiêm ngặt) bằng curl.exe trên luồng nền.
/// Chạy phía Rust để tránh lỗi CORS của WebView và không làm đứng giao diện khi tải nhiều nguồn song song.
#[tauri::command]
pub async fn fetch_news_feed(url: String) -> Result<String, String> {
    let trimmed = url.trim().to_string();
    let allowed = ALLOWED_FEED_PREFIXES.iter().any(|p| trimmed.starts_with(p));
    if !allowed {
        return Err("Nguồn tin không nằm trong danh sách được phép".to_string());
    }
    tauri::async_runtime::spawn_blocking(move || {
        run_feed_get(&trimmed, 15, "Không tải được nguồn tin")
    })
    .await
    .map_err(|e| e.to_string())?
}

/// Gọi Google Translate GTX để dịch 1 chuỗi EN -> VI qua curl.exe (--data-urlencode an toàn)
fn translate_via_gtx(text: &str) -> Option<String> {
    let q_arg = format!("q={}", text);
    let mut cmd = Command::new("curl.exe");
    cmd.args([
        "-sL",
        "--proto",
        "=https",
        "--max-time",
        "10",
        "-G",
        "--data-urlencode",
        &q_arg,
        "https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=vi&dt=t",
    ]);
    apply_no_window(&mut cmd);
    let output = cmd.output().ok()?;
    if !output.status.success() || output.stdout.is_empty() {
        return None;
    }
    let val: serde_json::Value = serde_json::from_slice(&output.stdout).ok()?;
    let segments = val.get(0)?.as_array()?;
    let mut out = String::new();
    for seg in segments {
        if let Some(part) = seg.get(0).and_then(|v| v.as_str()) {
            out.push_str(part);
        }
    }
    let trimmed = out.trim().to_string();
    if trimmed.is_empty() {
        None
    } else {
        Some(trimmed)
    }
}

/// Fallback dịch 1 chuỗi EN -> VI qua MyMemory Free API
fn translate_via_mymemory(text: &str) -> Option<String> {
    let q_arg = format!("q={}", text);
    let mut cmd = Command::new("curl.exe");
    cmd.args([
        "-sL",
        "--proto",
        "=https",
        "--max-time",
        "10",
        "-G",
        "--data-urlencode",
        &q_arg,
        "https://api.mymemory.translated.net/get?langpair=en|vi",
    ]);
    apply_no_window(&mut cmd);
    let output = cmd.output().ok()?;
    if !output.status.success() || output.stdout.is_empty() {
        return None;
    }
    let val: serde_json::Value = serde_json::from_slice(&output.stdout).ok()?;
    let translated = val
        .get("responseData")
        .and_then(|d| d.get("translatedText"))
        .and_then(|t| t.as_str())?
        .trim()
        .to_string();
    if translated.is_empty() || translated.contains("MYMEMORY WARNING") {
        None
    } else {
        Some(translated)
    }
}

/// Dịch mảng chuỗi tiếng Anh sang tiếng Việt (Google Translate GTX + fallback MyMemory).
/// Chạy trên luồng nền; nếu lỗi cả 2 dịch vụ thì giữ nguyên bản gốc.
#[tauri::command]
pub async fn translate_en_to_vi(texts: Vec<String>) -> Result<Vec<String>, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let mut results = Vec::with_capacity(texts.len());
        for (idx, raw) in texts.into_iter().enumerate() {
            let cleaned: String = raw
                .replace(['\r', '\n'], " ")
                .trim()
                .chars()
                .take(450)
                .collect();
            if cleaned.is_empty() {
                results.push(String::new());
                continue;
            }
            if idx > 0 {
                std::thread::sleep(std::time::Duration::from_millis(80));
            }
            let translated = translate_via_gtx(&cleaned)
                .or_else(|| translate_via_mymemory(&cleaned))
                .unwrap_or(cleaned);
            results.push(translated);
        }
        Ok(results)
    })
    .await
    .map_err(|e| e.to_string())?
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

/// Tải dự báo thời tiết từ Open-Meteo API (miễn phí, không cần key).
/// Dùng `http_client` (không phải curl.exe) để chạy được trên Android.
/// Tọa độ làm tròn 2 chữ số thập phân (~1 km) để không gửi vị trí chính xác ra ngoài.
/// Tự ghép URL chuẩn ngay phía Rust theo tọa độ kinh/vĩ độ hợp lệ.
#[tauri::command]
pub async fn fetch_weather(lat: f64, lon: f64) -> Result<String, String> {
    validate_coords(lat, lon)?;
    let url = format!(
        "https://api.open-meteo.com/v1/forecast?latitude={:.2}&longitude={:.2}&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,wind_speed_10m&hourly=temperature_2m,precipitation_probability,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,uv_index_max&timezone=Asia%2FHo_Chi_Minh&forecast_days=4",
        lat, lon
    );
    tauri::async_runtime::spawn_blocking(move || {
        https_get(&url, 12, "Không tải được dữ liệu thời tiết")
    })
    .await
    .map_err(|e| e.to_string())?
}

/// Tra cứu tên Quận/Huyện & Tỉnh/Thành phố bằng tiếng Việt từ tọa độ (BigDataCloud Free API).
#[tauri::command]
pub async fn reverse_geocode_location(lat: f64, lon: f64) -> Result<String, String> {
    validate_coords(lat, lon)?;
    let url = format!(
        "https://api.bigdatacloud.net/data/reverse-geocode-client?latitude={:.2}&longitude={:.2}&localityLanguage=vi",
        lat, lon
    );
    tauri::async_runtime::spawn_blocking(move || {
        https_get(&url, 8, "Không tra cứu được tên địa điểm")
    })
    .await
    .map_err(|e| e.to_string())?
}
