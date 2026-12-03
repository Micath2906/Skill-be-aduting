# Lá Chắn Sinh Tồn 18+ (Adulting Survival Copilot)

Web App di động "1 chạm" (Zero-Setup) dành cho tân sinh viên Việt Nam (18–22 tuổi) lần đầu tự lập tại đô thị.

## Cấu trúc dự án
- `adulting-survival-copilot/SKILL.md` & `references/`: Lõi tri thức (thuê trọ & bẫy cọc, việc làm lừa đảo, khám BHYT & đi lại, sơ cứu nửa đêm, chia ngân sách 3 hũ).
- `mini-app/`: Ứng dụng web thuần HTML/CSS/JS sẵn sàng deploy tĩnh (Netlify / GitHub Pages).
  - `index.html`, `styles.css`, `app.js`
  - `knowledge-bundle.js`: Bản đồng bộ kiến thức offline.
  - `qr.js`: Bộ tạo mã QR chuẩn Byte-mode hoạt động 100% offline.
  - `poster.js`: Bộ tạo Poster bỏ túi `9:16` Retina (`1080×1920px`).
- `netlify.toml`: Cấu hình deploy trực tiếp thư mục `mini-app/`.

## Chạy thử cục bộ
```bash
npx serve mini-app
# hoặc
python -m http.server 8080 --directory mini-app
```
