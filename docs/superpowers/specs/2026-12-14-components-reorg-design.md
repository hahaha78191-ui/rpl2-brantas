# Reorganisasi Folder `src/components/`

## Tujuan
Merapikan `src/components/` agar daftar file tidak terlalu panjang dan setiap komponen mudah ditemukan tanpa mengubah perilaku atau tampilan aplikasi.

## Non-Goals
- Tidak mengubah logika, styling, atau isi komponen (selain path import).
- Tidak memindahkan `src/assets/`, `src/composables/`, `src/data/`, atau `src/utils/`.

## Pendekatan yang Dipilih
**Opsi A — Pengelompokan berdasarkan peran komponen** (dipilih daripada Opsi B per fitur karena strukturnya dangkal, langsung memotong panjang daftar `src/components/`, dan minim perubahan path import).

## Struktur Baru `src/components/`
- `sections/` (10 file): `AboutSection.vue`, `FooterSection.vue`, `GallerySection.vue`, `GroupRandomizerSection.vue`, `HeroSection.vue`, `HomeroomTimelineSection.vue`, `HudaSquadSection.vue`, `MembersSection.vue`, `NavbarSection.vue`, `RandomizerSection.vue`
- `intros/` (19 file): seluruh komponen `*Intro.vue` (`AfaMailboxIntro.vue`, `AhmadLineFollowerIntro.vue`, `AnanditaMathIntro.vue`, `ArkanaBinocularIntro.vue`, `ArlanNavalIntro.vue`, `ChoerulNukeIntro.vue`, `DesiEclipseIntro.vue`, `FadhilSpiderverseIntro.vue`, `FhirlySkincareIntro.vue`, `HabibBlackholeIntro.vue`, `HannaMoneyIntro.vue`, `IndiShutdownIntro.vue`, `JennyBotanicalIntro.vue`, `LukluulRoseIntro.vue`, `MubarokMasterballIntro.vue`, `NaznaSunflowerIntro.vue`, `NikkoNahidaIntro.vue`, `RaihaanIsekaiIntro.vue`, `WibianLightningIntro.vue`)
- `ui/` (2 file): `MemberThumbStrip.vue`, `MusicBeatBars.vue`
- `3d/` (2 file): `SchoolIntro3D.vue`, `NrgModel.vue` (komponen 3D yang belum terpakai, tetap disimpan di sini)

## Pembersihan & Pembaruan Import
- Hapus file template bawaan Vue yang tidak terpakai: `HelloWorld.vue`, `TheWelcome.vue`, `WelcomeItem.vue`, dan folder `icons/`.
- Perbarui path import di `src/App.vue`, `src/components/sections/MembersSection.vue`, dan `src/components/sections/RandomizerSection.vue`.
- Verifikasi akhir dengan `npm run build` (termasuk `vue-tsc --build` dan `vite build`).
