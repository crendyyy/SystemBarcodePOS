// Menyiapkan folder ../deploy yang siap di-upload ke htdocs hosting:
//   deploy/            <- isi frontend (hasil build)
//   deploy/api/        <- backend PHP
// config.php TIDAK ikut disalin; buat sendiri dari config.example.php di server.
// Foto barang hasil unggahan lokal juga tidak ikut (hanya folder & .htaccess-nya).
import { cpSync, existsSync, rmSync } from 'node:fs'
import { basename, dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')
const dist = join(root, 'frontend', 'dist')
const backend = join(root, 'backend')
const out = join(root, 'deploy')
const uploads = join(backend, 'uploads', 'products')

if (!existsSync(dist)) {
  console.error('Folder frontend/dist belum ada. Jalankan "npm run build" dulu.')
  process.exit(1)
}

rmSync(out, { recursive: true, force: true })
cpSync(dist, out, { recursive: true })
cpSync(backend, join(out, 'api'), {
  recursive: true,
  filter: (src) =>
    !['config.php', 'config.php.local'].includes(basename(src)) &&
    !(dirname(src) === uploads && basename(src) !== '.htaccess'),
})

console.log(`Siap di-upload: ${out}`)
console.log('Langkah berikutnya: upload ISI folder deploy ke htdocs, lalu buat api/config.php di server.')
