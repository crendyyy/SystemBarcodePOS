<?php

function categories_list(): array
{
    $user = auth_user();
    return db_all(
        'SELECT c.id, c.name, COUNT(p.id) AS product_count
           FROM categories c
           LEFT JOIN products p ON p.category_id = c.id AND p.is_active = 1
          WHERE c.store_id = ?
          GROUP BY c.id, c.name
          ORDER BY c.name',
        [$user['store_id']]
    );
}

function find_category(int $id, int $storeId): array
{
    $category = db_one('SELECT * FROM categories WHERE id = ? AND store_id = ?', [$id, $storeId]);
    if (!$category) {
        throw new HttpError(404, 'Kategori tidak ditemukan.');
    }
    return $category;
}

function validate_category_name(int $storeId, int $exceptId = 0): string
{
    $v = new Validator(input());
    $name = $v->str('name', 'Nama kategori', 50, true, 2);
    if ($name && db_value('SELECT COUNT(*) FROM categories WHERE store_id = ? AND name = ? AND id <> ?', [$storeId, $name, $exceptId])) {
        $v->error('name', 'Kategori dengan nama ini sudah ada.');
    }
    $v->check();
    return $name;
}

function categories_create(): array
{
    $user = require_owner();
    $name = validate_category_name((int) $user['store_id']);
    $id = db_insert('INSERT INTO categories (store_id, name) VALUES (?, ?)', [$user['store_id'], $name]);
    return ['id' => $id, 'name' => $name, 'product_count' => 0];
}

function categories_update(int $id): array
{
    $user = require_owner();
    find_category($id, (int) $user['store_id']);
    $name = validate_category_name((int) $user['store_id'], $id);
    db_run('UPDATE categories SET name = ? WHERE id = ?', [$name, $id]);
    return ['id' => $id, 'name' => $name];
}

function categories_delete(int $id): array
{
    $user = require_owner();
    find_category($id, (int) $user['store_id']);
    // Barang di kategori ini otomatis menjadi "tanpa kategori" (ON DELETE SET NULL).
    db_run('DELETE FROM categories WHERE id = ?', [$id]);
    return ['ok' => true];
}
