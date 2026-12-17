# Skrip Presentasi — Laporan Progress Platform Otomotif AI

**Durasi:** 12–14 menit · **Slide:** 13 (buka `docs/presentation/PROGRESS_REPORT.html`)
**Navigasi:** `←` `→` / spasi / klik titik / klik node di slide 02

---

## Alur cerita (satu tarikan napas)

Fondasi M0–M5 → batasan produk → tujuh node penyempurnaan → verifikasi → sisa pekerjaan → mobile.

Setiap slide menjawab satu pertanyaan: *node ini menyelesaikan apa, dan apa buktinya?*
Jangan lompat urutan — rantainya memang dibangun berurutan supaya pendengar bisa mengikuti.

---

## 01 · Pembuka — 45 detik

> “Selamat pagi. Saya laporkan progress Platform Otomotif AI: aplikasi yang membuat kendaraan bisa dilihat dalam 3D, didiagnosis lewat AI, lalu diarahkan ke sparepart dan bengkel terdekat.
>
> Pekerjaan ini dua gelombang. Gelombang fondasi M0 sampai M5: empat belas issue, semuanya sudah ditutup. Lalu gelombang penyempurnaan: tujuh issue bernomor 38 sampai 44.
>
> Dari total **21 issue, 18 sudah ditutup**, **26 pull request sudah di-merge**, tujuh router API terpasang, dan 44 uji backend lulus.
>
> Saya akan menelusuri pekerjaan ini **node per node** supaya terlihat hubungan antara keputusan dan hasilnya, bukan hanya daftar fitur.”

**Jangan** membacakan angka satu per satu — cukup tiga angka terkuat.

---

## 02 · Peta rantai kerja — 1 menit

> “Ini peta keseluruhan. Sepuluh node, satu arah.
>
> Mulai dari fondasi M0–M5 yang membangun dokumen, database, API, integrasi, autentikasi, sampai container produksi. Setelah itu node SRS v1.1 yang mengunci ulang batasan produk, lalu enam node implementasi: antarmuka, 3D, diagnosis, sparepart, bengkel, akun. Ditutup node verifikasi dan rilis menuju Fase 2 mobile.
>
> Perhatikan dua node yang saling menyambung: diagnosis yang berujung ‘harus ke bengkel’ memanggil pencari bengkel; sparepart memanggil tautan pembelian. Jadi fitur-fitur ini bukan daftar terpisah — mereka satu alur pemakaian.”

**Aksi:** klik node 00 (Fondasi) atau node 03 (3D) untuk menunjukkan navigasi hidup.

---

## 03 · Fondasi M0–M5 (Issue #1–#14) — 1,5 menit

> “Sebelum gelombang penyempurnaan, ada fondasi yang sering terlewat kalau kita hanya melihat tujuh issue terakhir.
>
> M0 adalah dokumentasi: PRD, SRS, ERD, spesifikasi API, UI/UX, mockup HTML, panduan Figma — issue 1 dan 14, sudah ditutup November.
>
> M1 membangun database: tujuh tabel PostgreSQL dengan pgvector, migrasi Alembic, skrip seed, dan uji model — issue 2 lewat PR 17 dan 18.
>
> M2 membuat endpoint diagnosis pertama dengan RAG dan kerangka Next.js — issue 3 dan 4.
>
> M3 mengerjakan integrasi: endpoint 3D, Shopee, pencari bengkel, configurator 3D, halaman diagnosis — issue 5 sampai 9.
>
> M4 autentikasi dan QA: JWT, halaman login dan register, integration test — issue 10 sampai 12.
>
> M5 containerization produksi — issue 13.
>
> Totalnya **14 dari 14 issue closed**, 22 pull request di-merge. Jadi ketika kami menyebut tujuh issue penyempurnaan, itu tambahan di atas fondasi yang sudah berdiri.”

**Jika ditanya “kenapa baru 18 closed?”** → Tiga issue terakhir (#39, #40, #43) memang belum ditutup: dua sudah masuk `main` tapi belum diverifikasi/ditutup, satu masih menunggu merge PR #49.

---

## 04 · SRS v1.1 (Issue #38, PR #45) — 1 menit

> “Setelah fondasi, kami memperbaiki dokumen kebutuhan. Versi lama masih memakai Shopee Affiliate, Google Maps, dan model 3D hasil generate AI.
>
> Empat keputusan diambil: peta pindah ke Opnavi, model 3D disiapkan sendiri, tautan pembelian berbasis keyword, dan arah produk dinyatakan sebagai aplikasi mobile di Fase 2.
>
> Efeknya besar: tidak ada biaya API afiliasi, tidak ada kunci rahasia yang harus dijaga, dan semua keputusan teknis berikutnya mengacu ke satu dokumen.”

**Jika ditanya “kenapa bukan generate AI?”** → Aset harus bisa dipakai ulang, dipilih per komponen, dan tidak bergantung kuota penyedia. Meshy hanya dipakai sebagai rujukan pustaka model gratis.

---

## 05 · UI/UX (Issue #39) — 1 menit

> “Node berikutnya adalah tampilan. Kami tetapkan token warna otomotif — biru gelap, abu metalik, aksen teal — lewat CSS variable, jadi konsisten di semua halaman.
>
> Lalu logo platform, tooltip untuk fitur yang rumit, kanvas 3D minimal 60 persen tinggi layar, panel komponen yang bisa di-scroll, dan tombol Apply yang jelas.
>
> Semua responsif dari 320 sampai 1920 piksel, dengan status loading dan pesan error yang bisa ditindaklanjuti pengguna.
>
> Kodenya sudah di `main`; issue 39 sendiri belum ditutup karena verifikasi akhir belum dijalankan.”

**Jujur:** masih ada teks status campur bahasa dan belum ada uji visual otomatis.

---

## 06 · 3D Configurator (Issue #40, PR #49) — 1,5 menit

> “Ini node yang paling sering ditanyakan: 3D-nya bagaimana?
>
> Kerangkanya sudah jalan. React Three Fiber merender model, komponen yang dipilih menyala dan diberi label, setiap kombinasi menghasilkan ID konfigurasi unik, dan hasilnya bisa disimpan ke profil pengguna.
>
> Modelnya **berkas `.glb` di folder publik frontend**, disimpan sebagai aset statis, bukan di database. Database menyimpan referensi dan metadata konfigurasi, bukan file model — ini penting untuk performa.
>
> Setiap konfigurasi disimpan lewat **POST /api/v1/users/me/configuration** — payload berisi hash komponen yang dipilih, dan respons mengembalikan status konfigurasi pengguna.
>
> Yang belum: model kendaraan asli. Saat ini masih placeholder satu kilobyte untuk membuktikan jalur render, loader, dan penyimpanan bekerja. Model asli adalah pekerjaan aset berikutnya, bukan pekerjaan kode.”

**Jika ditanya “sudah ada modelnya?”** → Belum. Placeholder ada dan valid; model kendaraan + sparepart detail belum disiapkan.

---

## 07 · Diagnosis AI (Issue #41, PR #47) — 1,5 menit

> “Node ini adalah nilai jual utama. Alurnya: pengguna menulis gejala, sistem mengambil kasus serupa dari basis pengetahuan lewat pgvector, lalu model bahasa menyusun jawaban.
>
> Keluarannya tiga hal yang bisa dipakai: tingkat keparahan — mudah sendiri, sulit, atau wajib bengkel; skor keyakinan; dan langkah perbaikan terurut, lengkap dengan sparepart yang dibutuhkan.
>
> Kalau penyedia model sedang tidak tersedia, sistem tidak mati: ada fallback heuristik. Dan permintaan berulang dilayani cache, jadi terasa jauh lebih cepat.
>
> Dari node ini dua alur lain hidup: ‘wajib bengkel’ memanggil pencari bengkel, dan sparepart memanggil tautan pembelian.”

---

## 08 · Link pembelian (Issue #42, PR #48) — 45 detik

> “Awalnya kami rencanakan afiliasi Shopee. Kami ganti karena bergantung API berbayar dan kunci rahasia.
>
> Sekarang: nama komponen diubah menjadi kata kunci, lalu dibentuk tautan pencarian ke Google, Bing, atau DuckDuckGo. Tanpa kunci API, tanpa biaya per klik.
>
> Setiap klik tetap tercatat di tabel analitik, jadi kami masih bisa mengukur komponen mana yang paling dicari.”

---

## 09 · Pencari bengkel (Issue #43) — 1 menit

> “Untuk kasus ‘wajib bengkel’, pengguna mendapat daftar bengkel dalam radius 25 kilometer, diurutkan dari yang terdekat, lengkap dengan rating, spesialisasi, dan kontak.
>
> Perhitungan jaraknya memakai rumus Haversine di server, jadi tidak butuh layanan pihak ketiga untuk sekadar menyaring radius.
>
> Tombol navigasi membuka aplikasi peta pengguna.
>
> Catatan penting: Opnavi sudah tercantum di SRS, tapi kredensial belum ada. Karena itu implementasi sekarang memakai data internal — dan tetap berfungsi. Integrasi Opnavi menyusul saat kunci tersedia. Kodenya sudah di `main`, issue 43 belum ditutup.
>
> **Endpoint:** **GET /api/v1/workshops/nearby** — menerima koordinat lat/lon, mengembalikan daftar bengkel dalam radius 25 km yang sudah diurutkan berdasarkan jarak.”

---

## 10 · Akun & profil (Issue #44, PR #46) — 1 menit

> “Node ini identitas. Daftar dengan email dan kata sandi yang di-hash bcrypt, atau masuk dengan Google — token Google diverifikasi, kredensial pihak ketiga tidak kami simpan.
>
> Sesinya memakai JWT 24 jam dengan refresh token, dan setiap endpoint dilindungi rate limit 100 permintaan per menit per IP.
>
> Profil menyimpan kendaraan favorit dan lokasi. Ini bukan sekadar data akun: kendaraan menjadi konteks diagnosis, lokasi menjadi pusat pencarian bengkel, dan konfigurasi 3D tersimpan di sini. Satu identitas, tiga node memakainya.”

---

## 11 · Arsitektur — 45 detik

> “Semua node tadi berdiri di atas satu arsitektur tiga lapis.
>
> Tampilan Next.js memanggil tujuh router FastAPI. Router memakai layanan, layanan membaca data: PostgreSQL dengan pgvector untuk pencarian kemiripan, Redis untuk cache, dan penyimpanan berkas untuk model 3D.
>
> Aturannya satu arah — tidak ada lompatan lapisan. Karena itu Fase 2 mobile cukup memakai ulang API yang sama.”

---

## 12 · Verifikasi — 1,5 menit

> “Sekarang bagian yang paling penting: apa yang benar-benar sudah diuji.
>
> Build frontend lolos. Tujuh router terpasang dan merespons. Berkas model 3D valid dibaca loader.
>
> Uji backend: 44 uji di 10 berkas, **lulus semua**. Venv proyek sempat rusak, jadi uji dijalankan dengan paket sistem ditambah shim pytest-asyncio 0.21.1 untuk pytest 9 — hasilnya 44 lulus, 0 gagal.
>
> Riwayat issue: 18 dari 21 sudah ditutup. Tiga yang tersisa: #39 dan #43 kerjanya sudah di `main` tapi belum ditutup, #40 menunggu merge PR #49.
>
> Dua hal masih menunggu: model kendaraan asli, dan push 20 commit lokal ke GitHub yang butuh eksekusi pemilik repo.”

**Aturan bicara:** sebut angka, sebut sumbernya, sebut yang belum. Jangan pernah bilang “semua beres tanpa error” kalau tabelnya masih kuning.

---

## 13 · Penutup — 1 menit

> “Ringkasnya: fondasi 14 issue tuntas, gelombang penyempurnaan 4 tuntas dan 3 menunggu penutupan, satu pull request siap review, satu aset besar masih placeholder.
>
> Langkah berikutnya berurutan: merge PR 49, push ke GitHub, tutup tiga issue terbuka, siapkan model kendaraan dan sparepart asli, kunci Opnavi, rapikan migrasi skema, lalu masuk Fase 2 mobile.
>
> Yang ingin saya minta hari ini: keputusan soal aset 3D — apakah disiapkan internal atau dibeli, karena itu satu-satunya penghalang menuju demo yang meyakinkan.
>
> Terima kasih.”

---

## Antisipasi pertanyaan

| Pertanyaan | Jawaban singkat |
|---|---|
| “Kenapa dulu cuma disebut 7 issue?” | Itu gelombang penyempurnaan #38–#44. Fondasi M0–M5 (#1–#14) sudah lebih dulu selesai dan ditutup. Total 21 issue, 18 closed. |
| “3D modelnya sudah ada?” | Placeholder valid sudah ada dan bisa dirender. Model kendaraan asli belum — itu pekerjaan aset, bukan kode. |
| “Kenapa model tidak di database?” | Berkas besar tidak cocok di kolom DB. Database menyimpan referensi/metadata; berkas dilayani sebagai aset statis. |
| “Diagnosis AI-nya benar?” | Keluaran punya skor keyakinan dan langkah perbaikan; kasus ‘wajib bengkel’ dirujuk ke bengkel, bukan dipaksa dijawab. |
| “Opnavi sudah dipakai?” | Belum, menunggu kredensial. Implementasi sekarang mandiri dan tetap berfungsi. |
| “Kenapa uji pakai shim?” | Venv proyek rusak dan pytest-asyncio 0.21.1 belum cocok dengan pytest 9. Shim hanya memperbaiki kompatibilitas fixture; 44 uji lulus. |
| “Kapan bisa demo?” | Segera setelah model asli dimasukkan; seluruh alur lain sudah bisa dijalankan. |

---

## Checklist sebelum presentasi

- [ ] Buka `PROGRESS_REPORT.html` di browser, cek 13 slide tampil dan navigasi jalan
- [ ] Siapkan tab kedua: repo GitHub (issue list + PR #15–#49) untuk bukti
- [ ] Siapkan tab ketiga: aplikasi berjalan (jika demo langsung)
- [ ] Pastikan angka di slide 12 sama dengan hasil uji terakhir (44 lulus)
- [ ] Siapkan jawaban “model 3D” dan “kenapa 18 dari 21 closed”
- [ ] Batasi diri: 14 menit, sisakan 5 menit tanya jawab
