#[cfg(target_os = "windows")]
use std::process::Command;

#[cfg(target_os = "windows")]
use crate::curl_runner::apply_no_window;
use crate::curl_runner::{run_feed_get, run_simple_get};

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

/// Tải dự báo thời tiết từ Open-Meteo API (miễn phí, không cần key) bằng curl.exe.
/// Tự ghép URL chuẩn ngay phía Rust theo tọa độ kinh/vĩ độ hợp lệ.
#[tauri::command]
pub async fn fetch_weather(lat: f64, lon: f64) -> Result<String, String> {
    validate_coords(lat, lon)?;
    let url = format!(
        "https://api.open-meteo.com/v1/forecast?latitude={:.4}&longitude={:.4}&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,wind_speed_10m&hourly=temperature_2m,precipitation_probability,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,uv_index_max&timezone=Asia%2FHo_Chi_Minh&forecast_days=4",
        lat, lon
    );
    tauri::async_runtime::spawn_blocking(move || {
        run_simple_get(&url, 12, "Không tải được dữ liệu thời tiết")
    })
    .await
    .map_err(|e| e.to_string())?
}

/// Chạy PowerShell ẩn cửa sổ console trên Windows và đọc kết quả stdout
#[cfg(target_os = "windows")]
fn run_hidden_powershell(ps_script: &str, empty_err: &str) -> Result<String, String> {
    let mut cmd = Command::new("powershell.exe");
    cmd.args(["-NoProfile", "-NonInteractive", "-Command", ps_script]);
    apply_no_window(&mut cmd);
    let output = cmd
        .output()
        .map_err(|e| format!("Không truy cập được dịch vụ vị trí Windows: {}", e))?;
    let text = String::from_utf8_lossy(&output.stdout).trim().to_string();
    if text.is_empty() {
        return Err(empty_err.to_string());
    }
    Ok(text)
}

/// Lấy tọa độ vị trí hiện tại từ Windows Location Services:
/// Ưu tiên WinRT `Windows.Devices.Geolocation.Geolocator` (maximumAge = 0 để tránh cache cũ),
/// dự phòng sang `System.Device.Location.GeoCoordinateWatcher`, đồng thời phát hiện trạng thái chặn quyền.
#[tauri::command]
pub async fn get_device_location() -> Result<String, String> {
    #[cfg(target_os = "windows")]
    {
        tauri::async_runtime::spawn_blocking(|| {
            let ps_script = r#"
$permDenied = $false
$hasDefault = $false
try {
  $v1 = (Get-ItemProperty -Path 'HKCU:\SOFTWARE\Microsoft\Windows\CurrentVersion\CapabilityAccessManager\ConsentStore\location' -ErrorAction SilentlyContinue).Value
  $v2 = (Get-ItemProperty -Path 'HKCU:\SOFTWARE\Microsoft\Windows\CurrentVersion\CapabilityAccessManager\ConsentStore\location\NonPackaged' -ErrorAction SilentlyContinue).Value
  if ($v1 -eq 'Deny' -or $v2 -eq 'Deny') { $permDenied = $true }
} catch {}

try {
  Add-Type -AssemblyName System.Runtime.WindowsRuntime -ErrorAction Stop
  [Windows.Devices.Geolocation.Geolocator, Windows.Devices.Geolocation, ContentType = WindowsRuntime] | Out-Null
  $defPos = [Windows.Devices.Geolocation.Geolocator]::DefaultGeoposition
  if ($null -ne $defPos -and -not [double]::IsNaN($defPos.Latitude) -and -not [double]::IsNaN($defPos.Longitude)) {
    $hasDefault = $true
  }
  $asTaskGeneric = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' })[0]
  $gl = New-Object Windows.Devices.Geolocation.Geolocator
  $gl.DesiredAccuracy = [Windows.Devices.Geolocation.PositionAccuracy]::High
  if ($gl.LocationStatus -eq [Windows.Devices.Geolocation.PositionStatus]::Disabled) {
    $permDenied = $true
  }
  $op = $gl.GetGeopositionAsync([TimeSpan]::FromSeconds(0), [TimeSpan]::FromSeconds(8))
  $task = $asTaskGeneric.MakeGenericMethod([Windows.Devices.Geolocation.Geoposition]).Invoke($null, @($op))
  if ($task.Wait(9000) -and $task.Result -and $task.Result.Coordinate) {
    $c = $task.Result.Coordinate
    $lat = $c.Point.Position.Latitude
    $lon = $c.Point.Position.Longitude
    if (-not [double]::IsNaN($lat) -and -not [double]::IsNaN($lon)) {
      $acc = if ([double]::IsNaN($c.Accuracy) -or [double]::IsInfinity($c.Accuracy)) { $null } else { [math]::Round($c.Accuracy) }
      @{ ok = $true; hasDefaultLocation = $hasDefault; lat = [math]::Round($lat, 6); lon = [math]::Round($lon, 6); accuracy = $acc; provider = 'winrt'; positionSource = $c.PositionSource.ToString(); status = 'Ready' } | ConvertTo-Json -Compress
      exit 0
    }
  }
} catch {
  $msg = $_.Exception.Message
  if ($_.Exception.InnerException) { $msg = $msg + ' ' + $_.Exception.InnerException.Message }
  if ($msg -match 'Access is denied|UnauthorizedAccess|0x80070005|disabled') { $permDenied = $true }
}

try {
  Add-Type -AssemblyName System.Device -ErrorAction Stop
  $w = New-Object System.Device.Location.GeoCoordinateWatcher([System.Device.Location.GeoPositionAccuracy]::High)
  try {
    $null = $w.Start($false)
    for ($i = 0; $i -lt 30; $i++) {
      if ($w.Permission -eq 'Denied') { $permDenied = $true; break }
      if (-not $w.Position.Location.IsUnknown) { break }
      Start-Sleep -Milliseconds 150
    }
    if ($w.Permission -eq 'Denied') { $permDenied = $true }
    $loc = $w.Position.Location
    if (-not $loc.IsUnknown -and -not [double]::IsNaN($loc.Latitude) -and -not [double]::IsNaN($loc.Longitude)) {
      $acc = if ([double]::IsNaN($loc.HorizontalAccuracy) -or [double]::IsInfinity($loc.HorizontalAccuracy)) { $null } else { [math]::Round($loc.HorizontalAccuracy) }
      @{ ok = $true; hasDefaultLocation = $hasDefault; lat = [math]::Round($loc.Latitude, 6); lon = [math]::Round($loc.Longitude, 6); accuracy = $acc; provider = 'legacy'; positionSource = 'WindowsSensor'; status = $w.Status.ToString() } | ConvertTo-Json -Compress
      exit 0
    }
  } finally {
    $w.Stop()
    $w.Dispose()
  }
} catch {}

$reason = if ($permDenied) { 'permission_denied' } else { 'no_data' }
@{ ok = $false; hasDefaultLocation = $hasDefault; permissionDenied = $permDenied; reason = $reason } | ConvertTo-Json -Compress
"#;
            run_hidden_powershell(ps_script, "Dịch vụ vị trí Windows không phản hồi")
        })
        .await
        .map_err(|e| e.to_string())?
    }
    #[cfg(not(target_os = "windows"))]
    {
        Ok(r#"{"ok":false,"hasDefaultLocation":false,"permissionDenied":false,"reason":"unsupported"}"#.to_string())
    }
}

/// Đọc trực tiếp Windows Default Location (`Geolocator::DefaultGeoposition`) mà người dùng đã thiết lập
/// trong Settings -> Privacy & security -> Location -> Default location.
#[tauri::command]
pub async fn get_windows_default_location() -> Result<String, String> {
    #[cfg(target_os = "windows")]
    {
        tauri::async_runtime::spawn_blocking(|| {
            let ps_script = r#"
try {
  Add-Type -AssemblyName System.Runtime.WindowsRuntime -ErrorAction Stop
  [Windows.Devices.Geolocation.Geolocator, Windows.Devices.Geolocation, ContentType = WindowsRuntime] | Out-Null
  $defPos = [Windows.Devices.Geolocation.Geolocator]::DefaultGeoposition
  if ($null -ne $defPos -and -not [double]::IsNaN($defPos.Latitude) -and -not [double]::IsNaN($defPos.Longitude)) {
    @{ ok = $true; hasDefaultLocation = $true; lat = [math]::Round($defPos.Latitude, 6); lon = [math]::Round($defPos.Longitude, 6); accuracy = 200; positionSource = 'Default' } | ConvertTo-Json -Compress
    exit 0
  }
} catch {}
@{ ok = $false; hasDefaultLocation = $false; reason = 'not_set' } | ConvertTo-Json -Compress
"#;
            run_hidden_powershell(ps_script, "Không đọc được Default location trên Windows")
        })
        .await
        .map_err(|e| e.to_string())?
    }
    #[cfg(not(target_os = "windows"))]
    {
        Ok(r#"{"ok":false,"hasDefaultLocation":false,"reason":"unsupported"}"#.to_string())
    }
}

/// Mở thẳng trang Cài đặt Vị trí của Windows (Settings -> Privacy & security -> Location)
/// để người dùng bật quyền vị trí cho ứng dụng Desktop hoặc đặt Vị trí mặc định (Default location).
#[tauri::command]
pub fn open_windows_location_settings() -> Result<(), String> {
    #[cfg(target_os = "windows")]
    {
        Command::new("explorer.exe")
            .arg("ms-settings:privacy-location")
            .spawn()
            .map_err(|e| format!("Không mở được Cài đặt Vị trí Windows: {}", e))?;
    }
    Ok(())
}

/// Tra cứu tên Quận/Huyện & Tỉnh/Thành phố bằng tiếng Việt từ tọa độ (BigDataCloud Free API).
#[tauri::command]
pub async fn reverse_geocode_location(lat: f64, lon: f64) -> Result<String, String> {
    validate_coords(lat, lon)?;
    let url = format!(
        "https://api.bigdatacloud.net/data/reverse-geocode-client?latitude={:.4}&longitude={:.4}&localityLanguage=vi",
        lat, lon
    );
    tauri::async_runtime::spawn_blocking(move || {
        run_simple_get(&url, 8, "Không tra cứu được tên địa điểm")
    })
    .await
    .map_err(|e| e.to_string())?
}

/// Fallback định vị ước lượng theo IP mạng khi thiết bị tắt Location Services.
#[tauri::command]
pub async fn fetch_ip_location() -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(|| {
        if let Ok(primary) = run_simple_get("https://ipwho.is/", 8, "Không định vị được theo IP") {
            if primary.contains("\"latitude\"") && !primary.contains("\"success\":false") {
                return Ok(primary);
            }
        }
        run_simple_get(
            "https://get.geojs.io/v1/ip/geo.json",
            8,
            "Không định vị được theo IP",
        )
    })
    .await
    .map_err(|e| e.to_string())?
}
