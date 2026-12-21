<?php
/**
 * Writable output paths for generated Foundry exports.
 *
 * Set STARSHIP_FOUNDRY_DATA_DIR and STARSHIP_EXPORTS_DIR in the web-server
 * environment to use dedicated storage locations. Defaults are outside the
 * application document root.
 */
$defaultExportRoot = rtrim(sys_get_temp_dir(), DIRECTORY_SEPARATOR) . DIRECTORY_SEPARATOR . 'starship-interior-exports';
$foundryOutput = getenv('STARSHIP_FOUNDRY_DATA_DIR');
$exportsOutput = getenv('STARSHIP_EXPORTS_DIR');

if (!defined('FOUNDRY_DATA_DIR')) {
    define('FOUNDRY_DATA_DIR', rtrim($foundryOutput ?: $defaultExportRoot . '/foundry', DIRECTORY_SEPARATOR) . DIRECTORY_SEPARATOR);
}
if (!defined('EXPORTS_DIR')) {
    define('EXPORTS_DIR', rtrim($exportsOutput ?: $defaultExportRoot, DIRECTORY_SEPARATOR) . DIRECTORY_SEPARATOR);
}
