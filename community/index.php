<?php
declare(strict_types=1);

$cfg = require __DIR__ . '/config.php';
$siteTitle = (string)($cfg['site_title'] ?? 'Parking Mania — Community Scenarios');
$gameUrl = (string)($cfg['game_url'] ?? 'https://alfrededison.github.io/Parking-Mania/');
$defaultLang = (($cfg['default_lang'] ?? 'vi') === 'en') ? 'en' : 'vi';
$maxCodeBytes = (int)($cfg['max_code_bytes'] ?? 65536);

$ogTitle = $siteTitle;
$ogDesc = $defaultLang === 'vi'
    ? 'Kho tình huống đỗ xe do cộng đồng Parking Mania chia sẻ. Dán mã TS1. của bạn hoặc sao chép tình huống bất kỳ về chơi ngay.'
    : 'Community-shared scenarios for Parking Mania. Paste your TS1. code or copy any scenario to play right away.';

// Inject Open Graph tags when sharing a direct scenario link (?id=...)
$sharedId = isset($_GET['id']) ? (int)$_GET['id'] : 0;
if ($sharedId > 0) {
    try {
        require_once __DIR__ . '/db.php';
        $pdo = pm_db($cfg);
        $stmt = $pdo->prepare('SELECT title, author, description, difficulty FROM scenarios WHERE id = ? AND hidden = 0 LIMIT 1');
        $stmt->execute([$sharedId]);
        $row = $stmt->fetch();
        if ($row) {
            $ogTitle = $row['title'] . ' — ' . $siteTitle;
            $parts = ['By ' . $row['author']];
            if (!empty($row['description'])) {
                $parts[] = $row['description'];
            }
            $ogDesc = implode(' · ', $parts);
        }
    } catch (Throwable $e) {
        // Ignore DB errors for meta tag lookup; page JS will display friendly notice.
    }
}

$e = static function (string $s): string {
    return htmlspecialchars($s, ENT_QUOTES, 'UTF-8');
};
?><!DOCTYPE html>
<html lang="<?php echo $e($defaultLang); ?>">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title><?php echo $e($ogTitle); ?></title>
<meta name="description" content="<?php echo $e($ogDesc); ?>">
<meta property="og:type" content="website">
<meta property="og:title" content="<?php echo $e($ogTitle); ?>">
<meta property="og:description" content="<?php echo $e($ogDesc); ?>">
<meta name="theme-color" content="#0c0e11">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect x='3' y='3' width='58' height='58' rx='11' fill='%231e56b8' stroke='%23f1efe6' stroke-width='4'/%3E%3Cpath fill='%23f1efe6' fill-rule='evenodd' d='M22 14h14a13 13 0 0 1 0 26h-5v10h-9zM31 22v10h5a5 5 0 0 0 0-10z'/%3E%3C/svg%3E">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Barlow:wght@400;500;600;700&family=Barlow+Condensed:wght@500;600;700&family=Big+Shoulders+Stencil:opsz,wght@10..72,700..900&display=swap" rel="stylesheet">
<link rel="stylesheet" href="assets/style.css?v=2">
</head>
<body>
<div class="hazard-bar" aria-hidden="true"></div>

<header class="topbar">
  <div class="wrap topbar-inner">
    <a class="brand" href="./" aria-label="Parking Mania Community">
      <span class="p-sign" aria-hidden="true">P</span>
      <span class="brand-text">
        <span class="brand-word">PARKING <b>MANIA</b></span>
        <span class="brand-sub" data-i18n="brandSub">Cộng đồng tình huống</span>
      </span>
    </a>

    <nav class="top-actions">
      <a class="btn btn-ghost" href="<?php echo $e($gameUrl); ?>" target="_blank" rel="noopener" data-i18n="playGame">Chơi game</a>
      <button type="button" class="btn btn-ghost btn-lang" id="langToggle" aria-label="Switch language">VI / EN</button>
      <button type="button" class="btn btn-primary" id="openSubmitBtn">
        <span aria-hidden="true">＋</span>
        <span data-i18n="shareBtn">Đăng tình huống</span>
      </button>
    </nav>
  </div>
</header>

<main class="wrap main">
  <section class="hero">
    <div class="hero-copy">
      <h1 class="hero-title" data-i18n-html="heroTitle">TÌNH HUỐNG <span>CỘNG ĐỒNG</span></h1>
      <p class="hero-desc" data-i18n="heroDesc">Dán mã tình huống tự dựng (bắt đầu bằng TS1.) để chia sẻ với mọi người, hoặc chọn bất kỳ bài tập nào bên dưới và sao chép về Parking Mania để luyện đỗ.</p>
    </div>
    <div class="stats-row" aria-label="Stats">
      <div class="stat-box">
        <span class="stat-num" id="statScenarios">–</span>
        <span class="stat-label" data-i18n="statScenarios">Tình huống</span>
      </div>
      <div class="stat-box">
        <span class="stat-num" id="statCopies">–</span>
        <span class="stat-label" data-i18n="statCopies">Lượt sao chép</span>
      </div>
      <div class="stat-box">
        <span class="stat-num" id="statLikes">–</span>
        <span class="stat-label" data-i18n="statLikes">Lượt thích</span>
      </div>
    </div>
  </section>

  <section class="toolbar" aria-label="Filter and search">
    <div class="search-wrap">
      <input type="search" id="searchInput" class="input" data-i18n-ph="searchPh" placeholder="Tìm theo tên, mô tả hoặc tác giả...">
    </div>
    <div class="filters">
      <select id="filterDifficulty" class="select" aria-label="Difficulty">
        <option value="" data-i18n="allDiff">Mọi độ khó</option>
        <option value="easy" data-i18n="diff_easy">Dễ</option>
        <option value="medium" data-i18n="diff_medium">Trung bình</option>
        <option value="hard" data-i18n="diff_hard">Khó</option>
        <option value="expert" data-i18n="diff_expert">Cực khó</option>
      </select>
      <select id="filterTime" class="select" aria-label="Time of day">
        <option value="" data-i18n="allTime">Mọi buổi</option>
        <option value="day" data-i18n="time_day">Giữa trưa</option>
        <option value="dusk" data-i18n="time_dusk">Hoàng hôn</option>
        <option value="night" data-i18n="time_night">Ban đêm</option>
      </select>
      <select id="filterWeather" class="select" aria-label="Weather">
        <option value="" data-i18n="allWeather">Mọi thời tiết</option>
        <option value="dry" data-i18n="weather_dry">Khô ráo</option>
        <option value="rain" data-i18n="weather_rain">Mưa</option>
      </select>
      <select id="filterStyle" class="select" aria-label="Car style">
        <option value="" data-i18n="allCar">Mọi loại xe</option>
        <option value="city" data-i18n="style_city">Xe cỡ nhỏ</option>
        <option value="hatch" data-i18n="style_hatch">Hatchback</option>
        <option value="sedan" data-i18n="style_sedan">Sedan</option>
        <option value="suv" data-i18n="style_suv">SUV</option>
        <option value="pickup" data-i18n="style_pickup">Bán tải</option>
        <option value="van" data-i18n="style_van">Xe van</option>
      </select>
      <select id="sortSelect" class="select" aria-label="Sort by">
        <option value="newest" data-i18n="sortNewest">Mới nhất</option>
        <option value="popular" data-i18n="sortPopular">Sao chép nhiều</option>
        <option value="likes" data-i18n="sortLikes">Nhiều lượt thích</option>
      </select>
    </div>
  </section>

  <section id="grid" class="grid" aria-live="polite"></section>

  <div id="stateBox" class="state-box" hidden></div>

  <nav id="pagination" class="pagination" aria-label="Pagination" hidden></nav>
</main>

<footer class="wrap footer">
  <div class="footer-left">
    <span>Parking Mania — <span data-i18n="footerNote">Trang chia sẻ tình huống cộng đồng.</span></span>
    <span class="sep">·</span>
    <a href="<?php echo $e($gameUrl); ?>" target="_blank" rel="noopener" data-i18n="howToImport">Cách dán mã vào game</a>
  </div>
  <div class="footer-right">
    <button type="button" class="link-btn" id="adminToggleBtn" hidden data-i18n="adminBtn">Quản trị</button>
  </div>
</footer>

<!-- Submit Modal -->
<div class="modal-backdrop" id="submitModal" hidden>
  <div class="modal" role="dialog" aria-modal="true" aria-labelledby="submitModalTitle">
    <div class="modal-head">
      <h2 id="submitModalTitle" data-i18n="submitTitle">Đăng tình huống mới</h2>
      <button type="button" class="icon-btn" data-close="submitModal" aria-label="Close">✕</button>
    </div>
    <form id="submitForm" class="modal-body" novalidate>
      <div class="field">
        <label for="subCode" data-i18n="labelCode">Mã tình huống (TS1....) *</label>
        <textarea id="subCode" class="textarea code-input" rows="4" data-i18n-ph="codePh" placeholder="Dán mã bắt đầu bằng TS1. xuất từ mục Tình huống trong Parking Mania..." required></textarea>
        <p class="hint" id="codeStatus"></p>
      </div>

      <div id="submitPreviewWrap" class="preview-strip" hidden>
        <canvas id="submitPreviewCanvas" width="640" height="444" aria-label="Scenario preview"></canvas>
        <div id="submitMetaBadges" class="meta-col"></div>
      </div>

      <div class="row-2">
        <div class="field">
          <label for="subTitle" data-i18n="labelTitle">Tên tình huống</label>
          <input type="text" id="subTitle" class="input" maxlength="60" data-i18n-ph="titlePh" placeholder="Tự lấy từ mã nếu để trống">
        </div>
        <div class="field">
          <label for="subAuthor" data-i18n="labelAuthor">Tên tác giả</label>
          <input type="text" id="subAuthor" class="input" maxlength="32" data-i18n-ph="authorPh" placeholder="Ẩn danh">
        </div>
      </div>

      <div class="field">
        <label for="subDifficulty" data-i18n="labelDiff">Độ khó</label>
        <select id="subDifficulty" class="select full">
          <option value="easy" data-i18n="diff_easy">Dễ</option>
          <option value="medium" selected data-i18n="diff_medium">Trung bình</option>
          <option value="hard" data-i18n="diff_hard">Khó</option>
          <option value="expert" data-i18n="diff_expert">Cực khó</option>
        </select>
      </div>

      <div class="field">
        <label for="subDesc" data-i18n="labelDesc">Mô tả ngắn / mẹo đỗ</label>
        <textarea id="subDesc" class="textarea" rows="2" maxlength="400" data-i18n-ph="descPh" placeholder="Ví dụ: Đánh lái rộng ra rồi lùi vào khe giữa hai xe..."></textarea>
      </div>

      <!-- Honeypot field for bots -->
      <div class="hp-field" aria-hidden="true">
        <label for="subWebsite">Website</label>
        <input type="text" id="subWebsite" name="website" tabindex="-1" autocomplete="off">
      </div>

      <p class="form-error" id="submitError" hidden></p>

      <div class="modal-foot">
        <button type="button" class="btn btn-ghost" data-close="submitModal" data-i18n="cancelBtn">Huỷ</button>
        <button type="submit" class="btn btn-primary" id="submitSaveBtn" data-i18n="publishBtn">Đăng lên cộng đồng</button>
      </div>
    </form>
  </div>
</div>

<!-- Detail Modal -->
<div class="modal-backdrop" id="detailModal" hidden>
  <div class="modal modal-lg" role="dialog" aria-modal="true" aria-labelledby="detailTitle">
    <div class="modal-head">
      <h2 id="detailTitle">–</h2>
      <button type="button" class="icon-btn" data-close="detailModal" aria-label="Close">✕</button>
    </div>
    <div class="modal-body">
      <div class="detail-canvas-wrap">
        <canvas id="detailPreviewCanvas" width="1200" height="833" aria-label="Top-down preview"></canvas>
        <div class="canvas-legend">
          <span><i class="lg lg-start"></i><span data-i18n="lgStart">Xe bạn</span></span>
          <span><i class="lg lg-target"></i><span data-i18n="lgTarget">Ô đích</span></span>
          <span><i class="lg lg-car"></i><span data-i18n="lgCar">Xe đỗ</span></span>
          <span><i class="lg lg-ramp"></i><span data-i18n="lgRamp">Dốc / Bục</span></span>
        </div>
      </div>

      <div class="detail-meta" id="detailMeta"></div>
      <p class="detail-desc" id="detailDesc"></p>

      <div class="field">
        <label for="detailCodeOut" data-i18n="labelShareCode">Mã tình huống (TS1.)</label>
        <textarea id="detailCodeOut" class="textarea code-input" rows="4" readonly></textarea>
      </div>

      <div class="detail-actions">
        <a class="btn btn-primary" id="detailPlayBtn" target="_blank" rel="noopener" data-i18n="playNow">Chơi ngay</a>
        <button type="button" class="btn btn-ghost" id="detailCopyBtn" data-i18n="copyCode">Sao chép mã</button>
        <button type="button" class="btn btn-ghost" id="detailLikeBtn">♥ <span>0</span></button>
        <button type="button" class="btn btn-ghost" id="detailShareBtn" data-i18n="copyLink">Chép link</button>
        <button type="button" class="btn btn-ghost" id="detailReportBtn" data-i18n="reportBtn">Báo cáo</button>
        <button type="button" class="btn btn-danger" id="detailDeleteBtn" hidden data-i18n="deleteBtn">Xoá</button>
      </div>
    </div>
  </div>
</div>

<!-- Admin Key Modal -->
<div class="modal-backdrop" id="adminModal" hidden>
  <div class="modal modal-sm" role="dialog" aria-modal="true" aria-labelledby="adminModalTitle">
    <div class="modal-head">
      <h2 id="adminModalTitle" data-i18n="adminTitle">Chế độ quản trị</h2>
      <button type="button" class="icon-btn" data-close="adminModal" aria-label="Close">✕</button>
    </div>
    <div class="modal-body">
      <div class="field">
        <label for="adminKeyInput" data-i18n="adminKeyLabel">Khoá quản trị (admin_key trong config.php)</label>
        <input type="password" id="adminKeyInput" class="input" autocomplete="off">
      </div>
      <div class="modal-foot">
        <button type="button" class="btn btn-ghost" id="adminClearBtn" data-i18n="adminClear">Thoát quản trị</button>
        <button type="button" class="btn btn-primary" id="adminSaveBtn" data-i18n="adminSave">Lưu khoá</button>
      </div>
    </div>
  </div>
</div>

<div id="toast" class="toast" role="status" aria-live="polite"></div>

<script>
window.PM_CONFIG = <?php echo json_encode([
    'apiUrl' => 'api.php',
    'defaultLang' => $defaultLang,
    'gameUrl' => $gameUrl,
    'maxCodeBytes' => $maxCodeBytes,
    'initialId' => $sharedId > 0 ? $sharedId : null,
], JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE); ?>;
</script>
<script src="assets/preview.js?v=1"></script>
<script src="assets/app.js?v=3"></script>
</body>
</html>
