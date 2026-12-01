# Changelog — Flashcard Pro

## [3.0.0] - 2026-12-01 (Meta 2026 Studio Rebuild)
### Sửa lỗi nghiêm trọng (P0)
- **Sửa lỗi không mở được trình sửa thẻ**: Loại bỏ `pointer-events: none` chặn thao tác click trên `.card-item .info`, đồng thời thêm nút **Sửa** và **Xóa** thẻ trực tiếp với hộp thoại xác nhận an toàn.
- **Sửa chế độ Lật thẻ (Flip)**: Cập nhật chính xác tiến độ phiên học, số câu đúng/sai, thống kê tổng kết và bổ sung hiệu ứng lật thẻ 3D `rotateY(180deg)` thực thụ.
- **Sửa Sao lưu & Khôi phục**: Nối sự kiện cho nút **Full JSON Backup**, hỗ trợ khôi phục toàn bộ bộ thẻ & tiến độ SRS, và giữ nguyên lịch sử ôn tập khi Import JSON từng bộ thẻ.
- **Sửa Auto-seed & Khởi tạo**: Nạp sẵn bộ thẻ mẫu ở lần mở đầu tiên mà không ghi đè bộ thẻ do người dùng chủ động xóa trống; ngăn lỗi gọi `init()` hai lần.
- **Sửa múi giờ & Phím tắt**: Chuẩn hóa chuỗi ngày liên tục (`Streak`) và biểu đồ lịch sử theo múi giờ địa phương `YYYY-MM-DD`; khóa phím tắt (`Space`, `1-4`, `S`, `Enter`) khi đang nhập ô tìm kiếm/thêm thẻ hoặc đang mở hộp thoại.
- **Sửa chế độ Gõ đáp án & Trắc nghiệm**: Từ chối chuỗi rỗng, không gắn số ngẫu nhiên vào đáp án nhiễu, và sửa lỗi hiển thị `"5 tuần"`.
- **Sửa bố cục Mobile**: Sắp xếp `#mobileTabs` đúng vùng grid dưới header, tích hợp nút quay về `in4` gọn vào trong `<header>` (hết đè logo).

### Nâng cấp chuẩn 2026
- **Thuật toán FSRS-5 thích ứng**: Cập nhật liên tục `stability`, `difficulty`, `retrievability`, mở rộng khoảng cách ôn tập tới 365 ngày.
- **Chế độ học thứ 4 — Ghép cặp (`Match Game`)**: Nối cặp thẻ tính giờ kèm bộ đếm Combo và kỷ lục cá nhân.
- **Đảo chiều học (`Sau → Trước`), Cloze `{{...}}` & Gợi ý chữ cái**: Linh hoạt ôn tập chủ động.
- **Bản đồ hoạt động Heatmap 90 ngày & Biểu đồ 7 ngày có số liệu chi tiết**.
- **Web Platform & PWA**: Zero-FOUC `color-scheme`, toàn bộ modal dùng `<dialog closedby="any">` gốc trình duyệt, icon SVG nội tuyến không phụ thuộc CDN Font Awesome, lazy-load `Mammoth.js` khi nhập `.docx`, UTF-8 BOM khi xuất CSV cho Excel, `manifest.webmanifest` và `sw.js`.
