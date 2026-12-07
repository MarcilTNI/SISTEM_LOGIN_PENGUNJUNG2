# SPEC: Web Registrasi Pengunjung Stand

> Dokumen ini adalah sumber kebenaran proyek. AI assistant WAJIB membaca file ini (dan `design.md`) sebelum menulis kode, dan TIDAK BOLEH menambah fitur, library, atau file di luar yang tertulis di sini. Jika ada yang ambigu, tanyakan dulu, jangan berasumsi.

## 1. Tujuan

Acara Entrepreneur Fair kampus mewajibkan pendataan pengunjung stand secara digital. Pengunjung scan QR code di stand, mengisi form singkat di HP, dan data tersimpan. Panitia kelompok (admin) melihat dan mengekspor rekap pengunjung.

## 2. Tech Stack (WAJIB, jangan diganti)

- Frontend: **HTML + CSS + JavaScript biasa (vanilla)**. DILARANG memakai React, Vue, Tailwind, Bootstrap, jQuery, atau bundler/build tool.
- Backend/DB: **Supabase** (free tier): Postgres + Auth + Row Level Security.
- Library: hanya `@supabase/supabase-js` v2 lewat CDN (`https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2`).
- Font: Inter lewat Google Fonts (fallback `system-ui, sans-serif`).
- Hosting: static hosting gratis (Netlify / Vercel / GitHub Pages).

## 3. Struktur File

```
/
├── index.html        # halaman pengunjung (form)
├── admin.html        # halaman admin (login + rekap)
├── css/style.css     # satu file CSS untuk semua halaman
├── js/config.js      # SUPABASE_URL dan SUPABASE_ANON_KEY
├── js/visitor.js     # logika form pengunjung
├── js/admin.js       # logika login + dashboard admin
├── spec.md
└── design.md
```

Jangan membuat file/folder lain tanpa persetujuan.

## 4. Fitur

### 4.1 Halaman Pengunjung (`index.html`)

Form dengan 2 field, semua wajib:

| Field | Aturan |
|---|---|
| Nama | 2 sampai 100 karakter, trim spasi |
| NIM / NIP | Hanya angka, 5 sampai 25 digit. Karakter selain angka dihapus sebelum dikirim. |

Perilaku:
1. Validasi di sisi client sebelum kirim (pesan error muncul di bawah field terkait, bahasa Indonesia).
2. Saat submit: tombol disabled + teks "Mengirim...", mencegah klik ganda.
3. Insert ke tabel `visitors`.
4. **Deteksi duplikat**: pengunjung anonim TIDAK punya izin membaca tabel, jadi jangan melakukan select untuk mengecek. Cukup insert, lalu tangkap error Postgres kode `23505` (unique violation). Jika menyebut `visitors_nim_nip_key`, tampilkan "NIM / NIP ini sudah terdaftar."
5. Sukses: sembunyikan form, tampilkan layar sukses ("Terima kasih! Kunjunganmu sudah tercatat.").
6. Error jaringan/lainnya: pesan umum "Gagal mengirim, coba lagi." dan form tetap terisi.
7. Jangan menambahkan `.select()` setelah `.insert()` di sisi pengunjung (akan gagal karena tidak ada izin SELECT untuk anon).

### 4.2 Halaman Admin (`admin.html`)

1. **Login** dengan Supabase Auth (email + password). Tidak ada fitur daftar/registrasi di UI.
2. Setelah login, tampilkan **dashboard**:
   - Kartu ringkasan: total pengunjung, pengunjung hari ini.
   - Tabel pengunjung (nomor urut, nama, NIM / NIP, waktu daftar), urut terbaru di atas.
   - Kolom pencarian (filter client-side berdasarkan nama dan NIM / NIP).
   - Tombol **Export CSV** (dibuat di client, nama file `pengunjung-YYYY-MM-DD.csv`, pakai BOM UTF-8 agar terbaca di Excel).
   - Tombol **Hapus** per baris dengan konfirmasi (untuk membuang data uji/spam).
   - Tombol **Refresh** dan **Keluar**.
3. Jika belum login, halaman hanya menampilkan form login. Jika sesi habis, kembali ke login.
4. Tabel harus nyaman di HP (scroll horizontal di dalam container, bukan seluruh halaman).

### 4.3 Realtime di Panel Admin

Pengunjung baru harus muncul di panel admin otomatis tanpa refresh halaman.

1. Gunakan **Supabase Realtime (Postgres Changes)** lewat `supabase-js` yang sudah ada. Tidak boleh menambah library lain.
2. Subscribe hanya setelah admin login, dan berhenti subscribe (`removeChannel`) saat Keluar atau sesi habis.
3. Event `INSERT`: tambahkan baris baru di posisi paling atas tabel tanpa memuat ulang seluruh data, lalu perbarui kartu Total dan Hari ini. Baris baru diberi highlight latar `--blue-50` selama sekitar 4 detik lalu kembali normal (tanpa animasi berat).
4. Event `DELETE`: hapus baris berdasarkan `id` dari data lokal, lalu perbarui kartu ringkasan.
5. Filter pencarian yang sedang aktif tetap berlaku untuk baris yang masuk lewat realtime.
6. Tampilkan indikator status koneksi kecil di toolbar: titik hijau + "Live" saat tersambung, titik abu-abu + "Menyambung ulang..." saat terputus.
7. **Pengaman**: saat koneksi realtime kembali tersambung (status `SUBSCRIBED` setelah sempat terputus), muat ulang seluruh data satu kali agar tidak ada pengunjung yang terlewat. Selain itu, jalankan pemuatan ulang otomatis setiap 60 detik sebagai cadangan jika realtime gagal.
8. Hindari baris ganda: sebelum menambah baris dari event `INSERT`, pastikan `id` tersebut belum ada di data lokal.
9. Tombol Refresh tetap ada sebagai cadangan manual.
10. Data dari event realtime tetap ditampilkan dengan `textContent`, dan jangan `console.log` isi event.

## 5. Database (Supabase)

Jalankan di SQL Editor Supabase:

```sql
create table public.visitors (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 100),
  nim_nip text not null check (nim_nip ~ '^[0-9]{5,25}$'),
  created_at timestamptz not null default now(),
  constraint visitors_nim_nip_key unique (nim_nip)
);

alter table public.visitors enable row level security;

-- Pengunjung (anon) hanya boleh MENAMBAH data
create policy "anon can insert"
  on public.visitors for insert
  to anon
  with check (true);

-- Hanya admin (authenticated) yang boleh MEMBACA
create policy "admin can read"
  on public.visitors for select
  to authenticated
  using (true);

-- Hanya admin yang boleh MENGHAPUS
create policy "admin can delete"
  on public.visitors for delete
  to authenticated
  using (true);
```

Catatan duplikat: NIM / NIP unik. Jika sudah terdaftar, pendaftaran ditolak.

Jika tabel lama sudah berisi kolom `phone` dan `email`, jalankan migrasi berikut setelah membuat backup. Data pengunjung lama dipertahankan dengan NIM / NIP kosong; informasi telepon dan email lama dihapus. Data lama tanpa NIM / NIP tidak dapat digunakan untuk pendaftaran baru.

```sql
alter table public.visitors add column nim_nip text;
alter table public.visitors drop constraint if exists visitors_phone_key;
alter table public.visitors drop constraint if exists visitors_email_key;
alter table public.visitors drop column if exists phone;
alter table public.visitors drop column if exists email;
create unique index visitors_nim_nip_key
  on public.visitors (nim_nip)
  where nim_nip is not null;

drop policy if exists "anon can insert" on public.visitors;
create policy "anon can insert"
  on public.visitors for insert
  to anon
  with check (nim_nip ~ '^[0-9]{5,25}$');
```

Untuk fitur realtime (bagian 4.3), jalankan juga SQL ini sekali di SQL Editor:

```sql
alter publication supabase_realtime add table public.visitors;
```

Realtime tetap mengikuti RLS: hanya user yang login (`authenticated`) yang menerima event, pengunjung anonim tidak menerima data apa pun.

## 6. Keamanan (WAJIB)

- `SUPABASE_ANON_KEY` boleh ada di kode frontend (memang dirancang publik), karena perlindungan data ada di RLS.
- **DILARANG KERAS** memakai atau menulis `service_role` key di kode mana pun.
- Di Supabase Dashboard: **Authentication, Providers/Sign In, matikan "Allow new users to sign up"**. Kalau tidak, siapa pun bisa mendaftar akun lalu dianggap `authenticated` dan bisa membaca semua data.
- Akun admin dibuat manual lewat Dashboard (Authentication, Users, Add user), dengan password kuat.
- Semua teks dari database ditampilkan memakai `textContent`, BUKAN `innerHTML` (cegah XSS).
- Jangan `console.log` data pengunjung atau token.

## 7. Di Luar Cakupan (JANGAN dikerjakan)

Verifikasi OTP/email, kirim email/WhatsApp otomatis, multi-admin dengan role, grafik/analitik, dark mode, PWA/offline mode, upload gambar, framework apa pun.

## 8. Kriteria Selesai

- [ ] Scan QR membuka form dan form berfungsi di HP (Android dan iPhone).
- [ ] Data masuk ke Supabase; NIM / NIP duplikat ditolak dengan pesan yang benar.
- [ ] Tanpa login, data tidak bisa dibaca lewat API (diuji: request SELECT dengan anon key mengembalikan kosong/ditolak).
- [ ] Admin bisa login, melihat rekap, mencari, menghapus, dan export CSV yang terbuka rapi di Excel.
- [ ] Pengunjung baru yang mendaftar muncul di panel admin dalam beberapa detik tanpa refresh, dan penghapusan ikut terlihat langsung.
- [ ] Indikator "Live" tampil saat tersambung, dan data tetap lengkap setelah koneksi sempat terputus.
- [ ] Halaman pengunjung ringan (tanpa gambar besar) dan terbuka cepat di jaringan lambat.
- [ ] Sudah dideploy dan QR code sudah diuji scan.