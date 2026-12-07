# Scan LJK → Google Sheet

Aplikasi web statis (HTML, CSS, JavaScript biasa, tanpa build) untuk membaca LJK hasil pindai (JPG/PNG): nama, kelas, dan 40 jawaban. Hasil bisa dicek dan diperbaiki guru, lalu disimpan ke Google Sheet lewat Google Apps Script.

## Isi folder

| Berkas | Fungsi |
|---|---|
| `index.html` | Tampilan, panel pengaturan, area unggah, kartu hasil |
| `app.js` | Logika UI: antrean, pengecekan, penyimpanan |
| `ljk-core.js` | Mesin pembaca bubble (browser dan Node) |
| `apps-script/Code.gs` | Penerima data di Google Apps Script |

## A. Menyiapkan Google Sheet dan Apps Script

1. Buat Google Sheet baru di Google Drive (nama bebas). Tab `Hasil` akan dibuat otomatis.
2. Buka **Ekstensi → Apps Script**.
3. Hapus isi `Code.gs` bawaan, lalu tempel seluruh isi `apps-script/Code.gs` dari proyek ini. Simpan.
4. Buka **Setelan Proyek** (ikon roda gigi) → **Properti Skrip** → **Tambahkan properti skrip**.
   - Properti: `TOKEN`
   - Nilai: kata sandi rahasia buatan Anda (misalnya `rahasia-kelas-xi-2026`)
5. Klik **Deploy → Deployment baru**, pilih jenis **Aplikasi web**.
   - Jalankan sebagai: **Saya**
   - Yang memiliki akses: **Siapa saja**
6. Klik **Deploy**, setujui izin yang diminta, lalu salin **URL aplikasi web** (berakhiran `/exec`).

> Jika kode diubah, pilih **Deploy → Kelola deployment → ikon pensil → Versi baru → Deploy**. URL `/exec` tetap sama. Jangan membuat deployment baru karena URL akan berubah.

## B. Memasang di GitHub Pages

1. Buat repositori baru di GitHub (publik).
2. Unggah `index.html`, `app.js`, `ljk-core.js`, dan `README.md` ke root repositori. Folder `apps-script` boleh ikut diunggah sebagai arsip.
3. Buka **Settings → Pages**. Pada **Build and deployment**, pilih **Deploy from a branch**, branch `main`, folder `/ (root)`, lalu **Save**.
4. Tunggu 1–2 menit, lalu buka alamat `https://NAMA-ANDA.github.io/NAMA-REPO/`.

## C. Menghubungkan aplikasi

1. Buka aplikasi. Panel **Pengaturan** terbuka otomatis jika masih kosong.
2. Tempel URL `/exec` dan token yang sama dengan Script Property `TOKEN`.
3. Klik **Simpan pengaturan**, lalu **Tes koneksi**. Hasil yang benar: **Koneksi OK.**

URL dan token hanya disimpan di `localStorage` peramban Anda, tidak ada di kode.

## D. Cara memakai

1. Seret beberapa berkas LJK ke area unggah (atau klik untuk memilih). Berkas diproses satu per satu; berkas baru yang ditambahkan saat proses berjalan ikut diantrekan.
2. Periksa tiap kartu: kotak hijau = jawaban terpilih, biru = huruf nama, ungu = kelas. Kotak jawaban kuning berarti soal tersebut bertanda ganda.
3. Perbaiki Nama, Kelas, atau Jawaban bila perlu (jawaban hanya A–E dan spasi, maksimal 40 karakter).
4. Klik **Simpan ke Sheet** per kartu, atau **Simpan semua yang sudah dicek**.
5. Jika nama dan kelas yang sama sudah ada di Sheet, barisnya ditimpa. Jika belum, ditambahkan sebagai baris baru.

Tips pindai: rata, satu halaman penuh, resolusi 200 dpi, JPG atau PNG.

## Pemecahan masalah

| Gejala | Penyebab umum | Solusi |
|---|---|---|
| "Kisi jawaban tidak ditemukan" | Pindaian miring berat, terpotong, atau resolusi terlalu rendah | Pindai ulang rata, satu halaman penuh, 200 dpi |
| Tes koneksi: "Respons bukan JSON" | URL salah, bukan `/exec`, atau akses belum "Siapa saja" | Deploy ulang dengan akses **Siapa saja**, salin ulang URL `/exec` |
| "Token salah." | Token di aplikasi berbeda dengan Script Property | Samakan, perhatikan spasi di awal atau akhir |
| "Script Property TOKEN belum diatur." | Properti `TOKEN` belum dibuat | Tambahkan di Setelan Proyek → Properti Skrip |
| "Failed to fetch" | Tidak ada internet, atau URL salah | Periksa koneksi dan URL; coba buka URL `/exec` di peramban (harus tampil JSON) |
| Perubahan kode tidak berpengaruh | Deployment belum diperbarui | Kelola deployment → Versi baru → Deploy |
| OpenCV.js gagal dimuat | CDN terblokir atau koneksi lambat | Muat ulang halaman, coba jaringan lain |
| Muncul peringatan izin saat deploy | Skrip belum diotorisasi | Pilih **Lanjutan → Buka (tidak aman)** lalu izinkan; ini skrip milik Anda sendiri |
| Jawaban di kolom D tampak berubah (spasi hilang) | Format kolom bukan teks | Skrip mengatur kolom D sebagai teks biasa; jangan ubah formatnya |
| Nama terbaca salah beberapa huruf | Arsiran lemah atau goresan di luar bubble | Perbaiki manual di kolom Nama sebelum menyimpan |
| Halaman GitHub Pages 404 | Pages belum aktif atau `index.html` tidak di root | Cek Settings → Pages, pastikan branch `main` dan folder root |
