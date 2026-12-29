/* NATCOM · File Excel tải về từ các tool luôn bằng tiếng Anh, nền tiêu đề màu sáng nhẹ (29/12/2026).
   Tự gắn vào XLSX (SheetJS) và ExcelJS, chỉ sửa lúc ghi file nên không đụng tới tính toán của tool.
   Tool có từ điển riêng thì khai báo:  XLEN.dict(vi, en)  hoặc  XLEN.tr = function (s) { return ...; }
   Chỉ dịch khi dịch được trọn ô; ghi chú, tên người do người dùng nhập giữ nguyên.
   KHÔNG dịch file mẫu để điền rồi nạp lại (XLEN.skip). */
(function () {   // một lần cho mỗi máy: bỏ lựa chọn VI đã nhớ để về mặc định tiếng Anh; sau đó bấm VI vẫn được nhớ như cũ (29/12/2026)
  try {
    if (localStorage.getItem('en_default_1')) return;
    ['qlts_lang', 'dauvao_lang', 'tts_lang', 'tts_doclg', 'pxn_lang', 'ct_lang', 'nt-lang', 'tk_lang', 'ld_lang', 'ycx_lang', 'lang'].forEach(function (k) { if (/^"?vi"?$/.test(localStorage.getItem(k) || '')) localStorage.removeItem(k); });
    localStorage.setItem('en_default_1', '1');
  } catch (e) {}
})();
(function () {
  if (window.XLEN) return;
  var VN = /[ăâđêôơưĂÂĐÊÔƠƯạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹẠẢẤẦẨẪẬẮẰẲẴẶẸẺẼẾỀỂỄỆỈỊỌỎỐỒỔỖỘỚỜỞỠỢỤỦỨỪỬỮỰỲỴỶỸáàãéèíìĩóòõúùũýÁÀÃÉÈÍÌĨÓÒÕÚÙŨÝ]/;
  var D = Object.create(null);
  function add(o) { for (var k in o) D[k.trim().toLowerCase()] = o[k]; }
  add({
    // chung
    'STT': 'No', 'Tổng hợp': 'Summary', 'Chi tiết': 'Details', 'Theo chi nhánh': 'By branch', 'Theo tháng': 'By month', 'Tháng': 'Month', 'Ngày': 'Date', 'Từ': 'From', 'đến': 'to', 'Tổng': 'Total', 'TỔNG': 'TOTAL', 'Cộng': 'Total', 'Tổng cộng': 'Grand total', 'TỔNG CỘNG': 'GRAND TOTAL',
    'Chi nhánh': 'Branch', 'Mã chi nhánh': 'Branch code', 'Tỉnh': 'Branch', 'Trạm': 'Site', 'Mã trạm': 'Site code', 'Tên trạm': 'Site name', 'Số trạm': 'Sites', 'Loại': 'Type', 'Nhóm': 'Group', 'Mã': 'Code', 'Tên': 'Name', 'Mã hàng': 'Item code', 'Tên hàng': 'Item name', 'Loại hàng': 'Goods type', 'ĐVT': 'Unit', 'Đơn vị tính': 'Unit', 'SL': 'Qty', 'Số lượng': 'Quantity', 'Đơn giá': 'Unit price', 'Giá trị': 'Value', 'Giá trị (USD)': 'Value (USD)', 'Giá trị USD': 'Value USD', 'Thành tiền': 'Amount', 'Thành tiền (USD)': 'Amount (USD)', 'Thành tiền (HTG)': 'Amount (HTG)', 'Tỷ trọng': 'Share',
    'Kho': 'Warehouse', 'Mã kho': 'Warehouse code', 'Kho xuất': 'Issuing warehouse', 'Kho nhận': 'Receiving warehouse', 'Kho nhập': 'Receiving warehouse', 'Số phiếu': 'Slip no.', 'Phiếu xuất': 'Issue slip', 'Phiếu nhập': 'Receipt slip', 'Ghi chú': 'Notes', 'Diễn giải': 'Description', 'Lý do': 'Reason', 'Trạng thái': 'Status', 'Kết quả': 'Result', 'Nguồn': 'Source', 'Số ngày': 'Days', 'Kế hoạch': 'Plan', 'Chênh lệch': 'Difference', 'Có': 'Yes', 'Không': 'No', 'Khác': 'Other', 'Đủ': 'Enough', 'Thiếu': 'Short', 'Thừa': 'Excess', 'Khớp': 'Match', 'Lệch': 'Mismatch', 'Thu hồi': 'Recall', 'Lắp đặt': 'Installation', 'Tất cả': 'All', 'Mục': 'Item',
    // mất tài sản
    'Số sự vụ': 'Incidents', 'Số vụ': 'Incidents', 'Sự vụ': 'Incidents', 'Số dòng tài sản': 'Asset lines', 'Số dòng': 'Lines', 'Giá trị còn lại (HTG)': 'Remaining value (HTG)', 'Giá trị còn lại (USD)': 'Remaining value (USD)', 'Tỷ giá: 1 USD =': 'Exchange rate: 1 USD =', 'HTG (sửa ô vàng để tính lại USD)': 'HTG (edit the yellow cell to recalculate USD)', 'Tên tài sản': 'Asset name', 'Mã tài sản': 'Asset code', 'Đơn giá (HTG)': 'Unit price (HTG)', 'Ngày sử dụng': 'In-use date', 'Ngày mất': 'Loss date', 'Năm sử dụng': 'Years in use', 'Tỷ lệ còn lại': 'Remaining rate',
    'Ghi chú: giá trị còn lại = thành tiền × tỷ lệ còn lại; khấu hao đều 20%/năm từ ngày sử dụng đến ngày mất (năm 1 còn 80% … từ năm 5 còn 0%).': 'Note: remaining value = amount × remaining rate; straight-line depreciation of 20% a year from the in-use date to the loss date (year 1: 80% … from year 5: 0%).',
    'BÁO CÁO TÀI SẢN MẤT TẠI TRẠM': 'SITE ASSET LOSS REPORT', 'BÁO CÁO LUỸ KẾ TÀI SẢN MẤT TẠI TRẠM': 'CUMULATIVE SITE ASSET LOSS REPORT', 'Không rõ': 'Unknown', 'Sét đánh': 'Lightning', 'Cháy': 'Fire', 'Lũ lụt': 'Flood', 'Thiên tai': 'Natural disaster', 'Mất mát tài sản': 'Asset loss', 'TỔNG HỢP SỰ VỤ TỪ NHÓM TRỰC BAN': 'INCIDENT SUMMARY FROM THE DUTY GROUP', 'Loại sự vụ': 'Incident type', 'Ngày báo': 'Report date', 'Ngày xảy ra': 'Incident date', 'Trực chỉ huy': 'Duty officer', 'Người báo': 'Reported by', 'Tin nhắn trên nhóm': 'Group message', 'Biên bản hiện trường (Phụ lục 04)': 'Scene report (Appendix 04)', 'Biên bản họp xử lý (Phụ lục 06)': 'Handling meeting minutes (Appendix 06)', 'Biên bản thẩm phán (PV de constat)': "Judge's report (PV de constat)", 'Tờ khai kỹ thuật viên (FR)': 'Technician statement (FR)', 'Báo cáo cá nhân (Phụ lục 05)': 'Personal report (Appendix 05)', 'BÁO CÁO MẤT TÀI SẢN TRẠM': 'SITE ASSET LOSS REPORT',
    // chi tiêu chung
    '1. CHI TIẾT AI CHI GÌ': '1. DETAILS: WHO PAID FOR WHAT', 'Người chi': 'Paid by', 'Người chi / nộp': 'Paid / contributed by', 'Mua gì / nội dung': 'Item / description', 'Mua gì': 'Items', 'Nhóm chi': 'Category', 'Chia cho': 'Shared by', 'Chi tiết món / ghi chú': 'Item details / notes', 'Ghi bởi': 'Entered by', 'Trả nợ': 'Repayment', 'Nộp quỹ': 'Fund contribution', 'Chi': 'Expense', 'Quỹ chung': 'Common fund', 'TỔNG CHI': 'TOTAL SPENT', '2. TỔNG HỢP THEO NGÀY × NGƯỜI CHI': '2. SUMMARY BY DAY × PAYER', 'Tổng ngày': 'Day total', '3. TẤT TOÁN: AI NỢ, AI DƯ': '3. SETTLEMENT: WHO OWES, WHO IS OWED', 'Thành viên': 'Member', 'Tự trả': 'Paid', 'Trả nợ (+đi/−nhận)': 'Repayments (+out/−in)', 'Phần chịu': 'Share owed', 'Số dư': 'Balance', 'Kết luận': 'Conclusion', 'Đã đủ': 'Settled', 'CÁCH TẤT TOÁN GỌN NHẤT': 'SIMPLEST WAY TO SETTLE', 'Người trả': 'Payer', 'Trả cho': 'Pay to', 'Không ai nợ ai trong kỳ này': 'Nobody owes anyone in this period', 'Số dư (+ còn dư / − phải trả)': 'Balance (+ in credit / − to pay)', 'QUỸ CHUNG CÒN': 'COMMON FUND LEFT', 'Bao cao': 'Report', 'Chi tiet': 'Details', 'Theo ngay - nguoi': 'By day - person', 'Cong no': 'Balances',
    // kiểm soát phiếu
    'Chưa chuyển': 'Not transferred', 'Hoàn thành': 'Completed', 'Đang thiếu': 'Short', 'Chưa xuất': 'Not issued', 'Có thừa': 'Excess', '% trạm hoàn thành': '% sites completed', 'Thu hồi: đã đủ': 'Recall: complete', 'Thu hồi: thiếu': 'Recall: short', 'Thu hồi: chưa thu': 'Recall: not started', 'Đã thu đủ': 'Fully recalled', 'Thu thiếu': 'Recall short', 'Thu thừa': 'Recall excess', 'Chưa thu': 'Not recalled', 'Trạng thái trạm': 'Site status', 'Nhóm vật tư': 'Material group', 'Vật tư': 'Material', 'Thực xuất / thực nhập (QĐ theo dõi)': 'Actual issued / received (tracked decisions)', 'Theo QĐ': 'By decision', 'Ngoài KH (QĐ khác)': 'Outside plan (other decisions)', 'QĐ khác': 'Other decision', 'Tổng đã chuyển (QĐ theo dõi)': 'Total transferred (tracked decisions)', 'Số YC': 'Request no.', 'Khớp theo': 'Matched by', 'SL thực xuất': 'Actual issued qty', 'Nhóm vật tư thu hồi': 'Recall material group', 'KH thu hồi': 'Recall plan', 'Trạm → kho CN': 'Site → branch warehouse', 'Còn phải thu từ trạm': 'Still to recall from site', 'CN → Dumez': 'Branch → Dumez', 'CN → Madeline': 'Branch → Madeline', 'Tổng đã chuyển về tổng kho': 'Total returned to central warehouse', 'Còn tại kho CN': 'Left at branch warehouse', 'Tổng kho đã nhập (phiếu nhập)': 'Received by central warehouse (receipt slips)', 'Thu từ trạm': 'Recall from site', 'Chuyển về tổng kho': 'Return to central warehouse', 'Chuyển thiếu': 'Transfer short', 'Chuyển thừa': 'Transfer excess', 'Chuyển đủ': 'Transfer complete', 'Nhập về': 'Received at', 'Trạm / luồng': 'Site / flow', 'Loại cảnh báo': 'Alert type', 'Trạm/Mã CT': 'Site / work code', 'Xuất theo QĐ nhưng trạm không có trong kế hoạch': 'Issued under the decision but the site is not in the plan', 'Phiếu thiếu mã công trình — nhận trạm qua diễn giải': 'Slip without construction code — site read from the description', 'Vật tư ngoài danh mục kế hoạch xuất cho trạm KH': 'Material outside the plan list issued to a plan site', 'Phiếu nhập thu hồi theo QĐ nhưng trạm không có trong kế hoạch': 'Recall receipt under the decision but the site is not in the plan', 'Luồng': 'Flow', 'QĐ ghi trên phiếu': 'Decision on the slip', 'QĐ trên phiếu': 'Decision on the slip', 'Đã nhận': 'Received', 'Đã xuất / đã chuyển': 'Issued / transferred', 'Đã xuất / chuyển': 'Issued / transferred', 'Còn tồn tại CN': 'Left at branch', 'Ngày nhận sớm nhất còn tồn': 'Earliest receipt still in stock', 'Phiếu còn tồn': 'Slips still in stock', 'Kế hoạch / QĐ': 'Plan / decision', 'Còn tồn': 'Remaining', 'Số phiếu còn tồn': 'Slips still in stock', 'Ngày xuất xuống CN': 'Date issued to branch', 'Ngày xuất xuống CN sớm nhất': 'Earliest date issued to branch', 'Số ngày tồn': 'Days in stock', 'SL lô': 'Lot qty', 'Mã CT': 'Work code', 'Số mã khớp / số mã trên phiếu': 'Codes matched / codes on slip', 'Chi tiết (KH → phiếu)': 'Details (plan → slip)', 'Đã tính vào KH?': 'Counted in the plan?', 'Chưa (chờ xác nhận)': 'No (waiting for confirmation)', 'BÁO CÁO HÀNG TỒN TẠI CHI NHÁNH': 'STOCK REMAINING AT BRANCHES REPORT', 'Đánh giá': 'Assessment', 'Trong hạn': 'On time', 'Cần xử lý': 'Needs action', 'Quá hạn': 'Overdue', 'SL còn tồn': 'Remaining qty', 'Số mặt hàng': 'Items', 'Lâu nhất (ngày)': 'Longest (days)', 'Ngoài KH': 'Outside plan',
    'TongHop': 'Summary', 'ChiTietTram': 'Site details', 'KhoTong_CN': 'Central to branch', 'PhieuXuat': 'Issue slips', 'PhieuXuat_KhoTong': 'Central issue slips', 'ThuHoi': 'Recall', 'PhieuNhap_ThuHoi': 'Recall receipts', 'CanhBao': 'Alerts', 'NgoaiKH_QDkhac': 'Outside plan', 'TonTaiCN_TuoiHang': 'Branch stock ageing', 'TonCN_ChiTiet': 'Branch stock details', 'PhieuChuaKhopTram': 'Slips without site', 'SuyLuan_SoLuong': 'Matched by quantity', 'TongHop_CN': 'Branch summary', 'TonCN_MatHang': 'Branch stock by item', 'TonCN_Phieu': 'Branch stock by slip',
    // phiếu, BCCS, thư viện ảnh, tra cứu, tồn kho
    'TrangThai': 'Status', 'Loai': 'Type', 'Phieu': 'Slips', 'ConThieu': 'Missing', 'NoBienBan': 'No certificate', 'Giao dich treo': 'Pending transactions', 'Ton lau': 'Ageing stock', 'Ton kho': 'Stock', 'NXT': 'In-out-stock', 'Chi_tiet': 'Details', 'ThuVienAnh': 'Photo library', 'Tong kho': 'Main warehouses', 'BieuDo': 'Chart', 'DoiSoat': 'Reconciliation', 'DoiSoat_Ma': 'Reconciliation by code', 'LoaiKho': 'Warehouse type', 'NhomVTTB': 'Material group', 'LoHang': 'Lots', 'SoSanh_Tool': 'Tool comparison', 'Bien dong ton': 'Stock movement', 'Theo thang': 'By month', 'Theo kho': 'By warehouse', 'Hang moi theo nam-tuoi': 'New goods by year-age', 'Hop dong ton lon': 'Large contracts in stock',
    // BCCS
    'Mã giao dịch': 'Transaction code', 'Mã GD / nhóm': 'Transaction code / group', 'Ngày xuất': 'Issue date', 'Số ngày treo': 'Days pending', 'Trách nhiệm': 'Responsible', 'Khả dụng': 'Available', 'Cấp dưới': 'Lower level', 'Treo chờ xuất': 'Pending out', 'Treo chờ nhận': 'Pending in', 'Tháng trước': 'Last month', 'Tình trạng': 'Condition', 'Ngày nhập': 'Receipt date', 'Tuổi (tháng)': 'Age (months)', 'Tuổi': 'Age', 'Số dải serial': 'Serial ranges', 'Serial đầu': 'First serial', 'Serial cuối': 'Last serial', 'Tồn đầu': 'Opening stock', 'Nguồn tồn đầu': 'Opening source', 'Nhập': 'In', 'Xuất': 'Out', 'Tồn cuối': 'Closing stock', 'Nguồn tồn cuối': 'Closing source', 'Xuất TB/ngày': 'Average out/day', 'Đủ bán (ngày)': 'Days of cover', 'Giá trị nhập': 'Value in', 'Giá trị xuất': 'Value out', 'Nhận nhiều nhất': 'Top receiver', 'Báo cáo': 'Report', 'Suy ra': 'Derived', 'Ước tính': 'Estimate', 'So sánh và dự báo': 'Comparison and forecast', 'Việc cần làm': 'Actions', 'Vấn đề': 'Issue', 'Mặt hàng': 'Item', 'Phòng Quản lý tài sản': 'Asset Management Department', 'Mức cảnh báo': 'Alert level', 'Tồn kho (USD)': 'Stock (USD)', 'Giao dịch treo': 'Pending transactions', 'So sánh tháng trước': 'Compared with last month', 'Dự báo': 'Forecast', 'Đơn vị': 'Unit', 'Tồn tháng trước (USD)': 'Last month stock (USD)', 'Giá trị treo (USD)': 'Pending value (USD)', 'Tồn lâu / không xuất (USD)': 'Ageing / no movement (USD)', 'Vấn đề chính': 'Main issue', 'Phụ trách': 'In charge', 'Chỉ tiêu': 'Indicator', 'Tháng này': 'This month', 'Dự báo tháng sau': 'Next month forecast', '1–2 năm': '1–2 years', '2–3 năm': '2–3 years', '3–5 năm': '3–5 years', '≤ 1 năm': '≤ 1 year', '> 5 năm': '> 5 years', 'không có tồn tại kho này': 'no stock in this warehouse',
    // tồn kho chi nhánh
    'Mã VTTB': 'Item code', '(không có HĐ)': '(no contract)', 'Mã kho lệch': 'Mismatched warehouse codes', 'Lô hàng': 'Lot', 'Mã HĐ': 'Contract no.', 'Chưa đủ dữ liệu': 'Not enough data', 'Cần giảm': 'To reduce', 'Giá trị (tiền gốc)': 'Value (original currency)', 'Chỉ tiêu KPI': 'KPI', 'Hàng thuộc diện (USD)': 'Goods in scope (USD)', 'Đóng góp (điểm %)': 'Contribution (% points)', 'Tồn đầu năm chưa xử lý': 'Opening stock not yet handled', 'Mua mới 2026': 'New purchases 2026', 'Từ kho': 'From warehouse', 'Đến kho': 'To warehouse', 'Đến': 'To', 'Trạm / công trình': 'Site / work', 'Ngày nhận': 'Date received', 'Đơn giá USD': 'Unit price USD', 'Chuyển đến': 'Transferred to', 'Số dòng hàng': 'Item lines', 'Dòng chưa có giá': 'Lines without price', 'Về kho': 'To warehouse', 'Ra trạm / đội': 'To site / team', 'Ngày báo cáo': 'Report date', 'Phiếu treo': 'Pending slips', 'Mới phát sinh': 'New', 'USD mới': 'New USD', 'Đã xử lý': 'Resolved', 'Mặt hàng còn tồn': 'Items in stock', 'Số tiền': 'Amount', 'Báo cáo mất tài sản trạm': 'Site asset loss report',
    'Nhóm VTTB': 'Material group', 'Hợp đồng': 'Contract', 'Giá trị HĐ ban đầu': 'Original contract value', 'Giá trị nhập ban đầu của mã': 'Original receipt value of the code', 'KH năm': 'Year plan', 'KH tháng': 'Month plan', 'KQ tháng': 'Month result', 'Xuất sử dụng': 'Issued for use', 'Thanh lý': 'Liquidation', 'Lũy kế': 'Cumulative', '% KH năm': '% of year plan', 'Giải thích': 'Explanation', 'Khóa': 'Key'
  });
  var FN = [[/^BaoCao_Phieu/i, 'Slip_report'], [/^Kiem_soat_phieu_xuat/i, 'Issue_slip_control'], [/^KhoTong_CN/i, 'Central_to_branch'], [/^Bao_cao_hang_ton_CN/i, 'Branch_stock_report'], [/^giao_dich_treo/i, 'pending_transactions'], [/^ton_lau/i, 'ageing_stock'], [/^nhap_xuat_ton/i, 'in_out_stock'], [/^ton_kho/i, 'stock'], [/^Phan_tich_nguyen_nhan/i, 'Cause_analysis'], [/^Phan_tich/i, 'Analysis'], [/^Thu_vien_anh/i, 'Photo_library'], [/^TonKho_TongKho/i, 'Stock_main_warehouses'], [/^TonKho_ChiNhanh/i, 'Stock_branches'], [/^Bao_cao_chi_tieu/i, 'Expense_report'], [/^Chi_tieu_chung_thang/i, 'Shared_expenses_month'], [/^Chi_tieu_chung_tat_ca/i, 'Shared_expenses_all'], [/^BieuDo/i, 'Chart'], [/^Luy_ke_mat_tai_san/i, 'Asset_loss_cumulative'], [/^Bao_cao_mat_tai_san/i, 'Asset_loss_report'], [/^Doi_soat_chi_tiet/i, 'Reconciliation_details'], [/^Giam_ton_Natcom/i, 'Stock_reduction_Natcom'], [/^Diem_danh_gio/i, 'Roll_call'], [/^Chuyen_khoan_luong_Dumez/i, 'Dumez_salary_transfer'], [/^Nhan_cong_Dumez/i, 'Dumez_workers'], [/^Lich_su_luong_Dumez/i, 'Dumez_salary_history']];
  var SKIP = /^(Mau_|Chua_phan_loai|Bo_sung_)/i, SKIPSHEET = { 'Sheet1': 1, 'Mau': 1, 'Huong_dan': 1, 'Ma_chua_gan': 1, 'PhienChung': 1 };
  var cache = Object.create(null), n = 0;
  function look(s) { return D[s.trim().toLowerCase()]; }
  function keep(s, v) { return (s.match(/^\s*/)[0]) + v + (s.match(/\s*$/)[0]); }
  function split(s) {   // "Giá trị (USD)", "Mã · Tên", "Tổng 12/2026": dịch từng phần, chỉ nhận khi hết tiếng Việt
    var out = s.split(/(\s*[()·×|,;:\/→=]\s*|\s[-–—]\s|\s?\d[\d.,\/%]*\s?)/).map(function (p) { var v = p && look(p); return v ? keep(p, v) : p; }).join('');
    return out !== s && !VN.test(out) ? out : null;
  }
  // câu có phần thay đổi (tên, số, ngày)
  var RULES = [[/^PHÂN TÍCH NGUYÊN NHÂN – /, 'CAUSE ANALYSIS – '], [/^BÁO CÁO CHI TIÊU — /, 'EXPENSE REPORT — '], [/^Ngày (?=\d)/, 'Date '], [/^Từ (.+?) đến (.+?)(?=\s{2,}|$)/, 'From $1 to $2'], [/· {3}Tổng chi: /, '·   Total spent: '], [/(\d) khoản/g, '$1 items'], [/^Phải trả (?=[\d−-])/, 'To pay '], [/^Được nhận (?=\d)/, 'To receive '], [/^(.{1,40}) trả (.{1,40})$/, '$1 pays $2'], [/^(.{1,40}) nộp quỹ$/, '$1 contributes to the fund'], [/^Phần (?=\S)/, 'Share '], [/^Natcom Haiti · Phòng QLTS · Ngày lập: /, 'Natcom Haiti · Asset Management Dept. · Date: '], [/^Tổng Tháng /i, 'Total '], [/^Tháng (?=\d)/i, ''], [/^Số dư = Tự trả .*Lập lúc /, 'Balance = Paid + Fund contributions + Repayments − Share owed (only items in the selected dates). Created at ']];
  function rule(s) { var o = s; RULES.forEach(function (r) { o = o.replace(r[0], r[1]); }); return o !== s && (!VN.test(o) || /pays|contributes|^Share /.test(o)) ? o : null; }
  function en(s) {
    if (typeof s !== 'string' || !s || s.length > 400) return s;
    if (s in cache) return cache[s];
    var v = null, t;
    if (VN.test(s)) {
      if (X.tr) { try { t = X.tr(s); if (t && t !== s && !VN.test(t)) v = t; } catch (e) {} }
      if (v == null && (t = look(s))) v = keep(s, t);
      if (v == null) v = split(s) || rule(s);
    }
    if (++n > 60000) { cache = Object.create(null); n = 0; }
    return cache[s] = v == null ? s : v;
  }
  function sheetName(s, used) {
    var v = look(s) || en(s); if (v === s) return s;
    v = v.replace(/[\[\]:*?\/\\]/g, ' ').slice(0, 31); var b = v, i = 2; while (used[v.toLowerCase()]) v = b.slice(0, 27) + ' ' + i++;
    return v;
  }
  function file(f) { for (var i = 0; i < FN.length; i++) if (FN[i][0].test(f)) return f.replace(FN[i][0], FN[i][1]).replace('_den_', '_to_'); return f; }
  // màu nền đậm → màu nhạt cùng tông, chữ trắng → chữ đậm
  function light(hex) {
    var h = String(hex || '').slice(-6); if (!/^[0-9a-f]{6}$/i.test(h)) return null;
    var c = [0, 2, 4].map(function (i) { return parseInt(h.substr(i, 2), 16); });
    if (0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2] >= 170) return null;
    return c.map(function (v) { return ('0' + Math.round(v + (255 - v) * 0.82).toString(16)).slice(-2); }).join('').toUpperCase();
  }
  var white = function (h) { return /F{6}$/i.test(String(h || '')); }, INK = '3F3A36';
  function wbSheetJS(wb, f) {
    if (!wb || !wb.SheetNames || wb.__en || SKIP.test(f || '')) return;
    try { Object.defineProperty(wb, '__en', { value: 1 }); } catch (e) {}
    var used = {};
    wb.SheetNames = wb.SheetNames.map(function (nm) {
      var ws = wb.Sheets[nm]; if (!ws || SKIPSHEET[nm]) { used[nm.toLowerCase()] = 1; return nm; }
      for (var k in ws) {
        if (k[0] === '!') continue; var c = ws[k]; if (!c) continue;
        if (c.t === 's' && !c.f) { var v = en(c.v); if (v !== c.v) { c.v = v; delete c.w; delete c.r; delete c.h; } }
        var s = c.s, fg = s && s.fill && s.fill.fgColor, L = fg && light(fg.rgb);
        if (L) c.s = Object.assign({}, s, { fill: Object.assign({}, s.fill, { fgColor: { rgb: L } }), font: Object.assign({}, s.font, s.font && s.font.color && white(s.font.color.rgb) ? { color: { rgb: INK } } : {}) });
      }
      var n2 = sheetName(nm, used); used[n2.toLowerCase()] = 1;
      if (n2 !== nm) { wb.Sheets[n2] = ws; delete wb.Sheets[nm]; }
      return n2;
    });
  }
  function wbExcelJS(wb) {
    if (wb.__en) return; wb.__en = 1;
    var used = {}, map = [];
    wb.worksheets.forEach(function (ws) { var o = ws.name, v = sheetName(o, used); used[v.toLowerCase()] = 1; if (v !== o) { map.push([o, v]); ws.name = v; } });
    var ref = function (f) { map.forEach(function (m) { f = f.split("'" + m[0] + "'!").join("'" + m[1] + "'!"); }); return f; };
    wb.worksheets.forEach(function (ws) {
      ws.eachRow({ includeEmpty: false }, function (row) {
        row.eachCell({ includeEmpty: true }, function (c) {
          if (c.master && c.master !== c) return;
          var v = c.value;
          if (typeof v === 'string') { var t = en(v); if (t !== v) c.value = t; }
          else if (v && v.formula && map.length) { var g = ref(v.formula); if (g !== v.formula) c.value = Object.assign({}, v, { formula: g }); }
          else if (v && v.richText) c.value = { richText: v.richText.map(function (r) { return Object.assign({}, r, { text: en(r.text) }); }) };
        });
        row.eachCell({ includeEmpty: true }, function (c) {
          var fl = c.fill, L = fl && fl.type === 'pattern' && fl.fgColor && light(fl.fgColor.argb);
          if (!L) return;
          c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF' + L } };
          if (c.font && c.font.color && white(c.font.color.argb)) c.font = Object.assign({}, c.font, { color: { argb: 'FF' + INK } });
        });
      });
    });
  }
  function patchX(x) {
    if (!x || x.__xlen || typeof x.writeFile !== 'function') return x;
    var wf = x.writeFile, w = x.write;
    x.writeFile = function (wb, f, o) { try { wbSheetJS(wb, f); if (!SKIP.test(f || '')) f = file(f); } catch (e) { console.error(e); } return wf.call(this, wb, f, o); };
    if (w) x.write = function (wb, o) { try { wbSheetJS(wb); } catch (e) { console.error(e); } return w.call(this, wb, o); };
    try { Object.defineProperty(x, '__xlen', { value: 1 }); } catch (e) {}
    return x;
  }
  function patchE(x) {
    if (!x || x.__xlen || !x.Workbook) return x;
    var p = x.Workbook.prototype, d = Object.getOwnPropertyDescriptor(p, 'xlsx');
    if (d && d.get) Object.defineProperty(p, 'xlsx', { configurable: true, get: function () {
      var r = d.get.call(this), wb = this;
      if (r && !r.__xlen) { var wr = r.writeBuffer; r.__xlen = 1; r.writeBuffer = function () { try { if (!wb.__noen) wbExcelJS(wb); } catch (e) { console.error(e); } return wr.apply(r, arguments); }; }
      return r;
    } });
    try { Object.defineProperty(x, '__xlen', { value: 1 }); } catch (e) {}
    return x;
  }
  function watch(k, f) {
    var cur = window[k];
    try { Object.defineProperty(window, k, { configurable: true, enumerable: true, get: function () { return f(cur); }, set: function (v) { cur = v; } }); } catch (e) { f(cur); }
  }
  var X = window.XLEN = { tr: null, en: en, file: file, add: add, VN: VN,
    dict: function (vi, e) { for (var k in vi) if (typeof vi[k] === 'string' && typeof e[k] === 'string' && vi[k] && !/\{/.test(vi[k])) { var q = vi[k].trim().toLowerCase(); if (!(q in D)) D[q] = e[k]; } },
    tri: function (T, a, b) { for (var k in T) if (T[k] && typeof T[k][a] === 'string' && typeof T[k][b] === 'string') { var q = T[k][a].trim().toLowerCase(); if (!(q in D)) D[q] = T[k][b]; } } };
  watch('XLSX', patchX); watch('ExcelJS', patchE);
  // nút tải về sáng nhẹ (dl-glow.js nằm cạnh file này)
  try { var g = document.createElement('script'); g.src = (document.currentScript ? document.currentScript.src : '/assethome/xlsx-en.js').replace(/xlsx-en\.js.*/, 'dl-glow.js'); document.documentElement.appendChild(g); } catch (e) {}
})();
