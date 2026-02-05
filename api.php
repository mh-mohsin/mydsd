<?php
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: POST, GET, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type");
header("Content-Type: application/json; charset=UTF-8");

require_once 'config.php';

$action = $_GET['action'] ?? '';
$input = json_decode(file_get_contents('php://input'), true);

switch ($action) {
    case 'login':
        $email = $input['email'] ?? '';
        $pass = $input['password'] ?? '';
        $stmt = $conn->prepare("SELECT * FROM users WHERE email = ?");
        $stmt->bind_param("s", $email);
        $stmt->execute();
        $res = $stmt->get_result();
        if ($user = $res->fetch_assoc()) {
            if (password_verify($pass, $user['password'])) {
                unset($user['password']);
                echo json_encode($user);
            } else {
                http_response_code(401);
                echo json_encode(["message" => "ভুল পাসওয়ার্ড"]);
            }
        } else {
            http_response_code(401);
            echo json_encode(["message" => "ইউজার পাওয়া যায়নি"]);
        }
        break;

    case 'register':
        $name = $input['name'] ?? '';
        $email = $input['email'] ?? '';
        $pass = password_hash($input['password'] ?? '', PASSWORD_BCRYPT);
        $role = $input['role'] ?? 'user';
        $photo = $input['profilePhoto'] ?? null;
        
        $stmt = $conn->prepare("INSERT INTO users (name, email, password, role, profilePhoto) VALUES (?, ?, ?, ?, ?)");
        $stmt->bind_param("sssss", $name, $email, $pass, $role, $photo);
        
        if ($stmt->execute()) {
            echo json_encode(["id" => $conn->insert_id, "name" => $name, "email" => $email, "role" => $role]);
        } else {
            http_response_code(400);
            echo json_encode(["message" => "নিবন্ধন ব্যর্থ হয়েছে (ইমেইলটি হয়তো আগেই ব্যবহৃত)"]);
        }
        break;

    case 'sessions':
        if ($_SERVER['REQUEST_METHOD'] === 'GET') {
            $userId = $_GET['userId'] ?? 0;
            $stmt = $conn->prepare("SELECT * FROM sessions WHERE userId = ? ORDER BY date DESC, startTime DESC");
            $stmt->bind_param("i", $userId);
            $stmt->execute();
            echo json_encode($stmt->get_result()->fetch_all(MYSQLI_ASSOC));
        } else {
            $uId = $input['userId'];
            $sub = $input['subject'];
            $top = $input['topic'];
            $st = $input['startTime'];
            $et = $input['endTime'];
            $type = $input['studyType'];
            $notes = $input['notes'] ?? '';
            $dur = round((strtotime($et) - strtotime($st)) / 60);
            $date = date('Y-m-d', strtotime($st));
            
            $stmt = $conn->prepare("INSERT INTO sessions (userId, subject, topic, startTime, endTime, studyType, notes, durationMinutes, date) VALUES (?,?,?,?,?,?,?,?,?)");
            $stmt->bind_param("issssssis", $uId, $sub, $top, $st, $et, $type, $notes, $dur, $date);
            $stmt->execute();
            echo json_encode(["id" => $conn->insert_id, "durationMinutes" => $dur, "date" => $date]);
        }
        break;

    case 'users':
        $stmt = $conn->prepare("SELECT id, name, email, role, profilePhoto, isBlocked, isVerified, dailyGoalMinutes, createdAt FROM users");
        $stmt->execute();
        echo json_encode($stmt->get_result()->fetch_all(MYSQLI_ASSOC));
        break;

    case 'admin_stats':
        $uCountRes = $conn->query("SELECT COUNT(*) as c FROM users");
        $uCount = $uCountRes->fetch_assoc()['c'];
        $sDataRes = $conn->query("SELECT COUNT(*) as c, SUM(durationMinutes) as s FROM sessions");
        $sData = $sDataRes->fetch_assoc();
        $activeRes = $conn->query("SELECT COUNT(DISTINCT userId) as a FROM sessions WHERE date = CURDATE()");
        $active = $activeRes->fetch_assoc()['a'];
        echo json_encode([
            "totalUsers" => (int)$uCount,
            "totalSessions" => (int)$sData['c'],
            "totalHours" => floor($sData['s'] / 60),
            "activeToday" => (int)$active
        ]);
        break;

    case 'update_status':
        $uId = $input['userId'];
        $block = $input['isBlocked'] ? 1 : 0;
        $conn->query("UPDATE users SET isBlocked = $block WHERE id = $uId");
        echo json_encode(["success" => true]);
        break;

    case 'toggle_badge':
        $uId = $_GET['userId'];
        $conn->query("UPDATE users SET isVerified = NOT isVerified WHERE id = $uId");
        echo json_encode(["success" => true]);
        break;

    case 'change_password':
        $uId = $input['userId'];
        $newPass = password_hash($input['newPassword'], PASSWORD_BCRYPT);
        $stmt = $conn->prepare("UPDATE users SET password = ? WHERE id = ?");
        $stmt->bind_param("si", $newPass, $uId);
        $stmt->execute();
        echo json_encode(["success" => true]);
        break;

    case 'update_user':
        $uId = $input['userId'];
        $name = $input['name'] ?? null;
        $photo = $input['profilePhoto'] ?? null;
        if ($name) {
            $stmt = $conn->prepare("UPDATE users SET name = ? WHERE id = ?");
            $stmt->bind_param("si", $name, $uId);
            $stmt->execute();
        }
        if ($photo) {
            $stmt = $conn->prepare("UPDATE users SET profilePhoto = ? WHERE id = ?");
            $stmt->bind_param("si", $photo, $uId);
            $stmt->execute();
        }
        echo json_encode(["success" => true]);
        break;

    default:
        echo json_encode(["status" => "API is operational"]);
        break;
}
?>