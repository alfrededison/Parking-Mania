<?php
declare(strict_types=1);

/**
 * Parking Mania — Community Scenarios JSON API
 */

$cfg = require __DIR__ . '/config.php';
require __DIR__ . '/db.php';
require __DIR__ . '/validate.php';

// CORS headers for allowed origins (optional cross-origin fetches)
$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
$allowedOrigins = $cfg['cors_origins'] ?? [];
if ($origin !== '' && in_array($origin, $allowedOrigins, true)) {
    header('Access-Control-Allow-Origin: ' . $origin);
    header('Vary: Origin');
    header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
    header('Access-Control-Allow-Headers: Content-Type, X-Admin-Key');
}
if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'OPTIONS') {
    http_response_code(204);
    exit;
}

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
header('Cache-Control: no-store');

function pm_json(array $payload, int $status = 200): void
{
    http_response_code($status);
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

/* POST bodies must be JSON sent as application/json: a form or a no-cors fetch from another site
   cannot set that type without a CORS preflight, which only the allowed origins pass */
function pm_body(): array
{
    $raw = file_get_contents('php://input');
    if ($raw === false || $raw === '') {
        return [];
    }
    $decoded = json_decode($raw, true);
    return is_array($decoded) ? $decoded : [];
}

function pm_client_ip(): string
{
    // On HelioHost Tommy (Apache/Plesk), REMOTE_ADDR is the reliable client IP.
    return (string)($_SERVER['REMOTE_ADDR'] ?? '0.0.0.0');
}

function pm_ip_hash(array $cfg): string
{
    $salt = (string)($cfg['ip_salt'] ?? 'pm-default-salt');
    return hash('sha256', $salt . '|' . pm_client_ip());
}

function pm_check_rate(PDO $pdo, string $ipHash, string $action, int $windowSec, int $maxCount): bool
{
    $now = time();
    $cutoff = $now - $windowSec;

    // Periodic lightweight cleanup (1 in 20 calls)
    if (mt_rand(1, 20) === 1) {
        $old = $now - 86400 * 2;
        $del = $pdo->prepare('DELETE FROM rate_limits WHERE created_at < ?');
        $del->execute([$old]);
    }

    $stmt = $pdo->prepare('SELECT COUNT(*) FROM rate_limits WHERE ip_hash = ? AND action = ? AND created_at >= ?');
    $stmt->execute([$ipHash, $action, $cutoff]);
    $count = (int)$stmt->fetchColumn();
    return $count < $maxCount;
}

function pm_record_rate(PDO $pdo, string $ipHash, string $action): void
{
    $stmt = $pdo->prepare('INSERT INTO rate_limits (ip_hash, action, created_at) VALUES (?, ?, ?)');
    $stmt->execute([$ipHash, $action, time()]);
}

function pm_is_admin(array $cfg): bool
{
    $configured = (string)($cfg['admin_key'] ?? '');
    if ($configured === '') {
        return false;
    }
    $provided = (string)($_SERVER['HTTP_X_ADMIN_KEY'] ?? '');
    return $provided !== '' && hash_equals($configured, $provided);
}

try {
    $pdo = pm_db($cfg);
} catch (Throwable $e) {
    pm_json(['ok' => false, 'error' => 'db_error', 'message' => 'Database unavailable. Check server configuration and folder permissions.'], 500);
}

$action = (string)($_GET['action'] ?? 'list');
$method = (string)($_SERVER['REQUEST_METHOD'] ?? 'GET');

if ($method === 'POST') {
    $contentType = strtolower(trim(explode(';', (string)($_SERVER['CONTENT_TYPE'] ?? $_SERVER['HTTP_CONTENT_TYPE'] ?? ''))[0]));
    if ($contentType !== 'application/json') {
        pm_json(['ok' => false, 'error' => 'unsupported_media_type'], 415);
    }
}
$ipHash = pm_ip_hash($cfg);

switch ($action) {
    case 'list':
        if ($method !== 'GET') {
            pm_json(['ok' => false, 'error' => 'method_not_allowed'], 405);
        }

        $q = pm_clean_text((string)($_GET['q'] ?? ''), 80);
        $time = (string)($_GET['time'] ?? '');
        $weather = (string)($_GET['weather'] ?? '');
        $style = (string)($_GET['style'] ?? '');
        $difficulty = (string)($_GET['difficulty'] ?? '');
        $sort = (string)($_GET['sort'] ?? 'newest');
        $page = max(1, (int)($_GET['page'] ?? 1));
        $perPage = min(30, max(1, (int)($cfg['per_page'] ?? 12)));
        $offset = ($page - 1) * $perPage;

        $where = ['hidden = 0'];
        $params = [];

        if ($q !== '') {
            $where[] = '(title LIKE ? OR description LIKE ? OR author LIKE ?)';
            $like = '%' . $q . '%';
            $params[] = $like;
            $params[] = $like;
            $params[] = $like;
        }
        if (in_array($time, ['day', 'dusk', 'night'], true)) {
            $where[] = 'time_of_day = ?';
            $params[] = $time;
        }
        if (in_array($weather, ['dry', 'rain'], true)) {
            $where[] = 'weather = ?';
            $params[] = $weather;
        }
        if (in_array($style, ['city', 'hatch', 'sedan', 'suv', 'pickup', 'van'], true)) {
            $where[] = 'car_style = ?';
            $params[] = $style;
        }
        if (in_array($difficulty, ['easy', 'medium', 'hard', 'expert'], true)) {
            $where[] = 'difficulty = ?';
            $params[] = $difficulty;
        }

        $orderBy = 'created_at DESC, id DESC';
        if ($sort === 'popular') {
            $orderBy = 'copies DESC, likes DESC, id DESC';
        } elseif ($sort === 'likes') {
            $orderBy = 'likes DESC, copies DESC, id DESC';
        }

        $whereSql = implode(' AND ', $where);

        $countStmt = $pdo->prepare("SELECT COUNT(*) FROM scenarios WHERE {$whereSql}");
        $countStmt->execute($params);
        $total = (int)$countStmt->fetchColumn();

        $listSql = "SELECT id, title, description, author, difficulty, code, time_of_day, weather, car_style, car_color, item_count, car_count, obstacle_count, copies, likes, created_at
                    FROM scenarios
                    WHERE {$whereSql}
                    ORDER BY {$orderBy}
                    LIMIT {$perPage} OFFSET {$offset}";
        $listStmt = $pdo->prepare($listSql);
        $listStmt->execute($params);
        $rows = $listStmt->fetchAll();

        // Mark which scenarios this visitor has liked
        $likedIds = [];
        if (count($rows) > 0) {
            $ids = array_map(static function ($r) { return (int)$r['id']; }, $rows);
            $placeholders = implode(',', array_fill(0, count($ids), '?'));
            $lkStmt = $pdo->prepare("SELECT scenario_id FROM scenario_likes WHERE ip_hash = ? AND scenario_id IN ({$placeholders})");
            $lkStmt->execute(array_merge([$ipHash], $ids));
            foreach ($lkStmt->fetchAll() as $lk) {
                $likedIds[(int)$lk['scenario_id']] = true;
            }
        }

        $items = [];
        foreach ($rows as $r) {
            $id = (int)$r['id'];
            $items[] = [
                'id' => $id,
                'title' => $r['title'],
                'description' => $r['description'],
                'author' => $r['author'],
                'difficulty' => $r['difficulty'],
                'code' => $r['code'],
                'time_of_day' => $r['time_of_day'],
                'weather' => $r['weather'],
                'car_style' => $r['car_style'],
                'car_color' => $r['car_color'],
                'item_count' => (int)$r['item_count'],
                'car_count' => (int)$r['car_count'],
                'obstacle_count' => (int)$r['obstacle_count'],
                'copies' => (int)$r['copies'],
                'likes' => (int)$r['likes'],
                'liked' => isset($likedIds[$id]),
                'created_at' => (int)$r['created_at'],
            ];
        }

        // Global summary stats
        $statsRow = $pdo->query('SELECT COUNT(*) AS total_scenarios, COALESCE(SUM(copies), 0) AS total_copies, COALESCE(SUM(likes), 0) AS total_likes FROM scenarios WHERE hidden = 0')->fetch();

        pm_json([
            'ok' => true,
            'items' => $items,
            'page' => $page,
            'per_page' => $perPage,
            'total' => $total,
            'total_pages' => max(1, (int)ceil($total / $perPage)),
            'stats' => [
                'scenarios' => (int)($statsRow['total_scenarios'] ?? 0),
                'copies' => (int)($statsRow['total_copies'] ?? 0),
                'likes' => (int)($statsRow['total_likes'] ?? 0),
            ],
            'admin_enabled' => ((string)($cfg['admin_key'] ?? '')) !== '',
        ]);
        break;

    case 'get':
        if ($method !== 'GET') {
            pm_json(['ok' => false, 'error' => 'method_not_allowed'], 405);
        }
        $id = (int)($_GET['id'] ?? 0);
        if ($id <= 0) {
            pm_json(['ok' => false, 'error' => 'invalid_id'], 400);
        }
        $stmt = $pdo->prepare('SELECT id, title, description, author, difficulty, code, time_of_day, weather, car_style, car_color, item_count, car_count, obstacle_count, copies, likes, created_at FROM scenarios WHERE id = ? AND hidden = 0');
        $stmt->execute([$id]);
        $r = $stmt->fetch();
        if (!$r) {
            pm_json(['ok' => false, 'error' => 'not_found'], 404);
        }
        $lkStmt = $pdo->prepare('SELECT 1 FROM scenario_likes WHERE scenario_id = ? AND ip_hash = ?');
        $lkStmt->execute([$id, $ipHash]);
        $liked = (bool)$lkStmt->fetchColumn();

        pm_json([
            'ok' => true,
            'item' => [
                'id' => (int)$r['id'],
                'title' => $r['title'],
                'description' => $r['description'],
                'author' => $r['author'],
                'difficulty' => $r['difficulty'],
                'code' => $r['code'],
                'time_of_day' => $r['time_of_day'],
                'weather' => $r['weather'],
                'car_style' => $r['car_style'],
                'car_color' => $r['car_color'],
                'item_count' => (int)$r['item_count'],
                'car_count' => (int)$r['car_count'],
                'obstacle_count' => (int)$r['obstacle_count'],
                'copies' => (int)$r['copies'],
                'likes' => (int)$r['likes'],
                'liked' => $liked,
                'created_at' => (int)$r['created_at'],
            ],
        ]);
        break;

    case 'submit':
        if ($method !== 'POST') {
            pm_json(['ok' => false, 'error' => 'method_not_allowed'], 405);
        }
        $body = pm_body();

        // Honeypot field: real users leave this empty
        if (!empty($body['website'])) {
            pm_json(['ok' => false, 'error' => 'spam_detected'], 400);
        }

        $maxHour = (int)($cfg['submit_max_per_hour'] ?? 5);
        $maxDay = (int)($cfg['submit_max_per_day'] ?? 20);
        if (!pm_check_rate($pdo, $ipHash, 'submit', 3600, $maxHour)) {
            pm_json(['ok' => false, 'error' => 'rate_limited_hour'], 429);
        }
        if (!pm_check_rate($pdo, $ipHash, 'submit', 86400, $maxDay)) {
            pm_json(['ok' => false, 'error' => 'rate_limited_day'], 429);
        }

        $rawCode = (string)($body['code'] ?? '');
        $check = pm_validate_code($rawCode, $cfg);
        if (!$check['ok']) {
            pm_json(['ok' => false, 'error' => $check['error']], 400);
        }

        // Duplicate check
        $dupStmt = $pdo->prepare('SELECT id, title FROM scenarios WHERE code_hash = ? LIMIT 1');
        $dupStmt->execute([$check['code_hash']]);
        $dup = $dupStmt->fetch();
        if ($dup) {
            pm_json([
                'ok' => false,
                'error' => 'duplicate',
                'existing_id' => (int)$dup['id'],
                'existing_title' => $dup['title'],
            ], 409);
        }

        $meta = $check['meta'];
        $title = pm_clean_text((string)($body['title'] ?? ''), 60);
        if ($title === '') {
            $title = $meta['name'];
        }
        $description = pm_clean_text((string)($body['description'] ?? ''), 400);
        $author = pm_clean_text((string)($body['author'] ?? ''), 32);
        if ($author === '') {
            $author = 'Anonymous';
        }
        $difficulty = (string)($body['difficulty'] ?? 'medium');
        if (!in_array($difficulty, ['easy', 'medium', 'hard', 'expert'], true)) {
            $difficulty = 'medium';
        }

        $now = time();
        $ins = $pdo->prepare(
            'INSERT INTO scenarios (
                title, description, author, difficulty, code, code_hash,
                time_of_day, weather, car_style, car_color,
                item_count, car_count, obstacle_count, ip_hash, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
        );
        $ins->execute([
            $title,
            $description,
            $author,
            $difficulty,
            $check['code'],
            $check['code_hash'],
            $meta['time_of_day'],
            $meta['weather'],
            $meta['car_style'],
            $meta['car_color'],
            $meta['item_count'],
            $meta['car_count'],
            $meta['obstacle_count'],
            $ipHash,
            $now,
        ]);

        $newId = (int)$pdo->lastInsertId();
        pm_record_rate($pdo, $ipHash, 'submit');

        pm_json([
            'ok' => true,
            'id' => $newId,
            'item' => [
                'id' => $newId,
                'title' => $title,
                'description' => $description,
                'author' => $author,
                'difficulty' => $difficulty,
                'code' => $check['code'],
                'time_of_day' => $meta['time_of_day'],
                'weather' => $meta['weather'],
                'car_style' => $meta['car_style'],
                'car_color' => $meta['car_color'],
                'item_count' => $meta['item_count'],
                'car_count' => $meta['car_count'],
                'obstacle_count' => $meta['obstacle_count'],
                'copies' => 0,
                'likes' => 0,
                'liked' => false,
                'created_at' => $now,
            ],
        ], 201);
        break;

    case 'copy':
        if ($method !== 'POST') {
            pm_json(['ok' => false, 'error' => 'method_not_allowed'], 405);
        }
        $body = pm_body();
        $id = (int)($body['id'] ?? $_GET['id'] ?? 0);
        if ($id <= 0) {
            pm_json(['ok' => false, 'error' => 'invalid_id'], 400);
        }

        // Light throttle per IP+scenario so one spammer can't inflate copies rapidly
        $rateKey = 'copy_' . $id;
        if (pm_check_rate($pdo, $ipHash, $rateKey, 60, 1)) {
            $upd = $pdo->prepare('UPDATE scenarios SET copies = copies + 1 WHERE id = ? AND hidden = 0');
            $upd->execute([$id]);
            if ($upd->rowCount() > 0) {
                pm_record_rate($pdo, $ipHash, $rateKey);
            }
        }
        $sel = $pdo->prepare('SELECT copies FROM scenarios WHERE id = ?');
        $sel->execute([$id]);
        $copies = $sel->fetchColumn();
        if ($copies === false) {
            pm_json(['ok' => false, 'error' => 'not_found'], 404);
        }
        pm_json(['ok' => true, 'copies' => (int)$copies]);
        break;

    case 'like':
        if ($method !== 'POST') {
            pm_json(['ok' => false, 'error' => 'method_not_allowed'], 405);
        }
        $body = pm_body();
        $id = (int)($body['id'] ?? $_GET['id'] ?? 0);
        if ($id <= 0) {
            pm_json(['ok' => false, 'error' => 'invalid_id'], 400);
        }

        $exists = $pdo->prepare('SELECT 1 FROM scenarios WHERE id = ? AND hidden = 0');
        $exists->execute([$id]);
        if (!$exists->fetchColumn()) {
            pm_json(['ok' => false, 'error' => 'not_found'], 404);
        }

        $check = $pdo->prepare('SELECT 1 FROM scenario_likes WHERE scenario_id = ? AND ip_hash = ?');
        $check->execute([$id, $ipHash]);
        $already = (bool)$check->fetchColumn();

        $pdo->beginTransaction();
        try {
            if ($already) {
                $del = $pdo->prepare('DELETE FROM scenario_likes WHERE scenario_id = ? AND ip_hash = ?');
                $del->execute([$id, $ipHash]);
                $upd = $pdo->prepare('UPDATE scenarios SET likes = CASE WHEN likes > 0 THEN likes - 1 ELSE 0 END WHERE id = ?');
                $upd->execute([$id]);
                $liked = false;
            } else {
                $ins = $pdo->prepare('INSERT INTO scenario_likes (scenario_id, ip_hash, created_at) VALUES (?, ?, ?)');
                $ins->execute([$id, $ipHash, time()]);
                $upd = $pdo->prepare('UPDATE scenarios SET likes = likes + 1 WHERE id = ?');
                $upd->execute([$id]);
                $liked = true;
            }
            $pdo->commit();
        } catch (Throwable $e) {
            $pdo->rollBack();
            pm_json(['ok' => false, 'error' => 'db_error'], 500);
        }

        $sel = $pdo->prepare('SELECT likes FROM scenarios WHERE id = ?');
        $sel->execute([$id]);
        pm_json(['ok' => true, 'liked' => $liked, 'likes' => (int)$sel->fetchColumn()]);
        break;

    case 'report':
        if ($method !== 'POST') {
            pm_json(['ok' => false, 'error' => 'method_not_allowed'], 405);
        }
        $body = pm_body();
        $id = (int)($body['id'] ?? $_GET['id'] ?? 0);
        if ($id <= 0) {
            pm_json(['ok' => false, 'error' => 'invalid_id'], 400);
        }

        $maxReports = (int)($cfg['report_max_per_hour'] ?? 10);
        if (!pm_check_rate($pdo, $ipHash, 'report', 3600, $maxReports)) {
            pm_json(['ok' => false, 'error' => 'rate_limited_hour'], 429);
        }
        $rateKey = 'report_' . $id;
        if (!pm_check_rate($pdo, $ipHash, $rateKey, 86400, 1)) {
            pm_json(['ok' => true, 'already_reported' => true]);
        }

        $upd = $pdo->prepare('UPDATE scenarios SET reports = reports + 1 WHERE id = ? AND hidden = 0');
        $upd->execute([$id]);
        if ($upd->rowCount() === 0) {
            pm_json(['ok' => false, 'error' => 'not_found'], 404);
        }
        pm_record_rate($pdo, $ipHash, 'report');
        pm_record_rate($pdo, $ipHash, $rateKey);
        pm_json(['ok' => true]);
        break;

    case 'delete':
        if ($method !== 'POST') {
            pm_json(['ok' => false, 'error' => 'method_not_allowed'], 405);
        }
        if (!pm_is_admin($cfg)) {
            pm_json(['ok' => false, 'error' => 'unauthorized'], 403);
        }
        $body = pm_body();
        $id = (int)($body['id'] ?? $_GET['id'] ?? 0);
        if ($id <= 0) {
            pm_json(['ok' => false, 'error' => 'invalid_id'], 400);
        }
        $del = $pdo->prepare('DELETE FROM scenarios WHERE id = ?');
        $del->execute([$id]);
        if ($del->rowCount() === 0) {
            pm_json(['ok' => false, 'error' => 'not_found'], 404);
        }
        pm_json(['ok' => true, 'deleted' => $id]);
        break;

    default:
        pm_json(['ok' => false, 'error' => 'unknown_action'], 400);
}
