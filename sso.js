/* =====================================================================
   NATCOM · ĐĂNG NHẬP MỘT LẦN (SSO) cho các tool trên luuducthang2027-bit.github.io
   ---------------------------------------------------------------------
   Cách dùng trong mỗi tool (đặt cuối <body>, sau script của tool):
     <script src="/assethome/sso.js" data-app="luong"></script>
   - Nếu người dùng đã đăng nhập trang chủ (Cổng ứng dụng QLTS) và được cấp quyền tool,
     script lấy "tài khoản liên kết" của tool từ backend trang chủ rồi tự đăng nhập.
   - Tài khoản cũ của tool vẫn dùng bình thường; nếu không có phiên trang chủ thì không làm gì.
   - Chỉ tự đăng nhập 1 lần mỗi tab; bấm mở tool từ trang chủ sẽ cho phép lại.
   ===================================================================== */
(function () {
  var PORTAL_API = 'https://script.google.com/macros/s/AKfycbxckPvykXfmBZFyPcYOt0SL-CQGAUcwf8W2_VAT4l9aMD1oNZRhsk3xTeewobhVLGpu/exec';
  var PORTAL_URL = '/assethome/';
  var me = document.currentScript;
  var APP = me && me.getAttribute('data-app');
  if (!APP) return;

  function $(s) { return document.querySelector(s); }
  function visible(el) { return !!(el && (el.offsetWidth || el.offsetHeight || el.getClientRects().length)); }
  function sget(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } }
  function sset(k, v) { try { v == null ? sessionStorage.removeItem(k) : sessionStorage.setItem(k, v); } catch (e) {} }
  function portalSession() {
    var raw = null;
    try { raw = localStorage.getItem('qlts_session') || sessionStorage.getItem('qlts_session'); } catch (e) {}
    try { var s = JSON.parse(raw); return s && s.token ? s : null; } catch (e) { return null; }
  }
  function setVal(el, v) {
    var proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    var set = Object.getOwnPropertyDescriptor(proto, 'value').set; set.call(el, v);
    el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true }));
  }
  function submitForm(f) { if (!f) return; if (f.requestSubmit) f.requestSubmit(); else f.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })); }
  function waitFor(test, ms) {
    return new Promise(function (res) {
      var t0 = Date.now();
      (function loop() { var r = test(); if (r) return res(r); if (Date.now() - t0 > ms) return res(null); setTimeout(loop, 150); })();
    });
  }
  async function sha256hex(s) {
    var d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
    return Array.from(new Uint8Array(d)).map(function (x) { return x.toString(16).padStart(2, '0'); }).join('');
  }

  /* ---------- Cách tự đăng nhập của từng tool ---------- */
  var SEED = 'seed', FORM = 'form', HOOK = 'hook';   // HOOK: tool tự đăng nhập qua máy chủ của nó bằng phiên trang chủ (window.qltsSSO) — không mật khẩu
  var TOOLS = {
    // Tài sản trạm (tram): nhận thẳng phiên và vai trò AssetHome, không có tài khoản riêng
    // Tồn kho chi nhánh: đã bỏ mật khẩu admin riêng; tool tự nhận vai trò admin từ phiên AssetHome (máy chủ kiểm tra), không cần cấp tài khoản liên kết
    // BCCS: khoá admin = sha256(user:pass)
    treo:    { type: SEED, has: function () { return !!sget('gdt_adm'); }, seed: async function (c) { sset('gdt_adm', await sha256hex(c.user + ':' + c.pass)); } },
    // Lương Dumez
    luong:   { type: HOOK, ready: function () { return visible($('#lgUser')) && typeof window.qltsSSO === 'function'; } },
    // Chi tiêu chung
    chitieu: { type: FORM, ready: function () { return visible($('#lgUser')) && $('#lgPass') && typeof window.doLogin === 'function'; },
               go: function (c) { setVal($('#lgUser'), c.user); setVal($('#lgPass'), c.pass); window.doLogin(); } },
    // Sổ thu chi: tự đăng nhập qua máy chủ của tool (ssoLogin), mật khẩu không đi qua trình duyệt → không điền form ở đây
    // Phiếu xuất nhập
    // (mở cho khách xem không cần đăng nhập → SSO mở form đăng nhập rồi điền)
    phieu:   { type: FORM, already: function () { return !!sget('pxn_token'); },
               ready: function () { return typeof window.renderLogin === 'function' && document.getElementById('root') && document.readyState === 'complete'; },
               go: function (c) { if (!$('#lu')) window.renderLogin(); setTimeout(function () { setVal($('#lu'), c.user); setVal($('#lp'), c.pass); submitForm($('#lf')); }, 50); } },
    // Pending giao hàng
    ycxuat:  { type: FORM, ready: function () { var f = $('#lform'); return f && visible(f) && $('#lu') && $('#lp') && f; },
               go: function (c) { setVal($('#lu'), c.user); setVal($('#lp'), c.pass); submitForm($('#lform')); } },
    pending: { type: FORM, ready: function () { var f = $('#lf'); return f && visible(f) && f.querySelector('[name=u]') && f; },
               go: function (c) { var f = $('#lf'); setVal(f.querySelector('[name=u]'), c.user); setVal(f.querySelector('[name=p]'), c.pass); submitForm(f); } },
    // Báo cáo biên bản bàn giao (tài khoản tạo trong app)
    bienban: { type: FORM, ready: function () { var f = $('#login'); return f && visible(f) && $('#ma') && !$('#lgb').disabled && f; },
               go: function (c) { setVal($('#lu'), c.user); setVal($('#ma'), c.pass); submitForm($('#login')); } },
    // Thư viện ảnh thiết bị (mật khẩu admin)
    anh:     { type: FORM, ready: function () { return $('#admPass') && typeof window.adminLogin === 'function' && document.readyState === 'complete'; },
               already: function () { return !!sget('adm'); },
               go: function (c) { setVal($('#admPass'), c.pass); window.adminLogin(); } }
  };
  var cfg = TOOLS[APP];

  /* ---------- Nút quay về trang chủ ---------- */
  function badge(text, ok) {
    var b = document.getElementById('natsso-badge');
    if (!b) {
      b = document.createElement('a'); b.id = 'natsso-badge'; b.href = PORTAL_URL;
      b.style.cssText = 'position:fixed;left:12px;bottom:12px;z-index:99999;display:flex;align-items:center;gap:8px;padding:8px 12px;border-radius:999px;background:#1C1917;color:#fff;font:600 12px/1.2 system-ui,Segoe UI,sans-serif;text-decoration:none;box-shadow:0 4px 14px rgba(0,0,0,.25);opacity:.92';
      document.body.appendChild(b);
    }
    b.innerHTML = '<span style="width:18px;height:18px;border-radius:5px;background:#F26F21;color:#1C1917;display:inline-flex;align-items:center;justify-content:center;font-weight:800;font-size:9px">QL</span><span></span>';
    b.lastChild.textContent = text; b.title = 'NATCOM portal';
    if (ok === false) b.style.background = '#7F1D1D';
  }

  async function run() {
    var ps = portalSession();
    if (!ps) return;                                   // chưa đăng nhập trang chủ → giữ đăng nhập cũ
    badge('← NATCOM');
    if (!cfg) return;
    var flag = 'natsso_' + APP;
    if (sget(flag)) return;                            // đã thử trong tab này (tránh vòng lặp khi người dùng tự đăng xuất)
    if (cfg.type === SEED && cfg.has()) return;
    if (cfg.type === HOOK) {
      if (cfg.already && cfg.already()) return;
      if (!(await waitFor(cfg.ready, 9000))) return;
      sset(flag, '1');
      try { await window.qltsSSO(ps.token); badge('NATCOM · ' + ((ps.user && (ps.user.name || ps.user.username)) || '')); }
      catch (e) { badge('NATCOM: ' + (e && e.message === 'SSO' ? 'no access' : 'sign-in failed'), false); }
      return;
    }
    if (cfg.type === FORM) {
      if (cfg.already && cfg.already()) return;
      var ok = await waitFor(cfg.ready, 9000);
      if (!ok) return;                                 // tool đã đăng nhập sẵn (không có form) → thôi
    }
    sset(flag, '1');
    var r;
    try {
      r = await fetch(PORTAL_API, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ action: 'toolCred', token: ps.token, app: APP }) }).then(function (x) { return x.json(); });
    } catch (e) { return; }
    if (!r || !r.ok) {
      if (r && r.error === 'NO_ACCESS') badge('NATCOM: no access', false);
      return;
    }
    badge('NATCOM · ' + (r.name || ''));
    if (cfg.type === SEED) { await cfg.seed(r); location.reload(); return; }
    try { cfg.go(r); } catch (e) {}
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run); else run();
})();

/* WhatsApp dùng chung: nút nhắn tin ở mọi tool dùng danh bạ chung của trang chủ */
(function () {
  if (window.NatcomWA || document.querySelector('script[src*="/assethome/wa.js"]')) return;
  var s = document.createElement('script'); s.src = '/assethome/wa.js'; s.defer = true;
  (document.head || document.documentElement).appendChild(s);
})();

/* Nhật ký: ghi lại mỗi lần vào ứng dụng (kể cả mở thẳng link/bookmark, không qua trang chủ) */
(function () {
  try {
    var sc = document.querySelector('script[src*="/assethome/sso.js"][data-app]'); if (!sc) return;
    var app = sc.getAttribute('data-app');
    var s = JSON.parse(localStorage.getItem('qlts_session') || sessionStorage.getItem('qlts_session') || 'null'); if (!s || !s.token) return;
    if (/\/assethome\//.test(document.referrer || '')) return;          // mở từ trang chủ: trang chủ đã ghi rồi
    var k = 'natlog_' + app, last = +sessionStorage.getItem(k) || 0;
    if (Date.now() - last < 30 * 60e3) return;                          // tải lại trong 30 phút: không ghi trùng
    sessionStorage.setItem(k, String(Date.now()));
    fetch('https://script.google.com/macros/s/AKfycbxckPvykXfmBZFyPcYOt0SL-CQGAUcwf8W2_VAT4l9aMD1oNZRhsk3xTeewobhVLGpu/exec', { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, keepalive: true,
      body: JSON.stringify({ action: 'visit', token: s.token, app: app, page: location.pathname, dev: (/Mobi|Android|iPhone|iPad/i.test(navigator.userAgent) ? 'Mobile' : 'PC') + ' · direct' }) }).catch(function () {});
  } catch (e) {}
})();
