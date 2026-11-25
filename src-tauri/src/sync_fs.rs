use std::path::{Component, PathBuf};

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
        return Err(
            "Tên file đồng bộ không hợp lệ (chỉ chấp nhận [A-Za-z0-9._-] và đuôi .json)."
                .to_string(),
        );
    }
    let full = dir.join(name_trim);
    Ok((dir, full))
}

/// Ghi file JSON đồng bộ vào thư mục Cloud Drive cục bộ
#[tauri::command]
pub fn write_sync_json(
    dir_path: String,
    file_name: String,
    content: String,
) -> Result<(), String> {
    let (dir, full) = validate_sync_path(&dir_path, &file_name)?;
    std::fs::create_dir_all(&dir)
        .map_err(|e| format!("Không thể tạo thư mục đồng bộ: {}", e))?;
    std::fs::write(&full, content.as_bytes())
        .map_err(|e| format!("Không thể ghi file đồng bộ {}: {}", file_name, e))?;
    Ok(())
}

/// Đọc file JSON đồng bộ từ thư mục Cloud Drive cục bộ (trả về None nếu file chưa tồn tại)
#[tauri::command]
pub fn read_sync_json(dir_path: String, file_name: String) -> Result<Option<String>, String> {
    let (_dir, full) = validate_sync_path(&dir_path, &file_name)?;
    if !full.exists() {
        return Ok(None);
    }
    let content = std::fs::read_to_string(&full)
        .map_err(|e| format!("Không thể đọc file đồng bộ {}: {}", file_name, e))?;
    Ok(Some(content))
}
