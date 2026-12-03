<?php
declare(strict_types=1);

require __DIR__ . '/lib/http.php';

$configFile = __DIR__ . '/config.php';
if (!is_file($configFile)) {
    json_out(['message' => 'config.php belum ada. Salin config.example.php menjadi config.php lalu isi data database.'], 500);
}
$GLOBALS['config'] = require $configFile;
date_default_timezone_set(config('timezone', 'Asia/Jakarta'));

require __DIR__ . '/lib/db.php';
require __DIR__ . '/lib/validator.php';
require __DIR__ . '/lib/auth.php';
require __DIR__ . '/lib/mailer.php';
foreach (glob(__DIR__ . '/handlers/*.php') as $file) {
    require $file;
}

// ---------------------------------------------------------------- CORS
$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
if ($origin && in_array($origin, config('cors_origins', []), true)) {
    header("Access-Control-Allow-Origin: $origin");
    header('Vary: Origin');
    header('Access-Control-Allow-Headers: Authorization, Content-Type, X-Auth-Token, X-HTTP-Method-Override');
    header('Access-Control-Allow-Methods: GET, POST, PUT, PATCH, DELETE, OPTIONS');
    header('Access-Control-Max-Age: 86400');
}
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit;
}

// -------------------------------------------------------------- ROUTES
// {id} hanya menerima angka.
$routes = [
    ['POST',   '/auth/login',            'auth_login'],
    ['POST',   '/auth/register/check',   'auth_register_check'],
    ['POST',   '/auth/register',         'auth_register'],
    ['GET',    '/auth/me',               'auth_me'],
    ['POST',   '/auth/logout',           'auth_logout'],
    ['PUT',    '/auth/profile',          'auth_update_profile'],
    ['PUT',    '/auth/password',         'auth_change_password'],
    ['POST',   '/auth/email/otp',        'auth_email_otp_send'],
    ['POST',   '/auth/email/verify',     'auth_email_otp_verify'],

    ['GET',    '/store',                 'store_show'],
    ['PUT',    '/store',                 'store_update'],

    ['GET',    '/dashboard',             'dashboard_show'],
    ['GET',    '/notifications',         'notifications_list'],

    ['GET',    '/categories',            'categories_list'],
    ['POST',   '/categories',            'categories_create'],
    ['PUT',    '/categories/{id}',       'categories_update'],
    ['DELETE', '/categories/{id}',       'categories_delete'],

    ['GET',    '/products',              'products_list'],
    ['GET',    '/products/lookup',       'products_lookup'],
    ['GET',    '/catalog/lookup',        'catalog_lookup'],
    ['POST',   '/products',              'products_create'],
    ['GET',    '/products/{id}',         'products_show'],
    ['PUT',    '/products/{id}',         'products_update'],
    ['DELETE', '/products/{id}',         'products_delete'],
    ['POST',   '/products/{id}/adjust',  'products_adjust'],
    ['POST',   '/products/{id}/image',   'products_image_upload'],
    ['DELETE', '/products/{id}/image',   'products_image_delete'],

    ['POST',   '/stock-in',              'stock_in_create'],
    ['GET',    '/stock-movements',       'stock_movements_list'],

    ['GET',    '/sales',                 'sales_list'],
    ['POST',   '/sales',                 'sales_create'],
    ['GET',    '/sales/{id}',            'sales_show'],

    ['GET',    '/history/days',          'history_days'],

    ['GET',    '/users',                 'users_list'],
    ['POST',   '/users',                 'users_create'],
    ['GET',    '/users/{id}',            'users_show'],
    ['PUT',    '/users/{id}',            'users_update'],
];

// Endpoint yang tetap boleh dipakai pemilik yang emailnya belum diverifikasi.
// Endpoint lain ditolak 403 sampai kode OTP dimasukkan (lihat auth_user()).
$preVerifyHandlers = [
    'auth_login', 'auth_register_check', 'auth_register', 'auth_me', 'auth_logout',
    'auth_update_profile', 'auth_email_otp_send', 'auth_email_otp_verify',
];

$method = $_SERVER['REQUEST_METHOD'];
// Beberapa hosting memblokir PUT/DELETE, jadi frontend mengirim POST + header ini.
$override = strtoupper((string) request_header('X-HTTP-Method-Override'));
if ($method === 'POST' && in_array($override, ['PUT', 'PATCH', 'DELETE'], true)) {
    $method = $override;
}

$path = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH) ?: '/';
// `php -S` mengisi SCRIPT_NAME dengan URL request bila URL berekstensi (misal foto .jpg),
// jadi folder dasar hanya diambil bila SCRIPT_NAME memang index.php.
$script = str_replace('\\', '/', $_SERVER['SCRIPT_NAME'] ?? '');
$base = str_ends_with($script, '/index.php') ? rtrim(dirname($script), '/') : '';
if ($base !== '' && str_starts_with($path, $base)) {
    $path = substr($path, strlen($base));
}
foreach (['/index.php', '/api'] as $prefix) {
    if (str_starts_with($path, $prefix . '/') || $path === $prefix) {
        $path = substr($path, strlen($prefix));
    }
}
$path = '/' . trim($path, '/');

// Foto barang. Di Apache file yang ada dilayani langsung (lihat .htaccess);
// blok ini untuk `php -S` saat development dan foto yang sudah tidak ada.
if (preg_match('#^/uploads/products/([\w-]+)\.(jpg|png|webp)$#', $path, $m)) {
    $file = __DIR__ . "/uploads/products/$m[1].$m[2]";
    if (!is_file($file)) {
        json_out(['message' => 'Foto tidak ditemukan.'], 404);
    }
    header('Content-Type: ' . ['jpg' => 'image/jpeg', 'png' => 'image/png', 'webp' => 'image/webp'][$m[2]]);
    header('Content-Length: ' . filesize($file));
    header('Cache-Control: public, max-age=31536000, immutable');
    readfile($file);
    exit;
}

try {
    $pathMatched = false;
    foreach ($routes as [$routeMethod, $pattern, $handler]) {
        $regex = '#^' . str_replace('{id}', '(\d+)', $pattern) . '$#';
        if (!preg_match($regex, $path, $m)) {
            continue;
        }
        $pathMatched = true;
        if ($routeMethod !== $method) {
            continue;
        }
        $GLOBALS['allow_unverified'] = in_array($handler, $preVerifyHandlers, true);
        $params = array_map('intval', array_slice($m, 1));
        json_out(['data' => $handler(...$params)]);
    }
    throw new HttpError($pathMatched ? 405 : 404, $pathMatched ? 'Metode tidak diizinkan.' : 'Endpoint tidak ditemukan.');
} catch (HttpError $e) {
    $body = ['message' => $e->getMessage()];
    if ($e->errors) {
        $body['errors'] = $e->errors;
    }
    if ($e->reason) {
        $body['code'] = $e->reason;
    }
    json_out($body, $e->getCode());
} catch (Throwable $e) {
    error_log('[Fiveora POS] ' . $e);
    $body = ['message' => 'Terjadi kesalahan pada server. Silakan coba lagi.'];
    if (config('debug')) {
        $body['debug'] = $e->getMessage() . ' @ ' . basename($e->getFile()) . ':' . $e->getLine();
    }
    json_out($body, 500);
}
