<?php
// Primary Entry Point and Router

$action = $_GET['action'] ?? 'home';

switch ($action) {
    case 'get_frames':
        require_once __DIR__ . '/controllers/ShipController.php';
        $controller = new ShipController();
        $controller->getFramesJson();
        break;

    case 'export_scene':
        require_once __DIR__ . '/controllers/SceneGenerator.php';
        header('Content-Type: application/json');

        if ($_SERVER['REQUEST_METHOD'] === 'POST') {
            $shipName   = $_POST['ship_name'] ?? 'starship';
            $imageData  = $_POST['image_data'] ?? '';
            $gridWidth  = $_POST['grid_width'] ?? 20;
            $gridHeight = $_POST['grid_height'] ?? 30;
            $wallsData  = $_POST['walls_data'] ?? '[]';

            $generator = new SceneGenerator();
            $result = $generator->generateScene($shipName, $imageData, $gridWidth, $gridHeight, $wallsData);
            echo json_encode($result);
        } else {
            echo json_encode(['success' => false, 'error' => 'Invalid request method']);
        }
        exit;

    case 'home':
    default:
        require_once __DIR__ . '/views/main.php';
        break;
}