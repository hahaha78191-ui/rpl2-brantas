export interface ClassOfficer {
  role: string
  name: string
  initials: string
  quote?: string
}

export type MemberDecor = 'grid' | 'cosmic' | 'retro' | 'editorial' | 'terminal' | 'minimal' | 'neobrutal'
export type MemberLayout = 'split-left' | 'split-right' | 'center-stage' | 'editorial-bottom'

export interface MemberTheme {
  bg: string
  surface: string
  text: string
  muted: string
  accent: string
  accentText: string
  border: string
  ghost: string
  decor: MemberDecor
  tags: string[]
  signature?: string
  layout?: MemberLayout
}

export interface StudentProject {
  title: string
  image?: string
}

export interface Student {
  id: number
  absen: number
  displayAbsen: number
  name: string
  nickname: string
  role?: string
  portfolio?: string
  projects?: StudentProject[]
  theme?: MemberTheme
  photo: string
}

export interface GalleryItem {
  title: string
  src: string
}

export interface AnnouncementItem {
  title: string
  date: string
  category: string
  description: string
}

export interface HomeroomPeriod {
  grade: 'X' | 'XI' | 'XII'
  teacher: string | null
  isCurrent?: boolean
}

export interface MemoryItem {
  title: string
  date: string
  story: string
}

// Ambil otomatis semua foto siswa (.png transparan) dari src/assets/Siswa
const studentModules = import.meta.glob<string>('@/assets/Siswa/*.png', {
  eager: true,
  import: 'default',
})

function formatStudentName(raw: string): string {
  return raw
    .replace(/_/g, ' ')
    .trim()
    .toLowerCase()
    .replace(/\b\w/g, (char) => char.toUpperCase())
}

// Jabatan berdasarkan nomor absen file (selain ini otomatis 'Anggota XI RPL 2')
const studentRoles: Record<number, string> = {
  1: 'OSIS',
  14: 'Wakil Ketua',
  19: 'Bendahara',
  26: 'Ketua Kelas',
  34: 'Sekretaris',
  36: 'Sekretaris',
}

// Nama panggilan sesuai data kelas
const studentNicknames: Record<number, string> = {
  1: 'Afa',
  2: 'Zaki',
  3: 'Alina',
  4: 'Amel',
  5: 'Galuh',
  6: 'Zheva',
  7: 'Dewa',
  8: 'Arlan',
  9: 'Aura',
  10: 'Aziza',
  11: 'Huda',
  12: 'Desi',
  14: 'Fadhil',
  15: 'Nikko',
  16: 'Fhirly',
  17: 'Grendy',
  18: 'Habib',
  19: 'Hanna',
  20: 'Indi',
  21: 'Jenny',
  22: 'Kanzha',
  23: 'Keysa',
  24: 'Lukluul',
  25: 'Maura',
  26: 'Melda',
  27: 'Barok',
  28: 'Nazna',
  29: 'Nindi',
  30: 'Nur',
  31: 'Oliv',
  32: 'Raihaan',
  33: 'Rika',
  34: 'Shindy',
  35: 'Talitha',
  36: 'Wibian',
  37: 'Yunita',
}

// Link portofolio siswa (berdasarkan nomor absen file)
const studentPortfolios: Record<number, string> = {
  1: 'https://portofolioafa.vercel.app',
  3: 'https://alina-portofolio.vercel.app/',
  5: 'https://anandita-galuh.my.id',
  8: 'https://arlan-nesh.vercel.app/',
  11: 'https://choerul-portofolio.vercel.app/',
  12: 'https://portofolio-desi.vercel.app/',
  14: 'https://fadhil-akbar-h-portofolio-web.vercel.app/',
  15: 'https://nikko-portofolio.vercel.app/',
  17: 'https://grendy-agusti.my.id',
  18: 'https://www.habib-alfino.my.id/',
  19: 'https://portofolio-hanna.vercel.app/',
  20: 'https://indi-agri-faresa.vercel.app/',
  22: 'https://kanzha-web-u35l.vercel.app/',
  23: 'https://kesya-dwi-oktaviola.vercel.app/',
  24: 'https://dini-portofolio-nine.vercel.app/',
  27: 'https://web-porto-mubarok.vercel.app',
  28: 'https://naznaputrixpplg2-ai.github.io/naznadeandra/',
  32: 'https://portofolio-raihaan.vercel.app/',
  33: 'https://rika-aulia-s-portofolio2-9bqzdlcb4.vercel.app/',
  34: 'https://portofolio-shindy.vercel.app/',
  35: 'https://portofolio-talitha-zaki-al.vercel.app?_vercel_share=C52U7LFOp3kBouEAGf4sKwlLQeCHMRV4',
  36: 'https://wibian-web.vercel.app/',
}

const makeDarkTheme = (
  bg: string,
  accent: string,
  surface = 'rgba(255,255,255,0.06)',
  decor: MemberDecor = 'grid',
  tags: string[] = ['Web Portfolio', 'XI RPL 2'],
  signature?: string,
): MemberTheme => ({
  bg,
  surface,
  text: '#ffffff',
  muted: '#cbd5e1',
  accent,
  accentText: '#ffffff',
  border: `${accent}66`,
  ghost: `${accent}30`,
  decor,
  tags,
  signature,
})

const makeLightTheme = (
  bg: string,
  text: string,
  accent: string,
  accentText = '#ffffff',
  surface = '#ffffff',
  decor: MemberDecor = 'editorial',
  tags: string[] = ['Web Portfolio', 'XI RPL 2'],
  signature?: string,
): MemberTheme => ({
  bg,
  surface,
  text,
  muted: '#475569',
  accent,
  accentText,
  border: `${accent}55`,
  ghost: `${accent}26`,
  decor,
  tags,
  signature,
})

// Tema khusus berdasarkan website portofolio masing-masing siswa
const studentThemes: Record<number, MemberTheme> = {
  1: makeLightTheme('#faf6ee', '#1e1b18', '#d14d3b', '#ffffff', '#f3ece0', 'editorial', ['Creative Room', 'Web Dev'], 'Room #01 • Terracotta'), // Afa
  2: makeDarkTheme('#0b0d12', '#e11d2e', '#141821', 'grid', ['Line Follower', 'Robotics'], 'zaki // V:138'), // Ahmad Subhan Zaki
  3: makeDarkTheme('#0a0a0f', '#14b8a6', '#13131f', 'grid', ['Web Dev', 'Teal Grid'], 'alina.dev // teal'), // Alina
  5: {
    bg: '#080b12',
    surface: '#111622',
    text: '#f8fafc',
    muted: '#cbd5e1',
    accent: '#cbd5e1',
    accentText: '#090d16',
    border: 'rgba(226, 232, 240, 0.42)',
    ghost: 'rgba(203, 213, 225, 0.16)',
    decor: 'cosmic',
    tags: ['Moonlight', 'Black Lotus'],
    signature: 'anandita-galuh.my.id',
  }, // Galuh
  8: makeDarkTheme('#0a0a0f', '#38bdf8', '#13131f', 'grid', ['Web Dev', 'Sky Grid'], 'arlan-nesh // 08'), // Arlan
  11: makeDarkTheme('#0a0a0f', '#3b82f6', '#13131f', 'grid', ['Web Dev', 'Desktop Mode'], 'choerul.dev // 11'), // Huda
  12: makeDarkTheme('#050b17', '#4f9dff', '#09111f', 'grid', ['Midnight UI', 'Web Dev'], 'desi.porto // 12'), // Desi
  14: makeDarkTheme('#0a0a0f', '#6366f1', '#13131f', 'grid', ['Web Dev', 'Indigo Grid'], 'fadhil.dev // 14'), // Fadhil
  15: makeLightTheme('#F6F8F3', '#223F2D', '#2D6A4F', '#ffffff', '#EBF4E8', 'editorial', ['Botanical Paper', 'Web Dev'], 'nikko • moss & paper'), // Nikko
  17: makeLightTheme('#ded6c5', '#1a1815', '#000080', '#ffffff', '#ece6da', 'retro', ['Windows 3.1', 'CRT VGA'], 'PORTRAIT.TXT · 640x480'), // Grendy
  18: makeDarkTheme('#000000', '#8b5cf6', '#0e0e16', 'cosmic', ['Full-Stack Web', 'UI/UX Design', '3D Modeling'], 'habib#0001'), // Habib
  19: makeDarkTheme('#0f080d', '#ff2d8d', '#1d1019', 'grid', ['Plum Neon', 'Web Dev'], 'hanna.neon // 19'), // Hanna
  20: makeDarkTheme('#0a0a0f', '#0ea5e9', '#13131f', 'grid', ['Web Dev', 'Cyan Grid'], 'indi.dev // 20'), // Indi
  22: makeDarkTheme('#090d16', '#2563eb', '#13131f', 'grid', ['Deep Navy', 'Web Dev'], 'kanzha.web // 22'), // Kanzha
  23: makeDarkTheme('#0a0a0f', '#ff5c8a', '#13131f', 'grid', ['Rose Dark', 'Web Dev'], 'keysa.rose // 23'), // Keysa
  24: makeLightTheme('#FFF8EE', '#1e1b18', '#F56C9A', '#ffffff', '#FDF1F6', 'editorial', ['Pastel Cream', 'Web Dev'], 'dini • pastel cream'), // Lukluul
  26: makeDarkTheme('#1d0c1b', '#ff4d8d', '#2e1329', 'cosmic', ['Rose Ridge', '3,142m Ascent'], 'melda // rose ridge'), // Melda
  27: makeDarkTheme('#020617', '#22c55e', '#1e293b', 'terminal', ['Emerald Dev', 'Terminal'], '$ whoami > barok'), // Barok
  28: makeLightTheme('#FFFCF2', '#3d2f14', '#E3B04B', '#1e1b18', '#FFF8E7', 'editorial', ['Golden Ivory', 'Web Dev'], 'nazna • ivory gold'), // Nazna
  32: makeLightTheme('#F3EEE3', '#1C1A16', '#E1573E', '#ffffff', '#EAE3D3', 'editorial', ['Coral Cream', 'Web Dev'], 'raihaan • coral ink'), // Raihaan
  33: makeLightTheme('#FAFAFA', '#000000', '#111111', '#ffffff', '#ffffff', 'minimal', ['Minimal Mono', 'Web Dev'], 'rika // mono'), // Rika
  34: makeDarkTheme('#0a0a0f', '#60a5fa', '#13131f', 'grid', ['Web Dev', 'Cobalt Grid'], 'shindy.dev // 34'), // Shindy
  35: makeDarkTheme('#0a0a0f', '#818cf8', '#13131f', 'grid', ['Web Dev', 'Violet Grid'], 'talitha.dev // 35'), // Talitha
  36: {
    bg: '#0a0d13',
    surface: '#12161e',
    text: '#ece9e1',
    muted: '#cbd5e1',
    accent: '#6ee7de',
    accentText: '#0a0d13',
    border: 'rgba(110, 231, 222, 0.45)',
    ghost: 'rgba(110, 231, 222, 0.2)',
    decor: 'terminal',
    tags: ['Cyan Slate', 'Creative Dev'],
    signature: 'wibian // #6ee7de',
  }, // Wibian
}

// Daftar project nyata + gambar dari website portofolio siswa
const studentProjects: Record<number, StudentProject[]> = {
  1: [
    { title: 'Web Pengecekan Suhu', image: 'https://portofolioafa.vercel.app/assets/images/web_suhu.png' },
    { title: 'Website Kelas XI RPL 2', image: 'https://portofolioafa.vercel.app/assets/images/PROJECT_1.png' },
    { title: 'AI UI Concept', image: 'https://portofolioafa.vercel.app/assets/images/AI_UI.png' },
    { title: 'Figma Design Project', image: 'https://portofolioafa.vercel.app/assets/images/PROJECT_FIGMA.png' },
  ],
  3: [{ title: 'Website Informasi Universitas', image: 'https://alina-portofolio.vercel.app/img/ALINA%20DANASTRI%20ANINDYA.jpg' }],
  5: [
    { title: 'Sistem Informasi Universitas', image: 'https://www.anandita-galuh.my.id/img/qinanthi.png' },
    { title: 'Website E-Commerce JCO Donuts', image: 'https://www.anandita-galuh.my.id/img/anandita-cutout.png' },
    { title: 'Game & Software Python' },
  ],
  8: [{ title: 'Web Kelas XI RPL 2', image: 'https://arlan-nesh.vercel.app/img/8.%20ARLAN%20GIRINDRAWARDANA%20PUTRA.jpg' }],
  12: [{ title: 'Landing Page Sederhana', image: 'https://portofolio-desi.vercel.app/img/foto_desi.jpeg' }],
  14: [{ title: 'Sistem Penjualan Buku', image: 'https://fadhil-akbar-h-portofolio-web.vercel.app/img/pensilmousenobg.png' }],
  17: [
    { title: 'RPL 2 Class Website (2026)', image: 'https://grendy-agusti.my.id/img/rupas.png' },
    { title: 'Media Rack', image: 'https://grendy-agusti.my.id/img/rupa.png' },
  ],
  18: [
    { title: '3D Blockbench Models', image: 'https://www.habib-alfino.my.id/assets/18.%20HABIB%20ALFINO%20FEBRIANTO.jpg' },
    { title: 'Class XI RPL 2 Web Portal' },
  ],
  19: [{ title: 'Sistem Informasi Sekolah', image: 'https://portofolio-hanna.vercel.app/img/19.%20HANNA%20BELINDA%20(1).jpg' }],
  20: [{ title: 'Project Python', image: 'https://indi-agri-faresa.vercel.app/img/20.%20INDI%20AGRI%20FARESA.png' }],
  22: [{ title: 'Website Universitas Sebelas Maret', image: 'https://kanzha-web-u35l.vercel.app/img/fotosaya.jpg' }],
  23: [{ title: 'Landing Page Produk Hanasui', image: 'https://kesya-dwi-oktaviola.vercel.app/img/fotokesya1.JPG' }],
  32: [{ title: 'Brand Minuman Pocari' }, { title: 'Marketplace Buku' }],
  34: [{ title: 'Landing Page Amaterrasun', image: 'https://portofolio-shindy.vercel.app/img/34.%20SHINDY%20AURA%20CANTIKA%20(1).jpg' }],
}

export const students: Student[] = Object.entries(studentModules)
  .map(([path, photo]) => {
    const filename = path.split('/').pop()?.replace(/\.png$/i, '') ?? ''
    const match = filename.match(/^(\d+)\.\s*(.+)$/)
    const absen = match ? Number(match[1]) : 999
    const name = formatStudentName(match?.[2] ?? filename)
    const nickname = studentNicknames[absen] ?? name.split(/\s+/)[0] ?? name
    return {
      id: absen,
      absen,
      displayAbsen: absen,
      name,
      nickname,
      role: studentRoles[absen] ?? 'Anggota XI RPL 2',
      portfolio: studentPortfolios[absen],
      projects: studentProjects[absen],
      theme: studentThemes[absen],
      photo,
    }
  })
  .sort((a, b) => a.absen - b.absen)
  .map((student, index) => ({
    ...student,
    displayAbsen: index + 1,
  }))

// Ambil foto galeri dari src/assets/Gallery
const galleryModules = import.meta.glob<string>('@/assets/Gallery/*.{jpg,jpeg,png}', {
  eager: true,
  import: 'default',
})

const galleryTitleMap: Record<string, string> = {
  'Bola.jpg': 'Tim Futsal & Bola Kelas',
  'cewe.jpg': 'Kebersamaan Siswi XI RPL 2',
  'cowo.jpg': 'Kebersamaan Siswa XI RPL 2',
  'cowo1.jpg': 'Momen Kompak Putra Kelas',
  'formal.jpg': 'Foto Formal Kelas',
  'formal1.jpg': 'Potret Resmi XI RPL 2',
  'image.png': 'Dokumentasi Kegiatan Kelas',
  'IMG-20251025-WA0063.jpg': 'Kegiatan Oktober 2025',
  'IMG-20251028-WA0039.jpg': 'Peringatan Sumpah Pemuda #1',
  'IMG-20251028-WA0069.jpg': 'Peringatan Sumpah Pemuda #2',
  'IMG-20251028-WA0078.jpg': 'Peringatan Sumpah Pemuda #3',
  'IMG-20251028-WA0140.jpg': 'Peringatan Sumpah Pemuda #4',
  'IMG-20251218-WA0010.jpg': 'Momen Akhir Semester',
  'minimap.jpg': 'Momen Santai Bersama',
  'motion_photo_6586712432520767369.jpg': 'Potret Spontan Kelas',
  'Mukbang.jpg': 'Mukbang Bareng XI RPL 2',
}

export const galleryItems: GalleryItem[] = Object.entries(galleryModules)
  .filter(([path]) => !/bukber/i.test(path))
  .map(([path, src]) => {
    const rawFilename = path.split('/').pop() ?? 'Foto Kelas'
    const fallbackTitle = rawFilename.replace(/\.(jpg|jpeg|png)$/i, '').replace(/[-_]/g, ' ')
    return {
      title: galleryTitleMap[rawFilename] ?? fallbackTitle,
      src,
    }
  })

export const classInfo = {
  name: 'XI RPL 2',
  fullName: 'XI Rekayasa Perangkat Lunak 2',
  school: 'SMK Brantas Karangkates',
  academicYear: '2026 / 2027',
  tagline: 'Code. Collaborate. Create.',
  description:
    'Kami merupakan siswa dari SMK Brantas Karangkates yang sedang menempuh pendidikan di bidang keahlian Rekayasa Perangkat Lunak (RPL). Dalam proses pembelajaran, kami tidak hanya berfokus pada pemahaman teori dan penguasaan materi pemrograman, tetapi juga berupaya mengimplementasikan ilmu yang telah kami pelajari melalui berbagai kegiatan pengembangan proyek berbasis teknologi. Sebagai bentuk penerapan keterampilan dan kreativitas, kami secara aktif merancang, membangun, serta mengembangkan berbagai proyek digital yang bertujuan untuk meningkatkan kemampuan dalam bidang pemrograman, desain antarmuka, pengelolaan sistem, hingga pengembangan aplikasi berbasis web. Salah satu hasil pengembangan kami adalah website kelas, sebuah proyek yang dirancang sebagai media informasi dan representasi digital kelas, sekaligus menjadi wadah bagi kami untuk mengeksplorasi ide, mengasah kemampuan teknis, serta menerapkan konsep pengembangan perangkat lunak secara nyata. Melalui proyek ini, kami berharap dapat terus mengembangkan potensi, meningkatkan kompetensi, dan menghasilkan karya digital yang inovatif, fungsional, serta mampu memberikan manfaat bagi lingkungan sekitar.',
  homeroomTeacher: 'Ibu Lolita Bestari Dyahayu Oktaviana, S.Kom.',
  totalStudents: students.length || 36,
}

export const homeroomHistory: [HomeroomPeriod, HomeroomPeriod, HomeroomPeriod] = [
  { grade: 'X', teacher: 'Eritzah Wahyu Sinthawati, S.Pd., Gr.' },
  { grade: 'XI', teacher: classInfo.homeroomTeacher, isCurrent: true },
  { grade: 'XII', teacher: null },
]

export const classOfficers: ClassOfficer[] = [
  { role: 'Wali Kelas', name: classInfo.homeroomTeacher, initials: 'WK' },
  { role: 'Ketua Kelas', name: 'Melda Okta Maulana', initials: 'KK' },
  { role: 'Wakil Ketua', name: 'Fadhil Akbar Hermansyah', initials: 'WK' },
  { role: 'Sekretaris', name: 'Wibian Junanta & Shindy Aura Cantika', initials: 'SK' },
  { role: 'Bendahara', name: 'Hanna Belinda', initials: 'BD' },
]

export const announcements: AnnouncementItem[] = [
  {
    title: 'Pengumpulan Project Web Kelas',
    date: 'Minggu Ini',
    category: 'Akademik',
    description: 'Pastikan seluruh kelompok menyelesaikan repository GitHub dan demo sebelum hari Jumat.',
  },
  {
    title: 'Pembayaran Uang Kas Mingguan',
    date: 'Setiap Senin',
    category: 'Kas Kelas',
    description: 'Iuran kas kelas dikumpulkan melalui bendahara setiap hari Senin setelah jam istirahat pertama.',
  },
  {
    title: 'Persiapan Classmeeting Semester',
    date: 'Desember 2026',
    category: 'Event',
    description: 'Pendaftaran perwakilan lomba futsal, e-sport, dan desain poster dibuka untuk seluruh siswa XI RPL 2.',
  },
]

export const memories: MemoryItem[] = [
  {
    title: 'Foto Bersama di Lapangan Sekolah',
    date: 'Awal Semester',
    story: 'Momen foto satu kelas lengkap di halaman sekolah dengan seragam dan senyum terbaik.',
  },
  {
    title: 'Bukber & Mukbang Bareng Kelas',
    date: 'Ramadan',
    story: 'Kumpul santai di luar jam sekolah sambil makan bareng dan berbagi cerita seru.',
  },
  {
    title: 'Lembur Tugas di Lab RPL',
    date: 'Ujian Praktik',
    story: 'Saling bantu debugging kode sampai proyek kelompok berhasil jalan sebelum deadline.',
  },
]

// Nomor absen siswa yang punya animasi khusus (dipakai gacha & Special Card di Members)
export const specialIntroAbsens = new Set([1, 2, 5, 7, 8, 11, 12, 14, 15, 16, 17, 18, 19, 20, 21, 24, 26, 27, 28, 32, 36])
