<?php

function store_show(): array
{
    return public_store(load_store((int) auth_user()['store_id']));
}

function store_update(): array
{
    $user = require_owner();
    $v = new Validator(input());
    $name = $v->str('name', 'Nama toko', 100, true, 3);
    $address = $v->str('address', 'Alamat toko', 255, true, 5);
    $city = $v->str('city', 'Kota', 100);
    $phone = $v->phone('phone', 'Nomor telepon toko');
    $tagline = $v->str('tagline', 'Slogan', 100, false);
    $warnDays = $v->int('expiry_warning_days', 'Batas peringatan kedaluwarsa', 1, 365);
    $v->check();

    db_run(
        'UPDATE stores SET name = ?, address = ?, city = ?, phone = ?, tagline = ?, expiry_warning_days = ? WHERE id = ?',
        [$name, $address, $city, $phone, $tagline, $warnDays, $user['store_id']]
    );
    return public_store(load_store((int) $user['store_id']));
}
