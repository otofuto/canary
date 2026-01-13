<?php
require_once 'conf.php';

// パスワード認証チェック
$password = $_COOKIE['canary_password'] ?? '';
if ($password !== USER_PASS) {
    http_response_code(401);
    exit('Unauthorized');
}

$id = $_GET['id'] ?? null;

if (!$id) {
    http_response_code(400);
    exit('ID is required');
}

try {
    $pdo = new PDO(
        "mysql:host=" . DB_HOST . ";dbname=" . DB_NAME . ";charset=utf8mb4",
        DB_USER,
        DB_PASS,
        [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]
    );

    $stmt = $pdo->prepare('SELECT image_data, image_type FROM posts WHERE id = ?');
    $stmt->execute([$id]);
    $row = $stmt->fetch(PDO::FETCH_ASSOC);

    if (!$row || !$row['image_data']) {
        http_response_code(404);
        exit('Image not found');
    }

    header('Content-Type: ' . $row['image_type']);
    header('Cache-Control: public, max-age=31536000');
    echo $row['image_data'];

} catch (PDOException $e) {
    http_response_code(500);
    exit('Database error');
}
