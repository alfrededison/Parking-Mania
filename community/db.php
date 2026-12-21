<?php
declare(strict_types=1);

/**
 * Database connection and automatic schema creation (SQLite & MySQL/MariaDB).
 */
function pm_db(array $cfg): PDO
{
    static $pdo = null;
    if ($pdo instanceof PDO) {
        return $pdo;
    }

    $driver = $cfg['db_driver'] ?? 'sqlite';

    if ($driver === 'mysql') {
        $m = $cfg['mysql'];
        $dsn = sprintf(
            'mysql:host=%s;port=%d;dbname=%s;charset=%s',
            $m['host'],
            (int)($m['port'] ?? 3306),
            $m['dbname'],
            $m['charset'] ?? 'utf8mb4'
        );
        $pdo = new PDO($dsn, $m['user'], $m['pass'], [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
        ]);
        pm_init_mysql($pdo);
        return $pdo;
    }

    // Default: SQLite
    $path = $cfg['sqlite_path'] ?? (__DIR__ . '/data/scenarios.sqlite');
    $dir = dirname($path);
    if (!is_dir($dir) && !@mkdir($dir, 0755, true) && !is_dir($dir)) {
        throw new RuntimeException('Cannot create data directory. Check folder permissions.');
    }

    $pdo = new PDO('sqlite:' . $path, null, null, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    ]);
    $pdo->exec('PRAGMA journal_mode = WAL;');
    $pdo->exec('PRAGMA foreign_keys = ON;');
    $pdo->exec('PRAGMA busy_timeout = 5000;');
    pm_init_sqlite($pdo);
    return $pdo;
}

function pm_init_sqlite(PDO $pdo): void
{
    $pdo->exec(<<<'SQL'
CREATE TABLE IF NOT EXISTS scenarios (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    author TEXT NOT NULL DEFAULT 'Anonymous',
    difficulty TEXT NOT NULL DEFAULT 'medium',
    code TEXT NOT NULL,
    code_hash TEXT NOT NULL UNIQUE,
    time_of_day TEXT NOT NULL DEFAULT 'day',
    weather TEXT NOT NULL DEFAULT 'dry',
    car_style TEXT NOT NULL DEFAULT 'sedan',
    car_color TEXT NOT NULL DEFAULT '#b3161d',
    item_count INTEGER NOT NULL DEFAULT 0,
    car_count INTEGER NOT NULL DEFAULT 0,
    obstacle_count INTEGER NOT NULL DEFAULT 0,
    copies INTEGER NOT NULL DEFAULT 0,
    likes INTEGER NOT NULL DEFAULT 0,
    reports INTEGER NOT NULL DEFAULT 0,
    hidden INTEGER NOT NULL DEFAULT 0,
    ip_hash TEXT NOT NULL DEFAULT '',
    created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_scenarios_created ON scenarios(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_scenarios_copies ON scenarios(copies DESC);
CREATE INDEX IF NOT EXISTS idx_scenarios_likes ON scenarios(likes DESC);
CREATE INDEX IF NOT EXISTS idx_scenarios_filters ON scenarios(hidden, time_of_day, weather, car_style, difficulty);

CREATE TABLE IF NOT EXISTS rate_limits (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ip_hash TEXT NOT NULL,
    action TEXT NOT NULL,
    created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_rate_lookup ON rate_limits(ip_hash, action, created_at);

CREATE TABLE IF NOT EXISTS scenario_likes (
    scenario_id INTEGER NOT NULL,
    ip_hash TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    PRIMARY KEY (scenario_id, ip_hash),
    FOREIGN KEY (scenario_id) REFERENCES scenarios(id) ON DELETE CASCADE
);
SQL);
}

function pm_init_mysql(PDO $pdo): void
{
    $pdo->exec(<<<'SQL'
CREATE TABLE IF NOT EXISTS scenarios (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    title VARCHAR(80) NOT NULL,
    description VARCHAR(500) NOT NULL DEFAULT '',
    author VARCHAR(40) NOT NULL DEFAULT 'Anonymous',
    difficulty VARCHAR(16) NOT NULL DEFAULT 'medium',
    code MEDIUMTEXT NOT NULL,
    code_hash CHAR(64) NOT NULL UNIQUE,
    time_of_day VARCHAR(16) NOT NULL DEFAULT 'day',
    weather VARCHAR(16) NOT NULL DEFAULT 'dry',
    car_style VARCHAR(16) NOT NULL DEFAULT 'sedan',
    car_color CHAR(7) NOT NULL DEFAULT '#b3161d',
    item_count INT UNSIGNED NOT NULL DEFAULT 0,
    car_count INT UNSIGNED NOT NULL DEFAULT 0,
    obstacle_count INT UNSIGNED NOT NULL DEFAULT 0,
    copies INT UNSIGNED NOT NULL DEFAULT 0,
    likes INT UNSIGNED NOT NULL DEFAULT 0,
    reports INT UNSIGNED NOT NULL DEFAULT 0,
    hidden TINYINT(1) NOT NULL DEFAULT 0,
    ip_hash CHAR(64) NOT NULL DEFAULT '',
    created_at INT UNSIGNED NOT NULL,
    INDEX idx_scenarios_created (created_at),
    INDEX idx_scenarios_copies (copies),
    INDEX idx_scenarios_likes (likes),
    INDEX idx_scenarios_filters (hidden, time_of_day, weather, car_style, difficulty)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
SQL);

    $pdo->exec(<<<'SQL'
CREATE TABLE IF NOT EXISTS rate_limits (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
    ip_hash CHAR(64) NOT NULL,
    action VARCHAR(24) NOT NULL,
    created_at INT UNSIGNED NOT NULL,
    INDEX idx_rate_lookup (ip_hash, action, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
SQL);

    $pdo->exec(<<<'SQL'
CREATE TABLE IF NOT EXISTS scenario_likes (
    scenario_id INT UNSIGNED NOT NULL,
    ip_hash CHAR(64) NOT NULL,
    created_at INT UNSIGNED NOT NULL,
    PRIMARY KEY (scenario_id, ip_hash),
    CONSTRAINT fk_likes_scenario FOREIGN KEY (scenario_id) REFERENCES scenarios(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
SQL);
}
