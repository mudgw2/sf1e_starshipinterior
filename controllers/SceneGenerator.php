<?php
// Validated Foundry VTT scene export. Output directories are configured in config/paths.php.
require_once __DIR__ . '/../config/paths.php';

class SceneGenerator
{
    private const MAX_IMAGE_BYTES = 25 * 1024 * 1024;
    private const MAX_WALLS = 20000;
    private const MAX_GRID_DIMENSION = 500;

    public function generateScene($shipName, $imageData, $gridWidth, $gridHeight, $wallsData)
    {
        $shipName = trim((string)$shipName);
        $safeName = strtolower(preg_replace('/[^a-zA-Z0-9_-]+/', '_', $shipName));
        $safeName = trim($safeName, '_-');
        if ($safeName === '') {
            $safeName = 'starship_' . date('Ymd_His');
        }

        $gridWidth = filter_var($gridWidth, FILTER_VALIDATE_INT);
        $gridHeight = filter_var($gridHeight, FILTER_VALIDATE_INT);
        if ($gridWidth === false || $gridHeight === false ||
            $gridWidth < 1 || $gridHeight < 1 ||
            $gridWidth > self::MAX_GRID_DIMENSION || $gridHeight > self::MAX_GRID_DIMENSION) {
            throw new InvalidArgumentException('Grid width and height must be integers between 1 and 500.');
        }

        if (!is_string($imageData) ||
            !preg_match('#^data:image/(png|jpeg|webp);base64,([A-Za-z0-9+/=]+)$#i', trim($imageData), $match)) {
            throw new InvalidArgumentException('Image data must be a valid PNG, JPEG, or WebP base64 data URI.');
        }

        $decodedImage = base64_decode($match[2], true);
        if ($decodedImage === false || $decodedImage === '' || strlen($decodedImage) > self::MAX_IMAGE_BYTES) {
            throw new InvalidArgumentException('The image data is invalid or exceeds the 25 MB export limit.');
        }

        $imageInfo = @getimagesizefromstring($decodedImage);
        if (!$imageInfo || empty($imageInfo['mime'])) {
            throw new InvalidArgumentException('The uploaded image could not be decoded.');
        }

        $extensions = [
            'image/png' => 'png',
            'image/jpeg' => 'jpg',
            'image/webp' => 'webp'
        ];
        $mime = strtolower($imageInfo['mime']);
        if (!isset($extensions[$mime]) || $mime !== 'image/' . strtolower($match[1]) && !($mime === 'image/jpeg' && strtolower($match[1]) === 'jpeg')) {
            throw new InvalidArgumentException('The image content does not match its declared format.');
        }

        if (is_string($wallsData)) {
            $parsedWalls = json_decode($wallsData, true);
            if (json_last_error() !== JSON_ERROR_NONE) {
                throw new InvalidArgumentException('Wall data contains invalid JSON.');
            }
        } else {
            $parsedWalls = $wallsData;
        }
        if (!is_array($parsedWalls) || count($parsedWalls) > self::MAX_WALLS) {
            throw new InvalidArgumentException('Wall data must be an array containing no more than 20,000 segments.');
        }

        $walls = [];
        foreach ($parsedWalls as $index => $wall) {
            if (!is_array($wall)) {
                throw new InvalidArgumentException('Wall segment ' . ($index + 1) . ' is invalid.');
            }
            $coords = [];
            foreach (['x1', 'y1', 'x2', 'y2'] as $field) {
                if (!isset($wall[$field]) || !is_numeric($wall[$field]) || !is_finite((float)$wall[$field])) {
                    throw new InvalidArgumentException('Wall segment ' . ($index + 1) . ' has invalid coordinates.');
                }
                $coords[$field] = (int)round((float)$wall[$field]);
            }
            $sceneWidth = $gridWidth * 32;
            $sceneHeight = $gridHeight * 32;
            foreach ([['x1', 'y1'], ['x2', 'y2']] as $point) {
                [$xField, $yField] = $point;
                if ($coords[$xField] < 0 || $coords[$yField] < 0 ||
                    $coords[$xField] > $sceneWidth || $coords[$yField] > $sceneHeight) {
                    throw new InvalidArgumentException(
                        'Wall segment ' . ($index + 1) . ' extends outside the Foundry scene bounds (' .
                        $sceneWidth . ' × ' . $sceneHeight . ' px).'
                    );
                }
            }
            if ($coords['x1'] === $coords['x2'] && $coords['y1'] === $coords['y2']) {
                continue;
            }
            $walls[] = [
                'c' => [$coords['x1'], $coords['y1'], $coords['x2'], $coords['y2']],
                'door' => !empty($wall['isDoor']) ? 1 : 0,
                'ds' => 0,
                'sense' => 0,
                'move' => 0
            ];
        }

        $imageFilename = $safeName . '_map.' . $extensions[$mime];
        $jsonFilename = $safeName . '_scene.json';
        $sceneData = [
            'name' => ucfirst(str_replace('_', ' ', $safeName)),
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
            'width' => $gridWidth * 32,
            'height' => $gridHeight * 32,
            'padding' => 0,
            'initial' => [
                'x' => ($gridWidth * 32) / 2,
                'y' => ($gridHeight * 32) / 2,
                'scale' => 1.0
            ],
            'walls' => $walls,
            'lights' => [],
            'tokens' => [],
            'tiles' => []
        ];

        $sceneJson = json_encode($sceneData, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES);
        if ($sceneJson === false) {
            throw new RuntimeException('Could not encode the Foundry scene JSON.');
        }

        $this->ensureDirectory(FOUNDRY_DATA_DIR);
        $this->ensureDirectory(EXPORTS_DIR);
        $this->writeAtomically(FOUNDRY_DATA_DIR . $imageFilename, $decodedImage);
        $this->writeAtomically(FOUNDRY_DATA_DIR . $jsonFilename, $sceneJson . PHP_EOL);
        $this->writeAtomically(EXPORTS_DIR . 'latest_scene.json', $sceneJson . PHP_EOL);

        return [
            'success' => true,
            'image_file' => $imageFilename,
            'json_file' => $jsonFilename,
            'image_width' => (int)$imageInfo[0],
            'image_height' => (int)$imageInfo[1],
            'scene_width' => $gridWidth * 32,
            'scene_height' => $gridHeight * 32,
            'wall_count' => count($walls),
            'door_count' => count(array_filter($walls, static function ($wall) {
                return $wall['door'] === 1;
            })),
            'full_path' => FOUNDRY_DATA_DIR . $jsonFilename
        ];
    }

    private function ensureDirectory($directory)
    {
        if (!is_dir($directory) && !@mkdir($directory, 0775, true) && !is_dir($directory)) {
            throw new RuntimeException('Could not create export directory: ' . $directory);
        }
        if (!is_writable($directory)) {
            throw new RuntimeException('Export directory is not writable: ' . $directory);
        }
    }

    private function writeAtomically($path, $contents)
    {
        $temporaryPath = $path . '.tmp-' . bin2hex(random_bytes(6));
        $written = @file_put_contents($temporaryPath, $contents, LOCK_EX);
        if ($written === false || $written !== strlen($contents)) {
            @unlink($temporaryPath);
            throw new RuntimeException('Failed to write export file: ' . basename($path));
        }
        if (!@rename($temporaryPath, $path)) {
            @unlink($temporaryPath);
            throw new RuntimeException('Failed to finalize export file: ' . basename($path));
        }
    }
}
