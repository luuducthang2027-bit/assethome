/* NATCOM · Cổng chặn dùng chung: tool nội bộ chỉ hiện số liệu cho người đã đăng nhập trang chủ AssetHome.
   Máy chủ của từng tool mới là nơi quyết định; file này chỉ gửi kèm phiên đăng nhập và hiện hướng dẫn. */
(function () {   // một lần cho mỗi máy: bỏ lựa chọn VI đã nhớ để về mặc định tiếng Anh; sau đó bấm VI vẫn được nhớ như cũ (29/12/2026)
  try {
    if (localStorage.getItem('en_default_1')) return;
    ['qlts_lang', 'dauvao_lang', 'tts_lang', 'tts_doclg', 'pxn_lang', 'ct_lang', 'nt-lang', 'tk_lang', 'ld_lang', 'ycx_lang', 'lang'].forEach(function (k) { if (/^"?vi"?$/.test(localStorage.getItem(k) || '')) localStorage.removeItem(k); });
    localStorage.setItem('en_default_1', '1');
  } catch (e) {}
})();
(function () {
  if (window.QLTS) return;
  function sess() { try { var s = JSON.parse(localStorage.getItem('qlts_session') || sessionStorage.getItem('qlts_session') || 'null'); return s && s.token ? s : null; } catch (e) { return null; } }
  function lang() { var l = null; try { l = localStorage.getItem('qlts_lang'); } catch (e) {} return l === 'vi' ? 1 : l === 'ht' ? 2 : 0; }
  var T = {
    h: ['Sign in to view this data', 'Đăng nhập để xem số liệu', 'Konekte pou w wè done yo'],
    p: ['This tool is internal. Sign in once on AssetHome and you will come straight back here.', 'Tool này là nội bộ. Đăng nhập một lần ở trang chủ AssetHome, sau đó tự quay lại đây.', 'Zouti sa a se pou itilizasyon entèn. Konekte yon sèl fwa sou AssetHome, epi w ap retounen isit la.'],
    h2: ['Your account cannot open this tool', 'Tài khoản chưa được cấp quyền tool này', 'Kont ou pa gen aksè nan zouti sa a'],
    p2: ['Your session may have expired, or the admin has not given you access yet.', 'Có thể phiên đăng nhập đã hết hạn, hoặc admin chưa cấp quyền cho bạn.', 'Sesyon w lan ka fini, oswa admin nan poko ba w aksè.'],
    b: ['Go to AssetHome', 'Mở AssetHome', 'Ale sou AssetHome'], a: ['Tool admin sign-in', 'Đăng nhập admin của tool', 'Koneksyon admin zouti a']
  };
  function need(o) {
    o = o || {}; if (document.getElementById('qlts-gate')) return;
    var i = lang(), s = sess(), w = document.createElement('div'); w.id = 'qlts-gate';
    w.setAttribute('role', 'dialog'); w.setAttribute('aria-modal', 'true'); w.setAttribute('aria-labelledby', 'qlts-gate-h');
    w.style.cssText = 'position:fixed;inset:0;z-index:2147483000;display:flex;align-items:center;justify-content:center;padding:20px;background:rgba(28,25,23,.62);font-family:"Be Vietnam Pro",system-ui,"Segoe UI",Arial,sans-serif';
    var btn = 'display:block;width:100%;box-sizing:border-box;border-radius:10px;padding:13px 16px;font:600 15px/1.3 inherit;font-family:inherit;text-align:center;text-decoration:none;cursor:pointer;';
    w.innerHTML = '<div style="background:#fff;color:#1C1917;border-radius:16px;max-width:400px;width:100%;padding:26px 24px;box-shadow:0 24px 60px rgba(0,0,0,.35)">' +
      '<h2 id="qlts-gate-h" style="margin:0 0 8px;font-size:20px;line-height:1.3">' + (s ? T.h2 : T.h)[i] + '</h2><p style="margin:0 0 20px;font-size:14px;line-height:1.55;color:#57534E">' + (s ? T.p2 : T.p)[i] + '</p>' +
      '<a href="/assethome/" data-go style="' + btn + 'background:#C2410C;color:#fff">' + T.b[i] + '</a>' +
      (o.admin ? '<button type="button" data-ad style="' + btn + 'margin-top:10px;background:#fff;color:#44403C;border:1px solid #D6D3D1">' + T.a[i] + '</button>' : '') + '</div>';
    document.body.appendChild(w);
    w.querySelector('[data-go]').onclick = function () { try { sessionStorage.setItem('qlts_back', location.pathname + location.hash); } catch (e) {} };
    var a = w.querySelector('[data-ad]'); if (a) a.onclick = function () { w.remove(); o.admin(); };
    w.querySelector('[data-go]').focus();
  }
  window.QLTS = { token: function () { var s = sess(); return s ? s.token : ''; }, need: need };
})();
