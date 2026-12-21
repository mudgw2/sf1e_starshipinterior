<?php
// Primary application entry point and router.
$action = $_GET['action'] ?? 'home';

switch ($action) {
    case 'get_frames':
        require_once __DIR__ . '/controllers/ShipController.php';
        (new ShipController())->getFramesJson();
        break;

    case 'export_scene':
        header('Content-Type: application/json; charset=utf-8');
        header('Cache-Control: no-store');
        if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
            http_response_code(405);
            echo json_encode(['success' => false, 'error' => 'POST is required.']);
            exit;
        }

        try {
            require_once __DIR__ . '/controllers/SceneGenerator.php';
            $generator = new SceneGenerator();
            $result = $generator->generateScene(
                $_POST['ship_name'] ?? 'starship',
                $_POST['image_data'] ?? '',
                $_POST['grid_width'] ?? null,
                $_POST['grid_height'] ?? null,
                $_POST['walls_data'] ?? '[]'
            );
            echo json_encode($result, JSON_UNESCAPED_SLASHES);
        } catch (InvalidArgumentException $error) {
            http_response_code(400);
            echo json_encode(['success' => false, 'error' => $error->getMessage()]);
        } catch (Throwable $error) {
            error_log('Starship scene export failed: ' . $error->getMessage());
            http_response_code(500);
            echo json_encode(['success' => false, 'error' => 'Scene export failed. Check the server error log and export directory permissions.']);
        }
        exit;

    case 'home':
    default:
        require_once __DIR__ . '/views/main.php';
        break;
}
