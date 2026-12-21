<?php
declare(strict_types=1);

/**
 * Parking Mania — Community Scenarios configuration
 * Ready for HelioHost Tommy (Plesk + PHP 7.4/8.x).
 *
 * Storage options:
 * - 'sqlite' (default): zero database setup. Automatically creates data/scenarios.sqlite
 * - 'mysql': use a MariaDB/MySQL database created in Plesk -> Databases
 */

return [
    // 'sqlite' or 'mysql'
    'db_driver' => 'sqlite',

    // SQLite settings (used when db_driver === 'sqlite')
    'sqlite_path' => __DIR__ . '/data/scenarios.sqlite',

    // MySQL / MariaDB settings (used when db_driver === 'mysql')
    'mysql' => [
        'host' => 'localhost',
        'port' => 3306,
        'dbname' => 'your_db_name',
        'user' => 'your_db_user',
        'pass' => 'your_db_password',
        'charset' => 'utf8mb4',
    ],

    // Admin secret key for deleting / moderating scenarios.
    // Leave empty ('') to disable admin delete endpoint until you set a strong key.
    'admin_key' => '',

    // Secret salt used when hashing visitor IPs for rate limiting and likes.
    // Change this to a random string on your live server.
    'ip_salt' => 'change-this-to-a-random-secret-salt-on-tommy',

    // Rate limits
    'submit_max_per_hour' => 5,
    'submit_max_per_day' => 20,
    'report_max_per_hour' => 10,

    // Validation limits
    'max_code_bytes' => 65536, // 64 KB
    'max_items' => 400,
    'per_page' => 12,

    // CORS allowed origins for api.php (add your game URL if fetching cross-origin)
    // Empty array disables cross-origin headers (same-origin only).
    'cors_origins' => [
        'https://alfrededison.github.io',
    ],

    // Site links & defaults
    'game_url' => 'https://alfrededison.github.io/Parking-Mania/',
    'default_lang' => 'vi', // 'vi' or 'en'
    'site_title' => 'Parking Mania — Community Scenarios',
];
