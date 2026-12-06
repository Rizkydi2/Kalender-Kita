<?php
declare(strict_types=1);

$local = __DIR__ . '/db.local.php';
$cfg = is_file($local) ? require $local : [];

define('DB_HOST', $cfg['host'] ?? '127.0.0.1');
define('DB_NAME', $cfg['name'] ?? 'kalender_kita');
define('DB_USER', $cfg['user'] ?? 'root');
define('DB_PASS', $cfg['pass'] ?? '');

function db(): PDO
{
    static $pdo = null;
    if ($pdo === null) {
        $pdo = new PDO(
            'mysql:host=' . DB_HOST . ';dbname=' . DB_NAME . ';charset=utf8mb4',
            DB_USER,
            DB_PASS,
            [
                PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                PDO::ATTR_EMULATE_PREPARES => false,
            ]
        );
    }
    return $pdo;
}