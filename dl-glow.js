/* NATCOM · Nút tải về sáng nhẹ làm điểm nhấn, dùng chung cho mọi tool (29/12/2026).
   Tự nhận nút tải theo chữ trên nút; không đụng nút nạp/import file. */
(function () {
  if (window.__dlGlow) return; window.__dlGlow = 1;
  var YES = /^[^\p{L}]*(download|export|tải (word|file|excel|về|bảng|mẫu|danh|báo|pdf|xuống)|xuất (excel|file|csv|báo|dữ|toàn|ra)|telechaje|ekspòte|excel\b)|\bexcel\b.*(download|export)|(to|ra|nan) excel\b|\.xlsx\b|⬇/iu,
      NO = /template|mẫu cột|shortcut|import|upload|nạp|nhập|enpòte|chaje fichye|choose|chọn file|drop|kéo/iu;
  var st = document.createElement('style');
  st.textContent = '.dl-glow:not(:disabled){background:#FFF4EA!important;color:#B45309!important;border:1px solid #FDBA74!important;box-shadow:0 0 0 3px rgba(251,146,60,.16),0 0 14px rgba(251,146,60,.38)!important;font-weight:600!important;transition:box-shadow .2s,background .2s}.dl-glow:not(:disabled):hover{background:#FFEAD5!important;box-shadow:0 0 0 3px rgba(251,146,60,.26),0 0 20px rgba(251,146,60,.55)!important}.dl-glow:focus-visible{outline:2px solid #C2410C!important;outline-offset:2px}.dl-glow svg{color:#B45309}@media print{.dl-glow{box-shadow:none!important}}';
  (document.head || document.documentElement).appendChild(st);
  function scan() {
    document.querySelectorAll('button,a.btn,a.dl,a[download],label.btn').forEach(function (b) {
      if (b.closest('nav,.menu,.side,[role=tablist]')) return;
      var s = (b.textContent || '').trim(); if (!s) s = b.title || b.getAttribute('aria-label') || '';
      var on = s.length < 70 && YES.test(s) && !NO.test(s) && !b.querySelector('input[type=file]');
      if (on !== b.classList.contains('dl-glow')) b.classList.toggle('dl-glow', on);
    });
  }
  var t = 0; function later() { if (!t) t = setTimeout(function () { t = 0; scan(); }, 150); }
  function go() { scan(); new MutationObserver(later).observe(document.body, { childList: true, subtree: true, characterData: true }); }
  if (document.body) go(); else document.addEventListener('DOMContentLoaded', go);
})();
