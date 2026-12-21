<?php

class ShipController {
    public function getFramesJson() {
        header('Content-Type: application/json');
        $jsonPath = __DIR__ . '/../data/starship_base_frames.json';
        if (file_exists($jsonPath)) {
            echo file_get_contents($jsonPath);
        } else {
            echo json_encode([]);
        }
        exit;
    }

    public static function getFramesData() {
        $jsonPath = __DIR__ . '/../data/starship_base_frames.json';
        if (file_exists($jsonPath)) {
            return json_decode(file_get_contents($jsonPath), true);
        }
        return [];
    }
}

// Router execution hook when called via index.php?action=get_frames
if (isset($_GET['action'])) {
    $action = $_GET['action'];
    $controller = new ShipController();
    if ($action === 'get_frames') {
        $controller->getFramesJson();
    }
}