use crate::http_client::https_get;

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
