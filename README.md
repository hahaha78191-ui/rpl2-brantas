# XI RPL 2 - Website Kelas

<div align="center">

![Vue.js](https://img.shields.io/badge/Vue.js-3.x-42b883?logo=vuedotjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8.x-646CFF?logo=vite&logoColor=white)
![Three.js](https://img.shields.io/badge/Three.js-3D-black?logo=threedotjs&logoColor=white)
![GSAP](https://img.shields.io/badge/GSAP-Animation-88CE02)

**Portal digital kelas XI Rekayasa Perangkat Lunak 2**  
SMK Brantas Karangkates

`Code. Collaborate. Create.`

</div>

---

## Tentang Website

Website kelas ini menjadi pusat informasi, dokumentasi, dan portofolio siswa **XI RPL 2**. Dibangun sebagai proyek pembelajaran, website ini menggabungkan identitas kelas dengan pengalaman web modern seperti animasi interaktif, visual 3D, navigasi dinamis, dan representasi unik untuk setiap siswa.

> Website ini menampilkan perjalanan, memori, struktur kelas, galeri, portofolio, serta alat acak siswa dan pembagian kelompok.

---

## Fitur Unggulan

- **Halaman Wali Kelas** — riwayat wali kelas dari kelas X sampai XII.
- **Profil Anggota** — data siswa, jabatan, nama panggilan, tema, proyek, dan tautan portofolio.
- **Huda Squad** — halaman khusus untuk highlight kelompok Huda.
- **Galeri Kelas** — dokumentasi kegiatan dan momen bersama.
- **Acak Siswa & Kelompok** — randomizer untuk memilih siswa atau membentuk kelompok.
- **3D School Showcase** — visual sekolah menggunakan Three.js.
- **Animasi GSAP** — transisi, scroll animation, dan efek interaktif.
- **Responsif** — layout dapat digunakan di desktop maupun perangkat mobile.
- **Pengalaman Ringan** — intro 3D otomatis dilewati pada perangkat mobile atau perangkat berdaya rendah.
- **Navigasi Berdasarkan Hash** — halaman dapat dibagikan melalui URL seperti `#members`.

---

## Teknologi

| Teknologi | Peran |
|---|---|
| [Vue 3](https://vuejs.org/) | Framework UI dengan Composition API |
| [TypeScript](https://www.typescriptlang.org/) | Penulisan tipe data dan logika aplikasi |
| [Vite](https://vite.dev/) | Development server dan bundler |
| [Three.js](https://threejs.org/) | Visual dan animasi 3D |
| [GSAP](https://gsap.com/) | Animasi UI dan ScrollTrigger |
| [Vue TSC](https://github.com/vuejs/language-tools) | Pemeriksaan tipe untuk file `.vue` |
| CSS / SVG | Tema, dekorasi, latar, dan responsivitas |

---

## Tampilan Halaman

| Halaman | Route |
|---|---|
| Beranda | `#hero` |
| Tentang Kelas | `#about` |
| Galeri | `#gallery` |
| Randomizer | `#randomizer` |
| Wali Kelas | `#wali-kelas` |
| Anggota | `#members` |
| Huda Squad | `#huda-squad` |

---

## Menjalankan di Lokal

### Prasyarat

- Node.js `22.18.0` atau `24.12.0` ke atas
- npm

### Instalasi

```bash
cd vue-project
npm install
```

### Development Server

```bash
npm run dev
```

Buka URL yang ditampilkan Vite, biasanya:

```text
http://localhost:5173
```

### Build Production

```bash
npm run build
```

Hasil build akan tersedia pada folder `dist/`.

### Preview Build

```bash
npm run preview
```

---

## Script yang Tersedia

| Perintah | Fungsi |
|---|---|
| `npm run dev` | Menjalankan server pengembangan |
| `npm run build` | Melakukan type-check dan build production |
| `npm run build-only` | Build production tanpa type-check |
| `npm run type-check` | Memeriksa tipe TypeScript dan Vue |
| `npm run preview` | Menjalankan hasil build secara lokal |
| `npm run format` | Memformat file source menggunakan oxfmt |

---

## Struktur Proyek

```text
vue-project/
├─ public/
│  └─ favicon.ico
├─ src/
│  ├─ assets/
│  │  ├─ Gallery/          # Foto galeri kelas
│  │  ├─ Siswa/            # Foto dan ilustrasi siswa
│  │  ├─ background/
│  │  ├─ spesialCard/
│  │  └─ walikelas/
│  ├─ components/          # Section dan komponen halaman
│  │  └─ intros/          # Folder intro per siswa (komponen .vue + assets/)
│  ├─ composables/         # Logic reusable berbasis Composition API
│  ├─ data/
│  │  ├─ classData.ts      # Data kelas, siswa, galeri, dan pengurus
│  │  └─ schoolLayout.json
│  ├─ utils/               # Helper dan audio utilitas
│  ├─ views/
│  ├─ App.vue
│  └─ main.ts
├─ index.html
├─ package.json
└─ vite.config.ts
```

---

## Mengelola Data Kelas

Mayoritas data utama dikelola melalui [src/data/classData.ts](src/data/classData.ts), termasuk:

- Nama dan profil kelas
- Nama panggilan siswa
- Jabatan siswa
- Tautan portofolio
- Tema kartu siswa
- Daftar proyek siswa
- Galeri kelas
- Pengumuman dan memori
- Riwayat wali kelas

Foto siswa transparan cukup disimpan pada folder `src/assets/Siswa/` dengan format nama:

```text
NOMOR. NAMA SISWA.png
```

Contoh:

```text
11. CHOERUL NURIL HUDA.png
```

Sistem akan mengambil foto secara otomatis, membaca nomor absensi dan nama dari nama file, kemudian mengurutkannya berdasarkan nomor.

---

## Kontributor

Website ini merupakan hasil karya bersama siswa **XI Rekayasa Perangkat Lunak 2 — SMK Brantas Karangkates**.

Setiap siswa dapat berkontribusi melalui penambahan konten, pengembangan komponen, peningkatan desain, dokumentasi, atau optimasi performa.

### Aturan Penambahan Intro Siswa

Setiap kali menambahkan atau memperbarui intro animasi siswa, file wajib ditempatkan di dalam folder masing-masing siswa pada `src/components/intros/<nama-siswa>/`:

- Simpan komponen intro di `src/components/intros/<nama-siswa>/<NamaIntro>.vue` (contoh: `src/components/intros/habib/HabibBlackholeIntro.vue`).
- Simpan seluruh asset khusus intro tersebut (gambar, audio, dll.) di `src/components/intros/<nama-siswa>/assets/` dan import menggunakan path relatif (`./assets/...`).
- Daftarkan komponennya di `src/components/sections/RandomizerSection.vue` dan pastikan nomor absennya masuk ke `specialIntroAbsens` di `src/data/classData.ts`.

### Alur Kontribusi

```bash
# 1. Buat branch baru
git switch -c feature/nama-fitur

# 2. Jalankan dan lakukan pengujian
npm run dev
npm run type-check
npm run build

# 3. Commit perubahan
git add .
git commit -m "feat: menambahkan nama-fitur"

# 4. Push branch
git push origin feature/nama-fitur
```

---

## Lisensi

Konten dan identitas yang ditampilkan pada website ini bersifat **khusus untuk keperluan kelas dan edukasi**. Foto, logo, nama, dan aset pribadi tidak boleh digunakan ulang di luar proyek tanpa izin pihak terkait.
