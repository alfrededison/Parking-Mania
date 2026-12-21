'use strict';
/* Parking Mania — Community Scenarios client */
(function () {
  const CFG = window.PM_CONFIG || { apiUrl: 'api.php', defaultLang: 'vi', gameUrl: 'https://alfrededison.github.io/Parking-Mania/', maxCodeBytes: 65536, initialId: null };

  const LS_LANG = 'pm_community_lang';
  const LS_ADMIN = 'pm_community_admin_key';

  const CAR_DIMS = {
    city: { L: 3.62, W: 1.65 },
    hatch: { L: 4.28, W: 1.79 },
    sedan: { L: 4.76, W: 1.85 },
    suv: { L: 4.95, W: 1.98 },
    pickup: { L: 5.6, W: 2.02 },
    van: { L: 5.95, W: 2.05 },
  };

  const I18N = {
    vi: {
      brandSub: 'Cộng đồng tình huống',
      playGame: 'Chơi game',
      playNow: 'Chơi ngay',
      playShort: 'Chơi',
      shareBtn: 'Đăng tình huống',
      heroTitle: 'TÌNH HUỐNG <span>CỘNG ĐỒNG</span>',
      heroDesc: 'Dán mã tình huống tự dựng (bắt đầu bằng TS1.) để chia sẻ với mọi người, hoặc chọn bất kỳ bài tập nào bên dưới và sao chép về Parking Mania để luyện đỗ.',
      statScenarios: 'Tình huống',
      statCopies: 'Lượt sao chép',
      statLikes: 'Lượt thích',
      searchPh: 'Tìm theo tên, mô tả hoặc tác giả...',
      allDiff: 'Mọi độ khó',
      allTime: 'Mọi buổi',
      allWeather: 'Mọi thời tiết',
      allCar: 'Mọi loại xe',
      sortNewest: 'Mới nhất',
      sortPopular: 'Sao chép nhiều',
      sortLikes: 'Nhiều lượt thích',
      diff_easy: 'Dễ',
      diff_medium: 'Trung bình',
      diff_hard: 'Khó',
      diff_expert: 'Cực khó',
      time_day: 'Giữa trưa',
      time_dusk: 'Hoàng hôn',
      time_night: 'Ban đêm',
      weather_dry: 'Khô ráo',
      weather_rain: 'Mưa',
      style_city: 'Xe cỡ nhỏ',
      style_hatch: 'Hatchback',
      style_sedan: 'Sedan',
      style_suv: 'SUV',
      style_pickup: 'Bán tải',
      style_van: 'Xe van',
      footerNote: 'Trang chia sẻ tình huống cộng đồng.',
      howToImport: 'Mở Parking Mania → Tình huống → Dán mã',
      adminBtn: 'Quản trị',
      submitTitle: 'Đăng tình huống mới',
      labelCode: 'Mã tình huống (TS1....) *',
      codePh: 'Dán mã bắt đầu bằng TS1. xuất từ mục Tình huống trong Parking Mania...',
      labelTitle: 'Tên tình huống',
      titlePh: 'Tự lấy từ mã nếu để trống',
      labelAuthor: 'Tên tác giả',
      authorPh: 'Ẩn danh',
      labelDiff: 'Độ khó',
      labelDesc: 'Mô tả ngắn / mẹo đỗ',
      descPh: 'Ví dụ: Đánh lái rộng ra rồi lùi vào khe giữa hai xe...',
      cancelBtn: 'Huỷ',
      publishBtn: 'Đăng lên cộng đồng',
      publishing: 'Đang đăng...',
      lgStart: 'Xe bạn',
      lgTarget: 'Ô đích',
      lgCar: 'Xe đỗ',
      lgRamp: 'Dốc / Bục',
      labelShareCode: 'Mã tình huống (TS1.)',
      copyCode: 'Sao chép mã',
      copied: 'Đã sao chép mã! Dán vào mục Tình huống trong game.',
      copyFail: 'Không tự sao chép được. Hãy bôi đen mã và nhấn Ctrl+C.',
      copyLink: 'Chép link',
      linkCopied: 'Đã sao chép liên kết chia sẻ!',
      reportBtn: 'Báo cáo',
      reportSent: 'Đã gửi báo cáo. Cảm ơn bạn!',
      reportAlready: 'Bạn đã báo cáo tình huống này rồi.',
      deleteBtn: 'Xoá',
      deleteConfirm: 'Bạn chắc chắn muốn xoá tình huống này?',
      deleted: 'Đã xoá tình huống.',
      adminTitle: 'Chế độ quản trị',
      adminKeyLabel: 'Khoá quản trị (admin_key trong config.php)',
      adminClear: 'Thoát quản trị',
      adminSave: 'Lưu khoá',
      adminSaved: 'Đã lưu khoá quản trị trên trình duyệt này.',
      adminCleared: 'Đã thoát chế độ quản trị.',
      byAuthor: 'bởi {author}',
      itemsUnit: '{n} vật thể',
      carsUnit: '{n} xe đỗ',
      loading: 'Đang tải danh sách...',
      emptyTitle: 'Chưa có tình huống nào',
      emptyDesc: 'Hãy là người đầu tiên dán mã TS1. của bạn để chia sẻ với mọi người!',
      emptyFilterTitle: 'Không tìm thấy tình huống phù hợp',
      emptyFilterDesc: 'Thử xoá bớt bộ lọc hoặc từ khoá tìm kiếm.',
      loadError: 'Không kết nối được máy chủ. Kiểm tra API / quyền thư mục data trên hosting.',
      codeValid: 'Mã hợp lệ: “{name}” · {items} vật thể · {cars} xe đỗ',
      codeInvalidPrefix: 'Mã không hợp lệ. Mã Parking Mania phải bắt đầu bằng "TS1."',
      codeCorrupt: 'Mã bị lỗi hoặc thiếu ký tự. Hãy sao chép lại toàn bộ.',
      codeMissingStartTarget: 'Tình huống phải có đủ vị trí xe bắt đầu và ô đỗ đích.',
      codeEmpty: 'Vui lòng dán mã TS1. vào ô trên.',
      codeTooLarge: 'Mã quá lớn (vượt quá giới hạn dung lượng).',
      err_duplicate: 'Tình huống này đã được đăng trước đó (“{title}”).',
      err_rate_limited_hour: 'Bạn đăng hơi nhanh. Vui lòng thử lại sau ít phút.',
      err_rate_limited_day: 'Bạn đã đạt giới hạn đăng trong hôm nay.',
      err_spam_detected: 'Không thể gửi biểu mẫu.',
      err_unauthorized: 'Khoá quản trị không đúng.',
      err_db_error: 'Lỗi cơ sở dữ liệu trên máy chủ.',
      err_code_invalid_value: 'Mã có giá trị không hợp lệ. Hãy tạo lại mã từ trong game.',
      err_code_too_many_items: 'Tình huống có quá nhiều vật thể.',
      err_generic: 'Có lỗi xảy ra. Vui lòng thử lại.',
      publishedOk: 'Đã đăng tình huống thành công!',
      timeAgoNow: 'Vừa xong',
      timeAgoMin: '{n} phút trước',
      timeAgoHour: '{n} giờ trước',
      timeAgoDay: '{n} ngày trước',
      prevPage: 'Trước',
      nextPage: 'Sau',
    },
    en: {
      brandSub: 'Community Scenarios',
      playGame: 'Play game',
      playNow: 'Play now',
      playShort: 'Play',
      shareBtn: 'Submit scenario',
      heroTitle: 'COMMUNITY <span>SCENARIOS</span>',
      heroDesc: 'Paste your custom scenario code (starting with TS1.) to share it with everyone, or browse below and copy any scenario straight into Parking Mania.',
      statScenarios: 'Scenarios',
      statCopies: 'Total copies',
      statLikes: 'Total likes',
      searchPh: 'Search by title, description, or author...',
      allDiff: 'All difficulties',
      allTime: 'Any time',
      allWeather: 'Any weather',
      allCar: 'Any car',
      sortNewest: 'Newest',
      sortPopular: 'Most copied',
      sortLikes: 'Most liked',
      diff_easy: 'Easy',
      diff_medium: 'Medium',
      diff_hard: 'Hard',
      diff_expert: 'Expert',
      time_day: 'Midday',
      time_dusk: 'Golden hour',
      time_night: 'Night',
      weather_dry: 'Dry',
      weather_rain: 'Rain',
      style_city: 'City car',
      style_hatch: 'Hatchback',
      style_sedan: 'Saloon',
      style_suv: 'SUV',
      style_pickup: 'Pickup',
      style_van: 'Panel van',
      footerNote: 'Community scenario sharing hub.',
      howToImport: 'Open Parking Mania → Scenarios → Paste code',
      adminBtn: 'Admin',
      submitTitle: 'Submit a new scenario',
      labelCode: 'Scenario code (TS1....) *',
      codePh: 'Paste a code starting with TS1. exported from Parking Mania...',
      labelTitle: 'Title',
      titlePh: 'Defaults to name inside the code',
      labelAuthor: 'Author',
      authorPh: 'Anonymous',
      labelDiff: 'Difficulty',
      labelDesc: 'Short description / tips',
      descPh: 'Example: Swing wide, then reverse between the two parked cars...',
      cancelBtn: 'Cancel',
      publishBtn: 'Publish scenario',
      publishing: 'Publishing...',
      lgStart: 'Your car',
      lgTarget: 'Target bay',
      lgCar: 'Parked car',
      lgRamp: 'Ramp / deck',
      labelShareCode: 'Scenario code (TS1.)',
      copyCode: 'Copy code',
      copied: 'Code copied! Paste it in Scenarios inside Parking Mania.',
      copyFail: 'Could not copy automatically. Select the code and press Ctrl+C.',
      copyLink: 'Copy link',
      linkCopied: 'Share link copied!',
      reportBtn: 'Report',
      reportSent: 'Report submitted. Thank you!',
      reportAlready: 'You already reported this scenario.',
      deleteBtn: 'Delete',
      deleteConfirm: 'Delete this scenario permanently?',
      deleted: 'Scenario deleted.',
      adminTitle: 'Admin moderation',
      adminKeyLabel: 'Admin key (admin_key in config.php)',
      adminClear: 'Sign out',
      adminSave: 'Save key',
      adminSaved: 'Admin key saved in this browser.',
      adminCleared: 'Signed out of admin mode.',
      byAuthor: 'by {author}',
      itemsUnit: '{n} items',
      carsUnit: '{n} parked',
      loading: 'Loading scenarios...',
      emptyTitle: 'No scenarios yet',
      emptyDesc: 'Be the first to paste your TS1. code and share it with everyone!',
      emptyFilterTitle: 'No matching scenarios',
      emptyFilterDesc: 'Try clearing some filters or search terms.',
      loadError: 'Could not reach the server. Check api.php and data folder permissions.',
      codeValid: 'Valid code: “{name}” · {items} items · {cars} parked cars',
      codeInvalidPrefix: 'Invalid code. Parking Mania codes start with "TS1."',
      codeCorrupt: 'That code looks damaged. Copy the full string and try again.',
      codeMissingStartTarget: 'Scenario must include both a start car and a target bay.',
      codeEmpty: 'Please paste a TS1. code above.',
      codeTooLarge: 'Code is too large.',
      err_duplicate: 'This scenario has already been shared (“{title}”).',
      err_rate_limited_hour: 'Too many submissions. Please try again in a bit.',
      err_rate_limited_day: 'Daily submission limit reached.',
      err_spam_detected: 'Submission rejected.',
      err_unauthorized: 'Invalid admin key.',
      err_db_error: 'Database error on server.',
      err_code_invalid_value: 'That code holds values the game would never write. Make the code again from the game.',
      err_code_too_many_items: 'That scenario has too many items.',
      err_generic: 'Something went wrong. Please try again.',
      publishedOk: 'Scenario published!',
      timeAgoNow: 'Just now',
      timeAgoMin: '{n}m ago',
      timeAgoHour: '{n}h ago',
      timeAgoDay: '{n}d ago',
      prevPage: 'Prev',
      nextPage: 'Next',
    },
  };

  let lang = localStorage.getItem(LS_LANG) || CFG.defaultLang || 'vi';
  if (!I18N[lang]) lang = 'vi';
  let adminKey = localStorage.getItem(LS_ADMIN) || '';
  let adminEnabled = false;
  let currentPage = 1;
  let currentItems = [];
  let activeDetail = null;
  let searchTimer = null;
  let toastTimer = null;

  const $ = (s) => document.querySelector(s);
  const t = (key, vars) => {
    let s = (I18N[lang] && I18N[lang][key]) || I18N.en[key] || key;
    if (vars) {
      for (const k in vars) s = s.replace('{' + k + '}', String(vars[k]));
    }
    return s;
  };

  const el = (tag, attrs, kids) => {
    const node = document.createElement(tag);
    if (attrs) {
      for (const k in attrs) {
        if (k === 'class') node.className = attrs[k];
        else if (k === 'text') node.textContent = attrs[k];
        else if (k.startsWith('on')) node.addEventListener(k.slice(2), attrs[k]);
        else if (attrs[k] !== false && attrs[k] != null) node.setAttribute(k, attrs[k] === true ? '' : String(attrs[k]));
      }
    }
    if (kids) {
      for (const c of [].concat(kids)) {
        if (!c) continue;
        node.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
      }
    }
    return node;
  };

  function showToast(msg) {
    const box = $('#toast');
    box.textContent = msg;
    box.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => box.classList.remove('show'), 2600);
  }

  function applyI18n() {
    document.documentElement.lang = lang;
    for (const node of document.querySelectorAll('[data-i18n]')) {
      node.textContent = t(node.getAttribute('data-i18n'));
    }
    for (const node of document.querySelectorAll('[data-i18n-html]')) {
      node.innerHTML = t(node.getAttribute('data-i18n-html'));
    }
    for (const node of document.querySelectorAll('[data-i18n-ph]')) {
      node.setAttribute('placeholder', t(node.getAttribute('data-i18n-ph')));
    }
    $('#langToggle').textContent = lang === 'vi' ? 'EN' : 'VI';
  }

  function timeAgo(unixSec) {
    const diff = Math.max(0, Math.floor(Date.now() / 1000) - unixSec);
    if (diff < 60) return t('timeAgoNow');
    if (diff < 3600) return t('timeAgoMin', { n: Math.floor(diff / 60) });
    if (diff < 86400) return t('timeAgoHour', { n: Math.floor(diff / 3600) });
    if (diff < 86400 * 30) return t('timeAgoDay', { n: Math.floor(diff / 86400) });
    try {
      return new Date(unixSec * 1000).toLocaleDateString(lang === 'vi' ? 'vi-VN' : 'en-GB');
    } catch (e) {
      return new Date(unixSec * 1000).toISOString().slice(0, 10);
    }
  }

  /* ---------- TS1. decoder (mirrors js/scenario.js) ---------- */
  function decodeTS1(raw) {
    const code = String(raw || '').trim();
    if (!code) return { ok: false, error: 'codeEmpty' };
    if (code.length > (CFG.maxCodeBytes || 65536)) return { ok: false, error: 'codeTooLarge' };
    const m = code.match(/^TS1\.([A-Za-z0-9+/]+={0,2})$/);
    if (!m) return { ok: false, error: 'codeInvalidPrefix' };
    try {
      const b64 = m[1].replace(/=+$/, '');
      const bin = atob(b64);
      const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
      const text = new TextDecoder('utf-8').decode(bytes);
      const data = JSON.parse(text);
      if (!data || !Array.isArray(data.items)) return { ok: false, error: 'codeCorrupt' };
      const hasStart = data.items.some((i) => i && i.t === 'start');
      const hasTarget = data.items.some((i) => i && i.t === 'target');
      if (!hasStart || !hasTarget) return { ok: false, error: 'codeMissingStartTarget' };
      return { ok: true, data };
    } catch (e) {
      return { ok: false, error: 'codeCorrupt' };
    }
  }

  /* ---------- 2.5D Preview Renderer (assets/preview.js) ---------- */
  function drawPreview(canvas, data) {
    if (window.PMPreview && typeof window.PMPreview.draw === 'function') {
      window.PMPreview.draw(canvas, data);
    }
  }

  /* ---------- Play URL helper ---------- */
  function buildPlayUrl(code) {
    const base = String(CFG.gameUrl || 'https://alfrededison.github.io/Parking-Mania/');
    const url = new URL(base, location.href);
    url.hash = 'code=' + encodeURIComponent(code);
    return url.toString();
  }

  /* ---------- Clipboard helper ---------- */
  async function copyText(text, okMsg) {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        showToast(okMsg);
        return true;
      }
    } catch (e) { /* fallback below */ }
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch (e) {
      ok = false;
    }
    ta.remove();
    showToast(ok ? okMsg : t('copyFail'));
    return ok;
  }

  /* ---------- API calls ---------- */
  async function apiGet(params) {
    const url = new URL(CFG.apiUrl, location.href);
    for (const k in params) {
      if (params[k] !== '' && params[k] != null) url.searchParams.set(k, params[k]);
    }
    const res = await fetch(url.toString(), { headers: { Accept: 'application/json' } });
    return { status: res.status, data: await res.json() };
  }

  async function apiPost(action, body) {
    const url = new URL(CFG.apiUrl, location.href);
    url.searchParams.set('action', action);
    const headers = { 'Content-Type': 'application/json', Accept: 'application/json' };
    if (adminKey) headers['X-Admin-Key'] = adminKey;
    const res = await fetch(url.toString(), {
      method: 'POST',
      headers,
      body: JSON.stringify(body || {}),
    });
    return { status: res.status, data: await res.json() };
  }

  const DL_SVG = '<svg class="ico-dl" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 2.5v7.5"/><path d="m4.75 7.25 3.25 3.25 3.25-3.25"/><path d="M2.5 12.5h11"/></svg>';
  function setCopyCount(node, count) {
    if (!node) return;
    node.innerHTML = DL_SVG;
    node.appendChild(document.createTextNode(String(count)));
  }

  /* ---------- Card rendering ---------- */
  function buildCard(item) {
    const parsed = decodeTS1(item.code);
    const canvas = el('canvas', { width: 720, height: 500, 'aria-label': item.title });
    if (parsed.ok) drawPreview(canvas, parsed.data);

    const preview = el('div', { class: 'card-preview', onclick: () => openDetail(item) }, [
      canvas,
      el('span', { class: 'card-diff diff-' + item.difficulty, text: t('diff_' + item.difficulty) }),
      el('div', { class: 'card-env' }, [
        el('span', { class: 'env-pill', text: t('time_' + item.time_of_day) }),
        item.weather === 'rain' ? el('span', { class: 'env-pill', text: '🌧 ' + t('weather_rain') }) : null,
      ]),
    ]);

    const likeBtn = el('button', {
      type: 'button',
      class: 'btn btn-ghost btn-sm' + (item.liked ? ' liked' : ''),
      onclick: () => toggleLike(item, likeBtn),
    }, ['♥ ', el('span', { text: String(item.likes) })]);

    const copyBtn = el('button', {
      type: 'button',
      class: 'btn btn-ghost btn-sm',
      text: t('copyCode'),
      onclick: () => handleCopy(item, copyCountEl),
    });

    const playBtn = el('a', {
      class: 'btn btn-primary btn-sm',
      href: buildPlayUrl(item.code),
      target: '_blank',
      rel: 'noopener',
      text: t('playShort'),
      onclick: () => {
        apiPost('copy', { id: item.id })
          .then(({ data }) => {
            if (data && data.ok) {
              item.copies = data.copies;
              setCopyCount(copyCountEl, item.copies);
            }
          })
          .catch(() => { });
      },
    });

    const copyCountEl = el('span', { class: 'mini-count' });
    setCopyCount(copyCountEl, item.copies);

    return el('article', { class: 'card', 'data-id': item.id }, [
      preview,
      el('div', { class: 'card-body' }, [
        el('h3', { class: 'card-title', text: item.title, onclick: () => openDetail(item) }),
        el('div', { class: 'card-author', text: t('byAuthor', { author: item.author }) + ' · ' + timeAgo(item.created_at) }),
        item.description ? el('p', { class: 'card-desc', text: item.description }) : el('p', { class: 'card-desc' }),
        el('div', { class: 'card-chips' }, [
          el('span', { class: 'chip' }, [
            el('i', { class: 'swatch', style: 'background:' + item.car_color }),
            t('style_' + item.car_style),
          ]),
          el('span', { class: 'chip', text: t('carsUnit', { n: item.car_count }) }),
          el('span', { class: 'chip', text: t('itemsUnit', { n: item.item_count }) }),
        ]),
        el('div', { class: 'card-foot' }, [
          el('div', { class: 'card-counters' }, [likeBtn, copyCountEl]),
          el('div', { class: 'card-btns' }, [copyBtn, playBtn]),
        ]),
      ]),
    ]);
  }

  async function loadList(page) {
    currentPage = page || 1;
    const grid = $('#grid');
    const state = $('#stateBox');
    const pag = $('#pagination');
    state.hidden = false;
    state.textContent = t('loading');
    grid.innerHTML = '';
    pag.hidden = true;

    const params = {
      action: 'list',
      page: currentPage,
      q: $('#searchInput').value.trim(),
      difficulty: $('#filterDifficulty').value,
      time: $('#filterTime').value,
      weather: $('#filterWeather').value,
      style: $('#filterStyle').value,
      sort: $('#sortSelect').value,
    };

    try {
      const { data } = await apiGet(params);
      if (!data || !data.ok) throw new Error('bad');

      adminEnabled = !!data.admin_enabled;
      $('#adminToggleBtn').hidden = !adminEnabled;

      if (data.stats) {
        $('#statScenarios').textContent = String(data.stats.scenarios);
        $('#statCopies').textContent = String(data.stats.copies);
        $('#statLikes').textContent = String(data.stats.likes);
      }

      currentItems = data.items || [];
      if (currentItems.length === 0) {
        const hasFilter = !!(params.q || params.difficulty || params.time || params.weather || params.style);
        state.innerHTML = '';
        state.appendChild(el('h3', { text: t(hasFilter ? 'emptyFilterTitle' : 'emptyTitle') }));
        state.appendChild(el('p', { text: t(hasFilter ? 'emptyFilterDesc' : 'emptyDesc') }));
        return;
      }

      state.hidden = true;
      for (const item of currentItems) {
        grid.appendChild(buildCard(item));
      }
      renderPagination(data.page, data.total_pages);
    } catch (e) {
      state.innerHTML = '';
      state.appendChild(el('p', { text: t('loadError') }));
    }
  }

  function renderPagination(page, totalPages) {
    const pag = $('#pagination');
    pag.innerHTML = '';
    if (totalPages <= 1) {
      pag.hidden = true;
      return;
    }
    pag.hidden = false;
    const prev = el('button', { type: 'button', class: 'page-btn', text: t('prevPage'), disabled: page <= 1, onclick: () => loadList(page - 1) });
    pag.appendChild(prev);
    const start = Math.max(1, page - 2);
    const end = Math.min(totalPages, page + 2);
    for (let p = start; p <= end; p++) {
      pag.appendChild(el('button', {
        type: 'button',
        class: 'page-btn' + (p === page ? ' active' : ''),
        text: String(p),
        onclick: () => loadList(p),
      }));
    }
    const next = el('button', { type: 'button', class: 'page-btn', text: t('nextPage'), disabled: page >= totalPages, onclick: () => loadList(page + 1) });
    pag.appendChild(next);
  }

  /* ---------- Actions ---------- */
  async function handleCopy(item, countNode) {
    const ok = await copyText(item.code, t('copied'));
    if (!ok) return;
    try {
      const { data } = await apiPost('copy', { id: item.id });
      if (data && data.ok) {
        item.copies = data.copies;
        setCopyCount(countNode, item.copies);
      }
    } catch (e) { /* non-fatal */ }
  }

  async function toggleLike(item, btn) {
    try {
      const { data } = await apiPost('like', { id: item.id });
      if (!data || !data.ok) return;
      item.liked = data.liked;
      item.likes = data.likes;
      if (btn) {
        btn.classList.toggle('liked', item.liked);
        const span = btn.querySelector('span');
        if (span) span.textContent = String(item.likes);
      }
      if (activeDetail && activeDetail.id === item.id) {
        const db = $('#detailLikeBtn');
        db.classList.toggle('liked', item.liked);
        db.querySelector('span').textContent = String(item.likes);
      }
    } catch (e) { /* non-fatal */ }
  }

  /* ---------- Modals ---------- */
  function openModal(id) {
    $('#' + id).hidden = false;
    document.body.style.overflow = 'hidden';
  }
  function closeModal(id) {
    $('#' + id).hidden = true;
    const anyOpen = Array.from(document.querySelectorAll('.modal-backdrop')).some((m) => !m.hidden);
    if (!anyOpen) document.body.style.overflow = '';
  }

  function openDetail(item) {
    activeDetail = item;
    $('#detailTitle').textContent = item.title;
    $('#detailDesc').textContent = item.description || '';
    $('#detailDesc').hidden = !item.description;
    $('#detailCodeOut').value = item.code;
    $('#detailPlayBtn').href = buildPlayUrl(item.code);

    const canvas = $('#detailPreviewCanvas');
    const parsed = decodeTS1(item.code);
    if (parsed.ok) drawPreview(canvas, parsed.data);

    const meta = $('#detailMeta');
    meta.innerHTML = '';
    meta.appendChild(el('span', { class: 'chip', text: t('byAuthor', { author: item.author }) }));
    meta.appendChild(el('span', { class: 'chip diff-' + item.difficulty, text: t('diff_' + item.difficulty) }));
    meta.appendChild(el('span', { class: 'chip', text: t('time_' + item.time_of_day) }));
    meta.appendChild(el('span', { class: 'chip', text: t('weather_' + item.weather) }));
    meta.appendChild(el('span', { class: 'chip' }, [el('i', { class: 'swatch', style: 'background:' + item.car_color }), t('style_' + item.car_style)]));
    meta.appendChild(el('span', { class: 'chip', text: t('carsUnit', { n: item.car_count }) }));
    meta.appendChild(el('span', { class: 'chip', text: t('itemsUnit', { n: item.item_count }) }));
    const dlChip = el('span', { class: 'chip', id: 'detailCopyChip' });
    setCopyCount(dlChip, item.copies);
    meta.appendChild(dlChip);

    const likeBtn = $('#detailLikeBtn');
    likeBtn.classList.toggle('liked', !!item.liked);
    likeBtn.querySelector('span').textContent = String(item.likes);

    $('#detailDeleteBtn').hidden = !(adminEnabled && adminKey);
    openModal('detailModal');
  }

  function updateSubmitPreview() {
    const raw = $('#subCode').value;
    const status = $('#codeStatus');
    const wrap = $('#submitPreviewWrap');
    const badges = $('#submitMetaBadges');
    if (!raw.trim()) {
      status.textContent = '';
      status.className = 'hint';
      wrap.hidden = true;
      return;
    }
    const res = decodeTS1(raw);
    if (!res.ok) {
      status.textContent = t(res.error);
      status.className = 'hint err';
      wrap.hidden = true;
      return;
    }
    const d = res.data;
    const cars = d.items.filter((i) => i && i.t === 'car').length;
    const timeKey = ['day', 'dusk', 'night'].includes(d.time) ? d.time : 'day';
    const weatherKey = d.weather === 'rain' ? 'rain' : 'dry';
    const styleKey = d.player && CAR_DIMS[d.player.style] ? d.player.style : 'sedan';
    const pColor = d.player && /^#[0-9a-f]{6}$/i.test(d.player.color) ? d.player.color : '#b3161d';

    status.textContent = t('codeValid', { name: d.name || 'Untitled yard', items: d.items.length, cars });
    status.className = 'hint ok';
    wrap.hidden = false;
    drawPreview($('#submitPreviewCanvas'), d);

    badges.innerHTML = '';
    badges.appendChild(el('span', { class: 'chip', text: t('time_' + timeKey) }));
    badges.appendChild(el('span', { class: 'chip', text: t('weather_' + weatherKey) }));
    badges.appendChild(el('span', { class: 'chip' }, [el('i', { class: 'swatch', style: 'background:' + pColor }), t('style_' + styleKey)]));
    badges.appendChild(el('span', { class: 'chip', text: t('carsUnit', { n: cars }) }));
    badges.appendChild(el('span', { class: 'chip', text: t('itemsUnit', { n: d.items.length }) }));

    if (!$('#subTitle').value.trim() && d.name) {
      $('#subTitle').value = String(d.name).slice(0, 60);
    }
  }

  async function handleSubmit(ev) {
    ev.preventDefault();
    const errBox = $('#submitError');
    errBox.hidden = true;

    const code = $('#subCode').value.trim();
    const check = decodeTS1(code);
    if (!check.ok) {
      errBox.textContent = t(check.error);
      errBox.hidden = false;
      return;
    }

    const btn = $('#submitSaveBtn');
    btn.disabled = true;
    btn.textContent = t('publishing');

    try {
      const { status, data } = await apiPost('submit', {
        code,
        title: $('#subTitle').value.trim(),
        author: $('#subAuthor').value.trim(),
        difficulty: $('#subDifficulty').value,
        description: $('#subDesc').value.trim(),
        website: $('#subWebsite').value,
      });
      if (!data || !data.ok) {
        const key = 'err_' + (data && data.error || 'generic');
        if (status === 409 && data && data.existing_title) {
          errBox.textContent = t('err_duplicate', { title: data.existing_title });
        } else {
          errBox.textContent = I18N[lang][key] ? t(key) : t('err_generic');
        }
        errBox.hidden = false;
        return;
      }

      $('#submitForm').reset();
      $('#codeStatus').textContent = '';
      $('#submitPreviewWrap').hidden = true;
      closeModal('submitModal');
      showToast(t('publishedOk'));
      loadList(1);
    } catch (e) {
      errBox.textContent = t('err_generic');
      errBox.hidden = false;
    } finally {
      btn.disabled = false;
      btn.textContent = t('publishBtn');
    }
  }

  /* ---------- Event wiring ---------- */
  function init() {
    applyI18n();

    $('#langToggle').addEventListener('click', () => {
      lang = lang === 'vi' ? 'en' : 'vi';
      localStorage.setItem(LS_LANG, lang);
      applyI18n();
      loadList(currentPage);
      updateSubmitPreview();
    });

    $('#openSubmitBtn').addEventListener('click', () => {
      $('#submitError').hidden = true;
      openModal('submitModal');
      setTimeout(() => $('#subCode').focus(), 40);
    });

    $('#subCode').addEventListener('input', updateSubmitPreview);
    $('#submitForm').addEventListener('submit', handleSubmit);

    for (const btn of document.querySelectorAll('[data-close]')) {
      btn.addEventListener('click', () => closeModal(btn.getAttribute('data-close')));
    }
    for (const bd of document.querySelectorAll('.modal-backdrop')) {
      bd.addEventListener('click', (e) => {
        if (e.target === bd) closeModal(bd.id);
      });
    }
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        for (const bd of document.querySelectorAll('.modal-backdrop')) {
          if (!bd.hidden) closeModal(bd.id);
        }
      }
    });

    $('#searchInput').addEventListener('input', () => {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => loadList(1), 260);
    });
    for (const id of ['filterDifficulty', 'filterTime', 'filterWeather', 'filterStyle', 'sortSelect']) {
      $('#' + id).addEventListener('change', () => loadList(1));
    }

    $('#detailPlayBtn').addEventListener('click', () => {
      if (!activeDetail) return;
      apiPost('copy', { id: activeDetail.id })
        .then(({ data }) => {
          if (data && data.ok) {
            activeDetail.copies = data.copies;
            const card = document.querySelector(`.card[data-id="${activeDetail.id}"] .mini-count`);
            if (card) setCopyCount(card, activeDetail.copies);
            setCopyCount($('#detailCopyChip'), activeDetail.copies);
          }
        })
        .catch(() => { });
    });
    $('#detailCopyBtn').addEventListener('click', () => {
      if (!activeDetail) return;
      handleCopy(activeDetail, null).then(() => {
        const card = document.querySelector(`.card[data-id="${activeDetail.id}"] .mini-count`);
        if (card) setCopyCount(card, activeDetail.copies);
        setCopyCount($('#detailCopyChip'), activeDetail.copies);
      });
    });
    $('#detailLikeBtn').addEventListener('click', () => {
      if (!activeDetail) return;
      const cardBtn = document.querySelector(`.card[data-id="${activeDetail.id}"] .btn-sm`);
      toggleLike(activeDetail, cardBtn && cardBtn.textContent.includes('♥') ? cardBtn : null);
    });
    $('#detailShareBtn').addEventListener('click', () => {
      if (!activeDetail) return;
      const url = new URL(location.href);
      url.search = '?id=' + activeDetail.id;
      copyText(url.toString(), t('linkCopied'));
    });
    $('#detailReportBtn').addEventListener('click', async () => {
      if (!activeDetail) return;
      try {
        const { data } = await apiPost('report', { id: activeDetail.id });
        if (data && data.ok) {
          showToast(data.already_reported ? t('reportAlready') : t('reportSent'));
        }
      } catch (e) {
        showToast(t('err_generic'));
      }
    });
    $('#detailDeleteBtn').addEventListener('click', async () => {
      if (!activeDetail) return;
      if (!confirm(t('deleteConfirm'))) return;
      try {
        const { data } = await apiPost('delete', { id: activeDetail.id });
        if (data && data.ok) {
          closeModal('detailModal');
          showToast(t('deleted'));
          loadList(currentPage);
        } else {
          showToast(t('err_unauthorized'));
        }
      } catch (e) {
        showToast(t('err_generic'));
      }
    });

    // Admin modal
    $('#adminToggleBtn').addEventListener('click', () => {
      $('#adminKeyInput').value = adminKey;
      openModal('adminModal');
    });
    $('#adminSaveBtn').addEventListener('click', () => {
      adminKey = $('#adminKeyInput').value.trim();
      if (adminKey) localStorage.setItem(LS_ADMIN, adminKey);
      else localStorage.removeItem(LS_ADMIN);
      closeModal('adminModal');
      showToast(t('adminSaved'));
    });
    $('#adminClearBtn').addEventListener('click', () => {
      adminKey = '';
      localStorage.removeItem(LS_ADMIN);
      closeModal('adminModal');
      showToast(t('adminCleared'));
    });

    loadList(1);

    // Open shared scenario if ?id= is present
    if (CFG.initialId) {
      apiGet({ action: 'get', id: CFG.initialId })
        .then(({ data }) => { if (data && data.ok && data.item) openDetail(data.item); })
        .catch(() => { });
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
