<?php

class ShipController
{
    public function getFramesJson()
    {
        header('Content-Type: application/json; charset=utf-8');
        header('Cache-Control: public, max-age=300');
        $jsonPath = __DIR__ . '/../data/starship_base_frames.json';
        if (!is_file($jsonPath) || !is_readable($jsonPath)) {
            http_response_code(500);
            echo json_encode(['success' => false, 'error' => 'Starship frame data is unavailable.']);
            exit;
        }

        $contents = file_get_contents($jsonPath);
        $frames = json_decode($contents, true);
        if (!is_array($frames) || json_last_error() !== JSON_ERROR_NONE) {
            http_response_code(500);
            echo json_encode(['success' => false, 'error' => 'Starship frame data is invalid JSON.']);
            exit;
        }

        echo json_encode($frames);
        exit;
    }

    public static function getFramesData()
    {
        $jsonPath = __DIR__ . '/../data/starship_base_frames.json';
        if (!is_file($jsonPath) || !is_readable($jsonPath)) {
            return [];
        }

        $frames = json_decode(file_get_contents($jsonPath), true);
        return is_array($frames) && json_last_error() === JSON_ERROR_NONE ? $frames : [];
    }
}
