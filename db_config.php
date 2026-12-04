<?php
declare(strict_types=1);

// XAMPP defaults: MySQL on localhost, user root, blank password.
$host = '127.0.0.1';
$database = 'orthodent_db';
$username = 'root';
$password = '';

return new PDO(
    "mysql:host={$host};dbname={$database};charset=utf8mb4",
    $username,
    $password,
    [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
    ]
);
