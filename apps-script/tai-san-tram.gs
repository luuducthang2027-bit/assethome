/**
 * Tài sản trạm Natcom – máy chủ Apps Script (gắn vào Google Sheet dữ liệu)
 * Vào tool chỉ bằng tài khoản AssetHome được cấp quyền 'tram'. Chỉ vai trò admin của AssetHome được lưu, xóa.
 * Không có mật khẩu riêng của tool. Triển khai → Ứng dụng web (Thực thi: Tôi, Ai có quyền: Bất kỳ ai).
 */
const SHEET = 'Data', LOG = 'Nhat_ky_sua', CHUNK = 45000, VER = '2.0.0';
const LOG_HEAD = ['Thời gian', 'Tài khoản', 'Thao tác', 'Dữ liệu', 'Chi tiết', 'Mục'];
/** Mục chỉ admin được đọc */
const KHOA_ADMIN = ['serial', 'online', 'wa', 'alerts'];
/** Tên mục được phép lưu */
const KHOA_OK = /^(cfg|idx|master|giaokhoan|names|norm|gkmap|wa|serial|online|p3cfg|kkbkk|kk|tonkho|alerts|maukh|snap:\d{4}-\d{2}-\d{2}|mov:[xw]:\d{4}-\d{2}|plan:.{1,120})$/;

// Giao diện chỉ chạy ở GitHub Pages; link /exec chỉ còn là máy chủ dữ liệu
function doGet() { return ContentService.createTextOutput('Tài sản trạm Natcom: mở tại https://luuducthang2027-bit.github.io/taisantramNatcom/'); }
function doPost(e) {
  let r;
  try { r = handle_(JSON.parse(e.postData.contents)); } catch (x) { r = { ok: false, err: String(x) }; }
  return out_(r);
}
function out_(r) { return ContentService.createTextOutput(JSON.stringify(r)).setMimeType(ContentService.MimeType.JSON); }

function ss_() {
  const id = PropertiesService.getScriptProperties().getProperty('SHEET_ID');
  return id ? SpreadsheetApp.openById(id) : SpreadsheetApp.getActive();
}
function sheet_(name, head) {
  const ss = ss_(); let s = ss.getSheetByName(name);
  if (!s) { s = ss.insertSheet(name); s.appendRow(head); s.setFrozenRows(1); }
  return s;
}
const data_ = () => sheet_(SHEET, ['key', 'part', 'parts', 'updated', 'by', 'value']);

function handle_(q) {
  const op = q.op;
  if (op === 'ping') return { ok: true, ver: VER };
  // Mọi lệnh khác: phải có phiên AssetHome còn hạn và được cấp tool 'tram'
  const u = qlts_(q.tk, 'tram');
  if (!u) return { ok: false, login: true, err: 'Cần đăng nhập AssetHome để xem số liệu' };
  const ad = u.role === 'admin', cam = { ok: false, admin: true, err: 'Chỉ admin được làm việc này' };
  if (op === 'list') return { ok: true, keys: list_(ad), me: { user: u.user, name: u.name, admin: ad } };
  if (op === 'get') {
    const k = String(q.key || '');
    if (!ad && KHOA_ADMIN.indexOf(k) >= 0) return cam;
    const g = get_(k);
    if (!ad && k === 'cfg' && g.v) { const c = unpack_(g.v); delete c.emails; g.v = 'J' + JSON.stringify(c); }
    return g;
  }
  if (op === 'kk') return kk_();
  if (!ad) return cam;
  if (op === 'set') return set_(String(q.key || ''), q.v, u.user);
  if (op === 'del') return xoa_(String(q.key || ''), u.user);
  if (op === 'log') return log_();
  return { ok: false, err: 'Lệnh không hợp lệ: ' + op };
}

function rows_() {
  const s = data_(), n = s.getLastRow();
  if (n < 2) return [];
  return s.getRange(2, 1, n - 1, 4).getValues().map((r, i) => ({ row: i + 2, k: String(r[0]), p: +r[1], n: +r[2], u: +r[3] }));
}
function list_(ad) {
  const o = {};
  rows_().forEach(r => { if (!ad && KHOA_ADMIN.indexOf(r.k) >= 0) return; if (r.p === 0 && (!o[r.k] || r.u > o[r.k].u)) o[r.k] = { u: r.u, n: r.n }; });
  return o;
}
function get_(k) {
  // lần lưu mới nhất còn đủ số phần (nếu một lần lưu bị đứt giữa chừng thì dùng lần trước đó)
  const g = {}; rows_().forEach(r => { if (r.k === k) (g[r.u] = g[r.u] || []).push(r); });
  const u0 = Object.keys(g).map(Number).sort((a, b) => b - a).find(u => g[u].length === g[u][0].n);
  const rs = (g[u0] || []).sort((a, b) => a.p - b.p);
  if (!rs.length) return { ok: true, v: null };
  const s = data_(), r0 = Math.min(...rs.map(r => r.row)), r1 = Math.max(...rs.map(r => r.row));
  const all = s.getRange(r0, 1, r1 - r0 + 1, 6).getValues().filter(r => String(r[0]) === k && +r[3] === u0).sort((a, b) => a[1] - b[1]);
  return { ok: true, v: all.map(r => r[5]).join(''), u: rs[0].u };
}
function del_(k, giu) {
  const s = data_(), rs = rows_().filter(r => r.k === k && r.u !== giu).map(r => r.row).sort((a, b) => b - a);
  let i = 0;
  while (i < rs.length) { let j = i; while (j + 1 < rs.length && rs[j + 1] === rs[j] - 1) j++; s.deleteRows(rs[j], j - i + 1); i = j + 1; }
}
function set_(k, v, by) {
  if (!KHOA_OK.test(k)) return { ok: false, err: 'Mục dữ liệu không hợp lệ: ' + k.slice(0, 60) };
  if (typeof v !== 'string' || !v || 'GJ'.indexOf(v[0]) < 0) return { ok: false, err: 'Không có dữ liệu để lưu' };
  const lock = LockService.getScriptLock(); lock.waitLock(30000);
  try {
    let ct = ''; try { ct = moTa_(k, get_(k).v, v); } catch (x) { ct = ''; }
    const s = data_(), u = Date.now(), parts = [];
    for (let i = 0; i < v.length; i += CHUNK) parts.push(v.slice(i, i + CHUNK));
    const vals = parts.map((p, i) => [k, i, parts.length, u, by, p]);
    s.getRange(s.getLastRow() + 1, 1, vals.length, 6).setValues(vals);
    SpreadsheetApp.flush();
    del_(k, u); // ghi bản mới xong mới xóa bản cũ
    if (k !== 'alerts' && k !== 'names') ghi_(by, 'Lưu', k, ct);
    return { ok: true, u: u };
  } finally { lock.releaseLock(); }
}
function xoa_(k, by) {
  if (!KHOA_OK.test(k)) return { ok: false, err: 'Mục dữ liệu không hợp lệ' };
  const lock = LockService.getScriptLock(); lock.waitLock(30000);
  try { del_(k); ghi_(by, 'Xóa', k, ''); return { ok: true }; } finally { lock.releaseLock(); }
}

/* ----- Nhật ký sửa dữ liệu: ai, việc gì, lúc nào ----- */
function ten_(k) {
  const t = { cfg: 'Cài đặt', idx: 'Mục lục dữ liệu', master: 'Danh sách trạm', giaokhoan: 'Giao khoán', names: 'Tên hàng', norm: 'Định mức', gkmap: 'Ghép tên giao khoán', wa: 'Số WhatsApp chi nhánh', serial: 'Danh sách serial', online: 'Serial truyền dẫn', p3cfg: 'Phương án Phase 3', kkbkk: 'Trạm bất khả kháng', kk: 'Kiểm kê', tonkho: 'Tồn kho', alerts: 'Cảnh báo', maukh: 'Mẫu kế hoạch' };
  const p = k.split(':');
  if (p[0] === 'snap') return 'Kỳ chốt ' + p[1];
  if (p[0] === 'mov') return (p[1] === 'x' ? 'Phiếu xuất ' : 'Phiếu thu hồi ') + p[2];
  if (p[0] === 'plan') return 'Kế hoạch ' + p.slice(1).join(':');
  return t[k] || k;
}
/** Liệt kê các mục con đã đổi (chỉ với dữ liệu nhỏ, để lưu không bị chậm) */
function moTa_(k, a, b) {
  if (!a) return 'Tạo mới';
  if (a === b) return 'Không đổi';
  if (a.length + b.length > 400000) return 'Cập nhật dữ liệu';
  const A = unpack_(a) || {}, B = unpack_(b) || {};
  if (k === 'idx') { const L = B.log || [], x = L[L.length - 1], y = (A.log || []).slice(-1)[0]; if (x && (!y || y.u !== x.u)) return 'Nạp file ' + String(x.f || '').slice(0, 120); }
  const g = x => x == null ? '(trống)' : typeof x === 'object' ? '' : String(x).slice(0, 40), out = [];
  Object.keys(Object.assign({}, A, B)).forEach(f => {
    if (f === 'upd' || JSON.stringify(A[f]) === JSON.stringify(B[f])) return;
    const x = g(A[f]), y = g(B[f]); out.push(x && y ? f + ': ' + x + ' → ' + y : f);
  });
  return out.length ? 'Đổi ' + out.slice(0, 8).join('; ') : 'Không đổi';
}
function ghi_(by, op, k, ct) {
  const s = sheet_(LOG, LOG_HEAD);
  s.getRange(s.getLastRow() + 1, 1, 1, 6).setNumberFormats([['dd/mm/yyyy hh:mm:ss', '@', '@', '@', '@', '@']]).setValues([[new Date(), by, op, ten_(k), ct, k]]);
  if (s.getLastRow() > 6000) s.deleteRows(2, 1000);
}
function log_() {
  const s = sheet_(LOG, LOG_HEAD), n = s.getLastRow(), m = Math.min(300, n - 1);
  if (m < 1) return { ok: true, rows: [] };
  return { ok: true, rows: s.getRange(n - m + 1, 1, m, 5).getValues().reverse().map(r => ({ t: new Date(r[0]).getTime(), by: String(r[1]), op: String(r[2]), nd: String(r[3]), ct: String(r[4]) })) };
}
function unpack_(v) {
  if (!v) return null;
  if (v[0] === 'J') return JSON.parse(v.slice(1));
  const blob = Utilities.newBlob(Utilities.base64Decode(v.slice(1)), 'application/x-gzip');
  return JSON.parse(Utilities.ungzip(blob).getDataAsString('UTF-8'));
}

/** Chạy 1 lần khi cài mới: tạo sheet và lịch gửi email cảnh báo (thứ Hai 7h) */
function setup() {
  data_(); sheet_(LOG, LOG_HEAD);
  ScriptApp.getProjectTriggers().forEach(t => { if (['weeklyAlert', 'backupGitHub'].indexOf(t.getHandlerFunction()) >= 0) ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('weeklyAlert').timeBased().onWeekDay(ScriptApp.WeekDay.MONDAY).atHour(7).create();
  return 'Xong';
}
/** Chạy 1 lần (27/12/2026): bỏ mật khẩu cũ, khóa GitHub, lịch sao lưu GitHub và dòng mật khẩu trong sheet hướng dẫn */
function donBaoMat() {
  const p = PropertiesService.getScriptProperties(), o = [];
  ['ADMIN_HASH', 'GH_TOKEN', 'GH_REPO', 'DIRTY'].forEach(k => { if (p.getProperty(k) != null) { p.deleteProperty(k); o.push('bỏ ' + k); } });
  ScriptApp.getProjectTriggers().forEach(t => { if (t.getHandlerFunction() === 'backupGitHub') { ScriptApp.deleteTrigger(t); o.push('bỏ lịch sao lưu GitHub'); } });
  const s = ss_().getSheetByName('Huong_dan');
  if (s && s.getLastRow()) { const r = s.getRange(1, 1, s.getLastRow(), 1), v = r.getValues(); v.forEach(x => { if (/mật khẩu admin/i.test(x[0])) { x[0] = 'Đăng nhập: chỉ bằng tài khoản AssetHome. Admin tạo tài khoản và cấp quyền ở trang chủ AssetHome.'; o.push('xóa dòng mật khẩu'); } else if (/sao lưu github/i.test(x[0])) { x[0] = 'Sao lưu: AssetHome tự sao lưu hằng tuần sang Google Sheet riêng.'; o.push('sửa dòng GitHub'); } }); r.setValues(v); }
  Logger.log(o.join('; ') || 'không còn gì để dọn');
  Logger.log('Mục đang có: ' + Object.keys(list_(true)).join(', '));
}

/* Phần tiếp theo trên máy chủ: weeklyAlert(), kk_() và qlts_() (xem qlts-auth.gs) */
