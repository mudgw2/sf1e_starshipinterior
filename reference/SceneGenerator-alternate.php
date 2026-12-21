<?php
// Model handling image file saving and Foundry VTT Scene JSON construction

class SceneGenerator {

    private function getExportsDir() {
        $exportsDir = dirname(__DIR__) . '/exports/';
        if (!file_exists($exportsDir)) {
            mkdir($exportsDir, 0775, true);
        }
        return $exportsDir;
    }

    public function generateScene($shipName, $imageData, $gridWidth, $gridHeight, $wallsData) {
        $sanitizedName = preg_replace('/[^a-zA-Z0-9_-]/', '_', strtolower($shipName));
        if (empty($sanitizedName)) {
            $sanitizedName = 'starship_' . time();
        }

        $exportsDir = $this->getExportsDir();
        $imageFilename = $sanitizedName . '_map.webp';
        $jsonFilename  = $sanitizedName . '_scene.json';

        // Decode Base64 Image string from HTML Canvas
        $filteredData = substr($imageData, strpos($imageData, ",") + 1);
        $decodedData = base64_decode($filteredData);
        $imageFilePath = $exportsDir . $imageFilename;
        file_put_contents($imageFilePath, $decodedData);

        // Decode walls JSON
        $parsedWalls = is_string($wallsData) ? json_decode($wallsData, true) : $wallsData;
        if (!is_array($parsedWalls)) {
            $parsedWalls = [];
        }

        // Construct Foundry VTT Scene Schema
        $sceneData = [
            'name' => ucfirst(str_replace('_', ' ', $sanitizedName)),
            'navigation' => true,
            'img' => $imageFilename,
            'grid' => [
                'type' => 1,
                'size' => 32,
                'color' => '#000000',
                'alpha' => 0.3,
                'distance' => 5,
                'units' => 'ft'
            ],
            'width' => intval($gridWidth) * 32,
            'height' => intval($gridHeight) * 32,
            'padding' => 0,
            'initial' => [
                'x' => (intval($gridWidth) * 32) / 2,
                'y' => (intval($gridHeight) * 32) / 2,
                'scale' => 1.0
            ],
            'walls' => $this->formatWalls($parsedWalls),
            'lights' => [],
            'tokens' => [],
            'tiles' => []
        ];

        $jsonFilePath = $exportsDir . $jsonFilename;
        file_put_contents($jsonFilePath, json_encode($sceneData, JSON_PRETTY_PRINT));

        // Save snapshot for API fetchers
        file_put_contents($exportsDir . 'latest_scene.json', json_encode($sceneData, JSON_PRETTY_PRINT));

        return [
            'success' => true,
            'image_file' => $imageFilename,
            'json_file' => $jsonFilename,
            'full_path' => $jsonFilePath
        ];
    }

    private function formatWalls($walls) {
        $formatted = [];
        foreach ($walls as $w) {
            $formatted[] = [
                'c' => [
                    intval($w['x1']),
                    intval($w['y1']),
                    intval($w['x2']),
                    intval($w['y2'])
                ],
                'door' => !empty($w['isDoor']) ? 1 : 0,
                'ds' => 0,
                'sense' => 0,
                'move' => 0
            ];
        }
        return $formatted;
    }
}