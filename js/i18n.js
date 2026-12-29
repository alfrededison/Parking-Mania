'use strict';
/* Parking Mania — languages. English text is the key; anything without an entry stays in English.
   {0}, {1} are filled in by TS.t(key, a, b).                                                  */
(function () {
  TS.LANGS = { en: 'English', vi: 'Tiếng Việt' };
  TS.lang = 'en';
  const VI = TS.VI = {
    // ---- top bar
    'Scenarios': 'Tình huống', 'Plan': 'Mặt bằng', 'Set-up': 'Thiết lập', 'Drive': 'Lái', 'Time': 'Thời gian', 'Moves': 'Lượt', 'Contacts': 'Va chạm',
    'Camera': 'Camera', 'Cam': 'Cam', 'Guides': 'Vạch dẫn', 'Path': 'Vạch', 'Mirrors': 'Gương', 'Other buttons': 'Các nút khác', 'Mirr': 'Gương', 'Align': 'Căn ô', 'Show or hide the bay alignment read-out': 'Ẩn hoặc hiện bảng căn ô đỗ', 'Easy gears': 'Số dễ', 'Restart': 'Làm lại', 'Edit': 'Sửa', 'Close': 'Đóng',
    'Undo': 'Hoàn tác', 'Redo': 'Làm lại', 'Undo (Ctrl+Z)': 'Hoàn tác (Ctrl+Z)', 'Redo (Ctrl+Shift+Z)': 'Làm lại (Ctrl+Shift+Z)', 'Look straight down': 'Nhìn thẳng từ trên xuống', 'Tilted view': 'Góc nhìn nghiêng',
    'Change camera': 'Đổi camera', 'Predicted path lines': 'Vạch dự đoán đường đi', 'Door mirror views': 'Hình ảnh gương chiếu hậu',
    'Switch between easy controls and a P-R-N-D selector': 'Chuyển giữa điều khiển dễ và cần số P-R-N-D', 'Sound': 'Âm thanh', 'Controls (H)': 'Điều khiển (H)', 'Controls': 'Điều khiển',
    'Start this attempt again': 'Bắt đầu lại lượt này', 'Back to the editor': 'Về màn hình dựng', 'Scenario name': 'Tên tình huống', '3D view of the practice yard': 'Hình 3D của sân tập',
    'Language': 'Ngôn ngữ',
    // ---- loading, title and settings
    'Loading': 'Đang tải', 'Laying the tarmac': 'Đang trải nhựa mặt sân', 'Parking the cars': 'Đang xếp xe vào bãi', 'Painting the lines': 'Đang kẻ vạch', 'Switching on the lights': 'Đang bật đèn', 'Ready': 'Sẵn sàng',
    'Something went wrong while building the yard. Reload the page to try again.': 'Có lỗi khi dựng sân tập. Hãy tải lại trang để thử lại.',
    'Parking practice simulator': 'Mô phỏng luyện đỗ xe', 'Build the car park. Pick the car. Get it in the bay.': 'Dựng bãi xe. Chọn xe. Đưa xe vào ô.',
    'Start driving': 'Bắt đầu lái', 'Build a scenario': 'Dựng tình huống', 'Settings': 'Cài đặt', 'Scenario': 'Tình huống', 'Change': 'Đổi', 'Menu': 'Trình đơn',
    'Display and sound': 'Hiển thị và âm thanh', 'On-screen panels': 'Bảng trên màn hình',
    'Fade the controls and gauges so they hide less of the yard. The one you touch brightens while you hold it. The top bar, the mirrors and the rear camera stay clear.': 'Làm mờ nút điều khiển và đồng hồ để đỡ che bãi xe. Nút nào bạn đang chạm sẽ hiện rõ lại. Thanh trên cùng, gương và camera lùi luôn rõ.',
    'Install app': 'Cài ứng dụng', 'Add Parking Mania to your home screen': 'Thêm Parking Mania vào màn hình chính',
    'Installed. Open Parking Mania from your home screen.': 'Đã cài xong. Mở Parking Mania từ màn hình chính.',
    'Tap the Share button: the square with an arrow pointing up. On newer iPhones it sits under the ⋯ button.': 'Chạm nút Chia sẻ: hình vuông có mũi tên chỉ lên. Trên iPhone đời mới, nút này nằm trong nút ⋯.',
    'Scroll down and choose “Add to Home Screen”, then tap Add.': 'Kéo xuống, chọn “Thêm vào MH chính”, rồi chạm Thêm.',
    'In Safari, open the File menu and choose “Add to Dock”.': 'Trong Safari, mở menu Tệp và chọn “Thêm vào Dock”.',
    'Open the browser menu (⋮) and choose “Install app” or “Add to Home screen”.': 'Mở menu trình duyệt (⋮) và chọn “Cài đặt ứng dụng” hoặc “Thêm vào Màn hình chính”.',
    'Parking Mania then opens from its own icon without the browser bars, and plays without a connection once it has loaded.': 'Từ đó Parking Mania mở bằng biểu tượng riêng, không còn thanh trình duyệt, và chơi được cả khi mất mạng sau lần tải đầu.',
    'Driving': 'Lái xe', 'Graphics': 'Đồ hoạ', 'Auto': 'Tự động', 'High': 'Cao', 'Medium': 'Vừa', 'Low': 'Thấp',
    'Custom': 'Tuỳ chỉnh', 'Advanced graphics': 'Đồ hoạ nâng cao', 'Every frame': 'Mọi khung hình', 'In turn': 'Luân phiên',
    'Auto tries the presets for a few seconds and keeps the best one this device runs smoothly. Only High mirrors the scene in wet ground and lights every lamp. Low is for slower machines. Under Advanced you can set each part yourself.': 'Tự động thử các mức trong vài giây rồi giữ mức cao nhất mà máy này vẫn chạy mượt. Chỉ mức cao mới soi gương cảnh vật trên mặt đường ướt và bật đủ mọi đèn. Mức thấp dành cho máy yếu. Trong phần nâng cao, bạn có thể tự chỉnh từng phần.',
    'Checking what this device can do…': 'Đang kiểm tra sức máy…', 'Calibrating graphics…': 'Đang hiệu chỉnh đồ hoạ…', 'Your own mix of the settings under Advanced.': 'Kết hợp riêng của bạn trong phần nâng cao.',
    'Auto chose {0} for this device.': 'Tự động đã chọn mức {0} cho máy này.', 'Graphics set to {0} for this device': 'Đồ hoạ đã đặt ở mức {0} cho máy này',
    'Resolution': 'Độ phân giải', 'How finely the picture is drawn on sharp screens. It costs more than anything else.': 'Độ mịn của hình trên màn hình sắc nét. Đây là phần tốn sức máy nhất.',
    'Dynamic resolution': 'Độ phân giải động', 'Softens the picture while the frame rate is low, and sharpens it again when there is room.': 'Làm mềm hình khi số khung hình thấp, rồi làm nét lại khi máy dư sức.',
    'Effects': 'Hiệu ứng', 'Soft shading where things meet, a glow round bright lights, haze in the distance and colour grading.': 'Bóng mềm ở chỗ các vật chạm nhau, quầng sáng quanh đèn, sương mờ ở xa và chỉnh màu.',
    'Shadows': 'Bóng đổ', 'High: sharp, redrawn every frame. Medium: redrawn every other frame. Low: soft, drawn once and kept.': 'Cao: sắc nét, vẽ lại mỗi khung hình. Vừa: vẽ lại cách một khung hình. Thấp: mềm, vẽ một lần rồi giữ nguyên.',
    'Wet-ground reflections': 'Phản chiếu mặt đường ướt', 'In the rain, wet tarmac mirrors the cars and buildings. That draws the whole scene a second time.': 'Khi mưa, mặt đường ướt soi bóng xe và nhà cửa. Việc này phải vẽ toàn cảnh thêm một lần nữa.',
    'Lamps lit': 'Số đèn sân bật', 'At night, how many of the lamps nearest the car are lit. Below four, the headlights shine as one beam.': 'Lúc tối, số đèn sân gần xe nhất được bật. Dưới bốn đèn, đèn pha xe gộp thành một luồng.',
    'Car detail': 'Chi tiết xe', 'Low: coarser bodies and wheels, and parked cars with dark glass and no clear coat.': 'Thấp: thân xe và bánh xe thô hơn, xe đỗ có kính tối và không có lớp sơn bóng.',
    'Mirrors and rear camera': 'Gương và camera lùi', 'Every mirror picture draws the scene again. In turn refreshes only one of them each frame.': 'Mỗi hình trong gương phải vẽ lại cảnh. Luân phiên: mỗi khung hình chỉ làm mới một hình.',
    'Show frame rate': 'Hiện số khung hình (FPS)',
    'Gearbox': 'Hộp số', 'Easy gears: W goes forward, S reverses. P-R-N-D: you pick the gear yourself.': 'Số dễ: W để tiến, S để lùi. P-R-N-D: bạn tự chọn số.',
    'Already in R. Press P to park and finish': 'Đang ở số R. Bấm P để đỗ và kết thúc', 'Creep mode': 'Di chuyển chậm',
    'Park automatically': 'Tự nhận kết quả', 'Stand still inside the lines for two seconds and the car parks itself, without P. After a pass the next ready-made scenario follows; touch anything to stay.': 'Đứng yên trong vạch hai giây là tự về P và chấm điểm, không cần bấm P. Nếu đạt thì tự sang tình huống có sẵn tiếp theo; chạm vào bất cứ đâu để ở lại.',
    'Inside the lines. Hold still: parking…': 'Đã trong vạch. Giữ yên: đang đỗ…', 'Inside the lines. Stop and hold still to finish': 'Đã trong vạch. Dừng và giữ yên để kết thúc',
    'With Park automatically on in Settings there is no need for P: stand still inside the lines for two seconds and the attempt is scored. A real steering wheel and pedals can be set up there too.': 'Bật Tự nhận kết quả trong Cài đặt thì không cần bấm P: đứng yên trong vạch hai giây là được chấm điểm. Vô lăng và bàn đạp thật cũng được thiết lập ở đó.',
    'Guides at': 'Vị trí vạch dẫn', 'The end you drive towards': 'Phía xe đang đi', 'Both ends': 'Cả hai đầu', 'Both ends: the front path stays in view while you reverse, so you can see which way the wheels point.': 'Cả hai đầu: vạch phía trước vẫn hiện khi lùi, để bạn thấy bánh xe đang hướng về đâu.',
    // ---- a real wheel and pedals
    'Wheel and pedals': 'Vô lăng và bàn đạp', 'Set up': 'Thiết lập', 'Set up again': 'Thiết lập lại', 'Remove': 'Gỡ', 'Start': 'Bắt đầu', 'Start over': 'Làm lại từ đầu', 'Back': 'Quay lại', 'Skip': 'Bỏ qua', 'Steering': 'Lái',
    'This browser cannot read a steering wheel.': 'Trình duyệt này không đọc được vô lăng.', '{0} is set up.': 'Đã thiết lập {0}.', '{0} is set up, but not plugged in or not touched yet.': 'Đã thiết lập {0}, nhưng chưa cắm hoặc chưa chạm vào.',
    'Use a real wheel and pedals, such as a Logitech G29. No force feedback.': 'Dùng vô lăng và bàn đạp thật, ví dụ Logitech G29. Không có phản hồi lực.',
    'Plug the wheel in, turn it a little and press every pedal once, so the browser can see them. Then let go of everything and press Start.': 'Cắm vô lăng, xoay nhẹ và đạp mỗi bàn đạp một lần để trình duyệt nhận ra. Sau đó thả hết ra rồi bấm Bắt đầu.',
    'No wheel found yet': 'Chưa thấy vô lăng nào', 'Turn the wheel left, as far as you want full lock to be, and hold it there': 'Xoay vô lăng sang trái, đến mức bạn muốn coi là hết lái, rồi giữ yên',
    'Now turn it right just as far, and hold it there': 'Giờ xoay sang phải một khoảng tương tự, rồi giữ yên', 'Press the accelerator all the way down, then let it go': 'Đạp hết chân ga rồi thả ra', 'Press the brake all the way down, then let it go': 'Đạp hết chân phanh rồi thả ra',
    'Pull the paddle or press the button for D (drive)': 'Gạt lẫy hoặc bấm nút bạn muốn dùng cho số D (tiến)', 'Pull the paddle or press the button for R (reverse)': 'Gạt lẫy hoặc bấm nút bạn muốn dùng cho số R (lùi)', 'Press the button for P (park and finish)': 'Bấm nút bạn muốn dùng cho số P (đỗ và kết thúc)',
    'Try it: turn the wheel and press the pedals. If a bar moves the wrong way, start over.': 'Thử xem: xoay vô lăng và đạp các bàn đạp. Nếu thanh nào chạy ngược thì làm lại từ đầu.',
    '{0} connected': 'Đã kết nối {0}', '{0} connected. Set it up under Settings, Wheel and pedals': 'Đã kết nối {0}. Thiết lập trong Cài đặt, mục Vô lăng và bàn đạp',
    'In D or R the car rolls slowly by itself until you brake. K switches it while you drive.': 'Ở số D hoặc R xe tự lăn chậm cho đến khi bạn phanh. Đang lái thì bấm K để bật hoặc tắt.', 'Path guides': 'Vạch dẫn', 'Door mirrors': 'Gương chiếu hậu',
    'Chase': 'Bám đuôi', 'Raised': 'Trên cao', 'Top-down': 'Từ trên xuống', 'Driver’s seat': 'Ghế lái', 'Full screen': 'Toàn màn hình', 'Full screen (F)': 'Toàn màn hình (F)', 'Steering wheel': 'Vô-lăng', 'On the left': 'Bên trái', 'On the right': 'Bên phải',
    'Which side of the car you sit on. It shows from the driver’s seat.': 'Bạn ngồi bên nào của xe. Thấy rõ khi nhìn từ ghế lái.',
    'Driver’s seat. Drag to look round, drag a mirror to aim it, hold B to look back': 'Ghế lái. Kéo để nhìn quanh, kéo gương để chỉnh, giữ B để ngoái nhìn phía sau',
    'In the driver’s seat: hold to look back over your shoulder': 'Ở ghế lái: giữ để ngoái nhìn qua vai',
    'Turn your head': 'Ngoái đầu', 'Look out of the left window': 'Nhìn cửa sổ trái', 'Look out of the left window (1)': 'Nhìn cửa sổ trái (1)',
    'Look ahead': 'Nhìn phía trước', 'Look ahead (2)': 'Nhìn phía trước (2)', 'Look out of the right window': 'Nhìn cửa sổ phải', 'Look out of the right window (3)': 'Nhìn cửa sổ phải (3)',
    'In the driver’s seat: look out of the left window, ahead, out of the right window': 'Ở ghế lái: nhìn cửa sổ trái, nhìn phía trước, nhìn cửa sổ phải',
    'Every camera stays where you leave it, zoom included, when you change camera, start again or come back another day. In the driver’s seat the arrows at the bottom, or 1, 2 and 3, turn your head to the left window, ahead and the right window. Nudge the view while you are there and the button brings you back to it next time. Double-click the picture to put a view back.': 'Mỗi camera giữ nguyên góc nhìn và mức zoom bạn để lại, kể cả khi đổi camera, làm lại hay hôm sau mở lại. Ở ghế lái, các mũi tên phía dưới, hoặc phím 1, 2, 3, giúp ngoái đầu nhìn cửa sổ trái, phía trước và cửa sổ phải. Chỉnh nhẹ góc nhìn khi đang ở đó thì lần sau nút sẽ đưa bạn về đúng chỗ ấy. Bấm đúp vào hình để đặt lại góc nhìn.',
    'On a phone or tablet you get a steering wheel under your left thumb, pedals under your right, and the gear selector above the wheel, or beside it with the phone on its side. The full-screen button turns the game on its side to fill the screen.': 'Trên điện thoại hoặc máy tính bảng, vô lăng nằm dưới ngón cái trái, bàn đạp dưới ngón cái phải, và cần số ở phía trên vô lăng, hoặc ở cạnh vô lăng khi điện thoại nằm ngang. Nút toàn màn hình xoay ngang trò chơi cho vừa kín màn hình.',
    // ---- editor
    'Place': 'Đặt', 'My car': 'Xe tôi', 'Target': 'Ô đích', 'Your car': 'Xe của bạn', 'Selected': 'Đang chọn', 'Yard': 'Sân', 'Park here': 'Đỗ ở đây', 'Objects to place': 'Vật để đặt',
    'Target bay': 'Ô đỗ đích', 'Parked car': 'Xe đang đỗ', 'Cone': 'Cọc tiêu', 'Bollard': 'Trụ chắn', 'Barrier': 'Rào chắn', 'Wall': 'Tường', 'Kerb / pavement': 'Bó vỉa / vỉa hè', 'Kerb': 'Bó vỉa',
    'Pillar': 'Cột', 'Planter': 'Bồn cây', 'Bay markings': 'Vạch ô đỗ', 'Bays': 'Ô đỗ', 'Yard kerb': 'Bó vỉa sân', 'Add {0}': 'Thêm {0}',
    'City car': 'Xe cỡ nhỏ', 'Hatchback': 'Hatchback', 'Saloon': 'Sedan', 'SUV': 'SUV', 'Pickup': 'Bán tải', 'Panel van': 'Xe van', 'Van': 'Xe van',
    'Short, narrow, turns on the spot': 'Ngắn, hẹp, quay đầu tại chỗ', 'The everyday family five-door': 'Xe gia đình năm cửa thường ngày', 'Long boot you cannot see': 'Cốp dài mà bạn không nhìn thấy',
    'Tall and wide, with fat pillars': 'Cao, rộng, cột xe dày', 'Long wheelbase, lazy steering': 'Trục cơ sở dài, lái chậm', 'No rear window. Mirrors only': 'Không có kính sau. Chỉ nhìn bằng gương',
    'Length': 'Chiều dài', 'Width': 'Chiều rộng', 'Wheelbase': 'Trục cơ sở', 'Turning circle': 'Vòng quay', 'Full lock': 'Đánh hết lái', 'Paint': 'Màu sơn',
    'Signal red': 'Đỏ tín hiệu', 'Harbour blue': 'Xanh bến cảng', 'Chalk white': 'Trắng phấn', 'Gunmetal': 'Xám thép', 'Taxi yellow': 'Vàng taxi', 'Racing green': 'Xanh lục đua',
    'Silver': 'Bạc', 'Jet black': 'Đen tuyền', 'Burnt orange': 'Cam cháy', 'Glacier teal': 'Xanh băng',
    
    'Rotation': 'Góc xoay', 'Flip 180°': 'Lật 180°', 'Body': 'Kiểu xe', 'Bay width': 'Rộng ô', 'Bay length': 'Dài ô', 'Bay depth': 'Sâu ô', 'Angle': 'Góc',
    'Your car does not fit this bay. Make it bigger or pick a smaller car.': 'Xe của bạn không vừa ô này. Hãy nới ô rộng ra hoặc chọn xe nhỏ hơn.',
    'Room around your car: {0} each side, {1} each end.': 'Khoảng trống quanh xe: mỗi bên {0}, mỗi đầu {1}.',
    'Snug fit': 'Vừa khít', '25 cm each side': 'Mỗi bên 25 cm', 'Standard bay': 'Ô chuẩn', 'White': 'Trắng', 'Yellow': 'Vàng', 'Numbers': 'Số ô', 'On': 'Bật', 'Off': 'Tắt',
    'Depth': 'Sâu', 'Deeper than 0.7 m becomes a paved island.': 'Sâu hơn 0,7 m sẽ thành đảo lát gạch.', 'Colour': 'Màu', 'Red': 'Đỏ',
    'This is where you start, and which way you face. Change the car itself under “Your car”.': 'Đây là chỗ xuất phát và hướng đầu xe. Đổi xe ở mục “Xe của bạn”.',
    'Duplicate': 'Nhân đôi', 'Delete': 'Xoá', 'Light': 'Ánh sáng', 'Weather': 'Thời tiết', 'Dry': 'Khô ráo', 'Rain': 'Mưa', 'Midday': 'Giữa trưa', 'Golden hour': 'Hoàng hôn', 'Night': 'Ban đêm', 'Snapping': 'Bắt lưới', 'Free': 'Tự do',
    'Drag to move · drag the round handle to rotate': 'Kéo để di chuyển · kéo núm tròn để xoay',
    'Drag to move · round handle or Q / E to rotate · arrows nudge · Ctrl+D duplicate · Del remove': 'Kéo để di chuyển · núm tròn hoặc Q / E để xoay · phím mũi tên để nhích · Ctrl+D nhân đôi · Del xoá',
    'Tap an object to select · drag the ground to pan · two fingers: pinch to zoom, twist to turn, slide up or down to tilt': 'Chạm vào vật để chọn · kéo mặt sân để dời · hai ngón: chụm để thu phóng, vặn để xoay, vuốt lên xuống để nghiêng',
    'Drag objects in from the left · drag the ground to pan · right-drag to orbit · scroll to zoom': 'Kéo vật từ bên trái vào · kéo mặt sân để dời · kéo chuột phải để xoay · cuộn để thu phóng',
    'Your car starts inside the {0}. Move one of them first.': 'Xe của bạn đang chồng lên {0}. Hãy dời một trong hai trước.',
    'The target bay is smaller than your car. Resize it first.': 'Ô đích nhỏ hơn xe của bạn. Hãy chỉnh lại kích thước ô trước.',
    'Untitled yard': 'Sân chưa đặt tên', 'My practice yard': 'Sân tập của tôi',
    // ---- scenarios
    'Reverse into a bay': 'Lùi vào ô đỗ', 'One free space in a full row. Swing wide, then back in between two cars.': 'Một ô trống giữa hàng xe kín. Đánh vòng rộng rồi lùi vào giữa hai xe.',
    'Parallel park at the kerb': 'Đỗ song song sát lề', 'A gap about one and a half car lengths long. Pull alongside the front car and reverse in.': 'Khoảng trống dài chừng một xe rưỡi. Tiến ngang xe phía trước rồi lùi vào.',
    'Angled bays, nose in': 'Ô đỗ chéo, tiến đầu vào', 'Sixty-degree bays. Easy to enter, easy to end up crooked.': 'Ô chéo sáu mươi độ. Dễ vào, cũng dễ bị lệch.',
    'Multi-storey squeeze': 'Bãi tầng chật hẹp', 'Narrow bays, concrete pillars and a wall behind you. Mind the corners.': 'Ô hẹp, cột bê tông và bức tường phía sau. Coi chừng các góc xe.',
    'Driving-test cone box': 'Sa hình cọc tiêu', 'Slalom through the cones, then reverse into the coned box without touching one.': 'Lượn qua các cọc tiêu rồi lùi vào ô cọc mà không chạm cọc nào.',
    'Down to the basement': 'Xuống hầm gửi xe', 'Down a walled ramp, round the end of the row between the pillars, then back a big SUV into the one space left on the far aisle.': 'Xuống dốc giữa hai bức tường, vòng qua đầu dãy xe giữa các cột, rồi lùi chiếc SUV to vào ô trống duy nhất ở làn trong cùng.',
    'Loading dock at night': 'Bến bốc hàng ban đêm', 'Swing a van across a shallow yard and back it square onto the dock between two others. The dock is a metre high and does not give.': 'Quay đầu xe van trong sân nông rồi lùi thật thẳng vào bến giữa hai xe khác. Bến cao hơn một mét và không nhường ai.',
    'Steep street, reverse uphill': 'Phố dốc đứng, lùi ngược dốc', 'Fifteen per cent, in the rain, from the top. Roll down past the gap, then climb backwards into it. Too little throttle and you slide away; too much and you meet the car behind.': 'Dốc mười lăm phần trăm, trời mưa, đi từ trên xuống. Thả xe qua khỏi chỗ trống rồi lùi ngược dốc vào. Ga ít thì tuột, ga nhiều thì đụng xe phía sau.',
    'Last car onto the ferry': 'Chiếc xe cuối cùng lên phà', 'Up the ramp, over the sill and down the middle lane, with about twenty centimetres beyond each mirror. Line up on the quay: there is no straightening up once you are in. Back on: the crew wants every nose facing the shore.': 'Lên cầu dẫn, qua mép sàn rồi vào làn giữa, hai bên gương chỉ còn chừng hai mươi phân. Căn thẳng từ trên bến, vào trong rồi thì hết chỗ sửa. Phải lùi lên: nhân viên phà muốn xe nào cũng quay đầu ra bờ.',
    'Through the flower market': 'Len qua chợ hoa Tết', 'The week before Tết. Thread a pickup down a winding lane of flower tubs, a hand or two clear on each side, then reverse in between the growers’ trucks.': 'Tuần giáp Tết. Lái xe bán tải len theo lối đi uốn lượn giữa các chậu hoa, mỗi bên chỉ hở một hai gang tay, rồi lùi vào giữa mấy xe của nhà vườn.',
    'Parking direction': 'Hướng đỗ', 'Either way': 'Tự do', 'As the arrow': 'Theo mũi tên', 'The car’s nose must point the way of the arrow. Flip 180° turns the arrow round.': 'Mũi xe phải quay theo mũi tên. Bấm Lật 180° để đảo chiều mũi tên.',
    'Wrong way round. Turn the car so its nose points the way of the arrow': 'Đỗ ngược chiều rồi. Hãy quay đầu xe theo mũi tên', 'Wrong way round: follow the arrow': 'Ngược chiều: quay đầu theo mũi tên', 'Parked the wrong way round': 'Đỗ ngược chiều',
    'Direction': 'Hướng', 'Nose pointing against the arrow': 'Mũi xe ngược chiều mũi tên', 'In the bay, but the wrong way round. Restart and point the nose the way of the arrow.': 'Đã vào ô nhưng đỗ ngược chiều. Làm lại và quay đầu xe theo mũi tên nhé.',
    'Empty yard': 'Sân trống', 'Just your car and a bay. Build whatever you need to practise.': 'Chỉ có xe của bạn và một ô đỗ. Tự dựng bài tập bạn cần.',
    'Adjust': 'Chỉnh', 'Rotate left 90°': 'Xoay trái 90°', 'Rotate right 90°': 'Xoay phải 90°', 'Deselect': 'Bỏ chọn', 'Ready-made': 'Có sẵn', 'Open now': 'Đang mở', 'Your scenarios': 'Tình huống của bạn', '1 parked car': '1 xe đang đỗ', '{0} parked cars': '{0} xe đang đỗ', 'Saved {0}': 'Lưu {0}', 'Delete?': 'Xoá thật?', 'Changed': 'Đã sửa', ' (edited)': ' (đã sửa)', 'Save this scenario': 'Lưu tình huống này', 'Name to save under': 'Tên để lưu', 'Save': 'Lưu', 'Replace?': 'Ghi đè?', 'Saved in this browser': 'Đã lưu trong trình duyệt này', 'Nothing saved yet.': 'Chưa lưu gì.', 'Load': 'Mở', 'Save “{0}”': 'Lưu “{0}”',
    // ---- replays
    'Replays': 'Xem lại', 'Replay': 'Xem lại', 'Save replay': 'Lưu xem lại', 'Saved': 'Đã lưu', 'Watch': 'Xem', 'Watch again': 'Xem lần nữa', 'Exit': 'Thoát', 'Play': 'Phát', 'Pause': 'Tạm dừng', 'From the start': 'Từ đầu',
    'Saved. Watch it from Replays on the title screen.': 'Đã lưu. Xem lại ở mục Xem lại trên màn hình chính.', 'This browser would not store the replay.': 'Trình duyệt không lưu được lượt này.', 'This browser would not open the saved replays.': 'Trình duyệt không mở được các lượt đã lưu.', 'This browser would not delete the replay.': 'Trình duyệt không xoá được lượt này.',
    'Too long to save: a replay keeps up to 15 minutes': 'Quá dài để lưu: mỗi lượt xem lại tối đa 15 phút', 'Save this attempt to watch it again from the title screen': 'Lưu lượt này để xem lại từ màn hình chính',
    'No attempts saved yet. Save one from the result after you park.': 'Chưa lưu lượt nào. Hãy lưu từ bảng điểm sau khi đỗ xong.', 'Saved attempts stay in this browser only. The newest 20 are kept.': 'Các lượt đã lưu chỉ nằm trong trình duyệt này. Giữ 20 lượt mới nhất.',
    'End of the recording': 'Hết đoạn ghi',
    'Saved. It stays in this browser only; use a code to move it elsewhere.': 'Đã lưu. Chỉ lưu trong trình duyệt này; dùng mã để mang sang nơi khác.',
    'This browser would not store it. Copy the code below instead.': 'Trình duyệt này không lưu được. Hãy sao chép mã bên dưới.',
    'Share as a code': 'Chia sẻ bằng mã', 'Code for this scenario': 'Mã của tình huống này', 'Copy code': 'Sao chép mã', 'Copied.': 'Đã sao chép.',
    'Select the text above and copy it by hand.': 'Hãy chọn đoạn mã ở trên rồi tự sao chép.', 'Paste a code that starts with TS1.': 'Dán mã bắt đầu bằng TS1.', 'Paste a scenario code': 'Dán mã tình huống',
    'Load a code': 'Mở bằng mã', 'Load code': 'Mở mã', 'That code is damaged. Copy the whole thing and try again.': 'Mã này bị hỏng. Hãy sao chép toàn bộ rồi thử lại.',
    'That is not a Parking Mania code. Codes start with "TS1."': 'Đây không phải mã Parking Mania. Mã bắt đầu bằng "TS1."',
    // ---- driving HUD
    'Rear camera': 'Camera lùi', 'Left mirror': 'Gương trái', 'Right mirror': 'Gương phải', 'Drag to tilt': 'Kéo để nghiêng', 'Drag to aim': 'Kéo để chỉnh',
    'Drag up or down to tilt. Double-click to reset': 'Kéo lên hoặc xuống để nghiêng. Bấm đúp để đặt lại', 'Drag to aim. Double-click to reset': 'Kéo để chỉnh. Bấm đúp để đặt lại',
    'Gear selector': 'Cần số', 'Park (P)': 'Đỗ (P)', 'Reverse (Q / E)': 'Số lùi (Q / E)', 'Neutral (Q / E)': 'Số mo (Q / E)', 'Drive (Q / E)': 'Số tiến (Q / E)', 'Creep': 'Đi chậm',
    'Creep: in D or R the car rolls slowly by itself until you brake (K)': 'Di chuyển chậm: ở số D hoặc R xe tự lăn chậm cho đến khi bạn phanh (K)',
    'Bay alignment': 'Căn ô đỗ', 'Side': 'Ngang', 'Nearest': 'Gần nhất', 'Clear': 'Trống', 'Touching': 'Chạm', '{0} m to bay': 'Còn {0} m', 'Brk': 'Ph', 'Gas': 'Ga', 'Brake': 'Phanh',
    'Parked': 'Đã đỗ', 'Inside the lines. Select P to finish': 'Đã trong vạch. Về số P để kết thúc', 'Inside the lines. Stop, then select P': 'Đã trong vạch. Dừng lại rồi về số P',
    'Not fully inside the bay': 'Chưa nằm trọn trong ô', 'R ': 'P ', 'L ': 'T ',
    'Forward / reverse (brakes first)': 'Tiến / lùi (phanh trước)', 'Gas / brake': 'Ga / phanh', 'Gear selector up / down': 'Gạt cần số lên / xuống',
    'Steer. The wheel holds where you leave it': 'Đánh lái. Vô lăng giữ nguyên chỗ bạn thả', 'Let go: the wheel unwinds as you roll': 'Buông lái: vô lăng tự trả khi xe lăn',
    'Hold for a gentle crawl': 'Giữ để bò thật chậm', 'Handbrake': 'Phanh tay', 'Park and finish': 'Về P và kết thúc lượt',
    'Creep on / off': 'Bật / tắt di chuyển chậm', 'Look around. Scroll to zoom': 'Nhìn quanh. Cuộn để thu phóng', 'Drag': 'Kéo',
    // ---- messages while driving
    'Stop before selecting P': 'Dừng hẳn rồi mới về P', 'Stop before changing gear': 'Dừng hẳn rồi mới đổi số', 'Creep on: in D or R the car rolls by itself. Press Brake to stop': 'Bật di chuyển chậm: ở D hoặc R xe tự lăn. Đạp phanh để dừng', 'Driver’s seat. Drag to look round, drag a mirror to aim it': 'Ghế lái. Kéo để nhìn quanh, kéo gương để chỉnh', 'Drive. Release the brake and it creeps': 'Số D. Nhả phanh là xe tự di chuyển chậm', 'Reverse. Release the brake and it creeps': 'Số R. Nhả phanh là xe tự di chuyển chậm',
    'Creep on: in D or R the car rolls by itself. Space brakes': 'Bật di chuyển chậm: ở D hoặc R xe tự lăn. Space để phanh', 'Creep on: in D or R the car rolls by itself. S or Space brakes': 'Bật di chuyển chậm: ở D hoặc R xe tự lăn. S hoặc Space để phanh',
    'Creep off: the car waits for the accelerator': 'Tắt di chuyển chậm: xe đứng yên chờ đạp ga', 'Mirrors on. Drag a mirror to aim it': 'Bật gương. Kéo gương để chỉnh',
    'Tyre touched the kerb': 'Lốp chạm bó vỉa', 'Cone knocked over': 'Đổ cọc tiêu',
    'Your mirror clipped the {0} at {1} km/h': 'Gương của bạn quẹt vào {0} ở {1} km/h', 'You clipped the mirror of the {0} at {1} km/h': 'Bạn quẹt vào gương của {0} ở {1} km/h', 'Contact with the {0} at {1} km/h': 'Va chạm với {0} ở {1} km/h',
    'Chase camera': 'Camera bám đuôi', 'High three-quarter camera': 'Camera chéo trên cao', 'Top-down camera': 'Camera từ trên xuống', 'Rear camera reset': 'Đã đặt lại camera lùi', 'Mirror reset': 'Đã đặt lại gương',
    'Path guides on': 'Bật vạch dẫn', 'Path guides off': 'Tắt vạch dẫn', 'Wheel released': 'Đã buông lái', 'Wheel released: it unwinds as you roll': 'Đã buông lái: vô lăng tự trả khi xe lăn',
    'Easy gears: W goes forward, S reverses': 'Số dễ: W để tiến, S để lùi', 'Selector: click P R N D, or step with Q and E': 'Cần số: bấm P R N D, hoặc gạt bằng Q và E',
    // ---- result
    'From above': 'Nhìn từ trên', 'Walk round': 'Đi quanh xe', 'Drag to look around the car. Scroll or pinch to zoom.': 'Kéo để nhìn quanh xe. Cuộn hoặc chụm ngón để thu phóng.',
    'Again': 'Lại', 'Next': 'Tiếp', 'Hide or show the details': 'Ẩn hoặc hiện chi tiết', 'Look at the result': 'Xem kết quả',
    'Centring': 'Căn giữa', 'Cones': 'Cọc tiêu', '{0}° off the bay line': 'Lệch {0}° so với vạch ô', '{0} cm off centre': 'Lệch tâm {0} cm', '{0} cm from the middle': 'Cách giữa ô {0} cm',
    '{0} hit': '{0} lần', '{0} hits': '{0} lần', 'None': 'Không', '{0} knocked over': 'Đổ {0} cọc', '{0} touch': 'Chạm {0} lần', '{0} touches': 'Chạm {0} lần',
    '{0} move (3 are free)': '{0} lượt (3 lượt đầu không trừ)', '{0} moves (3 are free)': '{0} lượt (3 lượt đầu không trừ)', '{0} (first minute is free)': '{0} (phút đầu không trừ)',
    'Textbook. Nothing to fix.': 'Chuẩn sách giáo khoa. Không có gì phải sửa.', 'Clean park.': 'Đỗ gọn gàng.', 'Decent. Tidy up the biggest penalty below.': 'Khá ổn. Hãy sửa lỗi bị trừ nhiều nhất bên dưới.', 'Not in the bay. Restart and try again.': 'Chưa vào ô. Làm lại từ đầu nhé.', 'Bay': 'Vào ô', 'Not fully inside the lines': 'Chưa nằm trọn trong vạch', 'Dangerous parking. Book a few more lessons before you take a real car out.': 'Đỗ xe nguy hiểm. Bạn nên học thêm vài buổi trước khi lái xe thật.', 'In the bay, but you hit something. Any hit keeps you under B.': 'Đã vào ô, nhưng có va chạm. Cứ va là dưới hạng B.', 'Good, apart from one slip. Without it this would score higher.': 'Tốt, chỉ có một sơ suất nhỏ. Không có nó thì điểm còn cao hơn.', 'One slip and a rough finish. Tidy both up to get back to B.': 'Một sơ suất và đỗ chưa gọn. Sửa cả hai là lại được B.', 'Too many bumps. Slow down and keep an eye on the mirrors.': 'Va chạm nhiều quá. Đi chậm lại và để ý gương nhé.', 'Not fully inside the bay. P ends the attempt': 'Chưa nằm trọn trong ô. Về P là kết thúc lượt', '{0} cm over': 'lố {0} cm', 'Parked outside the lines': 'Đã đỗ nhưng lố vạch', ' Reversed in.': ' Lùi vào.', ' Drove in forwards.': ' Tiến đầu vào.',
    // ---- help
    'Accelerate (in easy gears: go forward)': 'Tăng ga (số dễ: tiến)', 'Brake (in easy gears: then reverse)': 'Phanh (số dễ: sau đó lùi)', 'Steer. Let go and the wheel holds its angle': 'Đánh lái. Thả phím thì vô lăng giữ nguyên góc',
    'Let go of the wheel: it unwinds as you roll': 'Buông vô lăng: tự trả lái khi xe lăn', 'Hold for a gentle crawl and slower, finer steering': 'Giữ để bò chậm và đánh lái chậm, tinh hơn',
     'Park, which ends the attempt and scores it. You can also click P, R, N or D on the dashboard': 'Về P, lượt kết thúc và được chấm điểm. Cũng có thể bấm P, R, N hoặc D trên bảng số',
    'Step the selector through R, N and D. P has its own key': 'Gạt cần số qua R, N và D. Số P có phím riêng', 'Creep: the car rolls in D or R until you brake': 'Di chuyển chậm: xe tự lăn ở D hoặc R cho đến khi phanh', 'Restart the attempt': 'Làm lại lượt này',
    'The steering holds wherever you leave it, as if your hands stayed on the wheel: tap A or D for a little lock, hold for more, and press X to let go, after which the wheel unwinds by itself as the car rolls, faster the quicker you are moving. With a mouse you can also drag round the small steering wheel on the dashboard. The rear camera opens whenever you select reverse and shows a mirror image, with bars at 0.4, 1 and 2 metres.':
      'Vô lăng giữ nguyên ở góc bạn thả ra, như thể tay bạn vẫn đặt trên đó: nhấn nhẹ A hoặc D để đánh lái một chút, giữ lâu để đánh nhiều hơn, và nhấn X để buông lái, khi đó vô lăng tự trả về khi xe lăn, xe đi càng nhanh thì trả càng nhanh. Dùng chuột, bạn cũng có thể kéo xoay vô lăng nhỏ trên bảng đồng hồ. Camera lùi tự mở khi bạn vào số lùi và cho hình ảnh soi gương, với các vạch ở 0,4, 1 và 2 mét.',
    'Mirrors and the rear camera can be aimed: drag the picture to move it (tilt a mirror down to watch the kerb or the bay line), and double-click to put it back. Your aim is remembered.':
      'Có thể chỉnh hướng gương và camera lùi: kéo hình để xoay (cụp gương xuống để nhìn bó vỉa hoặc vạch ô), và bấm đúp để trả về như cũ. Hướng chỉnh của bạn được ghi nhớ.',
    'Contact is checked against the real shapes: the rounded body corners, the door mirrors at mirror height, and the tyres. A mirror or a bumper will pass over a low kerb, but a tyre will stop against it, and a mirror will clip a wall, a pillar or another car.':
      'Va chạm được tính theo hình dạng thật: các góc bo tròn của thân xe, gương chiếu hậu ở đúng độ cao của gương, và lốp xe. Gương hay cản xe sẽ lướt qua phía trên bó vỉa thấp, nhưng lốp thì bị chặn lại, còn gương sẽ quẹt vào tường, cột hoặc xe khác.',
    'To finish, stop with the whole body inside the yellow lines and select P: press P, or tap P on the gear selector. Nothing is scored until you do, so you can shuffle back and forth to straighten up first. P ends the attempt wherever the car is, and there is no carrying on after it: if you are not happy, restart. Small faults (angle, position, rolling back, extra moves, taking over a minute) cost 20 points at most, so a park inside the lines that touches nothing always scores at least 80, a B. A hit costs 30, so even one keeps you under a B; touching the kerb or knocking a cone costs 15, so one can still make a B and two cannot. Grades run A+ (95), A (90), B (80), C (70), D (60), E (50); under 50, outside the bay, or facing against the arrow in a bay that has one, is an F. The result opens to one side so you can still orbit round the car and see how it sits.':
      'Để kết thúc, hãy dừng sao cho toàn bộ thân xe nằm trong vạch vàng rồi về số P: nhấn P, hoặc chạm P trên cần số. Chưa về P thì chưa chấm điểm, nên bạn có thể tiến lùi chỉnh cho thẳng trước. Về P là kết thúc lượt dù xe đang ở đâu, không đi tiếp được nữa: chưa ưng thì làm lại từ đầu. Các lỗi nhỏ (lệch góc, lệch vị trí, lăn ngược, tiến lùi nhiều lượt, quá một phút) trừ tối đa 20 điểm, nên vào trọn trong ô mà không chạm gì thì luôn được ít nhất 80 điểm, hạng B. Mỗi lần va trừ 30, nên chỉ một lần đã xuống dưới B; chạm bó vỉa hoặc đổ cọc trừ 15, nên một lần vẫn có thể được B, hai lần thì không. Các hạng: A+ (95), A (90), B (80), C (70), D (60), E (50); dưới 50, đỗ ngoài ô, hoặc đỗ ngược mũi tên ở ô có bắt buộc hướng là F. Bảng kết quả mở ở một bên để bạn vẫn xoay quanh xe và xem xe đỗ ra sao.',
    'The 3D library did not load. Check your connection and reload the page.': 'Không tải được thư viện 3D. Hãy kiểm tra kết nối rồi tải lại trang.',
    'This browser has WebGL switched off, so the yard cannot be drawn. Turn on hardware acceleration and reload.': 'Trình duyệt này đang tắt WebGL nên không vẽ được sân tập. Hãy bật tăng tốc phần cứng rồi tải lại.',
    // ---- terrain, buildings and street furniture
    'Ramp / platform': 'Dốc / bục', 'Ramp': 'Dốc', 'Raised floor': 'Nền cao', 'Raised edge': 'Mép nền cao', 'Garage in a house': 'Gara trong nhà', 'Garage': 'Gara',
    'House': 'Nhà', 'Gate and fence': 'Cổng và hàng rào', 'Gate': 'Cổng', 'Two-tier stacker': 'Bãi đỗ tự động 2 tầng', 'Stacker': 'Bãi 2 tầng', 'Wheel stop': 'Chặn bánh',
    'Motorbike': 'Xe máy', 'Tree': 'Cây', 'Start height': 'Độ cao đầu', 'End height': 'Độ cao cuối', 'Surface': 'Mặt dốc', 'Asphalt': 'Nhựa đường', 'Concrete': 'Bê tông',
    'A flat platform {0} high. Its edges are solid.': 'Bục phẳng cao {0}. Các mép bục là vật cản.', 'Slope {0}%. The end height is at the round handle’s end.': 'Độ dốc {0}%. Độ cao cuối nằm ở phía có núm tròn.',
    'Inside width': 'Rộng lòng', 'Inside depth': 'Sâu lòng', 'Floor height': 'Cao nền', 'Ramp length': 'Dài dốc', 'Headroom': 'Chiều cao thông thuỷ', 'Floors above': 'Số tầng phía trên',
    'Frontage': 'Mặt tiền', 'Floors': 'Số tầng', 'Shop sign': 'Biển hiệu', 'With the round handle ahead of you, the front is on your right.': 'Nhìn về phía núm tròn thì mặt tiền nằm bên tay phải.',
    'Opening': 'Độ rộng cổng', 'Fence length': 'Dài hàng rào', 'Swings in': 'Mở vào trong', 'Slides': 'Cổng trượt', 'Slots': 'Số chỗ', 'Slot width': 'Rộng chỗ', 'Slot length': 'Dài chỗ',
    'Cars on the upper deck': 'Xe ở tầng trên', 'The upper deck is 1.95 m up: a panel van will not fit underneath.': 'Tầng trên cao 1,95 m: xe van không lọt vào được bên dưới.',
    'Kind': 'Loại', 'Pine': 'Thông', 'Round': 'Tán tròn',
    'Rolling back. Brake, or give it more throttle': 'Xe đang trôi lùi. Phanh lại, hoặc thêm ga', 'Hit the wheel stop too hard': 'Đâm vào chặn bánh quá mạnh',
    'On a {0}% slope. Easy gears hold the car when you let go': 'Đang ở dốc {0}%. Số dễ tự giữ xe khi bạn nhả phím', 'On a {0}% slope. The car rolls unless you brake or accelerate': 'Đang ở dốc {0}%. Xe sẽ trôi nếu bạn không phanh hoặc không ga',
    'Rolling back': 'Trôi dốc', '{0} time': '{0} lần', '{0} times': '{0} lần',
    'Ramps to the roof deck': 'Leo dốc lên sân thượng', 'Two steep walled ramps with a cramped landing between them. Turn round on the landing, climb again, then reverse into the last free bay on the roof. Stop on a ramp and the car rolls back.': 'Hai con dốc gắt có tường hai bên, nối với nhau bằng một chiếu nghỉ chật. Quay đầu trên chiếu nghỉ, leo tiếp, rồi lùi vào ô trống cuối cùng trên sân thượng. Dừng giữa dốc là xe trôi lùi.',
    'Hill street, parallel park': 'Phố dốc kiểu Đà Lạt', 'A 10% street lined with villas. Pull up past the gap, then reverse downhill into it. The car runs back on its own, so keep a foot on the brake.': 'Con phố dốc 10% hai bên là biệt thự. Vượt qua khoảng trống rồi lùi xuôi dốc vào. Xe tự trôi theo dốc nên luôn sẵn chân phanh.',
    'Hillside car park': 'Bãi đỗ trên sườn đồi', 'Bays across a slope. Reverse uphill into the gap: it takes more throttle than you expect.': 'Các ô đỗ nằm trên sườn dốc. Lùi ngược dốc vào ô trống: cần nhiều ga hơn bạn nghĩ.',
    'Narrow alley': 'Lùi vào ngõ hẹp', 'Reverse round the corner into a 3.2 m alley between the houses, short of the motorbikes.': 'Lùi xe ôm góc vào con ngõ rộng 3,2 m giữa hai dãy nhà, dừng trước mấy chiếc xe máy.',
    'Through a narrow gate': 'Qua cổng nhà nhỏ', 'A 6 m lane and a 3 m gate with its leaves swung in. Get the car into the courtyard without touching the gate.': 'Đường rộng 6 m, cổng rộng 3 m, hai cánh cổng mở vào trong. Đưa xe vào sân mà không chạm cổng.',
    'Up the ramp into the garage': 'Lên dốc vào gara trong nhà', 'Turn off the street, climb the short ramp and stop at the wheel stop inside the house. There is not much room either side.': 'Rẽ từ ngoài đường vào, leo lên dốc dắt xe và dừng ở chặn bánh trong nhà. Hai bên không còn nhiều chỗ.',
    'Reverse onto the empty lower pallet of an automated stacker. Mind the steel posts, and the cars parked over your head.': 'Lùi xe vào pallet trống ở tầng dưới của hệ thống đỗ xe tự động. Coi chừng các cột thép, và những chiếc xe đang đỗ ngay trên đầu.',
    'Browse community': 'Tình huống cộng đồng',
    'Loaded shared scenario: {0}': 'Đã mở tình huống chia sẻ: {0}',
    'Loaded & saved scenario: {0}': 'Đã mở và lưu tình huống: {0}',
    'Saved to your scenarios: {0}': 'Đã lưu vào tình huống của bạn: {0}',
    'The scenario link is damaged.': 'Liên kết tình huống bị lỗi.',
    'Your scenarios list is full, so this one was not saved. Delete one you no longer need.': 'Danh sách tình huống của bạn đã đầy nên tình huống này chưa được lưu. Hãy xoá bớt một tình huống không cần nữa.',
    'The yard you were editing is in Your scenarios as {0}.': 'Bãi bạn đang sửa đã được lưu vào Tình huống của bạn với tên {0}.',
    'The shared scenario was not opened: your scenarios list is full, and the yard you were editing has not been saved. Save or delete a scenario, then open the link again.': 'Chưa mở tình huống chia sẻ: danh sách tình huống của bạn đã đầy và bãi bạn đang sửa chưa được lưu. Hãy lưu hoặc xoá một tình huống rồi mở lại liên kết.'
  };

  TS.t = function (s) {
    let r = TS.lang === 'vi' && Object.prototype.hasOwnProperty.call(VI, s) ? VI[s] : s;
    for (let i = 1; i < arguments.length; i++) r = r.split('{' + (i - 1) + '}').join(arguments[i]);
    return r;
  };

  /* Translate the page's fixed text in place. Each text node and attribute remembers its English,
     so switching back is a plain restore.                                                        */
  const ATTRS = ['title', 'aria-label', 'placeholder'];
  TS.localize = (root) => {
    root = root || document.body;
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let n = w.nextNode(); n; n = w.nextNode()) {
      const p = n.parentNode && n.parentNode.nodeName;
      if (p === 'SCRIPT' || p === 'STYLE' || p === 'TEXTAREA') continue;
      if (n._en == null) { if (!n.nodeValue.trim()) continue; n._en = n.nodeValue; }
      const key = n._en.trim(), out = n._en.replace(key, TS.t(key));
      if (n.nodeValue !== out) n.nodeValue = out;
    }
    for (const e of root.querySelectorAll('[title],[aria-label],[placeholder]')) {
      e._enA = e._enA || {};
      for (const a of ATTRS) {
        if (!e.hasAttribute(a)) continue;
        if (e._enA[a] == null) e._enA[a] = e.getAttribute(a);
        const out = TS.t(e._enA[a]); if (e.getAttribute(a) !== out) e.setAttribute(a, out);
      }
    }
  };
})();
