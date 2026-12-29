/* ===== Cửa vào trang In biên bản (25/12/2026) =====
   Vào từ trang chủ AssetHome: gửi kèm phiên đăng nhập, máy chủ kiểm tra rồi mới trả trang và danh mục.
   Link cũ (/exec) vẫn dùng được cho tới khi admin bấm "Khóa link cũ" ở trang chủ, mục Sao lưu dữ liệu. */
const khoaLink_ = () => P_().getProperty('KHOA_LINK') === '1';
const cam_ = () => { if (khoaLink_()) throw new Error('Trang này giờ mở từ AssetHome. Open it from AssetHome. Louvri li sou AssetHome.'); };
function doGet() {
  const o = khoaLink_()
    ? HtmlService.createHtmlOutput('<div style="font:16px/1.6 Arial,sans-serif;max-width:420px;margin:12vh auto;padding:0 20px;color:#1C1917"><h2 style="margin:0 0 8px">Hand Over Certificate</h2><p>Open this page from AssetHome after signing in.<br>Louvri paj sa a sou AssetHome apre w konekte.<br>Mở trang này từ trang chủ AssetHome sau khi đăng nhập.</p><p><a target="_top" style="color:#C2410C;font-weight:bold" href="https://luuducthang2027-bit.github.io/assethome/app.html#inbb">AssetHome →</a></p></div>')
    : HtmlService.createHtmlOutputFromFile('Index').setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
  return o.setTitle('Hand Over Certificate - Natcom').addMetaTag('viewport', 'width=device-width, initial-scale=1');
}
function getLists() { cam_(); return getLists_(); }
function serverPost(d) { cam_(); return serverPost_(d); }
function cuaIn_(d) {
  const u = qlts_(d.tk, 'inbb');
  if (!u) return { ok: false, loi: 'LOGIN' };
  const a = d.args || [], F = {
    trang: () => HtmlService.createHtmlOutputFromFile('Index').getContent(),
    getLists: getLists_,
    serverPost: () => serverPost_(a[0]),
    xemKhoa: () => khoaLink_(),
    khoa: () => { if (u.role !== 'admin') throw new Error('Chỉ admin được khóa link'); P_().setProperty('KHOA_LINK', a[0] ? '1' : '0'); return khoaLink_(); }
  };
  if (!Object.prototype.hasOwnProperty.call(F, d.fn)) return { ok: false, loi: 'Lệnh không hợp lệ' };
  try { return { ok: true, kq: F[d.fn]() }; } catch (e) { return { ok: false, loi: String(e.message || e) }; }
}

/* ===== Kiểm tra phiên đăng nhập trang chủ AssetHome (24/12/2026) =====
   Tool chỉ trả dữ liệu cho người đã đăng nhập trang chủ và được cấp quyền tool này.
   Đọc thẳng Google Sheet "Home Web" (cùng tài khoản chủ), không cần khóa bí mật trong mã. */
var QLTS_HOME = '1pU9gkyYcVsawNL8U0Ck2kvjwCp6wwWr9C7cMMxWSodM';
function qlts_(token, app) {
  token = String(token || '');
  if (token.length < 40 || token.length > 120) return null;
  var c = CacheService.getScriptCache(), k = 'ql_' + token, raw = c.get(k), u = null;
  if (raw) u = JSON.parse(raw);
  else {
    var ss = SpreadsheetApp.openById(QLTS_HOME), s = ss.getSheetByName('Sessions').getDataRange().getValues(), name = '';
    for (var i = 1; i < s.length; i++) if (s[i][0] === token && new Date(s[i][3]) > new Date()) { name = String(s[i][1]).toLowerCase(); break; }
    if (!name) return null;
    ss.getSheetByName('Users').getDataRange().getValues().slice(1).forEach(function (r) {
      if (String(r[0]).toLowerCase() === name && !(r[7] === false || String(r[7]).toUpperCase() === 'FALSE')) u = { user: name, name: String(r[3] || name), role: String(r[4]), apps: String(r[5] || ''), canImport: r[6] === true || String(r[6]).toUpperCase() === 'TRUE' };
    });
    if (!u) return null;
    c.put(k, JSON.stringify(u), 300);
  }
  if (app === 'inbb') return u;   // In biên bản: mọi tài khoản AssetHome đang hoạt động đều dùng được (29/12/2026)
  return u.role === 'admin' || u.apps === '*' || u.apps.split(',').indexOf(app) >= 0 ? u : null;
}

//@@SP@@
function serverPost_(d) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
  if (d.action == 'lists') {
    const ds = [['BenGiao', d.people], ['VanChuyen', d.carriers], ['HangHoa', d.goods], ['BenNhan', d.receivers], ['MaKho', d.stores]];
    // không cho ghi danh mục rỗng hoặc mất quá nửa số dòng (bấm nhầm, trang chưa tải xong danh mục)
    ds.forEach(([n, a]) => {
      const co = rows_(n).length;
      if (co > 5 && (!a || a.length < co / 2)) throw new Error('Danh mục ' + n + ' chỉ còn ' + (a ? a.length : 0) + '/' + co + ' dòng nên không lưu. Tải lại trang rồi làm lại.');
    });
    // ghi bản mới trước, xong mới xóa phần thừa: lỗi giữa chừng cũng không mất danh mục
    ds.forEach(([n, a]) => {
      const s = SS.getSheetByName(n) || SS.insertSheet(n), cu = s.getLastRow(), v = (a || []).map(r => [0, 1, 2, 3, 4].map(i => r[i] || ''));
      s.getRange(1, 1, 1, 5).setValues([H[n]]);
      if (v.length) { const g = s.getRange(2, 1, v.length, 5); g.setNumberFormat('@'); g.setValues(v); SpreadsheetApp.flush(); }
      if (cu > v.length + 1) s.getRange(v.length + 2, 1, cu - v.length - 1, 5).clearContent();
    });
  } else {
      let no = d.no, bo = [];
      const s = SS.getSheetByName('BienBan') || SS.insertSheet('BienBan');
      const hdr = ['No'].concat(d.header);   // luôn ghi lại dòng tiêu đề để không lệch cột
      if (s.getLastRow() > 0 && s.getRange(1, 1).getValue() != 'No') s.insertColumnBefore(1);
      s.getRange(1, 1, 1, hdr.length).setValues([hdr]);
      if (!no) {   // cùng một phiếu gửi lại trong 2 giờ: trả lại số cũ, không ghi thêm
        const cu = trungGanDay_(s, d.rows);
        if (cu) return {ok: 1, no: cu, dup: 1, next: pad_((+P_().getProperty('HO_NO') || 0) + 1)};
        const n = (+P_().getProperty('HO_NO') || 0) + 1;
        P_().setProperty('HO_NO', String(n));
        no = pad_(n);
      } else if (s.getLastRow() > 1) {
        bo = s.getRange(2, 1, s.getLastRow() - 1, 1).getDisplayValues().map((r, i) => r[0] == no ? i + 2 : 0).filter(Boolean);
      }
      const v = d.rows.map(r => [no].concat(r));
      const g = s.getRange(s.getLastRow() + 1, 1, v.length, v[0].length);
      g.setNumberFormat('@'); g.setValues(v);
      SpreadsheetApp.flush();
      bo.reverse().forEach(r => s.deleteRow(r));   // sửa biên bản cũ: ghi bản mới xong mới xóa bản cũ
      return {ok: 1, no: no, next: pad_((+P_().getProperty('HO_NO') || 0) + 1)};
  }
  return {ok: 1};
  } finally { lock.releaseLock(); }
}
