# DESIGN: Web Registrasi Pengunjung Stand

> AI assistant WAJIB mengikuti panduan ini untuk semua tampilan. Jangan menambah warna, font, animasi, atau komponen di luar yang tertulis di sini. Gaya mengikuti halaman web project yang dipamerkan di stand (bookingYukk): bersih, biru, ringan.

## 1. Prinsip

- **Simpel dan ringan**: tanpa gambar besar, tanpa animasi berat, tanpa library UI. Target bobot halaman pengunjung di bawah 100 KB (di luar font).
- **Mobile-first**: pengunjung memakai HP sambil berdiri. Desain untuk lebar 360px dulu, baru disesuaikan untuk layar lebih besar.
- **Satu tujuan per halaman**: halaman pengunjung hanya untuk mengisi form.

## 2. Warna (CSS variables di `:root`)

```css
:root {
  --navy-900: #1b2a80;   /* judul utama */
  --blue-600: #2f6bff;   /* aksen, tombol, link */
  --blue-700: #2557d6;   /* hover tombol */
  --blue-50:  #eef3ff;   /* latar kotak info, badge */
  --bg-from:  #e6eeff;   /* gradasi latar atas */
  --bg-to:    #f8faff;   /* gradasi latar bawah */
  --text:     #1f2937;   /* teks utama */
  --muted:    #5b6478;   /* teks sekunder */
  --border:   #e3e8f2;   /* garis tepi kartu/input */
  --white:    #ffffff;
  --danger:   #d92d20;   /* error */
  --success:  #12a150;   /* sukses */
}
```

Latar halaman: `linear-gradient(160deg, var(--bg-from), var(--bg-to))`, opsional pola titik halus (`radial-gradient` kecil, opacity rendah). Jangan memakai warna di luar palet ini.

## 3. Tipografi

- Font: **Inter** (400, 500, 600, 700) dari Google Fonts, fallback `system-ui, -apple-system, sans-serif`.
- Judul halaman: 28px (mobile) / 36px (desktop), bobot 700, warna `--navy-900`. Boleh satu kata/frasa penting diwarnai `--blue-600`.
- Label kecil di atas judul (eyebrow): 12px, huruf kapital, `letter-spacing: .08em`, bobot 600, warna `--blue-600`.
- Teks isi: 16px, warna `--muted`. Label field: 14px bobot 500, warna `--text`.
- Input memakai font 16px agar iOS tidak zoom otomatis saat fokus.

## 4. Komponen

**Kartu (card)**: latar putih, radius 16px, border 1px `--border`, shadow lembut `0 8px 24px rgba(47,107,255,.08)`, padding 24px (mobile) / 32px (desktop), lebar maksimum 440px, di tengah.

**Input**: tinggi minimal 48px, radius 10px, border 1px `--border`, padding 0 14px. Fokus: border `--blue-600` + ring `0 0 3px 4px rgba(47,107,255,.15)`. Error: border `--danger`, pesan error 13px warna `--danger` di bawah field.

**Tombol utama**: lebar penuh di mobile, tinggi 48px, radius 10px, teks putih bobot 600, latar `linear-gradient(180deg, #3b78ff, #2557d6)`. Hover: lebih gelap. Disabled: opacity .6 dan `cursor: not-allowed`.

**Tombol sekunder** (admin: Refresh, Keluar, Export): latar putih, border `--border`, teks `--text`, radius 10px.

**Tombol bahaya** (Hapus): teks `--danger`, border `--danger`, latar putih.

**Poin kepercayaan** di bawah form (opsional, teks kecil 13px `--muted`, diawali centang biru), contoh: "Hanya butuh 1 menit", "Data hanya untuk pendataan stand".

**Layar sukses**: ikon centang dalam lingkaran `--blue-50`, judul navy, teks muted. Tanpa animasi.

## 5. Layout per Halaman

**Halaman Pengunjung (`index.html`)**
1. Header sederhana: BookingYukk! - Kelompok 4.
2. Eyebrow + judul + satu kalimat penjelasan.
3. Kartu berisi form (Nama, Nomor telepon, Email, tombol "Kirim").
4. Footer kecil: nama kelompok/event.

**Halaman Admin (`admin.html`)**
1. Belum login: kartu login di tengah (Email, Password, tombol "Masuk").
2. Sudah login: header (judul + tombol Keluar), dua kartu ringkasan berdampingan (Total, Hari ini), toolbar (pencarian, Refresh, Export CSV), lalu tabel di dalam kartu putih.
3. Tabel: header latar `--blue-50`, baris dipisah garis tipis, teks 14px. Container tabel `overflow-x: auto`.

## 6. Responsif

- Breakpoint tunggal: `min-width: 768px`.
- Di bawah 768px: satu kolom, padding halaman 16px.
- Di atas 768px: konten di tengah, lebar maksimum 1100px (admin) / 440px (form pengunjung).

## 7. Aksesibilitas Dasar

- Setiap input punya `<label>` terhubung (`for`/`id`) dan `type` yang benar (`tel`, `email`, `text`) dengan `autocomplete` yang sesuai.
- Kontras teks memadai terhadap latar; fokus keyboard terlihat jelas.
- Pesan error dan sukses diumumkan dengan `aria-live="polite"`.

## 8. Dilarang

Dark mode, animasi/transisi berlebihan (maksimal transisi warna 150ms), ikon library eksternal (pakai karakter/SVG inline sederhana), gambar latar besar, warna selain palet, font selain Inter.