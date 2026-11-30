<?php

/**
 * Validator sederhana. Setiap method mengembalikan nilai yang sudah
 * dibersihkan, dan mencatat pesan error per field ke $errors.
 */
class Validator
{
    public array $errors = [];
    private array $data;

    public function __construct(array $data)
    {
        $this->data = $data;
    }

    public function has(string $key): bool
    {
        return array_key_exists($key, $this->data);
    }

    public function error(string $key, string $message): void
    {
        if (!isset($this->errors[$key])) {
            $this->errors[$key] = $message;
        }
    }

    public function str(string $key, string $label, int $max, bool $required = true, int $min = 0): ?string
    {
        $value = $this->data[$key] ?? null;
        $value = is_scalar($value) ? trim((string) $value) : '';
        if ($value === '') {
            if ($required) {
                $this->error($key, "$label wajib diisi.");
            }
            return null;
        }
        $len = mb_strlen($value);
        if ($len < $min) {
            $this->error($key, "$label minimal $min karakter.");
        } elseif ($len > $max) {
            $this->error($key, "$label maksimal $max karakter.");
        }
        return $value;
    }

    public function int(string $key, string $label, ?int $min = null, ?int $max = null, bool $required = true): ?int
    {
        $raw = $this->data[$key] ?? null;
        if ($raw === null || $raw === '') {
            if ($required) {
                $this->error($key, "$label wajib diisi.");
            }
            return null;
        }
        $value = filter_var($raw, FILTER_VALIDATE_INT);
        if ($value === false) {
            $this->error($key, "$label harus berupa angka bulat.");
            return null;
        }
        if ($min !== null && $value < $min) {
            $this->error($key, "$label minimal $min.");
        } elseif ($max !== null && $value > $max) {
            $this->error($key, "$label maksimal $max.");
        }
        return $value;
    }

    public function date(string $key, string $label, bool $required = false): ?string
    {
        $raw = $this->data[$key] ?? null;
        if ($raw === null || $raw === '') {
            if ($required) {
                $this->error($key, "$label wajib diisi.");
            }
            return null;
        }
        $value = valid_date(is_string($raw) ? $raw : null);
        if ($value === null) {
            $this->error($key, "$label tidak valid.");
        }
        return $value;
    }

    public function email(string $key, string $label, bool $required = true): ?string
    {
        $value = $this->str($key, $label, 150, $required);
        if ($value !== null && !filter_var($value, FILTER_VALIDATE_EMAIL)) {
            $this->error($key, "Format $label tidak valid.");
        }
        return $value === null ? null : mb_strtolower($value);
    }

    /** Nomor HP Indonesia, disimpan dalam format 08xxxx. */
    public function mobile(string $key, string $label, bool $required = true): ?string
    {
        $value = $this->str($key, $label, 20, $required);
        if ($value === null) {
            return null;
        }
        $digits = preg_replace('/[\s\-().]/', '', $value);
        $digits = preg_replace('/^(\+62|62)/', '0', $digits);
        if (!preg_match('/^08\d{7,12}$/', $digits)) {
            $this->error($key, "$label tidak valid. Contoh: 081234567890.");
        }
        return $digits;
    }

    public function phone(string $key, string $label, bool $required = false): ?string
    {
        $value = $this->str($key, $label, 20, $required);
        if ($value !== null && !preg_match('/^[0-9+\-\s()]{6,20}$/', $value)) {
            $this->error($key, "$label tidak valid.");
        }
        return $value;
    }

    public function username(string $key, string $label = 'Username'): ?string
    {
        $value = $this->str($key, $label, 30, true, 3);
        if ($value !== null && !preg_match('/^[a-zA-Z0-9._]+$/', $value)) {
            $this->error($key, "$label hanya boleh huruf, angka, titik, dan garis bawah.");
        }
        return $value === null ? null : mb_strtolower($value);
    }

    /** Password + konfirmasinya. */
    public function password(string $key, string $confirmKey, string $label = 'Password', bool $required = true): ?string
    {
        $value = $this->data[$key] ?? '';
        $value = is_string($value) ? $value : '';
        if ($value === '') {
            if ($required) {
                $this->error($key, "$label wajib diisi.");
            }
            return null;
        }
        if (strlen($value) < 8) {
            $this->error($key, "$label minimal 8 karakter.");
        } elseif (strlen($value) > 72) {
            $this->error($key, "$label maksimal 72 karakter.");
        }
        if (($this->data[$confirmKey] ?? null) !== $value) {
            $this->error($confirmKey, 'Konfirmasi password tidak sama.');
        }
        return $value;
    }

    public function in(string $key, string $label, array $allowed, $default = null)
    {
        $value = $this->data[$key] ?? $default;
        if (!in_array($value, $allowed, true)) {
            $this->error($key, "$label tidak valid.");
            return $default;
        }
        return $value;
    }

    public function bool(string $key, bool $default = false): bool
    {
        $value = $this->data[$key] ?? $default;
        return filter_var($value, FILTER_VALIDATE_BOOLEAN);
    }

    /** Lempar 422 bila ada error. */
    public function check(): void
    {
        if ($this->errors) {
            throw new HttpError(422, reset($this->errors), $this->errors);
        }
    }
}
