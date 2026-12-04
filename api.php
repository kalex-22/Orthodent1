<?php
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');

$collections = [
    'orthodent_users_v1' => 'patients',
    'orthodent_staff_v1' => 'staff_accounts',
    'orthodent_admins_v1' => 'administrator_accounts',
    'orthodent_appointments_v1' => 'appointments',
    'orthodent_closures_v1' => 'clinic_closures',
    'orthodent_chat_messages_v1' => 'chat_messages',
    'orthodent_activity_v1' => 'account_activity',
];

function respond(int $status, array $body): void
{
    http_response_code($status);
    echo json_encode($body, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function recordKey(array $record, int $index): string
{
    foreach (['id', 'date', 'email'] as $field) {
        if (isset($record[$field]) && is_scalar($record[$field]) && (string)$record[$field] !== '') {
            return substr((string)$record[$field], 0, 191);
        }
    }
    return 'record-' . $index . '-' . substr(hash('sha256', json_encode($record) ?: ''), 0, 24);
}

try {
    $pdo = require __DIR__ . '/db_config.php';
    $method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

    if ($method === 'GET' && ($_GET['action'] ?? '') === 'closures') {
        $rows = $pdo->query('SELECT record_json FROM `clinic_closures` ORDER BY record_key')->fetchAll();
        $closures = [];
        foreach ($rows as $row) {
            $closure = json_decode($row['record_json'], true);
            if (json_last_error() === JSON_ERROR_NONE && is_array($closure)) $closures[] = $closure;
        }
        respond(200, ['ok' => true, 'closures' => $closures]);
    }

    if ($method === 'GET' && ($_GET['action'] ?? '') === 'load') {
        $state = [];
        $databaseHasRecords = false;
        foreach ($collections as $key => $table) {
            $rows = $pdo->query("SELECT record_json FROM `{$table}` ORDER BY record_key")->fetchAll();
            if ($rows) $databaseHasRecords = true;
            $state[$key] = [];
            foreach ($rows as $row) {
                $record = json_decode($row['record_json'], true);
                if (json_last_error() === JSON_ERROR_NONE) {
                    $state[$key][] = $record;
                }
            }
        }
        if (!$databaseHasRecords) $state = [];
        respond(200, ['ok' => true, 'state' => $state]);
    }

    if ($method === 'POST' && ($_GET['action'] ?? '') === 'save') {
        $body = json_decode(file_get_contents('php://input') ?: '', true);
        if (!is_array($body) || !isset($body['key']) || !isset($collections[$body['key']]) || !isset($body['value']) || !is_array($body['value'])) {
            respond(400, ['ok' => false, 'error' => 'Invalid database update.']);
        }

        $table = $collections[$body['key']];
        $pdo->beginTransaction();
        $pdo->exec("DELETE FROM `{$table}`");
        $insert = $pdo->prepare("INSERT INTO `{$table}` (record_key, email, display_name, record_json) VALUES (:record_key, :email, :display_name, :record_json)");
        foreach (array_values($body['value']) as $index => $record) {
            if (!is_array($record)) continue;
            $json = json_encode($record, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR);
            $email = $record['email'] ?? $record['patientEmail'] ?? null;
            $name = $record['name'] ?? $record['patientName'] ?? $record['username'] ?? null;
            $insert->execute([
                'record_key' => recordKey($record, $index),
                'email' => is_scalar($email) ? substr((string)$email, 0, 254) : null,
                'display_name' => is_scalar($name) ? substr((string)$name, 0, 191) : null,
                'record_json' => $json,
            ]);
        }
        $pdo->commit();
        respond(200, ['ok' => true]);
    }

    respond(404, ['ok' => false, 'error' => 'Unknown database action.']);
} catch (Throwable $error) {
    if (isset($pdo) && $pdo instanceof PDO && $pdo->inTransaction()) $pdo->rollBack();
    error_log('Orthodent database API error: ' . $error->getMessage());
    $message = 'Database request failed.';
    $details = strtolower($error->getMessage());
    if ($error instanceof PDOException && str_contains($details, 'unknown database')) {
        $message = 'Database orthodent_db was not found. Import schema.sql in phpMyAdmin.';
    } elseif ($error instanceof PDOException && (str_contains($details, 'connection refused') || str_contains($details, 'actively refused') || str_contains($details, 'no connection could be made'))) {
        $message = 'Cannot reach MySQL at 127.0.0.1. Start MySQL in XAMPP and check its port in db_config.php.';
    } elseif ($error instanceof PDOException && str_contains($details, 'access denied')) {
        $message = 'MySQL rejected the credentials. Update the username and password in db_config.php.';
    } elseif ($error instanceof PDOException && str_contains($details, 'base table or view not found')) {
        $message = 'A required table is missing. Import schema.sql in phpMyAdmin.';
    }
    respond(500, ['ok' => false, 'error' => $message]);
}
