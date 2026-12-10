# Tight Spot · Parking Mania

**[English](#english) · [Tiếng Việt](#tiếng-việt)**

**▶ Play / Chơi ngay: <https://alfrededison.github.io/Parking-Mania/>**

![Driving at golden hour with shops and an office behind the yard](docs/screenshots/drive-dusk.jpg)

---

## English

Tight Spot is a 3D car-parking practice simulator that runs in the browser. You build the scenario yourself: pick your car, place parked cars and obstacles on the yard, mark the bay, then drive in and get a score.

There is nothing to install and no build step. Every model and texture is generated in code when the page loads.

### What it does

- **Your car:** six body styles (city car, hatchback, saloon, SUV, pickup, panel van), each with adjustable length and width and a choice of paint.
- **Scenario editor:** drag parked cars, cones, bollards, barriers, walls, kerbs, pillars, planters and painted bay rows onto the yard. Rotate, duplicate, undo and redo. Six ready-made scenarios are included.
- **Driving:** keyboard, mouse or touch. Choose between easy gears and a P-R-N-D selector, with optional creep. The steering holds its angle when you let go of the keys.
- **Driver aids:** reversing camera, adjustable door mirrors, parking sensors and predicted-path lines.
- **Contact that matches what you see:** collisions use the real body outline with rounded corners, door mirrors at mirror height, and the tyres. A bumper passes over a low kerb; a tyre does not.
- **Scoring:** graded A+ to E on angle, centring, depth, contacts, cones, number of moves and time. Afterwards you can view the parked car from above or walk round it.
- **Day, golden hour and night** lighting.
- **English and Vietnamese** interface, switched with the EN / VI button.
- **Save and share:** scenarios are saved in the browser and can be exported as a text code.

### Screenshots

| | |
|---|---|
| ![Scenario editor](docs/screenshots/editor-vi.jpg) Scenario editor (Vietnamese interface) | ![Reversing with camera and mirrors](docs/screenshots/reversing-vi.jpg) Reversing with the camera and both mirrors |
| ![Result panel with the overhead view](docs/screenshots/result-vi.jpg) Result with the overhead view | ![Night](docs/screenshots/night.jpg) Night |
| ![Side view of the car](docs/screenshots/car-side.jpg) Close-up | |

### Controls

| Key | Action |
|---|---|
| `W` `S` or `↑` `↓` | Accelerate / brake (easy gears: forward / reverse) |
| `A` `D` or `←` `→` | Steer. The wheel holds where you leave it |
| `X` | Let go of the wheel: it unwinds as the car rolls |
| `Shift` | Gentle crawl and finer steering |
| `Space` | Handbrake. Finishes the attempt once inside the bay |
| `P` · `Q` `E` | Park · step the selector through P-R-N-D |
| `K` | Creep on / off |
| `C` `G` `M` | Camera · path guides · door mirrors |
| `R` · `Esc` · `H` | Restart · back to the editor · show the controls |
| Drag · scroll | Look around · zoom |

On a phone or tablet there is an on-screen steering wheel, pedals and gear selector.

### Run it locally

The game is plain static files. Serve the folder with any web server, for example:

```sh
python3 -m http.server 8000
```

Then open <http://localhost:8000>. Opening `index.html` straight from disk also works in most browsers.

It needs a browser with WebGL and an internet connection on first load, because three.js and the fonts come from public CDNs.

### How it is built

- `index.html`: page shell and all styles.
- `js/core.js`: maths, collision helpers, vehicle catalogue.
- `js/i18n.js`: English → Vietnamese dictionary and the translation helper.
- `js/textures.js`, `js/cars.js`, `js/props.js`, `js/world.js`: procedural textures, vehicles, obstacles, the yard, sky, lighting and post-processing.
- `js/scenario.js`, `js/editor.js`: scenario data, presets, share codes and the editor.
- `js/drive.js`: vehicle dynamics, contact, sensors, cameras, HUD, sound and scoring.
- `js/main.js`: start-up, mode switching, dialogs and input.

Rendering uses [three.js](https://threejs.org/) r128.

### Licence

[CC BY-NC-SA 4.0](LICENSE). In short:

- free to use, copy and modify;
- you must credit this project and link back to it;
- no commercial use;
- anything you build from it must be published under the same licence, with its source.

Because commercial use is not allowed, this is a share-alike, source-available licence, not an "open source" licence in the strict OSI sense. three.js (MIT) and the fonts (SIL OFL) are loaded from CDNs and keep their own licences.

---

## Tiếng Việt

Tight Spot là trò mô phỏng luyện đỗ xe 3D chạy ngay trên trình duyệt. Bạn tự dựng bài tập: chọn xe, đặt xe đang đỗ và chướng ngại vật lên sân, đánh dấu ô đỗ, rồi lái vào và nhận điểm.

Không cần cài đặt, không cần bước build. Mọi mô hình và hoạ tiết đều được tạo bằng mã khi trang tải xong.

### Tính năng

- **Xe của bạn:** sáu kiểu thân xe (xe cỡ nhỏ, hatchback, sedan, SUV, bán tải, xe van), chỉnh được chiều dài, chiều rộng và màu sơn.
- **Dựng tình huống:** kéo xe đang đỗ, cọc tiêu, trụ chắn, rào chắn, tường, bó vỉa, cột, bồn cây và các hàng vạch ô đỗ vào sân. Xoay, nhân đôi, hoàn tác và làm lại. Có sẵn sáu tình huống mẫu.
- **Lái xe:** bằng bàn phím, chuột hoặc cảm ứng. Chọn giữa số dễ và cần số P-R-N-D, có chế độ trườn. Vô lăng giữ nguyên góc khi bạn thả phím.
- **Hỗ trợ người lái:** camera lùi, gương chiếu hậu chỉnh được hướng, cảm biến đỗ xe và vạch dự đoán đường đi.
- **Va chạm đúng như hình thấy:** tính theo đường viền thật của thân xe với các góc bo tròn, gương ở đúng độ cao của gương, và lốp xe. Cản xe lướt qua phía trên bó vỉa thấp; lốp thì không.
- **Chấm điểm:** xếp loại từ A+ đến E theo góc lệch, căn giữa, độ sâu, va chạm, cọc đổ, số lượt tiến lùi và thời gian. Sau đó bạn có thể nhìn xe từ trên xuống hoặc đi một vòng quanh xe.
- **Ánh sáng** giữa trưa, hoàng hôn và ban đêm.
- **Giao diện tiếng Anh và tiếng Việt**, đổi bằng nút EN / VI.
- **Lưu và chia sẻ:** tình huống được lưu trong trình duyệt và có thể xuất thành một đoạn mã.

### Hình ảnh

Xem phần [Screenshots](#screenshots) ở trên: màn hình dựng sân, lùi xe với camera và hai gương, bảng kết quả với góc nhìn từ trên, cảnh ban đêm và cận cảnh xe.

### Điều khiển

| Phím | Tác dụng |
|---|---|
| `W` `S` hoặc `↑` `↓` | Tăng ga / phanh (số dễ: tiến / lùi) |
| `A` `D` hoặc `←` `→` | Đánh lái. Vô lăng giữ nguyên chỗ bạn thả |
| `X` | Buông vô lăng: tự trả lái khi xe lăn |
| `Shift` | Bò chậm và đánh lái tinh hơn |
| `Space` | Phanh tay. Kết thúc lượt khi xe đã vào ô |
| `P` · `Q` `E` | Về số P · gạt cần số qua P-R-N-D |
| `K` | Bật / tắt trườn |
| `C` `G` `M` | Camera · vạch dẫn · gương chiếu hậu |
| `R` · `Esc` · `H` | Làm lại · về màn hình dựng · xem phím điều khiển |
| Kéo · cuộn | Nhìn quanh · thu phóng |

Trên điện thoại hoặc máy tính bảng có sẵn vô lăng, bàn đạp và cần số trên màn hình.

### Chạy trên máy của bạn

Trò chơi chỉ gồm các tệp tĩnh. Hãy mở thư mục bằng bất kỳ máy chủ web nào, ví dụ:

```sh
python3 -m http.server 8000
```

Rồi mở <http://localhost:8000>. Mở thẳng tệp `index.html` cũng chạy được trên hầu hết trình duyệt.

Cần trình duyệt có WebGL và có kết nối mạng ở lần tải đầu, vì three.js và phông chữ được lấy từ CDN công cộng.

### Cấu trúc mã nguồn

- `index.html`: khung trang và toàn bộ CSS.
- `js/core.js`: toán học, hàm va chạm, danh mục xe.
- `js/i18n.js`: từ điển Anh → Việt và hàm dịch.
- `js/textures.js`, `js/cars.js`, `js/props.js`, `js/world.js`: hoạ tiết, xe, chướng ngại vật, sân, bầu trời, ánh sáng và hậu kỳ, tất cả tạo bằng mã.
- `js/scenario.js`, `js/editor.js`: dữ liệu tình huống, tình huống mẫu, mã chia sẻ và màn hình dựng.
- `js/drive.js`: động lực học xe, va chạm, cảm biến, camera, bảng hiển thị, âm thanh và chấm điểm.
- `js/main.js`: khởi động, chuyển chế độ, hộp thoại và nhập liệu.

Phần dựng hình dùng [three.js](https://threejs.org/) r128.

### Giấy phép

[CC BY-NC-SA 4.0](LICENSE). Tóm tắt:

- được dùng, sao chép và chỉnh sửa miễn phí;
- phải ghi nguồn và dẫn liên kết về dự án này;
- không được dùng cho mục đích thương mại;
- sản phẩm làm ra từ dự án này phải được công bố theo cùng giấy phép, kèm mã nguồn.

Vì cấm dùng thương mại nên đây là giấy phép chia sẻ tương tự, công khai mã nguồn, chứ không phải "mã nguồn mở" theo định nghĩa chặt của OSI. three.js (MIT) và các phông chữ (SIL OFL) được tải từ CDN và giữ giấy phép riêng của chúng.
