<?php
declare(strict_types=1);

/**
 * Loads the starter scenarios in seed.json into the community database.
 *
 * - Command line: php seed.php
 * - Browser: open seed.php and enter the admin_key from config.php (closed while that key is empty)
 *
 * Safe to run again: a scenario whose code is already there is skipped. One deleted since comes back.
 */

$cfg = require __DIR__ . '/config.php';
require __DIR__ . '/db.php';
require __DIR__ . '/validate.php';

/** Returns one line of text for each scenario; throws if the file or the database cannot be used */
function pm_seed(array $cfg): array
{
    $list = json_decode((string)file_get_contents(__DIR__ . '/seed.json'), true);
    if (!is_array($list)) {
        throw new RuntimeException('seed.json is missing or damaged.');
    }
    $pdo = pm_db($cfg);
    $find = $pdo->prepare('SELECT id FROM scenarios WHERE code_hash = ? LIMIT 1');
    $ins = $pdo->prepare(
        'INSERT INTO scenarios (
            title, description, author, difficulty, code, code_hash,
            time_of_day, weather, car_style, car_color,
            item_count, car_count, obstacle_count, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
    );
    $now = time();
    $log = [];
    $pdo->beginTransaction();
    try {
        // The page lists the newest first, so the file goes in backwards: the easy ones then come out on top
        foreach (array_reverse($list) as $s) {
            $check = pm_validate_code((string)$s['code'], $cfg);
            if (!$check['ok']) {
                $log[] = 'REJECTED (' . $check['error'] . '): ' . $s['title'];
                continue;
            }
            $find->execute([$check['code_hash']]);
            if ($find->fetchColumn() !== false) {
                $log[] = 'already there: ' . $s['title'];
                continue;
            }
            $m = $check['meta'];
            $ins->execute([
                $s['title'], $s['description'], 'Parking Mania', $s['difficulty'], $check['code'], $check['code_hash'],
                $m['time_of_day'], $m['weather'], $m['car_style'], $m['car_color'],
                $m['item_count'], $m['car_count'], $m['obstacle_count'], $now,
            ]);
            $log[] = 'added: ' . $s['title'];
        }
        $pdo->commit();
    } catch (Throwable $e) {
        $pdo->rollBack();
        throw $e;
    }
    return $log;
}

if (PHP_SAPI === 'cli') {
    echo implode("\n", pm_seed($cfg)), "\n";
    exit;
}

header('Content-Type: text/html; charset=utf-8');
header('Cache-Control: no-store');
header('X-Robots-Tag: noindex');
$key = (string)($cfg['admin_key'] ?? '');
$out = '';
if ($key === '') {
    http_response_code(403);
    $out = 'Set admin_key in config.php first.';
} elseif (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'POST') {
    $given = $_POST['key'] ?? '';
    if (!is_string($given) || !hash_equals($key, $given)) {
        http_response_code(403);
        $out = 'Wrong admin key.';
    } else {
        try {
            $out = implode("\n", pm_seed($cfg));
        } catch (Throwable $e) {
            error_log('seed.php: ' . $e->getMessage());
            http_response_code(500);
            $out = 'Could not load the scenarios. Check seed.json, the database settings and the folder permissions.';
        }
    }
}
?>
<!DOCTYPE html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Load starter scenarios</title>
<body style="font: 16px/1.5 system-ui, sans-serif; max-width: 40rem; margin: 2rem auto; padding: 0 1rem">
<h1>Load starter scenarios</h1>
<?php if ($key !== ''): ?>
<form method="post">
  <label>Admin key <input type="password" name="key" required autocomplete="off"></label>
  <button>Load</button>
</form>
<?php endif; ?>
<pre style="white-space: pre-wrap"><?= htmlspecialchars($out, ENT_QUOTES, 'UTF-8') ?></pre>
</body>
</html>
