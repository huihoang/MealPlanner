# Smart Meal Planner

App lên thực đơn cả tuần cho **một người**, theo tuổi, bệnh và mục tiêu của người đó. App tính dinh dưỡng, chi phí, ra danh sách đi chợ và gợi ý món từ đồ có trong tủ lạnh.

App chạy hoàn toàn trong trình duyệt: không có máy chủ, không cần tài khoản, dùng được khi mất mạng.

> Thông tin trong app để tham khảo, không thay chỉ định của bác sĩ.

## Dùng ngay

Mở **https://huihoang.github.io/MealPlanner/** trên điện thoại hoặc máy tính. Muốn cài như một app:

- **iPhone:** mở bằng Safari, bấm nút Chia sẻ, chọn "Thêm vào MH chính".
- **Android:** mở bằng Chrome, bấm ⋮, chọn "Thêm vào màn hình chính" hoặc "Cài đặt ứng dụng".

Dữ liệu nằm trên từng máy, không gửi đi đâu. Điện thoại và máy tính không tự đồng bộ với nhau, muốn chuyển thì dùng file sao lưu ở mục Hồ sơ.

## Chạy app

Cần Node 22 trở lên và pnpm.

```bash
pnpm install
pnpm dev        # mở http://localhost:5173
```

Bản hoàn chỉnh:

```bash
pnpm build      # ra thư mục dist/
pnpm preview    # xem thử bản vừa build
```

`dist/` là trang tĩnh, đặt lên chỗ nào chạy **https** cũng được. Muốn cài app lên điện thoại và dùng khi mất mạng thì phải mở qua https (hoặc `localhost`), đây là yêu cầu của trình duyệt.

Bản trên GitHub Pages tự cập nhật mỗi khi push lên `main`: [pages.yml](.github/workflows/pages.yml) chạy `pnpm check`, build rồi chép `dist/` sang nhánh `gh-pages`. Test hỏng thì trang giữ nguyên bản cũ.

## Các mục trong app

| Mục | Dùng để |
|---|---|
| Thực đơn | Tạo thực đơn 7 ngày, đổi món, sửa khẩu phần, đánh dấu đã nấu |
| Món ăn | 158 món có sẵn, bấm vào xem nguyên liệu và cách nấu. Thêm hoặc sửa món |
| Tủ lạnh | Nhập đồ đang có, app chỉ ra món nấu được và món còn thiếu 1–2 thứ |
| Đi chợ | Những gì còn phải mua, làm tròn theo bó, gói, 100 g. Tích vào là đồ được cộng vào tủ |
| Hồ sơ | Tuổi, cân nặng, bệnh, mục tiêu, dị ứng. Tải và nhập file sao lưu |

Dữ liệu nằm trong trình duyệt của máy đang dùng. Xoá dữ liệu trình duyệt là mất, nên thỉnh thoảng hãy tải file sao lưu ở mục Hồ sơ. Đổi máy thì nhập file đó ngay ở màn hình đầu tiên.

## Giới hạn cần biết

- Giá là ước lượng của người viết, không lấy từ bảng giá nào. Bấm vào tên nguyên liệu để sửa.
- App không tự lên thực đơn cho người có bệnh thận, đang mang thai, cho con bú, đang theo chế độ ăn bác sĩ chỉ định, trẻ có bệnh và trẻ dưới 6 tuổi.
- Nhóm dị ứng "hạt cây" không gồm dừa, nhóm "lúa mì" không gồm yến mạch. Cần tránh thì thêm từng thứ ở Hồ sơ.
- Dinh dưỡng tính trên nguyên liệu sống, chưa trừ hao hụt khi nấu.
- Mắm tôm và tôm khô chưa có số liệu dinh dưỡng đủ tin cậy, nên app không tự chọn món có hai thứ này. Bạn vẫn thêm được vào món của mình.
- Nguồn số liệu và các quy ước: [docs/data-sources.md](docs/data-sources.md).

## Kiểm tra

```bash
pnpm check      # kiểm kiểu dữ liệu + test đơn vị
pnpm e2e        # test trên trình duyệt thật, cỡ điện thoại và máy tính
```

Lần đầu chạy `pnpm e2e` cần tải trình duyệt: `pnpm exec playwright install chromium`.

## Sửa dữ liệu

| Muốn | Sửa ở |
|---|---|
| Thêm món có sẵn | [src/data/recipes/](src/data/recipes) |
| Thêm nguyên liệu, đổi giá mặc định | [src/data/ingredients.ts](src/data/ingredients.ts) |
| Đổi giới hạn theo bệnh, khẩu phần, hệ số | [src/domain/rules.ts](src/domain/rules.ts) |

Sau khi sửa hãy chạy `pnpm check`. Bộ test kiểm tra từng món có đủ dữ liệu, và thử tạo thực đơn cho cả 16 tổ hợp bệnh với nhiều độ tuổi, cân nặng, mục tiêu để chắc chắn không ngày nào vượt giới hạn.

## Cấu trúc

```
src/domain/   tính dinh dưỡng, luật theo bệnh, bộ lên thực đơn, danh sách đi chợ (hàm thuần, không dính giao diện)
src/data/     nguyên liệu và món có sẵn
src/store/    lưu trong trình duyệt, sao lưu
src/ui/       giao diện
tests/        test đơn vị (domain, data, store, ui) và test trình duyệt (e2e)
docs/         thiết kế, kế hoạch, nguồn số liệu
```
