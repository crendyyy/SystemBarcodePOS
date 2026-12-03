<?php

class HttpError extends Exception
{
    public array $errors;
    /** Kode alasan untuk dikenali frontend (dikirim sebagai `code`), misal 'email_belum_terverifikasi'. */
    public ?string $reason;

    public function __construct(int $status, string $message, array $errors = [], ?string $reason = null)
    {
        parent::__construct($message, $status);
        $this->errors = $errors;
        $this->reason = $reason;
    }
}

function config(string $key, $default = null)
{
    return $GLOBALS['config'][$key] ?? $default;
}

function json_out($payload, int $status = 200): void
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

/** Body JSON request, dibaca sekali lalu di-cache. */
function input(): array
{
    static $data = null;
    if ($data === null) {
        $raw = file_get_contents('php://input');
        $decoded = $raw === '' || $raw === false ? [] : json_decode($raw, true);
        if (!is_array($decoded)) {
            throw new HttpError(400, 'Format data tidak valid.');
        }
        $data = $decoded;
    }
    return $data;
}

function query(string $key, $default = null)
{
    $value = $_GET[$key] ?? $default;
    return is_string($value) ? trim($value) : $value;
}

function query_int(string $key, int $default, int $min, int $max): int
{
    $value = filter_var($_GET[$key] ?? null, FILTER_VALIDATE_INT);
    if ($value === false || $value === null) {
        return $default;
    }
    return max($min, min($max, $value));
}

/** Tanggal Y-m-d yang valid, atau null. */
function valid_date(?string $value): ?string
{
    if (!$value || !preg_match('/^\d{4}-\d{2}-\d{2}$/', $value)) {
        return null;
    }
    $d = DateTime::createFromFormat('!Y-m-d', $value);
    return $d && $d->format('Y-m-d') === $value ? $value : null;
}

function next_day(string $date): string
{
    return date('Y-m-d', strtotime($date . ' +1 day'));
}

function request_header(string $name): ?string
{
    $key = 'HTTP_' . strtoupper(str_replace('-', '_', $name));
    if (!empty($_SERVER[$key])) {
        return $_SERVER[$key];
    }
    if (!empty($_SERVER['REDIRECT_' . $key])) {
        return $_SERVER['REDIRECT_' . $key];
    }
    if (function_exists('getallheaders')) {
        foreach (getallheaders() as $k => $v) {
            if (strcasecmp($k, $name) === 0) {
                return $v;
            }
        }
    }
    return null;
}
