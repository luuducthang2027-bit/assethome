
/* ===== SAO LƯU HẰNG TUẦN cho dữ liệu của tất cả tool (24/12/2026) =====
   - Danh sách nguồn nằm ở tab "SaoLuu" của Sheet Home Web (không ghi ID vào mã công khai). Cột: Tool | ID Google Sheet | Bật | Lần cuối | Số tab | Số dòng | Kết quả | ID file sao lưu | Thử lại sau
   - Mỗi tool có một file riêng "SAO LUU - <tool>"; mỗi tuần thêm một bộ tab "<tên tab> yyMMdd", giữ 6 tuần gần nhất
   - Không dùng trình kích hoạt (khỏi xin thêm quyền Google): có người mở trang chủ thì máy chủ tự làm tool đến hạn, chạy ngầm */
var SH_BK = 'SaoLuu', BK_COLS = ['Tool', 'ID Google Sheet', 'Bật', 'Lần cuối', 'Số tab', 'Số dòng', 'Kết quả', 'ID file sao lưu', 'Thử lại sau'];
var BK_DAYS = 7, BK_KEEP = 6, BK_BUDGET = 200000; // tối đa ~3 phút mỗi lượt

function bkSheet_() {
  var sh = ensureSheet_(SH_BK, BK_COLS);
  return sh;
}
function bkRows_() {
  var sh = bkSheet_(), n = sh.getLastRow();
  return n < 2 ? [] : sh.getRange(2, 1, n - 1, BK_COLS.length).getValues().map(function (r, i) {
    return { row: i + 2, name: String(r[0]).trim(), id: String(r[1]).trim(), on: !(r[2] === false || /^(FALSE|KHÔNG|NO|0)$/i.test(String(r[2]))), last: r[3] ? new Date(r[3]).getTime() : 0, tabs: r[4], rows: r[5], res: String(r[6] || ''), file: String(r[7] || ''), retry: r[8] ? new Date(r[8]).getTime() : 0 };
  }).filter(function (x) { return x.name && x.id; });
}
function bkStatus_() {
  return { ok: true, days: BK_DAYS, keep: BK_KEEP, list: bkRows_().map(function (x) { return { name: x.name, on: x.on, last: x.last, tabs: x.tabs, rows: x.rows, res: x.res, url: x.file ? 'https://docs.google.com/spreadsheets/d/' + x.file + '/edit' : '' }; }) };
}
/** Sao lưu các tool đến hạn (hoặc một tool admin chọn). Gọi ngầm từ trang chủ, người dùng không phải chờ. */
function bkRun_(only) {
  var c = CacheService.getScriptCache(), t0 = Date.now(), done = [];
  if (c.get('bk_run')) return { ok: true, busy: true };
  var due = bkRows_().filter(function (x) { return only ? x.name === only : (x.on && t0 - x.last > BK_DAYS * 864e5 && x.retry < t0); })
    .sort(function (a, b) { return a.last - b.last; });
  if (!due.length) return { ok: true, done: done };
  c.put('bk_run', '1', 420);
  try {
    for (var i = 0; i < due.length && Date.now() - t0 < BK_BUDGET; i++) {
      var x = due[i], sh = bkSheet_();
      sh.getRange(x.row, 9).setValue(new Date(Date.now() + 6 * 36e5)); // nếu lỗi hoặc hết giờ: 6 tiếng sau thử lại
      SpreadsheetApp.flush();
      try {
        var r = bkOne_(x);
        sh.getRange(x.row, 4, 1, 6).setValues([[new Date(), r.tabs, r.rows, 'OK', r.file, '']]);
        done.push(x.name);
      } catch (e) { sh.getRange(x.row, 7).setValue('LỖI: ' + String(e && e.message || e).slice(0, 180)); }
    }
  } finally { c.remove('bk_run'); }
  return { ok: true, done: done, left: due.length - done.length };
}
function bkOne_(x) {
  var src = SpreadsheetApp.openById(x.id), bk = null, tag = Utilities.formatDate(new Date(), 'America/Port-au-Prince', 'yyMMdd'), tabs = 0, total = 0;
  if (x.file) { try { bk = SpreadsheetApp.openById(x.file); } catch (e) {} }
  if (!bk) {
    bk = SpreadsheetApp.create('SAO LUU - ' + x.name);
    bkSheet_().getRange(x.row, 8).setValue(bk.getId());
    bk.getSheets()[0].setName('LOG').appendRow(['Lúc', 'Nguồn', 'Số tab', 'Số dòng', 'Ghi chú']);
  }
  var log = bk.getSheetByName('LOG') || bk.insertSheet('LOG');
  src.getSheets().forEach(function (s) {
    if (/__tmp$|_DangNap$|_Moi$/.test(s.getName())) return; // bảng tạm khi đang nạp
    var n = s.getLastRow(), w = s.getLastColumn(); if (n < 1 || w < 1) return;
    var nm = s.getName().slice(0, 85) + ' ' + tag, old = bk.getSheetByName(nm);
    var d = s.copyTo(bk);
    if (old) bk.deleteSheet(old);
    d.setName(nm).showSheet();
    if (d.getFilter()) d.getFilter().remove();
    if (d.getMaxRows() > n + 1) d.deleteRows(n + 2, d.getMaxRows() - n - 1);
    if (d.getMaxColumns() > w) d.deleteColumns(w + 1, d.getMaxColumns() - w);
    var fx = s.getRange(1, 1, n, w).getFormulas(), v = null; // công thức -> giá trị, vì file sao lưu không có các sheet liên quan
    for (var j = 0; j < w; j++) for (var i = 0; i < n; i++) if (fx[i][j]) { v = v || s.getRange(1, 1, n, w).getValues(); d.getRange(1, j + 1, n, 1).setValues(v.map(function (r) { return [r[j]]; })); break; }
    tabs++; total += n - 1;
  });
  if (!tabs) throw new Error('Nguồn không có dữ liệu');
  SpreadsheetApp.flush();
  log.appendRow([new Date(), src.getName(), tabs, total, 'OK']);
  var t = {}; bk.getSheets().forEach(function (s) { var m = s.getName().match(/ (\d{6})$/); if (m) (t[m[1]] = t[m[1]] || []).push(s); });
  Object.keys(t).sort().reverse().slice(BK_KEEP).forEach(function (k) { t[k].forEach(function (s) { bk.deleteSheet(s); }); });
  return { tabs: tabs, rows: total, file: bk.getId() };
}
/* ===== Đổi mật khẩu / khóa / đổi quyền: mọi máy khác của người đó phải đăng nhập lại ===== */
function endSessions_(username, except) {
  var sh = sheet_(SH_SESS), v = sh.getDataRange().getValues(), c = CacheService.getScriptCache(), n = 0;
  for (var i = v.length - 1; i >= 1; i--) if (String(v[i][1]).toLowerCase() === username && v[i][0] !== except) { c.removeAll(['s_' + v[i][0]]); sh.deleteRow(i + 1); n++; }
  return n;
}
