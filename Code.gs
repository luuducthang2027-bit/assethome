/**
 * NATCOM · CỔNG ỨNG DỤNG QLTS — Backend Apps Script
 * --------------------------------------------------
 * Dữ liệu lưu vào Google Sheet "Home Web" (SHEET_ID bên dưới) — chạy được cả khi project Apps Script không gắn với Sheet.
 * 1) Extensions > Apps Script > dán toàn bộ file này vào Code.gs
 * 2) Chạy hàm setup() một lần (cấp quyền khi Google hỏi); mật khẩu admin lần đầu được sinh ngẫu nhiên, xem ở Nhật ký thực thi
 * 3) Deploy > New deployment > Web app: Execute as = Me, Who has access = Anyone
 * 4) Copy link /exec dán vào API_URL trong index.html
 *
 * Sheet được tạo tự động:
 *   Users      — tài khoản, mật khẩu (đã mã hoá SHA-256 + salt), quyền ứng dụng
 *   Sessions   — phiên đăng nhập (thành viên 7 ngày, admin 12 giờ)
 *   ImportLog  — lịch sử import
 *   DATA_<loại file> — dữ liệu mới nhất của từng loại file import (các tool đọc từ đây)
 */

var SHEET_ID = '1pU9gkyYcVsawNL8U0Ck2kvjwCp6wwWr9C7cMMxWSodM';   // Google Sheet "Home Web"
var ADMIN_USERNAME = 'admin';
var SESSION_DAYS = 7;                 // thành viên đăng nhập lại mỗi 7 ngày
var ADMIN_SESSION_HOURS = 12;        // phiên admin tự hết sau 12 giờ (lấy được mã phiên cũng không dùng lâu được)
var MIN_PW = 8, MIN_PW_ADMIN = 12;   // độ dài mật khẩu tối thiểu
var PW_ROUNDS = 1000;                // số vòng băm mật khẩu (làm chậm việc dò mật khẩu nếu lộ Sheet)
var WA_DAILY_LIMIT = 60;             // mỗi người gửi tối đa 60 tin WhatsApp tự động/ngày
// Loại dữ liệu import → các tool được đọc (người dùng chỉ đọc được dữ liệu của tool mình có quyền)
var DATA_TOOLS = { import_summary: ['dauvao','phieu','anh','kho','ycxuat'], export: ['phieu','tram','ycxuat'], giao_dich_treo: ['treo'], stock_model: ['treo'], stock_trans: ['treo'], unsold: ['treo'],
  timesheet: ['luong'], danh_sach_tram: ['tram','kiemke'], ke_hoach: ['tram'], ton_tien: ['kho','kd'], pending_tc: ['kd','pending'], transport: ['vanchuyen'] };

var SH_USERS = 'Users', SH_SESS = 'Sessions', SH_LOG = 'ImportLog', SH_USAGE = 'Usage', SH_ACC = 'AccessLog';
var ACC_COLS = ['time','user','name','action','app','detail','device'];
var ACC_MAX_ROWS = 30000; // nhật ký quá số dòng này thì xóa bớt 5.000 dòng cũ nhất
var USER_COLS = ['username','salt','hash','name','role','apps','canImport','active','created','lastLogin','links','wa'];
var SH_CONTACTS = 'Contacts', CONTACT_COLS = ['name','phone','unit','note'];

/* ---------------- Cài đặt lần đầu ---------------- */
function setup() {
  var ss = ss_();
  ensureSheet_(SH_USERS, USER_COLS);
  ensureSheet_(SH_SESS, ['token','username','created','expires']);
  ensureSheet_(SH_LOG, ['time','user','type','typeName','file','rows','status','note','batch']);
  ensureSheet_(SH_USAGE, ['username','app','count','last']);
  ensureSheet_(SH_ACC, ACC_COLS);
  ensureSheet_(SH_CONTACTS, CONTACT_COLS);
  var us = ss_().getSheetByName(SH_USERS); if (us.getRange(1, 11).getValue() !== 'links') us.getRange(1, 11).setValue('links').setFontWeight('bold');
  if (us.getRange(1, 12).getValue() !== 'wa') us.getRange(1, 12).setValue('wa').setFontWeight('bold');
  if (!findUser_(ADMIN_USERNAME)) {
    var salt = Utilities.getUuid(), first = 'Nc' + Utilities.getUuid().replace(/-/g, '').slice(0, 16);
    Logger.log('Mật khẩu admin lần đầu: ' + first);
    sheet_(SH_USERS).appendRow([ADMIN_USERNAME, salt, hash2_(salt, first), 'Quản trị viên', 'admin', '*', true, true, new Date(), '']);
  }
  Logger.log('Đã cài đặt xong. Tài khoản: ' + ADMIN_USERNAME);
}

/* ---------------- Cổng vào ---------------- */
function doGet() {
  return json_({ ok: true, app: 'NATCOM QLTS portal', time: new Date() });
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    var b = JSON.parse(e.postData.contents || '{}');
    var a = b.action;
    if (a === 'login') return json_(login_(b));

    var me = auth_(b.token);
    if (!me) return json_({ ok: false, auth: true, error: 'Phiên đăng nhập đã hết hạn' });
    DEV = String(b.dev || '').slice(0, 80);

    if (a === 'me') return json_({ ok: true, user: withUsage_(me) });
    if (a === 'bkTick') return json_(bkRun_(''));   // sao lưu ngầm, không giữ khóa
    if (a === 'trackOpen') { lock.waitLock(10000); return json_(trackOpen_(me, b.app)); }
    if (a === 'logout') { deleteSession_(b.token); logAcc_(me, 'logout'); return json_({ ok: true }); }
    if (a === 'changePassword') { var cp = changePassword_(me, b); logAcc_(me, cp.ok ? 'password' : 'password_fail'); return json_(cp); }
    if (a === 'visit') { logAcc_(me, 'visit', String(b.app || '').slice(0, 40), String(b.page || '').slice(0, 120)); return json_({ ok: true }); }
    if (a === 'waBoot') return json_({ ok: true, cfg: waCfg_(false), contacts: contacts_(), me: { wa: String(me.wa || ''), name: me.name, username: me.username } });
    if (a === 'saveMyWa') return json_(saveMyWa_(me, b.wa));
    if (a === 'waSend' && b.logOnly) { logAcc_(me, 'wa', b.app || '', (b.to || []).map(normPhone_).join(',') + ' · ' + String(b.logOnly).slice(0, 10)); return json_({ ok: true }); }
    if (a === 'waSend') { var ws = waSend_(me, b); logAcc_(me, 'wa', b.app || '', (b.to || []).join(',') + ' · ' + (ws.ok ? 'OK' : (ws.error || ''))); return json_(ws); }
    if (a === 'toolCred') { var tc = toolCred_(me, b.app); logAcc_(me, 'sso', b.app, tc.ok ? (tc.label || '') : (tc.error || '')); return json_(tc); }
    if (a === 'checkApp') return json_({ ok: true, allowed: canUse_(me, b.app), user: pub_(me) }); // để các tool kiểm tra quyền

    if (a === 'importChunk' || a === 'importDone' || a === 'importLog' || a === 'getData') {
      if (!(me.role === 'admin' || me.canImport) && a !== 'getData') return json_({ ok: false, error: 'Tài khoản không có quyền import' });
      lock.waitLock(30000);
      if (a === 'importChunk') return json_(importChunk_(me, b));
      if (a === 'importDone') return json_(importDone_(me, b));
      if (a === 'importLog') return json_({ ok: true, log: importLog_() });
      if (a === 'getData') return json_(getData_(me, b));
    }

    if (me.role !== 'admin') return json_({ ok: false, error: 'Chỉ admin được thao tác' });
    if (a === 'bkStatus') return json_(bkStatus_());
    if (a === 'bkNow') { logAcc_(me, 'backup', '', String(b.name || '')); var br = bkRun_(String(b.name || '')); return json_(br.busy ? { ok: false, error: 'Đang có lượt sao lưu khác chạy, thử lại sau vài phút' } : bkStatus_()); }
    lock.waitLock(30000);
    if (a === 'listUsers') return json_({ ok: true, users: allUsers_().map(pub_) });
    if (a === 'saveUser') { var ra2 = reauth_(me, b.pw); if (!ra2.ok) return json_(ra2); var su = saveUser_(b.user, b.token); if (su.ok) logAcc_(me, 'saveUser', '', String(b.user && b.user.username || '') + ' · ' + (b.user && b.user.role === 'admin' ? 'admin' : 'user')); return json_(su); }
    if (a === 'getToolAccounts') return json_({ ok: true, accounts: toolAccounts_() });
    if (a === 'saveToolAccounts') { var ra1 = reauth_(me, b.pw); if (!ra1.ok) return json_(ra1); var sa = saveToolAccounts_(b.accounts); if (sa.ok) logAcc_(me, 'saveToolAcc'); return json_(sa); }
    if (a === 'deleteUser') { var ra3 = reauth_(me, b.pw); if (!ra3.ok) return json_(ra3); var du = deleteUser_(me, b.username); if (du.ok) logAcc_(me, 'deleteUser', '', String(b.username || '')); return json_(du); }
    if (a === 'accessLog') return json_(accessLog_(b));
    if (a === 'saveContacts') { var sc = saveContacts_(b.contacts); if (sc.ok) logAcc_(me, 'saveContacts', '', String(sc.count)); return json_(sc); }
    if (a === 'getWaConfig') return json_({ ok: true, cfg: waCfg_(true) });
    if (a === 'saveWaConfig') { var sw = saveWaCfg_(b.cfg || {}); logAcc_(me, 'saveWaCfg'); return json_(sw); }
    if (a === 'freshness') return json_({ ok: true, fresh: freshness_() });
    return json_({ ok: false, error: 'Không rõ thao tác: ' + a });
  } catch (err) {
    return json_({ ok: false, error: String(err && err.message || err) });
  } finally {
    try { lock.releaseLock(); } catch (x) {}
  }
}

/* ---------------- Đăng nhập / phiên ---------------- */
function login_(b) {
  var uname = String(b.username || '').toLowerCase().trim().slice(0, 40);
  var u = findUser_(uname);
  DEV = String(b.dev || '').slice(0, 80);
  // Khóa theo máy: một máy sai 5 lần thì máy đó chờ 15 phút (người khác gõ sai không khóa được máy của admin).
  // Giới hạn chung: tài khoản bị thử sai quá 30 lần/15 phút từ mọi máy thì tạm khóa và báo admin.
  var did = String(b.did || '').replace(/[^a-z0-9]/gi, '').slice(0, 32) || 'x';
  var cache = CacheService.getScriptCache(), fk = 'f_' + uname + '_' + did, gk = 'g_' + uname;
  var fails = Number(cache.get(fk) || 0), gfails = Number(cache.get(gk) || 0);
  if (fails >= 5) return { ok: false, error: 'Máy này nhập sai quá 5 lần, thử lại sau 15 phút' };
  if (gfails >= 30) return { ok: false, error: 'Tài khoản đang tạm khóa vì bị thử mật khẩu nhiều lần, thử lại sau 15 phút' };
  if (!u || !checkPw_(u, String(b.password || ''))) {
    logAcc_({ username: uname, name: '' }, 'login_fail', '', 'máy ' + did.slice(0, 8));
    cache.put(fk, String(fails + 1), 900); cache.put(gk, String(gfails + 1), 900);
    if (gfails + 1 === 30) alertAdmin_('NATCOM AssetHome: tài khoản "' + uname + '" bị thử sai mật khẩu 30 lần trong 15 phút, đã tạm khóa 15 phút.');
    Utilities.sleep(600);
    return { ok: false, error: 'Sai tên đăng nhập hoặc mật khẩu' };
  }
  if (!u.active) { logAcc_(u, 'login_fail', '', 'locked'); return { ok: false, error: 'Tài khoản đã bị khóa — liên hệ Phòng QLTS' }; }
  cache.remove(fk);
  var token = Utilities.getUuid() + Utilities.getUuid().replace(/-/g, '');
  var now = new Date(), exp = new Date(now.getTime() + (u.role === 'admin' ? ADMIN_SESSION_HOURS * 36e5 : SESSION_DAYS * 864e5));
  sheet_(SH_SESS).appendRow([token, u.username, now, exp]);
  sheet_(SH_USERS).getRange(u._row, USER_COLS.indexOf('lastLogin') + 1).setValue(now);
  cleanSessions_();
  logAcc_(u, 'login');
  var pu = withUsage_(u); pu.sessionExp = exp.getTime();
  return { ok: true, token: token, user: pu };
}
/** Kiểm tra mật khẩu; mật khẩu kiểu cũ (băm 1 vòng) đúng thì tự nâng lên kiểu mới. */
function checkPw_(u, pw) {
  var h = String(u.hash || '');
  if (h.indexOf('v2$') === 0) return hash2_(u.salt, pw) === h;
  if (hash_(u.salt, pw) !== h) return false;
  try { var salt = Utilities.getUuid(); sheet_(SH_USERS).getRange(u._row, 2, 1, 2).setValues([[salt, hash2_(salt, pw)]]); u.salt = salt; } catch (e) {}
  return true;
}
function hash2_(salt, pw) {
  var b = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, salt + '|' + pw, Utilities.Charset.UTF_8);
  for (var i = 1; i < PW_ROUNDS; i++) b = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, b);
  return 'v2$' + Utilities.base64Encode(b);
}
function minPw_(role) { return role === 'admin' ? MIN_PW_ADMIN : MIN_PW; }
/** Gửi cảnh báo WhatsApp cho admin (khi đã bật API Meta và admin đã lưu số của mình). */
function alertAdmin_(text) {
  try {
    var c = CacheService.getScriptCache(); if (c.get('alert_sent')) return; c.put('alert_sent', '1', 900);
    var a = findUser_(ADMIN_USERNAME); if (!a || !normPhone_(a.wa)) return;
    waSend_(a, { to: [a.wa], text: text, system: true });
  } catch (e) {}
}
function auth_(token) {
  if (!token) return null;
  var cache = CacheService.getScriptCache(), hit = cache.get('s_' + token);
  var username = hit;
  if (!username) {
    var data = sheet_(SH_SESS).getDataRange().getValues();
    for (var i = 1; i < data.length; i++) {
      if (data[i][0] === token) {
        if (new Date(data[i][3]) < new Date()) return null;
        username = data[i][1] + '|' + new Date(data[i][2]).getTime(); break;
      }
    }
    if (!username) return null;
    cache.put('s_' + token, username, 600);
  }
  var parts = String(username).split('|'), created = Number(parts[1]) || 0;
  var u = findUser_(parts[0]);
  if (!u || !u.active) return null;
  if (u.role === 'admin' && created && Date.now() - created > ADMIN_SESSION_HOURS * 36e5) { deleteSession_(token); return null; }
  if (u.role !== 'admin' && created && Date.now() - created > SESSION_DAYS * 864e5) { deleteSession_(token); return null; }
  return u;
}
function deleteSession_(token) {
  CacheService.getScriptCache().remove('s_' + token);
  var sh = sheet_(SH_SESS), data = sh.getDataRange().getValues();
  for (var i = data.length - 1; i >= 1; i--) if (data[i][0] === token) sh.deleteRow(i + 1);
}
function cleanSessions_() {
  var sh = sheet_(SH_SESS), data = sh.getDataRange().getValues(), now = new Date(), admins = {};
  allUsers_().forEach(function (u) { if (u.role === 'admin') admins[u.username] = 1; });
  for (var i = data.length - 1; i >= 1; i--) {
    var old = admins[String(data[i][1]).toLowerCase()] && now - new Date(data[i][2]) > ADMIN_SESSION_HOURS * 36e5 || now - new Date(data[i][2]) > SESSION_DAYS * 864e5;
    if (new Date(data[i][3]) < now || old) { CacheService.getScriptCache().remove('s_' + data[i][0]); sh.deleteRow(i + 1); }
  }
}
function changePassword_(me, b) {
  if (!checkPw_(me, String(b.oldPassword || ''))) return { ok: false, error: 'Mật khẩu hiện tại không đúng' };
  var mp = minPw_(me.role), np = String(b.newPassword || '');
  if (np.length < mp) return { ok: false, error: 'Mật khẩu mới cần ít nhất ' + mp + ' ký tự' };
  if (me.role === 'admin' && !(/[a-z]/i.test(np) && /\d/.test(np))) return { ok: false, error: 'Mật khẩu admin cần có cả chữ và số' };
  var salt = Utilities.getUuid();
  var sh = sheet_(SH_USERS);
  sh.getRange(me._row, 2, 1, 2).setValues([[salt, hash2_(salt, np)]]);
  endSessions_(me.username, b.token);
  return { ok: true };
}

/* ---------------- Thói quen truy cập ---------------- */
function usage_(username) {
  var data = sheet_(SH_USAGE).getDataRange().getValues(), out = {};
  for (var i = 1; i < data.length; i++) if (data[i][0] === username)
    out[data[i][1]] = { n: Number(data[i][2]) || 0, last: data[i][3] ? new Date(data[i][3]).getTime() : 0 };
  return out;
}
function withUsage_(u) { var p = pub_(u); p.usage = usage_(u.username); return p; }
function trackOpen_(me, app) {
  app = String(app || '').replace(/[^a-z0-9_-]/gi, '').slice(0, 40);
  if (!app) return { ok: false, error: 'Thiếu mã ứng dụng' };
  logAcc_(me, 'open', app);
  var sh = sheet_(SH_USAGE), data = sh.getDataRange().getValues(), now = new Date();
  for (var i = 1; i < data.length; i++) {
    if (data[i][0] === me.username && data[i][1] === app) {
      sh.getRange(i + 1, 3, 1, 2).setValues([[(Number(data[i][2]) || 0) + 1, now]]);
      return { ok: true };
    }
  }
  sh.appendRow([me.username, app, 1, now]);
  return { ok: true };
}

/* ---------------- Tài khoản liên kết tool (đăng nhập 1 lần) ----------------
 * Lưu trong Script Properties (không nằm trên Sheet): { app: [ {id, label, user, pass, admin} ] }
 * Người dùng trang chủ mở tool → trang tool gọi toolCred → nhận tài khoản liên kết để tự đăng nhập.
 */
function toolAccounts_() { try { return JSON.parse(PropertiesService.getScriptProperties().getProperty('TOOL_ACCOUNTS') || '{}') || {}; } catch (e) { return {}; } }
function saveToolAccounts_(acc) {
  var clean = {};
  Object.keys(acc || {}).forEach(function (app) {
    var k = String(app).replace(/[^a-z0-9_-]/gi, '').slice(0, 40); if (!k) return;
    var list = (acc[app] || []).filter(function (x) { return x && x.user; }).slice(0, 10).map(function (x, i) {
      return { id: String(x.id || ('a' + i)).slice(0, 20), label: String(x.label || x.user).slice(0, 60), user: String(x.user).slice(0, 100), pass: String(x.pass || '').slice(0, 200), admin: !!x.admin };
    });
    if (list.length) clean[k] = list;
  });
  PropertiesService.getScriptProperties().setProperty('TOOL_ACCOUNTS', JSON.stringify(clean));
  return { ok: true };
}
var PORTAL_ROLE_APPS = ['kho', 'phieu', 'tram', 'treo'];   // tool tự nhận quyền admin theo vai trò trang chủ → không cần gửi mật khẩu
var NO_CRED_APPS = ['kho', 'treo', 'luong', 'pending'];   // tool kho kiểm tra thẳng vai trò + phiên AssetHome: không bao giờ gửi mật khẩu ra trình duyệt, kể cả cho người dùng thường
function toolCred_(me, app) {
  app = String(app || '');
  if (!canUse_(me, app)) return { ok: false, error: 'NO_ACCESS' };
  if (NO_CRED_APPS.indexOf(app) > -1 || (me.role === 'admin' && PORTAL_ROLE_APPS.indexOf(app) > -1)) return { ok: false, error: 'PORTAL_ROLE' };
  var list = toolAccounts_()[app] || [];
  if (!list.length) return { ok: false, error: 'NO_ACCOUNT' };
  var pick = links_(me)[app], acc = null;
  if (pick === 'none') return { ok: false, error: 'NO_ACCOUNT' };
  if (me.role === 'admin') {
    list.forEach(function (x) { if (!acc && x.id === pick) acc = x; });
    if (!acc) list.forEach(function (x) { if (!acc && x.admin) acc = x; });
    if (!acc) acc = list[0];
  } else {
    // Người dùng thường: chỉ nhận tài khoản admin đã liên kết RIÊNG cho họ, không bao giờ nhận tài khoản admin của tool
    list.forEach(function (x) { if (!acc && x.id === pick && !x.admin) acc = x; });
    if (!acc) return { ok: false, error: 'NO_ACCOUNT' };
  }
  return { ok: true, user: acc.user, pass: acc.pass, label: acc.label, name: me.name || me.username };
}

/* ---------------- Người dùng ---------------- */
function allUsers_() {
  var data = sheet_(SH_USERS).getDataRange().getValues(), out = [];
  for (var i = 1; i < data.length; i++) {
    if (!data[i][0]) continue;
    var o = { _row: i + 1 };
    USER_COLS.forEach(function (c, j) { o[c] = data[i][j]; });
    o.username = String(o.username).toLowerCase();
    o.canImport = o.canImport === true || String(o.canImport).toUpperCase() === 'TRUE';
    o.active = !(o.active === false || String(o.active).toUpperCase() === 'FALSE');
    out.push(o);
  }
  return out;
}
function findUser_(username) {
  var all = allUsers_();
  for (var i = 0; i < all.length; i++) if (all[i].username === username) return all[i];
  return null;
}
function links_(u) { try { return JSON.parse(u.links || '{}') || {}; } catch (e) { return {}; } }
function pub_(u) {
  return { links: links_(u), username: u.username, name: u.name, role: u.role, apps: u.apps === '*' ? '*' : String(u.apps || '').split(',').filter(String),
           canImport: !!u.canImport, active: !!u.active, lastLogin: u.lastLogin || '', wa: String(u.wa || '') };
}
function canUse_(u, app) {
  if (u.role === 'admin' || u.apps === '*') return true;
  return String(u.apps || '').split(',').indexOf(app) > -1;
}
function saveUser_(x, tok) {
  var name = String(x.username || '').toLowerCase().trim();
  if (!/^[a-z0-9._-]{3,30}$/.test(name)) return { ok: false, error: 'Tên đăng nhập 3–30 ký tự: chữ thường, số, . _ -' };
  var apps = x.apps === '*' ? '*' : (x.apps || []).join(',');
  var role = x.role === 'admin' ? 'admin' : 'user';
  if (role === 'admin' && x.password && !(/[a-z]/i.test(String(x.password)) && /\d/.test(String(x.password)))) return { ok: false, error: 'Mật khẩu admin cần có cả chữ và số' };
  var sh = sheet_(SH_USERS), u = findUser_(name);
  if (u && u.role === 'admin' && (role !== 'admin' || x.active === false)) {
    var left = allUsers_().filter(function (o) { return o.role === 'admin' && o.active && o.username !== name; }).length;
    if (!left) return { ok: false, error: 'Phải còn ít nhất một tài khoản admin đang hoạt động' };
  }
  if (!u) {
    if (String(x.password || '').length < minPw_(role)) return { ok: false, error: 'Mật khẩu cần ít nhất ' + minPw_(role) + ' ký tự' };
    var salt = Utilities.getUuid();
    sh.appendRow([name, salt, hash2_(salt, x.password), safe_(String(x.name || name).slice(0, 80)), role, safe_(apps), !!x.canImport, x.active !== false, new Date(), '', JSON.stringify(x.links || {}), x.wa ? "'" + normPhone_(x.wa) : '']);
  } else {
    sh.getRange(u._row, 4, 1, 5).setValues([[safe_(String(x.name || name).slice(0, 80)), role, safe_(apps), !!x.canImport, x.active !== false]]);
    sh.getRange(u._row, 11).setValue(JSON.stringify(x.links || {}));
    if (x.wa != null) { if (sh.getRange(1, 12).getValue() !== 'wa') sh.getRange(1, 12).setValue('wa').setFontWeight('bold'); sh.getRange(u._row, 12).setValue(normPhone_(x.wa) ? "'" + normPhone_(x.wa) : ''); }
    if (x.password) {
      if (String(x.password).length < minPw_(role)) return { ok: false, error: 'Mật khẩu cần ít nhất ' + minPw_(role) + ' ký tự' };
      var s2 = Utilities.getUuid();
      sh.getRange(u._row, 2, 1, 2).setValues([[s2, hash2_(s2, x.password)]]);
      endSessions_(name, tok);
    }
  }
  return { ok: true };
}
function deleteUser_(me, username) {
  if (username === me.username) return { ok: false, error: 'Không thể xóa chính mình' };
  var u = findUser_(username);
  if (!u) return { ok: false, error: 'Không tìm thấy tài khoản' };
  sheet_(SH_USERS).deleteRow(u._row);
  var sh = sheet_(SH_SESS), data = sh.getDataRange().getValues();
  for (var i = data.length - 1; i >= 1; i--) if (data[i][1] === username) sh.deleteRow(i + 1);
  return { ok: true };
}

/* ---------------- Import dữ liệu ---------------- */
function dataSheetName_(type) { return 'DATA_' + String(type).replace(/[^A-Za-z0-9_]/g, '_').slice(0, 40); }
function importChunk_(me, b) {
  if (!b.type || !b.header || !b.rows) return { ok: false, error: 'Thiếu dữ liệu gửi lên' };
  if (!DATA_TOOLS[b.type]) return { ok: false, error: 'Loại file không hợp lệ' };
  var name = dataSheetName_(b.type);
  var ss = ss_(), sh = ss.getSheetByName(name);
  var width = b.header.length;
  // Ghi vào sheet tạm theo lô, chỉ thay sheet chính khi tải xong (importDone) để không mất dữ liệu cũ nếu lỗi giữa chừng
  var tmpName = name + '__tmp';
  var tmp = ss.getSheetByName(tmpName);
  if (b.mode === 'replace') {
    if (tmp) ss.deleteSheet(tmp);
    tmp = ss.insertSheet(tmpName);
    tmp.getRange(1, 1, 1, width).setNumberFormat('@').setValues([safeRow_(b.header.map(function (h) { return String(h == null ? '' : h); }))]).setFontWeight('bold');
    tmp.setFrozenRows(1);
    PropertiesService.getScriptProperties().setProperty('batch_' + b.type, b.batch);
  } else {
    if (!tmp || PropertiesService.getScriptProperties().getProperty('batch_' + b.type) !== b.batch)
      return { ok: false, error: 'Mất phiên tải lên, hãy bấm Lưu lại' };
  }
  var rows = b.rows.map(function (r) { var o = []; for (var j = 0; j < width; j++) o.push(r[j] == null ? '' : String(r[j])); return o; });
  if (rows.length) {
    var start = tmp.getLastRow() + 1;
    tmp.getRange(start, 1, rows.length, width).setNumberFormat('@').setValues(rows);
  }
  return { ok: true, saved: rows.length };
}
function importDone_(me, b) {
  var ss = ss_(), name = dataSheetName_(b.type), tmpName = name + '__tmp';
  var tmp = ss.getSheetByName(tmpName);
  if (!tmp) return { ok: false, error: 'Không thấy dữ liệu tạm' };
  var got = tmp.getLastRow() - 1;
  if (got !== Number(b.rows)) return { ok: false, error: 'Số dòng không khớp (' + got + '/' + b.rows + '), hãy tải lại' };
  var old = ss.getSheetByName(name);
  if (old) ss.deleteSheet(old);
  tmp.setName(name);
  tmp.getRange(1, width_(tmp) + 2).setValue('Cập nhật: ' + Utilities.formatDate(new Date(), 'America/Port-au-Prince', 'dd/MM/yyyy HH:mm') + ' · ' + me.username + ' · ' + b.file);
  sheet_(SH_LOG).insertRowAfter(1);
  sheet_(SH_LOG).getRange(2, 1, 1, 9).setValues([safeRow_([new Date(), me.username, b.type, b.typeName || '', b.file, Number(b.rows) || 0, b.status || 'OK', b.note || '', b.batch || ''])]);
  logAcc_(me, 'import', '', (b.type || '') + ' · ' + (b.file || '') + ' · ' + (Number(b.rows) || 0));
  return { ok: true };
}
function width_(sh) { // số cột dữ liệu: tới ô trống đầu tiên của tiêu đề (ghi chú "Cập nhật" nằm sau một cột trống)
  var h = sh.getRange(1, 1, 1, sh.getMaxColumns()).getValues()[0], n = h.length;
  for (var i = h.length - 1; i >= 0; i--) if (/^Cập nhật: /.test(String(h[i]))) { n = i - 1; break; }
  while (n > 1 && h[n - 1] === '') n--;
  return Math.max(1, n);
}
function importLog_() {
  var sh = sheet_(SH_LOG), n = Math.min(sh.getLastRow() - 1, 100);
  if (n < 1) return [];
  return sh.getRange(2, 1, n, 9).getValues().map(function (r) {
    return { time: r[0], user: r[1], type: r[2], typeName: r[3], file: r[4], rows: r[5], status: r[6], note: r[7] };
  });
}
/** Các tool khác gọi action "getData" (kèm token) để lấy dữ liệu mới nhất của một loại file. */
function getData_(me, b) {
  var tools = DATA_TOOLS[String(b.type || '')] || [];
  if (me.role !== 'admin' && !tools.some(function (a) { return canUse_(me, a); })) return { ok: false, error: 'Không có quyền xem dữ liệu này' };
  var sh = ss_().getSheetByName(dataSheetName_(b.type));
  if (!sh) return { ok: false, error: 'Chưa có dữ liệu loại ' + b.type };
  var w = width_(sh), n = sh.getLastRow();
  var values = n > 0 ? sh.getRange(1, 1, n, w).getValues() : [];
  return { ok: true, header: values[0] || [], rows: values.slice(1) };
}

/* ---------------- Tiện ích ---------------- */
function ensureSheet_(name, header) {
  var ss = ss_(), sh = ss.getSheetByName(name);
  if (!sh) { sh = ss.insertSheet(name); sh.getRange(1, 1, 1, header.length).setValues([header]).setFontWeight('bold'); sh.setFrozenRows(1); }
  return sh;
}
function sheet_(name) { return ss_().getSheetByName(name) || (setup(), ss_().getSheetByName(name)); }
function hash_(salt, pw) {
  var bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, salt + '|' + pw, Utilities.Charset.UTF_8);
  return Utilities.base64Encode(bytes);
}
function ss_() { return SpreadsheetApp.openById(SHEET_ID); }
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
/** Chống chèn công thức vào Google Sheet: chuỗi bắt đầu bằng = + - @ bị Sheet hiểu là công thức (có thể gửi dữ liệu ra ngoài).
 *  Thêm dấu ' phía trước để ô luôn là chữ. Mọi chuỗi do người dùng/khách gõ vào đều phải qua hàm này trước khi ghi vào Sheet. */
function safe_(v) { return (typeof v === 'string' && /^[=+\-@\t\r]/.test(v)) ? "'" + v : v; }
function safeRow_(a) { return a.map(safe_); }
/** Xác nhận lại mật khẩu của chính admin trước các thao tác nhạy cảm (tạo/sửa/xóa tài khoản, tài khoản liên kết tool). Sai 5 lần/15 phút thì tạm khóa. */
function reauth_(me, pw) {
  var c = CacheService.getScriptCache(), k = 'ra_' + me.username, n = Number(c.get(k) || 0);
  if (n >= 5) return { ok: false, error: 'Nhập sai mật khẩu xác nhận quá 5 lần, thử lại sau 15 phút' };
  if (!pw || !checkPw_(me, String(pw))) { c.put(k, String(n + 1), 900); logAcc_(me, 'reauth_fail'); Utilities.sleep(600); return { ok: false, error: 'Mật khẩu xác nhận không đúng' }; }
  c.remove(k); return { ok: true };
}


/* ---------------- Nhật ký truy cập (mọi người dùng) ---------------- */
var DEV = '';
function logAcc_(u, action, app, detail) {
  try {
    var sh = ss_().getSheetByName(SH_ACC) || ensureSheet_(SH_ACC, ACC_COLS);
    sh.appendRow(safeRow_([new Date(), u && u.username || '', u && u.name || '', action, String(app || '').slice(0, 40), String(detail || '').slice(0, 200), DEV]));
    var n = sh.getLastRow();
    if (n > ACC_MAX_ROWS) sh.deleteRows(2, 5000);
  } catch (e) {}
}
/** Admin xem nhật ký: lọc theo user, thao tác, ngày (yyyy-mm-dd), từ khóa. Trả tối đa 1000 dòng mới nhất. */
function accessLog_(b) {
  var sh = ss_().getSheetByName(SH_ACC);
  if (!sh || sh.getLastRow() < 2) return { ok: true, rows: [], total: 0 };
  var data = sh.getRange(2, 1, sh.getLastRow() - 1, ACC_COLS.length).getValues();
  var user = String(b.user || ''), act = String(b.act || ''), app = String(b.app || ''), q = String(b.q || '').toLowerCase();
  var from = b.from ? new Date(b.from + 'T00:00:00') : null, to = b.to ? new Date(b.to + 'T23:59:59') : null;
  var out = [], total = 0, today = new Date(), todayKey = today.toDateString(), stat = { logins: 0, users: {}, fails: 0, opens: 0, apps: {} };
  for (var i = data.length - 1; i >= 0; i--) {
    var r = data[i], t = r[0] instanceof Date ? r[0] : new Date(r[0]);
    if (t.toDateString() === todayKey) { if (r[3] === 'login') { stat.logins++; stat.users[r[1]] = 1; } if (r[3] === 'login_fail') stat.fails++; if (r[3] === 'open' || r[3] === 'visit') { stat.opens++; if (r[4]) stat.apps[r[4]] = (stat.apps[r[4]] || 0) + 1; } }
    if (user && r[1] !== user) continue;
    if (act === 'apps') { if (r[3] !== 'open' && r[3] !== 'visit') continue; } else if (act && r[3] !== act) continue;
    if (app && r[4] !== app) continue;
    if (from && t < from) continue;
    if (to && t > to) continue;
    if (q && (r.join(' ').toLowerCase().indexOf(q) < 0)) continue;
    total++;
    if (out.length < 1000) out.push({ time: t.getTime(), user: r[1], name: r[2], act: r[3], app: r[4], detail: r[5], dev: r[6] });
  }
  return { ok: true, rows: out, total: total, today: { logins: stat.logins, users: Object.keys(stat.users).length, fails: stat.fails, opens: stat.opens, apps: stat.apps } };
}
/** Lần import gần nhất của từng loại file (để admin thấy dữ liệu tool nào đã cũ). */
function freshness_() {
  var sh = sheet_(SH_LOG), n = sh.getLastRow() - 1, out = {};
  if (n < 1) return out;
  sh.getRange(2, 1, n, 7).getValues().forEach(function (r) {
    var t = r[0] instanceof Date ? r[0].getTime() : new Date(r[0]).getTime();
    if (!r[2] || isNaN(t)) return;
    if (!out[r[2]] || out[r[2]].time < t) out[r[2]] = { time: t, user: r[1], file: r[4] };
  });
  return out;
}


/* ---------------- WhatsApp: danh bạ chung + gửi tin ----------------
   Cách 1 (link): trình duyệt mở WhatsApp với nội dung soạn sẵn, người dùng bấm Gửi.
   Cách 2 (api):  máy chủ gửi thẳng qua WhatsApp Business Cloud API của Meta.
   Token Meta CHỈ lưu ở Script Properties (WA_TOKEN), không bao giờ trả về trình duyệt. */
function normPhone_(p) { return String(p || '').replace(/[^\d]/g, '').replace(/^00/, ''); }
function contacts_() {
  var sh = ss_().getSheetByName(SH_CONTACTS); if (!sh || sh.getLastRow() < 2) return [];
  return sh.getRange(2, 1, sh.getLastRow() - 1, CONTACT_COLS.length).getValues()
    .filter(function (r) { return r[0] || r[1]; })
    .map(function (r) { return { name: String(r[0]), phone: normPhone_(r[1]), unit: String(r[2] || ''), note: String(r[3] || '') }; });
}
function saveContacts_(list) {
  if (!Array.isArray(list)) return { ok: false, error: 'Dữ liệu danh bạ không hợp lệ' };
  var rows = [];
  for (var i = 0; i < list.length; i++) {
    var c = list[i] || {}, ph = normPhone_(c.phone), nm = String(c.name || '').trim().slice(0, 60);
    if (!nm && !ph) continue;
    if (!nm || ph.length < 8) return { ok: false, error: 'Dòng ' + (i + 1) + ': cần tên và số có mã nước (vd 509…)' };
    rows.push(safeRow_([nm, "'" + ph, String(c.unit || '').slice(0, 60), String(c.note || '').slice(0, 120)]));
  }
  var lock = LockService.getScriptLock(); lock.waitLock(15000);
  try {
    var sh = ensureSheet_(SH_CONTACTS, CONTACT_COLS);
    if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, CONTACT_COLS.length).clearContent();
    if (rows.length) sh.getRange(2, 1, rows.length, CONTACT_COLS.length).setValues(rows);
  } finally { lock.releaseLock(); }
  return { ok: true, count: rows.length };
}
function saveMyWa_(me, wa) {
  var ph = normPhone_(wa);
  if (ph && ph.length < 8) return { ok: false, error: 'Số WhatsApp cần có mã nước, vd 509xxxxxxxx' };
  var us = sheet_(SH_USERS); if (us.getRange(1, 12).getValue() !== 'wa') us.getRange(1, 12).setValue('wa').setFontWeight('bold');
  us.getRange(me._row, USER_COLS.indexOf('wa') + 1).setValue(ph ? "'" + ph : '');
  return { ok: true, wa: ph };
}
function waCfg_(admin) {
  var pr = PropertiesService.getScriptProperties(), c = {};
  try { c = JSON.parse(pr.getProperty('WA_CFG') || '{}') || {}; } catch (e) {}
  var hasTok = !!pr.getProperty('WA_TOKEN');
  var out = { mode: c.mode === 'api' ? 'api' : 'link', apiReady: c.mode === 'api' && hasTok && !!c.phoneId };
  if (admin) { out.phoneId = c.phoneId || ''; out.template = c.template || ''; out.tplLang = c.tplLang || 'en'; out.hasToken = hasTok; }
  return out;
}
function saveWaCfg_(x) {
  var pr = PropertiesService.getScriptProperties();
  var c = { mode: x.mode === 'api' ? 'api' : 'link', phoneId: String(x.phoneId || '').replace(/\D/g, ''), template: String(x.template || '').trim(), tplLang: String(x.tplLang || 'en').trim() };
  pr.setProperty('WA_CFG', JSON.stringify(c));
  if (x.clearToken) pr.deleteProperty('WA_TOKEN');
  else if (x.token) pr.setProperty('WA_TOKEN', String(x.token).trim());
  return { ok: true, cfg: waCfg_(true) };
}
/** Gửi qua Cloud API. Nếu có template thì gửi template (nội dung tin là tham số {{1}}) — bắt buộc khi người nhận chưa nhắn cho số doanh nghiệp trong 24 giờ. */
function waSend_(me, b) {
  var c = waCfg_(true), tok = PropertiesService.getScriptProperties().getProperty('WA_TOKEN');
  if (c.mode !== 'api' || !tok || !c.phoneId) return { ok: false, error: 'API_OFF' };
  var to = (b.to || []).map(normPhone_).filter(function (p) { return p.length >= 8; }).slice(0, 30);
  var text = String(b.text || '').slice(0, 3500);
  if (!to.length || !text) return { ok: false, error: 'Thiếu người nhận hoặc nội dung' };
  if (!b.system) {
    // Chỉ gửi tự động tới số có trong danh bạ chung hoặc số WhatsApp đã lưu của người dùng trang chủ
    var okNum = {}; contacts_().forEach(function (x) { okNum[x.phone] = 1; }); allUsers_().forEach(function (x) { var w = normPhone_(x.wa); if (w) okNum[w] = 1; });
    var bad = to.filter(function (p) { return !okNum[p]; });
    if (bad.length) return { ok: false, error: 'Số ngoài danh bạ không gửi tự động được: +' + bad.join(', +') + ' — hãy dùng "Mở WhatsApp" hoặc nhờ admin thêm vào danh bạ' };
    var dk = 'wa_' + me.username + '_' + Utilities.formatDate(new Date(), 'America/Port-au-Prince', 'yyyyMMdd'), pr = PropertiesService.getScriptProperties(), used = Number(pr.getProperty(dk) || 0);
    if (used + to.length > WA_DAILY_LIMIT) return { ok: false, error: 'Đã gửi ' + used + '/' + WA_DAILY_LIMIT + ' tin tự động hôm nay, mai gửi tiếp hoặc dùng "Mở WhatsApp"' };
    pr.setProperty(dk, String(used + to.length));
  }
  var results = to.map(function (p) {
    var body = c.template
      ? { messaging_product: 'whatsapp', to: p, type: 'template', template: { name: c.template, language: { code: c.tplLang || 'en' }, components: [{ type: 'body', parameters: [{ type: 'text', text: text.replace(/\n+/g, ' · ').slice(0, 1000) }] }] } }
      : { messaging_product: 'whatsapp', to: p, type: 'text', text: { preview_url: false, body: text } };
    try {
      var r = UrlFetchApp.fetch('https://graph.facebook.com/v21.0/' + c.phoneId + '/messages', { method: 'post', contentType: 'application/json', headers: { Authorization: 'Bearer ' + tok }, payload: JSON.stringify(body), muteHttpExceptions: true });
      var j = {}; try { j = JSON.parse(r.getContentText()); } catch (e) {}
      return r.getResponseCode() < 300 ? { to: p, ok: true } : { to: p, ok: false, error: (j.error && (j.error.error_user_msg || j.error.message)) || ('HTTP ' + r.getResponseCode()) };
    } catch (e) { return { to: p, ok: false, error: String(e.message || e) }; }
  });
  var bad = results.filter(function (x) { return !x.ok; });
  return { ok: !bad.length, results: results, error: bad.length ? bad[0].error : '' };
}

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
