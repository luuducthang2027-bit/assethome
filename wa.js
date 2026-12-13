/* =====================================================================
   NATCOM · WhatsApp dùng chung cho mọi tool (Phòng QLTS)
   - Đã đăng nhập trang chủ: bấm nút WhatsApp / "Nhắn tin" ở bất kỳ tool nào
     → mở khung gửi NATCOM: chọn người trong DANH BẠ CHUNG, sửa nội dung, gửi.
   - Cách 1 (link): mở WhatsApp với tin soạn sẵn, người dùng chạm Gửi.
   - Cách 2 (api):  admin bật WhatsApp Business Cloud API → bấm là gửi luôn.
   - Chưa đăng nhập trang chủ: tool chạy như cũ.
   Tool tự gọi được: NatcomWA.open({ to:'509...', text:'...', app:'kho' })
   ===================================================================== */
(function () {
  if (window.NatcomWA) return;
  var PORTAL_API = 'https://script.google.com/macros/s/AKfycbxckPvykXfmBZFyPcYOt0SL-CQGAUcwf8W2_VAT4l9aMD1oNZRhsk3xTeewobhVLGpu/exec';
  var _open = window.open.bind(window);
  var boot = null, bootAt = 0;

  function sess() {
    try { var s = JSON.parse(localStorage.getItem('qlts_session') || sessionStorage.getItem('qlts_session') || 'null'); return s && s.token ? s : null; } catch (e) { return null; }
  }
  function lang() { var l = null; try { l = localStorage.getItem('qlts_lang'); } catch (e) {} return l === 'vi' || l === 'ht' ? l : 'en'; }
  var L = {
    title: ['Send WhatsApp', 'Gửi WhatsApp', 'Voye WhatsApp'],
    to: ['Recipients', 'Người nhận', 'Moun k ap resevwa'],
    search: ['Search name, number, branch…', 'Tìm tên, số, chi nhánh…', 'Chèche non, nimewo, branch…'],
    other: ['Other number (with country code)', 'Số khác (có mã nước)', 'Lòt nimewo (ak kòd peyi)'],
    me: ['Me', 'Tôi', 'Mwen'],
    msg: ['Message', 'Nội dung', 'Mesaj'],
    openWa: ['Open WhatsApp', 'Mở WhatsApp', 'Louvri WhatsApp'],
    auto: ['Send automatically', 'Gửi tự động', 'Voye otomatik'],
    plain: ['Open WhatsApp directly', 'Mở thẳng WhatsApp', 'Louvri WhatsApp dirèkteman'],
    next: ['Send next', 'Gửi tiếp', 'Voye pwochen'],
    pick: ['Choose at least one recipient', 'Chọn ít nhất một người nhận', 'Chwazi omwen yon moun'],
    empty: ['Write a message', 'Nhập nội dung tin nhắn', 'Ekri yon mesaj'],
    sent: ['Sent', 'Đã gửi', 'Voye'],
    fail: ['Not sent', 'Chưa gửi được', 'Pa voye'],
    note1: ['WhatsApp opens with the message ready — just tap Send.', 'WhatsApp sẽ mở sẵn tin — bạn chỉ cần chạm Gửi.', 'WhatsApp ap louvri ak mesaj la pare — peze Voye sèlman.'],
    note2: ['Sent straight from the NATCOM business number.', 'Gửi thẳng từ số doanh nghiệp NATCOM.', 'Voye dirèkteman ak nimewo biznis NATCOM.'],
    noContacts: ['No contacts yet — the admin adds them on the portal (WhatsApp & contacts).', 'Chưa có danh bạ — admin thêm ở trang chủ (mục WhatsApp & danh bạ).', 'Pa gen kontak ankò — admin ajoute yo sou pòtay la.'],
    loading: ['Loading contacts…', 'Đang tải danh bạ…', 'Ap chaje kontak…'],
    close: ['Close', 'Đóng', 'Fèmen']
  };
  function t(k) { var i = { en: 0, vi: 1, ht: 2 }[lang()]; return (L[k] || [k])[i]; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function norm(p) { return String(p || '').replace(/[^\d]/g, '').replace(/^00/, ''); }

  function api(action, data) {
    var s = sess(); if (!s) return Promise.reject(new Error('NO_SESSION'));
    var body = Object.assign({ action: action, token: s.token, dev: 'wa.js' }, data || {});
    if (window.QLTS_DEMO_API) return window.QLTS_DEMO_API(body);
    return fetch(PORTAL_API, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body) })
      .then(function (r) { return r.json(); })
      .then(function (j) { if (!j.ok) throw new Error(j.error || 'ERR'); return j; });
  }
  function loadBoot(force) {
    if (boot && !force && Date.now() - bootAt < 5 * 60e3) return Promise.resolve(boot);
    try { var c = JSON.parse(sessionStorage.getItem('natwa_boot') || 'null'); if (c && !force && Date.now() - c.at < 5 * 60e3) { boot = c.b; bootAt = c.at; return Promise.resolve(boot); } } catch (e) {}
    return api('waBoot').then(function (j) {
      boot = { cfg: j.cfg || { mode: 'link' }, contacts: j.contacts || [], me: j.me || {} }; bootAt = Date.now();
      try { sessionStorage.setItem('natwa_boot', JSON.stringify({ b: boot, at: bootAt })); } catch (e) {}
      return boot;
    });
  }
  function parseWa(url) {
    try {
      var u = new URL(url, location.href), h = u.hostname.replace(/^www\./, '');
      if (u.protocol === 'whatsapp:') return { to: norm(u.searchParams.get('phone')), text: u.searchParams.get('text') || '' };
      if (h === 'wa.me') return { to: norm(u.pathname.slice(1)), text: u.searchParams.get('text') || '' };
      if (/(^|\.)whatsapp\.com$/.test(h) && /\/send/.test(u.pathname)) return { to: norm(u.searchParams.get('phone')), text: u.searchParams.get('text') || '' };
    } catch (e) {}
    return null;
  }
  function waUrl(to, text) { return 'https://wa.me/' + norm(to) + '?text=' + encodeURIComponent(text || ''); }

  /* ---------- Khung gửi (Shadow DOM để không đụng CSS của tool) ---------- */
  var host, root, st;
  var CSS = ':host{all:initial}*{box-sizing:border-box;font-family:"Be Vietnam Pro",system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif}' +
    '.bg{position:fixed;inset:0;z-index:2147483600;background:rgba(28,25,23,.5);display:flex;align-items:flex-end;justify-content:center}@media(min-width:700px){.bg{align-items:center;padding:20px}}' +
    '.card{background:#fff;width:100%;max-width:560px;max-height:92vh;display:flex;flex-direction:column;border-radius:18px 18px 0 0;overflow:hidden;box-shadow:0 20px 60px rgba(0,0,0,.35);animation:up .25s ease}@media(min-width:700px){.card{border-radius:16px}}@keyframes up{from{transform:translateY(30px);opacity:0}}' +
    '.hd{display:flex;align-items:center;gap:10px;padding:14px 16px;background:linear-gradient(135deg,#F26F21,#C2410C);color:#fff}.hd b{font-size:16px;flex:1}.hd small{display:block;font-size:11px;opacity:.85;font-weight:500}' +
    '.x{border:0;background:rgba(255,255,255,.2);color:#fff;width:32px;height:32px;border-radius:50%;font-size:18px;cursor:pointer}' +
    '.bd{padding:14px 16px;overflow:auto;display:flex;flex-direction:column;gap:12px}.lb{font-size:12px;font-weight:700;color:#57534E;text-transform:uppercase;letter-spacing:.06em}' +
    'input[type=search],input[type=tel],textarea{width:100%;border:1px solid #E7E5E4;border-radius:10px;padding:10px 12px;font-size:14px;color:#1C1917;background:#fff;outline:none}input:focus,textarea:focus{border-color:#F26F21;box-shadow:0 0 0 3px rgba(242,111,33,.15)}' +
    'textarea{min-height:120px;resize:vertical;line-height:1.45}' +
    '.list{border:1px solid #E7E5E4;border-radius:10px;max-height:210px;overflow:auto}.grp{font-size:11px;font-weight:700;color:#A8A29E;padding:8px 12px 4px;background:#FAFAF9;text-transform:uppercase;letter-spacing:.06em}' +
    '.it{display:flex;align-items:center;gap:10px;padding:9px 12px;border-top:1px solid #F5F5F4;cursor:pointer;font-size:14px;color:#1C1917}.it:hover{background:#FFF7ED}.it input{width:18px;height:18px;accent-color:#F26F21}.it span{flex:1}.it small{color:#78716C;font-size:12px}' +
    '.chips{display:flex;flex-wrap:wrap;gap:6px}.chip{background:#FFEDD5;color:#9A3412;border-radius:999px;padding:4px 10px;font-size:12px;font-weight:600}' +
    '.note{font-size:12px;color:#78716C;margin:0}.muted{font-size:13px;color:#78716C;padding:12px}' +
    '.ft{display:flex;gap:8px;flex-wrap:wrap;padding:12px 16px 16px;border-top:1px solid #F5F5F4}' +
    '.btn{flex:1;min-width:140px;border:0;border-radius:10px;padding:12px 14px;font-size:14px;font-weight:700;cursor:pointer;background:#25D366;color:#fff}.btn.alt{background:#F26F21}.btn.gh{background:#F5F5F4;color:#44403C;flex:none;min-width:0}.btn:disabled{opacity:.5;cursor:default}' +
    '.q{display:flex;flex-direction:column;gap:6px}.q a{display:flex;justify-content:space-between;align-items:center;gap:8px;text-decoration:none;border:1px solid #E7E5E4;border-radius:10px;padding:9px 12px;color:#1C1917;font-size:14px}.q a.done{opacity:.5}.q a b{color:#16A34A;font-size:13px}' +
    '.res{font-size:13px;border-radius:10px;padding:10px 12px;background:#F0FDF4;color:#166534}.res.bad{background:#FEF2F2;color:#991B1B}';

  function ensureHost() {
    if (host) return;
    host = document.createElement('div'); host.id = 'natcom-wa';
    root = host.attachShadow ? host.attachShadow({ mode: 'open' }) : host;
    document.body.appendChild(host);
  }
  function close() { if (root) root.innerHTML = ''; st = null; document.removeEventListener('keydown', onKey, true); }
  function onKey(e) { if (e.key === 'Escape') { e.stopPropagation(); close(); } }

  function render() {
    var b = st.boot, cfg = (b && b.cfg) || { mode: 'link' }, api_ = cfg.mode === 'api' && cfg.apiReady;
    var q = st.q.toLowerCase(), contacts = (b && b.contacts) || [];
    var me = b && b.me && b.me.wa ? [{ name: t('me') + (b.me.name ? ' · ' + b.me.name : ''), phone: b.me.wa, unit: '' }] : [];
    var all = me.concat(contacts).filter(function (c) { return !q || (c.name + ' ' + c.phone + ' ' + c.unit + ' ' + (c.note || '')).toLowerCase().indexOf(q) > -1; });
    var groups = {}; all.forEach(function (c) { var g = c.unit || '—'; (groups[g] = groups[g] || []).push(c); });
    var list = !b ? '<div class="muted">' + t('loading') + '</div>' : (!contacts.length && !me.length ? '<div class="muted">' + t('noContacts') + '</div>' :
      Object.keys(groups).map(function (g) { return (g !== '—' ? '<div class="grp">' + esc(g) + '</div>' : '') + groups[g].map(function (c) {
        return '<label class="it"><input type="checkbox" data-ph="' + esc(c.phone) + '"' + (st.sel[c.phone] ? ' checked' : '') + '><span>' + esc(c.name) + '<br><small>+' + esc(c.phone) + (c.note ? ' · ' + esc(c.note) : '') + '</small></span></label>'; }).join(''); }).join(''));
    var chosen = Object.keys(st.sel).filter(function (k) { return st.sel[k]; });
    var nameOf = function (p) { var c = me.concat(contacts).filter(function (x) { return x.phone === p; })[0]; return c ? c.name : '+' + p; };
    var queue = st.queue ? '<div class="q">' + st.queue.map(function (p, i) { return '<a href="' + esc(waUrl(p, st.text)) + '" target="_blank" rel="noopener" data-qi="' + i + '" class="' + (st.done[p] ? 'done' : '') + '"><span>' + esc(nameOf(p)) + '</span><b>' + (st.done[p] ? '✓' : t('next') + ' →') + '</b></a>'; }).join('') + '</div>' : '';
    var res = st.res ? '<div class="res' + (st.res.ok ? '' : ' bad') + '">' + esc(st.res.msg) + '</div>' : '';
    root.innerHTML = '<style>' + CSS + '</style><div class="bg" data-bg><div class="card" role="dialog" aria-modal="true" aria-label="' + esc(t('title')) + '">' +
      '<div class="hd"><b>' + esc(t('title')) + '<small>' + esc(/natcom/i.test(document.title) ? document.title : 'NATCOM · ' + (document.title || st.app || '')) + '</small></b><button class="x" data-close aria-label="' + esc(t('close')) + '">×</button></div>' +
      '<div class="bd"><span class="lb">' + esc(t('to')) + '</span>' +
      (chosen.length ? '<div class="chips">' + chosen.map(function (p) { return '<span class="chip">' + esc(nameOf(p)) + '</span>'; }).join('') + '</div>' : '') +
      '<input type="search" data-q placeholder="' + esc(t('search')) + '" value="' + esc(st.q) + '">' +
      '<div class="list">' + list + '</div>' +
      '<input type="tel" data-other placeholder="' + esc(t('other')) + '" value="' + esc(st.other) + '" inputmode="tel">' +
      '<span class="lb">' + esc(t('msg')) + '</span><textarea data-text>' + esc(st.text) + '</textarea>' +
      '<p class="note">' + esc(api_ ? t('note2') : t('note1')) + '</p>' + queue + res + '</div>' +
      '<div class="ft">' + (st.orig ? '<button class="btn gh" data-plain>' + esc(t('plain')) + '</button>' : '') +
      (api_ ? '<button class="btn alt" data-auto>' + esc(t('auto')) + '</button>' : '') +
      '<button class="btn" data-link>' + esc(t('openWa')) + '</button></div></div></div>';
    var qi = root.querySelector('[data-q]'); if (st.focusQ && qi) { qi.focus(); qi.setSelectionRange(qi.value.length, qi.value.length); }
  }
  function recipients() {
    var ps = Object.keys(st.sel).filter(function (k) { return st.sel[k]; }), o = norm(st.other);
    if (o.length >= 8 && ps.indexOf(o) < 0) ps.push(o);
    return ps;
  }
  function bind() {
    root.addEventListener('click', function (e) {
      var el = e.target;
      if (el.closest('[data-close]') || el.hasAttribute('data-bg')) return close();
      if (el.closest('[data-plain]')) { var o = st.orig; close(); _open(o, '_blank', 'noopener'); return; }
      var qa = el.closest('a[data-qi]'); if (qa) { st.done[st.queue[+qa.getAttribute('data-qi')]] = 1; setTimeout(render, 50); return; }
      if (el.closest('[data-link]')) {
        var ps = recipients(); if (!ps.length) return flash(t('pick')); if (!st.text.trim()) return flash(t('empty'));
        _open(waUrl(ps[0], st.text), '_blank', 'noopener'); st.done = {}; st.done[ps[0]] = 1;
        logSend(ps, 'link');
        if (ps.length > 1) { st.queue = ps; render(); } else close();
        return;
      }
      if (el.closest('[data-auto]')) {
        var rs = recipients(); if (!rs.length) return flash(t('pick')); if (!st.text.trim()) return flash(t('empty'));
        var btn = el.closest('[data-auto]'); btn.disabled = true;
        api('waSend', { to: rs, text: st.text, app: st.app }).then(function (j) { st.res = { ok: true, msg: '✓ ' + t('sent') + ': ' + rs.length }; render(); setTimeout(close, 1600); })
          .catch(function (err) { st.res = { ok: false, msg: t('fail') + ' — ' + err.message }; render(); });
      }
    });
    root.addEventListener('change', function (e) { var ph = e.target.getAttribute && e.target.getAttribute('data-ph'); if (ph) { st.sel[ph] = e.target.checked; st.focusQ = false; render(); } });
    root.addEventListener('input', function (e) {
      if (e.target.hasAttribute('data-q')) { st.q = e.target.value; st.focusQ = true; render(); }
      else if (e.target.hasAttribute('data-text')) st.text = e.target.value;
      else if (e.target.hasAttribute('data-other')) st.other = e.target.value;
    });
  }
  function flash(m) { st.res = { ok: false, msg: m }; render(); }
  function logSend(ps, mode) { /* cách 1 không qua máy chủ — vẫn ghi nhật ký để admin theo dõi */ api('waSend', { to: ps, text: '', app: st.app, logOnly: mode }).catch(function () {}); }

  function open(o) {
    o = o || {};
    ensureHost(); if (!root.__bound) { bind(); root.__bound = true; }
    var to = norm(o.to);
    var sc = document.querySelector('script[data-app]');
    st = { app: o.app || (sc ? sc.getAttribute('data-app') : '') || '', text: o.text || '', q: '', other: '', sel: {}, boot: boot, orig: o.orig || '', queue: null, done: {}, res: null };
    document.addEventListener('keydown', onKey, true);
    render();
    loadBoot().then(function (b) {
      if (!st) return; st.boot = b;
      if (to) { var hit = b.contacts.concat(b.me && b.me.wa ? [{ phone: b.me.wa }] : []).some(function (c) { return c.phone === to; }); if (hit) st.sel[to] = true; else st.other = '+' + to; }
      render();
    }).catch(function () { if (!st) return; st.boot = { cfg: { mode: 'link' }, contacts: [], me: {} }; if (to) st.other = '+' + to; render(); });
  }

  /* ---------- Bắt nút WhatsApp sẵn có trong các tool ---------- */
  document.addEventListener('click', function (e) {
    if (!sess() || e.defaultPrevented || e.button > 0 || e.ctrlKey || e.metaKey || e.shiftKey) return;
    var a = e.target.closest && e.target.closest('a[href]'); if (!a || a.closest('#natcom-wa')) return;
    var w = parseWa(a.href); if (!w) return;
    if (a.getAttribute('aria-disabled') === 'true') return;
    e.preventDefault(); e.stopPropagation();
    open({ to: w.to, text: w.text, orig: a.href });
  }, true);
  window.open = function (url) {
    var w = url && sess() ? parseWa(String(url)) : null;
    if (w) { open({ to: w.to, text: w.text, orig: String(url) }); return null; }
    return _open.apply(window, arguments);
  };

  window.NatcomWA = { open: open, reload: function () { sessionStorage.removeItem('natwa_boot'); boot = null; return loadBoot(true); } };
})();
