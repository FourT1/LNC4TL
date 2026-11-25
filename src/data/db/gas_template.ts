// ============================================================================
// db/gas_template.ts — Đường dẫn mặc định & Mã nguồn mẫu Google Apps Script
// ============================================================================

export const GOOGLE_DRIVE_FOLDER_BROWSER_URL =
  'https://drive.google.com/drive/folders/17V6Jeidteu1MHIiThNnS0_OnNGHVKHm2?usp=sharing';

export const DEFAULT_GOOGLE_DRIVE_URL =
  'https://script.google.com/macros/s/AKfycbzopJ0nWuJNO7A-bKLbX1OoVoucgJfvw8dJTXwjLer8haz2_8DPzrg9pLu4SrJGVZEWMQ/exec';

/**
 * Mã nguồn Google Apps Script mẫu (Phương án A) gắn trực tiếp với thư mục Google Drive:
 * 17V6Jeidteu1MHIiThNnS0_OnNGHVKHm2
 */
export const GOOGLE_APPS_SCRIPT_TEMPLATE = `// Mã nguồn Đồng bộ Tự động Lưu Nhật Các (LNC4TL) qua Google Drive (Đã tăng cường bảo mật)
const FOLDER_ID = "17V6Jeidteu1MHIiThNnS0_OnNGHVKHm2";
// NÊN ĐẶT MÃ BÍ MẬT RIÊNG trong Script Properties ("LNC_SYNC_SECRET") để chặn truy cập trái phép
function getSyncSecret() {
  return (PropertiesService.getScriptProperties().getProperty("LNC_SYNC_SECRET") || "").trim();
}

function doGet(e) {
  return ContentService.createTextOutput(
    JSON.stringify({ ok: false, error: "Chỉ hỗ trợ phương thức POST kèm xác thực." })
  ).setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  var body = null;
  if (e && e.postData && e.postData.contents) {
    try { body = JSON.parse(e.postData.contents); } catch (err) {}
  }
  return handleSync(body);
}

function readJsonFile(folder, fileName) {
  var files = folder.getFilesByName(fileName);
  if (files.hasNext()) {
    try {
      return JSON.parse(files.next().getBlob().getDataAsString());
    } catch (err) {}
  }
  return null;
}

function writeJsonFile(folder, fileName, obj) {
  var contentStr = JSON.stringify(obj, null, 2);
  var files = folder.getFilesByName(fileName);
  if (files.hasNext()) {
    files.next().setContent(contentStr);
  } else {
    folder.createFile(fileName, contentStr, MimeType.PLAIN_TEXT);
  }
}

function mergeById(existingArr, incomingArr, deletedMap) {
  var map = {};
  (existingArr || []).forEach(function(item) {
    if (item && item.id && !deletedMap[item.id]) map[item.id] = item;
  });
  (incomingArr || []).forEach(function(item) {
    if (item && item.id && !deletedMap[item.id]) {
      var prev = map[item.id];
      if (!prev || (item.updatedAt || "") >= (prev.updatedAt || "")) {
        map[item.id] = item;
      }
    }
  });
  return Object.keys(map).map(function(k) { return map[k]; });
}

function handleSync(incoming) {
  var folder = DriveApp.getFolderById(FOLDER_ID);
  var versionInfo = readJsonFile(folder, "app_version.json") || {
    latestVersion: "0.2.0",
    downloadUrl: "https://drive.google.com/drive/folders/17V6Jeidteu1MHIiThNnS0_OnNGHVKHm2?usp=sharing",
    changelog: "Lưu Nhật Các"
  };

  // Kiểm tra cập nhật: CHỈ trả về versionInfo, tuyệt đối KHÔNG trả dữ liệu tài chính
  if (incoming && incoming.action === "check_update") {
    return ContentService.createTextOutput(
      JSON.stringify({ ok: true, versionInfo: versionInfo })
    ).setMimeType(ContentService.MimeType.JSON);
  }

  // Xác thực mã bí mật (nếu chủ sở hữu đã cấu hình LNC_SYNC_SECRET trong Script Properties)
  var expectedSecret = getSyncSecret();
  if (expectedSecret && (!incoming || incoming.syncSecret !== expectedSecret)) {
    return ContentService.createTextOutput(
      JSON.stringify({ ok: false, error: "Unauthorized: thiếu hoặc sai syncSecret." })
    ).setMimeType(ContentService.MimeType.JSON);
  }

  // Dùng LockService tránh ghi đè lẫn nhau khi 2 thiết bị đồng bộ cùng lúc
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    if (incoming && incoming.action === "publish_update" && incoming.versionInfo) {
      var dl = String(incoming.versionInfo.downloadUrl || "");
      if (dl.indexOf("https://drive.google.com/") === 0 || dl.indexOf("https://github.com/") === 0) {
        versionInfo = incoming.versionInfo;
        writeJsonFile(folder, "app_version.json", versionInfo);
      }
      return ContentService.createTextOutput(
        JSON.stringify({ ok: true, versionInfo: versionInfo })
      ).setMimeType(ContentService.MimeType.JSON);
    }

    var existingT = readJsonFile(folder, "transactions_T.json") || {};
    var existingL = readJsonFile(folder, "transactions_L.json") || {};

    var delMap = {};
    (existingT.deletedIds || []).forEach(function(id) { delMap[id] = true; });
    (existingL.deletedIds || []).forEach(function(id) { delMap[id] = true; });
    if (incoming && Array.isArray(incoming.deletedIds)) {
      incoming.deletedIds.forEach(function(id) { delMap[id] = true; });
    }
    var allDeletedIds = Object.keys(delMap);

    var mergedGold = mergeById(
      (existingT.goldLogs || []).concat(existingL.goldLogs || []),
      incoming && incoming.goldLogs ? incoming.goldLogs : [],
      delMap
    );

    var allTxExisting = (existingT.transactions || []).concat(existingL.transactions || []);
    var allTxIncoming = incoming && Array.isArray(incoming.transactions) ? incoming.transactions : [];
    var mergedAllTx = mergeById(allTxExisting, allTxIncoming, delMap);

    var nowIso = new Date().toISOString();
    var cycleKey = (incoming && incoming.cycleKey) || nowIso.slice(0, 10);

    var payloadT = {
      personId: "T",
      updatedAt: nowIso,
      cycleKey: cycleKey,
      transactions: mergedAllTx.filter(function(t) { return t.personId === "T"; }),
      goldLogs: mergedGold,
      deletedIds: allDeletedIds
    };
    var payloadL = {
      personId: "L",
      updatedAt: nowIso,
      cycleKey: cycleKey,
      transactions: mergedAllTx.filter(function(t) { return t.personId === "L"; }),
      goldLogs: mergedGold,
      deletedIds: allDeletedIds
    };

    writeJsonFile(folder, "transactions_T.json", payloadT);
    writeJsonFile(folder, "transactions_L.json", payloadL);

    return ContentService.createTextOutput(
      JSON.stringify({ ok: true, data: { T: payloadT, L: payloadL }, versionInfo: versionInfo })
    ).setMimeType(ContentService.MimeType.JSON);
  } finally {
    lock.releaseLock();
  }
}`;
