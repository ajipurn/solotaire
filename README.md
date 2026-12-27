# Solitaire Klondike

Game kartu berbahasa Indonesia dengan Three.js dan Vite. Semua gambar, font, dan suara tersedia secara lokal.

## Menjalankan proyek

Gunakan Node.js 22.12+ atau 24 dan npm.

```sh
npm ci
npm run dev
```

Jalankan `npm test` untuk memeriksa aturan permainan, auto-solve, posisi kartu, dan kesinambungan animasi.

## Memainkan dan memasang PWA

```sh
npm run build
npm run preview
```

Buka alamat lokal yang ditampilkan Vite. Di **Pengaturan**, tunggu tulisan **Siap dimainkan offline** lalu pilih **Pasang Solitaire**. Di iPhone atau iPad, gunakan menu **Bagikan** dan **Tambah ke Layar Utama**.

Untuk mengakses dari HP lain, sajikan isi folder `dist/` melalui HTTPS. Aplikasi dapat dipasang di root domain atau subfolder dengan URL berakhiran `/`. Gunakan `Cache-Control: no-cache` untuk `sw.js` agar pembaruan terdeteksi. Service worker aktif pada build produksi. Versi pengembangan menggunakan pemuatan ulang langsung dari Vite.

Pembaruan yang siap dipasang ditandai titik di tombol pengaturan. Pilih **Perbarui dan muat ulang** untuk menggunakannya. Progres dan preferensi tersimpan di penyimpanan lokal browser untuk alamat aplikasi tersebut. Menghapus data situs juga menghapus progres dan riwayat.

## Deploy otomatis

Setiap push ke `main` menjalankan tes, build, lalu deploy ke https://solotaire.pages.dev melalui [GitHub Actions](.github/workflows/ci.yml). Pull request hanya menjalankan tes dan build.

Workflow membutuhkan dua secret di repositori GitHub: `CLOUDFLARE_API_TOKEN` dengan izin **Account > Cloudflare Pages > Edit**, dan `CLOUDFLARE_ACCOUNT_ID`.

## Cara bermain

- Ketuk kartu untuk memindahkannya otomatis. Seret kartu atau deret untuk menentukan tujuan sendiri.
- Ketuk tumpukan kanan atas untuk menarik kartu. Ketuk lagi saat kosong untuk membalik tumpukan buangan.
- Buka **Pengaturan** untuk memilih tema kartu, Klasik atau Besar, dan warna belakang kartu.
- Buka **Game Baru** untuk memilih mode satu atau tiga kartu, mengacak, atau mengulang susunan yang sama.
- Pilih **Petunjuk** untuk melihat langkah berikutnya. Jika tidak ditemukan langkah berguna di meja maupun tumpukan, petunjuk akan mengatakannya.
- Buka **Riwayat** untuk melihat waktu terbaik tiap mode dan daftar kemenangan terakhir.
- Setelah ketujuh kolom terbuka, game mencari urutan langkah yang sah hingga menang, termasuk sisa kartu di tumpukan. Jika pencarian tidak menemukan solusi, kendali tetap di tangan pemain.
- Pilih **Lewati animasi** untuk langsung melihat hasil. **Urungkan** setelah menang mengembalikan langkah terakhir sebelum penyelesaian otomatis.

Pada keyboard, gunakan tombol panah untuk memilih kartu, Enter untuk memindahkan, Spasi untuk menarik kartu, H untuk petunjuk, dan Z untuk mengurungkan langkah.

## Ilustrasi kartu

Angka dan gambar Jack, Queen, serta King berasal dari [Public Domain and CC0 Playing Cards](https://github.com/AustinGabriel/Public-Domain-and-CC0-Playing-Cards) karya Austin Gabriel dan kontributor sumber aslinya, dengan [lisensi CC0](src/assets/CC0.txt). File `src/assets/courts.webp` menyimpan 12 gambar tersebut dalam empat baris: sekop, hati, keriting, dan wajik.

Bentuk keempat simbol ada di `src/pips.js`. Ukurannya diatur berdasarkan luas bidang, bukan tinggi, agar terlihat sama besar. `npm test` memeriksa proporsinya.
