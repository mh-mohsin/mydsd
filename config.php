<?php
// ডাটাবেস ক্রেডেনশিয়াল
define('DB_HOST', 'localhost');
define('DB_USER', 'dreamsstorie_mydiary');
define('DB_PASS', 'dreamsstorie_mydiary');
define('DB_NAME', 'dreamsstorie_mydiary');

$conn = new mysqli(DB_HOST, DB_USER, DB_PASS, DB_NAME);

if ($conn->connect_error) {
    header('Content-Type: application/json');
    die(json_encode(["error" => "Database Connection Failed: " . $conn->connect_error]));
}

$conn->set_charset("utf8mb4");
?>