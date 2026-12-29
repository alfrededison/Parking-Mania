<?php
declare(strict_types=1);

/**
 * Strict server-side validator & metadata extractor for Parking Mania TS1. codes.
 * Matches js/scenario.js (Scn.DEFS, Scn.sanitize, Scn.toCode, Scn.fromCode).
 */

function pm_substr(string $str, int $start, int $length): string
{
    if (function_exists('mb_substr')) {
        return mb_substr($str, $start, $length, 'UTF-8');
    }
    return substr($str, $start, $length);
}

function pm_clean_text(string $str, int $maxLen): string
{
    $str = preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]+/u', ' ', $str) ?? '';
    $str = trim($str);
    return pm_substr($str, 0, $maxLen);
}

/**
 * Bounds of every numeric item field, the same as Scn.sanitize in js/scenario.js. A code the game wrote
 * always fits them, so a value outside them was made by hand: the preview loops over some of them.
 */
function pm_item_ranges(): array
{
    return [
        '*' => ['x' => [-40, 40], 'z' => [-30, 30], 'r' => [-720, 720]],
        'target' => ['w' => [1.6, 6], 'l' => [2.5, 12], 'dir' => [0, 1]],
        'wall' => ['len' => [0.6, 30]],
        'kerb' => ['len' => [0.6, 60], 'dep' => [0.2, 8]],
        'moto' => ['c' => [0, 5]],
        'tree' => ['v' => [0, 2]],
        'house' => ['len' => [3, 14], 'dep' => [3, 14], 'fl' => [1, 6], 'c' => [0, 7], 'sh' => [0, 8]],
        'gate' => ['w' => [2, 5], 'len' => [2.8, 30]],
        'ramp' => ['l' => [1.5, 60], 'w' => [1.5, 30], 'h0' => [0, 6], 'h1' => [0, 6]],
        'garage' => ['w' => [2.4, 5], 'l' => [4, 9], 'fh' => [0, 0.8], 'rl' => [0, 4], 'hd' => [1.9, 3], 'fl' => [0, 4], 'c' => [0, 7]],
        'lift' => ['n' => [1, 8], 'sw' => [2.2, 3.2], 'l' => [4.6, 6.4], 's' => [1, 9999]],
        'bays' => ['n' => [1, 20], 'w' => [1.6, 9], 'l' => [1.8, 9], 'ang' => [30, 90], 'first' => [0, 999]],
    ];
}

/** A field that is absent is fine (the game fills in its default); one that is present must be a number in range */
function pm_num_in_range(array $obj, string $key, float $min, float $max): bool
{
    if (!array_key_exists($key, $obj) || $obj[$key] === null) {
        return true;
    }
    $v = $obj[$key];
    if (is_bool($v) || !is_numeric($v)) {
        return false;
    }
    $v = (float)$v;
    return is_finite($v) && $v >= $min - 1e-6 && $v <= $max + 1e-6;
}

function pm_validate_code(string $rawCode, array $cfg): array
{
    $maxBytes = (int)($cfg['max_code_bytes'] ?? 65536);
    $maxItems = (int)($cfg['max_items'] ?? 400);

    $code = trim($rawCode);
    if ($code === '') {
        return ['ok' => false, 'error' => 'code_empty'];
    }
    if (strlen($code) > $maxBytes) {
        return ['ok' => false, 'error' => 'code_too_large'];
    }
    if (!preg_match('/^TS1\.([A-Za-z0-9+\/]+={0,2})$/', $code, $m)) {
        return ['ok' => false, 'error' => 'code_invalid_prefix'];
    }

    // Re-pad base64 because Scn.toCode() strips trailing '='
    $b64 = rtrim($m[1], '=');
    $pad = strlen($b64) % 4;
    if ($pad === 1) {
        return ['ok' => false, 'error' => 'code_corrupt'];
    }
    if ($pad > 0) {
        $b64 .= str_repeat('=', 4 - $pad);
    }

    $json = base64_decode($b64, true);
    if ($json === false || $json === '') {
        return ['ok' => false, 'error' => 'code_corrupt'];
    }

    $data = json_decode($json, true);
    if (!is_array($data)) {
        return ['ok' => false, 'error' => 'code_corrupt'];
    }

    if (!isset($data['items']) || !is_array($data['items'])) {
        return ['ok' => false, 'error' => 'code_missing_items'];
    }

    $validTimes = ['day', 'dusk', 'night'];
    $validWeather = ['dry', 'rain'];
    $validStyles = ['city', 'hatch', 'sedan', 'suv', 'pickup', 'van'];
    $validTypes = [
        'start', 'target', 'car', 'cone', 'bollard', 'barrier', 'wall', 'kerb',
        'pillar', 'planter', 'bays', 'stop', 'moto', 'tree', 'house', 'gate',
        'ramp', 'garage', 'lift',
    ];
    $obstacleTypes = ['cone', 'bollard', 'barrier', 'wall', 'pillar', 'planter', 'stop', 'moto', 'gate', 'ramp', 'garage', 'lift'];

    // A field that is there must hold one of the known values: the game looks them up by name
    if (isset($data['time']) && !in_array($data['time'], $validTimes, true)) {
        return ['ok' => false, 'error' => 'code_invalid_value'];
    }
    if (isset($data['weather']) && !in_array($data['weather'], $validWeather, true)) {
        return ['ok' => false, 'error' => 'code_invalid_value'];
    }
    if (isset($data['player']) && !is_array($data['player'])) {
        return ['ok' => false, 'error' => 'code_invalid_value'];
    }
    $player = $data['player'] ?? [];
    if (isset($player['style']) && !in_array($player['style'], $validStyles, true)) {
        return ['ok' => false, 'error' => 'code_invalid_value'];
    }
    if (!pm_num_in_range($player, 'L', 3.0, 7.0) || !pm_num_in_range($player, 'W', 1.5, 2.3)) {
        return ['ok' => false, 'error' => 'code_invalid_value'];
    }
    if (count($data['items']) > $maxItems) {
        return ['ok' => false, 'error' => 'code_too_many_items'];
    }

    $time = $data['time'] ?? 'day';
    $weather = $data['weather'] ?? 'dry';
    $carStyle = $player['style'] ?? 'sedan';
    $carColor = (isset($player['color']) && is_string($player['color']) && preg_match('/^#[0-9a-f]{6}$/i', $player['color']))
        ? strtolower($player['color'])
        : '#b3161d';

    $rawName = isset($data['name']) && is_string($data['name']) ? $data['name'] : 'Untitled yard';
    $scenarioName = pm_clean_text($rawName, 48);
    if ($scenarioName === '') {
        $scenarioName = 'Untitled yard';
    }

    $itemCount = 0;
    $carCount = 0;
    $obstacleCount = 0;
    $hasStart = false;
    $hasTarget = false;

    $ranges = pm_item_ranges();
    foreach ($data['items'] as $it) {
        if (!is_array($it) || !isset($it['t']) || !is_string($it['t'])) {
            continue;
        }
        $type = $it['t'];
        if (!in_array($type, $validTypes, true)) {
            continue;
        }
        foreach ($ranges['*'] + ($ranges[$type] ?? []) as $key => [$min, $max]) {
            if (!pm_num_in_range($it, $key, (float)$min, (float)$max)) {
                return ['ok' => false, 'error' => 'code_invalid_value'];
            }
        }
        if ($type === 'car' && isset($it['style']) && !in_array($it['style'], $validStyles, true)) {
            return ['ok' => false, 'error' => 'code_invalid_value'];
        }
        $itemCount++;
        if ($type === 'start') {
            $hasStart = true;
        } elseif ($type === 'target') {
            $hasTarget = true;
        } elseif ($type === 'car') {
            $carCount++;
        } elseif (in_array($type, $obstacleTypes, true)) {
            $obstacleCount++;
        }
    }

    if ($itemCount < 2) {
        return ['ok' => false, 'error' => 'code_empty_yard'];
    }
    if (!$hasStart || !$hasTarget) {
        return ['ok' => false, 'error' => 'code_missing_start_target'];
    }

    // Store normalized prefix without trailing '=' so duplicate detection is reliable
    $canonicalCode = 'TS1.' . rtrim($m[1], '=');

    return [
        'ok' => true,
        'code' => $canonicalCode,
        'code_hash' => hash('sha256', $canonicalCode),
        'meta' => [
            'name' => $scenarioName,
            'time_of_day' => $time,
            'weather' => $weather,
            'car_style' => $carStyle,
            'car_color' => $carColor,
            'item_count' => $itemCount,
            'car_count' => $carCount,
            'obstacle_count' => $obstacleCount,
        ],
    ];
}
