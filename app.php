<?php
header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, DELETE');
header('Access-Control-Allow-Headers: Content-Type');

require_once 'conf.php';

// パスワード認証チェック
function checkAuth() {
    $password = $_COOKIE['canary_password'] ?? '';
    if ($password !== USER_PASS) {
        http_response_code(401);
        echo json_encode(['error' => 'Unauthorized']);
        exit;
    }
}

// DB接続
function getDB() {
    try {
        $pdo = new PDO(
            "mysql:host=" . DB_HOST . ";dbname=" . DB_NAME . ";charset=utf8mb4",
            DB_USER,
            DB_PASS,
            [
                PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                PDO::ATTR_EMULATE_PREPARES => false
            ]
        );
        return $pdo;
    } catch (PDOException $e) {
        http_response_code(500);
        echo json_encode(['error' => 'Database connection failed']);
        exit;
    }
}

$method = $_SERVER['REQUEST_METHOD'];

// GET - 投稿一覧取得
if ($method === 'GET') {
    checkAuth();

    $pdo = getDB();
    $stmt = $pdo->query('SELECT id, date, content, image_type, created_at FROM posts ORDER BY date DESC, id DESC');
    $posts = $stmt->fetchAll();

    echo json_encode($posts);
}

// POST - 新規投稿
elseif ($method === 'POST') {
    checkAuth();

    $date = $_POST['date'] ?? date('Y-m-d');
    $content = $_POST['content'] ?? '';
    $imageData = $_POST['image_data'] ?? null;
    $imageType = $_POST['image_type'] ?? null;

    if (empty($content)) {
        http_response_code(400);
        echo json_encode(['error' => 'Content is required']);
        exit;
    }

    $pdo = getDB();

    if ($imageData && $imageType) {
        // Base64デコード
        $base64Data = preg_replace('/^data:image\/\w+;base64,/', '', $imageData);
        $decodedData = base64_decode($base64Data, true);

        if ($decodedData === false) {
            http_response_code(400);
            echo json_encode(['error' => 'Invalid image data']);
            exit;
        }

        $stmt = $pdo->prepare('INSERT INTO posts (date, content, image_data, image_type) VALUES (?, ?, ?, ?)');
        $stmt->execute([$date, $content, $decodedData, $imageType]);
    } else {
        $stmt = $pdo->prepare('INSERT INTO posts (date, content) VALUES (?, ?)');
        $stmt->execute([$date, $content]);
    }

    $id = $pdo->lastInsertId();

    echo json_encode([
        'success' => true,
        'id' => $id
    ]);
}

// DELETE - 投稿削除
elseif ($method === 'DELETE') {
    checkAuth();

    parse_str(file_get_contents('php://input'), $_DELETE);
    $id = $_DELETE['id'] ?? null;

    if (!$id) {
        http_response_code(400);
        echo json_encode(['error' => 'ID is required']);
        exit;
    }

    $pdo = getDB();
    $stmt = $pdo->prepare('DELETE FROM posts WHERE id = ?');
    $stmt->execute([$id]);

    echo json_encode(['success' => true]);
}

else {
    http_response_code(405);
    echo json_encode(['error' => 'Method not allowed']);
}
