# Catatan perubahan: pendaftaran multi-anak dan trial (V1)

Status: **semua keputusan sudah lengkap, belum dikerjakan.** Tanggal: 2026-12-04.
Dicatat juga sebagai D-05 di `docs/decisions.md`.

## Yang diminta owner

1. **Satu orang tua bisa mendaftarkan lebih dari satu anak** dalam satu
   pendaftaran (contoh: dua anak).
2. **Hapus** pilihan "preferensi komunikasi" (`preferredContact`).
3. **Hapus** pilihan kelas (`classPreference`). Orang tua tidak memilih
   kelas.
4. **Kelas ditentukan dari tanggal lahir anak.**
5. **Pilih hari latihan saat mendaftar**, hanya tiga pilihan:
   Selasa, Sabtu, atau Selasa + Sabtu.
6. **Tambah "mau trial kapan"**: orang tua memilih satu tanggal trial dari
   daftar tanggal Selasa dan Sabtu yang tersedia ke depan.
7. **Anak trial masuk ke daftar anak** yang ikut latihan pada hari yang
   dipilih, sehingga pelatih dan admin melihatnya di sesi itu.

## Kondisi sekarang (yang berubah)

| Bagian | Sekarang | Lokasi |
|---|---|---|
| Form | 1 anak per pendaftaran; ada preferensi komunikasi, pilihan kelas (teks bebas), hari pilihan (teks bebas) | `src/components/public/PublicRegistrationForm.tsx` |
| API | `preferredContact`, `classPreference`, `preferredDay` (string bebas) | `src/app/api/public/register/route.ts:50-54` |
| Data | Satu baris pendaftaran = satu orang tua + satu anak; kolom `preferred_contact`, `class_preference`, `preferred_day` | `src/lib/domain/registration.ts:252-265` |
| Persetujuan | Admin menyetujui, anak dibuat dan otomatis masuk kelas dari `class_preference` | `src/lib/domain/registration.ts:352-392` |
| Kelas | Tidak ada rentang usia atau tahun lahir pada kelas | `migrations/0002_students_and_classes.sql` |
| Trial | Belum ada konsep trial | |

## Rancangan yang diusulkan (untuk dikonfirmasi)

**Form (mobile dulu)**
- Langkah 1, data orang tua: nama, nomor WhatsApp, email.
- Langkah 2, data anak: nama dan tanggal lahir. Tombol "Tambah anak" untuk
  anak berikutnya; tiap anak bisa dihapus selama masih lebih dari satu.
- Setelah tanggal lahir diisi, tampilkan kelas yang cocok sebagai info
  (bukan pilihan), misalnya "Kelas: Semangat".
- Satu pilihan hari latihan (Selasa / Sabtu / Selasa + Sabtu) dan satu
  tanggal trial untuk semua anak. Lihat "Jawaban owner" di bawah; bagian
  itu yang berlaku jika berbeda dengan usulan ini.
- Layar sukses menampilkan satu nomor referensi untuk seluruh keluarga,
  dengan daftar anak, kelas, dan tanggal trial masing-masing.

**Data**
- Pendaftaran menjadi satu induk (orang tua) dengan banyak anak. Perlu
  migrasi: tabel anak pendaftaran, berisi nama, tanggal lahir, kelas hasil
  penentuan, hari pilihan (`tue`, `sat`, `tue_sat`), dan sesi trial.
- Kolom lama `preferred_contact`, `class_preference`, `preferred_day` tidak
  dipakai lagi. Tidak dihapus dari migrasi lama; migrasi baru yang
  menyesuaikan.
- Kelas butuh aturan usia (misalnya tahun lahir minimum dan maksimum) agar
  tanggal lahir bisa menentukan kelas. Admin bisa mengaturnya.

**Trial masuk daftar hadir**
- Tiap anak yang mendaftar muncul di roster sesi trial yang dipilih dengan
  label "Trial", terlihat oleh admin dan pelatih kelas itu, dan bisa ditandai
  hadir atau tidak hadir.
- Anak trial belum menjadi siswa aktif dan belum punya paket.

**Persetujuan admin**
- Admin melihat satu pendaftaran keluarga dengan semua anaknya dan bisa
  menyetujui atau menolak per anak.
- Saat disetujui: satu akun orang tua untuk semua anak; tiap anak masuk
  kelas sesuai tanggal lahir dan hari pilihannya.

## Yang terdampak

- Form publik, halaman status pendaftaran (menampilkan banyak anak).
- API `register` dan `application`, aturan idempotensi dan batas jumlah
  pendaftaran.
- Layar admin Pendaftaran (daftar, detail, setujui, tolak).
- Roster sesi untuk admin dan pelatih (menampilkan anak trial).
- Tes pendaftaran yang ada (`tests/integration/api/registration*.test.ts`).
- Konten landing: jadwal hanya Selasa dan Sabtu.

## Jawaban owner (2026-12-04)

| # | Topik | Keputusan |
|---|---|---|
| 1 | Aturan usia | **Semangat: 2 sampai 6 tahun. Membara: 6 sampai 12 tahun. Advance: dipilih pelatih, tidak dibuka untuk pendaftaran.** |
| 2 | Tanggal lahir di luar rentang (di bawah 2 atau di atas 12 tahun) | Tetap terdaftar, tanpa kelas, ditinjau admin |
| 3 | Hari latihan dan trial | Dua hal terpisah. Preferensi latihan: Selasa, Sabtu, atau Selasa + Sabtu (boleh 2x seminggu). Trial: pilih satu tanggal di kalender; hanya Selasa dan Sabtu yang bisa dipilih, tidak terikat pada preferensi latihan |
| 4 | Kakak-adik | Satu pilihan hari latihan dan satu tanggal trial untuk semua anak dalam pendaftaran itu |
| 5 | Kapan anak trial masuk daftar sesi | Langsung saat mendaftar, tanpa menunggu persetujuan admin |
| 6 | Biaya trial | Gratis. Boleh ditampilkan sebagai info di form dan di layar sukses |
| 7 | Jumlah anak | Maksimal 6 anak per pendaftaran |
| 8 | Persetujuan | Checkbox Syarat dan Ketentuan (wajib dicentang). Isi legal disusun mengikuti standar umum |

### Rincian yang mengikuti dari jawaban di atas

- **Penentuan kelas:** dihitung dari tanggal lahir. Advance tidak pernah
  dipilih otomatis; admin atau pelatih memindahkan anak ke Advance lewat
  alur pindah kelas yang sudah ada.
- **Form:** data orang tua, lalu daftar anak (nama dan tanggal lahir, sampai
  6), lalu satu pilihan hari latihan dan satu tanggal trial untuk semua
  anak, lalu checkbox Syarat dan Ketentuan. Kelas tiap anak tampil sebagai
  info setelah tanggal lahir diisi. Anak di luar rentang usia melihat pesan
  bahwa admin akan menghubungi untuk penempatan kelas.
- **Kalender trial:** hanya tanggal Selasa dan Sabtu mendatang yang punya
  sesi yang aktif; hari lain tidak bisa dipilih.
- **Kakak-adik beda kelas:** satu tanggal trial bisa berarti dua sesi
  berbeda pada hari itu (misalnya satu anak di Semangat, satu di Membara).
  Tiap anak masuk ke sesi kelasnya sendiri pada tanggal itu.
- **Daftar sesi:** anak trial langsung muncul di roster sesi itu dengan
  label "Trial" untuk admin dan pelatih, sebelum disetujui. Anak tanpa kelas
  (di luar rentang usia) tidak masuk roster sampai admin menempatkannya.
- **Syarat dan Ketentuan:** perlu halaman publik berisi teksnya, tautan dari
  checkbox, dan penyimpanan waktu serta versi teks yang disetujui. Draf teks
  disusun dari standar umum (data anak dan orang tua, penggunaan foto dan
  video, risiko cedera olahraga, pembayaran dan pembatalan, kontak) lalu
  ditinjau owner sebelum tayang. Ini menutup kekurangan PUB-UX-08.

## Rincian tambahan, disetujui owner (2026-12-04)

Owner menyetujui usulan berikut. Semuanya sekarang berlaku sebagai keputusan.

1. **Batas usia 6 tahun:** di bawah 6 tahun masuk Semangat; sudah 6 tahun
   sampai sebelum 13 tahun masuk Membara. Usia dihitung pada tanggal trial.
   Di bawah 2 tahun atau 13 tahun ke atas: tanpa kelas, ditinjau admin.
2. **Kalender trial:** menampilkan 4 minggu ke depan, mulai besok.
3. **Kapasitas trial per sesi:** tanpa batas untuk V1.
4. **Anak trial yang tidak disetujui atau tidak datang:** tampil sebagai
   "Trial" hanya di sesi itu, tidak ikut ke sesi berikutnya.
5. **Setelah trial:** admin menyetujui, anak menjadi siswa aktif di kelasnya
   dengan hari latihan yang dipilih, lalu pembayaran dicatat sesuai D-03.
6. **Jadwal:** semua kelas hanya berlatih Selasa dan Sabtu. Data contoh di
   database dev perlu disesuaikan.

Tidak ada pertanyaan terbuka lagi untuk perubahan ini, kecuali teks Syarat
dan Ketentuan yang masih harus disusun dan ditinjau owner.

## Langkah kerja yang disarankan

1. `ui-ux-designer` menulis spec form dan layar admin.
2. `fullstack-engineer` mengerjakan migrasi, API, form, admin, roster.
3. `qa-engineer` menguji alur dari daftar sampai anak trial muncul di sesi.
