<?php
/**
 * Writable output paths for generated Foundry exports.
 *
 * Optional environment overrides:
 *   STARSHIP_FOUNDRY_DATA_DIR
 *   STARSHIP_EXPORTS_DIR
 */
$projectRoot = dirname(__DIR__);
$foundryOutput = getenv('STARSHIP_FOUNDRY_DATA_DIR');
$exportsOutput = getenv('STARSHIP_EXPORTS_DIR');

if (!defined('FOUNDRY_DATA_DIR')) {
    define('FOUNDRY_DATA_DIR', rtrim($foundryOutput ?: $projectRoot . '/exports/foundry', DIRECTORY_SEPARATOR) . DIRECTORY_SEPARATOR);
}
if (!defined('EXPORTS_DIR')) {
    define('EXPORTS_DIR', rtrim($exportsOutput ?: $projectRoot . '/exports', DIRECTORY_SEPARATOR) . DIRECTORY_SEPARATOR);
}
