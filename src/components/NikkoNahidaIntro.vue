<script setup lang="ts">
import { onMounted, onUnmounted, useTemplateRef } from 'vue'
import { gsap } from 'gsap'
import { keepCardMusic, stopSpecialBacksound } from '@/utils/specialAudio'
import introSong from '@/assets/spesialCard/nikko/intro_nahida.mp3'
import nahidaSplash from '@/assets/spesialCard/nikko/nahida_splash.png'
import aranaraBlue from '@/assets/spesialCard/nikko/aranara_blue.png'
import aranaraGreen from '@/assets/spesialCard/nikko/aranara_green.png'
import aranaraMusic from '@/assets/spesialCard/nikko/aranara_music.png'
import fgCenter from '@/assets/spesialCard/nikko/splash_fg_center.png'
import fgLeft from '@/assets/spesialCard/nikko/splash_fg_left.png'
import fgRight from '@/assets/spesialCard/nikko/splash_fg_right.png'
import particlesAtlas from '@/assets/spesialCard/nikko/splash_particles_atlas.png'

type ParticleRow = [number, number, number, number, number, number, number]

const emit = defineEmits<{
  complete: []
}>()

const root = useTemplateRef<HTMLDivElement>('root')
let dispose = () => {}

// Timeline dipetakan ke beat lagu; semua angka waktu adalah detik pada jam lagu.
function startIntro(rootEl: HTMLDivElement) {
  const $ = <E extends Element = HTMLElement>(id: string) => rootEl.querySelector<E>('#' + id);
  const wrap = rootEl;
  const stage = $('nikkoWorldStage');
  const hands = $('handsViewfinder');
  const target = $('nahidaTargetWrap');
  const box = $('viewfinderBox');
  const hud = $('nikkoHudTag');
  const skipBtn = $('nikkoIntroSkip');

  const splashStage = $('nahidaSplashStage');
  const splashFlash = $('splashFlash');
  const splashChar = $('splashCharWrap');
  const splashCharImg = $('splashCharImg');
  const splashText = $('splashTextWrap');
  const splashTitle = $('splashTitle');
  const splashPill = $('splashPill');
  const splashQuote = $('splashQuote');
  const splashSwoosh = $<SVGPathElement>('splashSwoosh');
  const splashElements = $('splashElements');
  const splashParticles = $('splashParticles');

  if (!wrap || !stage || !hands || !target || !box || !hud) return;

  // ---------- Konfigurasi ----------
  const CFG = {
    audioSrc: introSong,
    volume: 0.85,
    fadeMusicOnSkip: true,     // klik Lewati / ESC -> lagu fade out
    particleScale: 0.85,       // ukuran semanggi & gelembung (1 = ukuran asli)
  };

  // Titik waktu (detik). Hasil pengukuran video HD + onset lagu:
  //   3.67 beat "Aha!" | 9.73-9.76 DROP (flash putih puncak)
  //   10.48 judul mulai diketik | 12.43 / 12.60 semanggi muncul | 15.46 ketukan keras -> keluar
  const T = {
    found: 3.67,
    flashStart: 9.2,
    drop: 9.76,
    title: 10.38,
    pill: 10.72,
    quote: 11.02,
    clovers: 12.3,
    exit: 15.46,
  };

  // ---------- Data foliage & partikel (koordinat piksel sumber PNG) ----------
  // cuts = batas irisan vertikal (dipilih di lekukan siluet daun supaya tidak terlihat patah)
  const FG: Record<string, { W: number; H: number; cuts: number[] }> = {"left": {"W": 1600, "H": 486, "cuts": [0, 61, 156, 316, 411, 451, 535, 663]}, "center": {"W": 1600, "H": 486, "cuts": [473, 535, 689, 794, 886, 986, 1050]}, "right": {"W": 1600, "H": 725, "cuts": [690, 803, 888, 991, 1108, 1295, 1525, 1600]}};
  // sprite atlas partikel: [ax, ay, w, h, x, y, area] ; kanvas asli 1024x464, atlas 512x231
  const PARTICLES: { W: number; H: number; AW: number; AH: number; rows: ParticleRow[] } = { W: 1024, H: 464, AW: 512, AH: 231, rows: [[3, 3, 135, 130, 806, 251, 7328], [144, 3, 51, 93, 63, 187, 1085], [201, 3, 65, 86, 690, 297, 3052], [272, 3, 62, 68, 102, 332, 1579], [340, 3, 67, 65, 152, 224, 3724], [413, 3, 59, 58, 454, 11, 1321], [3, 139, 49, 50, 653, 203, 837], [58, 139, 27, 47, 285, 338, 410], [91, 139, 42, 46, 227, 287, 539], [139, 139, 46, 45, 758, 148, 625], [191, 139, 45, 44, 237, 386, 640], [242, 139, 28, 43, 928, 227, 532], [276, 139, 44, 42, 826, 77, 504], [326, 139, 38, 38, 610, 48, 374], [370, 139, 37, 37, 772, 379, 338], [413, 139, 38, 36, 536, 82, 303], [457, 139, 34, 34, 84, 293, 260], [3, 195, 31, 33, 203, 365, 156], [40, 195, 31, 31, 103, 156, 150], [77, 195, 45, 28, 792, 0, 640], [128, 195, 27, 27, 796, 259, 149], [161, 195, 26, 23, 122, 184, 46], [193, 195, 28, 19, 861, 187, 240], [227, 195, 41, 19, 617, 390, 386], [274, 195, 15, 12, 510, 59, 26]] };

  const finishImmediately = () => emit('complete');

  if (
    typeof gsap === 'undefined' ||
    (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  ) {
    const timer = window.setTimeout(finishImmediately, 0);
    dispose = () => window.clearTimeout(timer);
    return;
  }

  let finished = false;
  let tl: gsap.core.Timeline | null = null;
  let audioUnlocked = false;
  let syncHandler: (() => void) | null = null;
  const ambient: gsap.core.Tween[] = []; // tween loop yang baru dijalankan setelah splash tampil
  const isMobile = window.innerWidth < 640;
  const rand = gsap.utils.random;

  // ---------- Lagu full ----------
  const introAudio = new Audio(CFG.audioSrc);
  introAudio.preload = 'auto';
  introAudio.volume = CFG.volume;

  // ---------- Bangun elemen dinamis (sebelum animasi dibuat) ----------
  const cq = (px: number, W: number) => ((px * 100) / W).toFixed(4) + 'cqw';

  function buildFoliage() {
    const layers: Record<string, { el: HTMLElement; slices: HTMLDivElement[] }> = {};
    rootEl.querySelectorAll<HTMLElement>('.splash-fg-layer[data-fg]').forEach((layer) => {
      const name = layer.dataset.fg ?? '';
      const cfg = FG[name];
      if (!cfg) return;
      layer.style.aspectRatio = cfg.W + ' / ' + cfg.H;
      const slices: HTMLDivElement[] = [];
      for (let i = 0; i < cfg.cuts.length - 1; i++) {
        const x = cfg.cuts[i]!;
        const w = cfg.cuts[i + 1]! - x;
        const s = document.createElement('div');
        s.className = 'fg-slice';
        s.style.left = cq(x, cfg.W);
        s.style.width = 'calc(' + cq(w, cfg.W) + ' + 1.5px)'; // tumpang tindih 1.5px agar tanpa celah
        const img = new Image();
        img.className = 'fg-slice-img';
        img.alt = '';
        img.decoding = 'async';
        img.draggable = false;
        img.src = layer.dataset.src ?? '';
        img.style.left = cq(-x, cfg.W);
        img.style.width = '100cqw';
        s.appendChild(img);
        layer.appendChild(s);
        slices.push(s);
      }
      layers[name] = { el: layer, slices };
    });
    return layers;
  }

  function buildParticles() {
    if (!splashParticles) return [];
    const P = PARTICLES;
    splashParticles.style.aspectRatio = P.W + ' / ' + P.H;
    const src = splashParticles.dataset.src;
    const k = CFG.particleScale;
    return P.rows.map(([ax, ay, w, h, x, y, area]) => {
      const outer = document.createElement('div');
      outer.className = 'fp';
      outer.style.left = cq(x + (w * (1 - k)) / 2, P.W); // mengecil dari titik tengahnya
      outer.style.top = cq(y + (h * (1 - k)) / 2, P.W);
      outer.style.width = cq(w * k, P.W);
      outer.style.height = cq(h * k, P.W);
      const inner = document.createElement('div');
      inner.className = 'fp-i';
      inner.style.backgroundImage = 'url("' + src + '")';
      inner.style.backgroundSize = cq(P.AW * k, P.W) + ' ' + cq(P.AH * k, P.W);
      inner.style.backgroundPosition = cq(-ax * k, P.W) + ' ' + cq(-ay * k, P.W);
      outer.appendChild(inner);
      splashParticles.appendChild(outer);
      return { outer, inner, area, w, h };
    });
  }

  function buildTitle() {
    if (!splashTitle) return { chars: [], star: null };
    const text = splashTitle.textContent.trim();
    const starIndex = parseInt(splashTitle.dataset.starIndex || '-1', 10);
    splashTitle.setAttribute('aria-label', text);
    splashTitle.textContent = '';
    const chars: HTMLSpanElement[] = [];
    let star: SVGSVGElement | null = null;
    Array.from(text).forEach((c, i) => {
      const s = document.createElement('span');
      s.className = 'ch';
      s.setAttribute('aria-hidden', 'true');
      if (c === ' ') {
        s.innerHTML = '&nbsp;';
      } else if (i === starIndex && c.toLowerCase() === 'i') {
        s.textContent = '\u0131'; // "i" tanpa titik; titiknya diganti bintang 4 titik
        s.classList.add('has-star');
        star = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        star.setAttribute('viewBox', '0 0 24 24');
        star.setAttribute('class', 'title-star');
        star.innerHTML = '<path fill="currentColor" d="M12 0c.9 7.3 4.7 11.1 12 12-7.3.9-11.1 4.7-12 12-.9-7.3-4.7-11.1-12-12C7.3 11.1 11.1 7.3 12 0z"/>';
        s.appendChild(star);
      } else {
        s.textContent = c;
      }
      splashTitle.appendChild(s);
      chars.push(s);
    });
    return { chars, star };
  }

  const fgLayers = buildFoliage();
  const particles = buildParticles();
  const { chars: titleChars, star: titleStar } = buildTitle();
  const critters = Array.from(rootEl.querySelectorAll<HTMLElement>('.intro-critter'));
  const sparkIcons = splashElements ? Array.from(splashElements.querySelectorAll('svg')) : [];

  // ---------- Kontrol lagu ----------
  const unlockAudioOnGesture = () => {
    if (finished || audioUnlocked) return;
    audioUnlocked = true;
    window.removeEventListener('pointerdown', unlockAudioOnGesture);
    window.removeEventListener('keydown', unlockAudioOnGesture);
    try {
      introAudio.currentTime = Math.max(0, tl?.time() ?? 0);
      const p = introAudio.play();
      if (p && typeof p.then === 'function') p.then(bindAudioSync).catch(() => {});
      else bindAudioSync();
    } catch {}
  };

  // Sinkron halus: selisih kecil dikoreksi lewat timeScale (tanpa lompat), selisih besar baru di-seek.
  function bindAudioSync() {
    if (syncHandler || finished) return;
    syncHandler = () => {
      if (finished || !tl || introAudio.paused) return;
      if (tl.time() >= tl.duration()) {
        tl.timeScale(1);
        return;
      }
      const diff = introAudio.currentTime - tl.time();
      if (Math.abs(diff) > 0.3) {
        tl.timeScale(1);
        tl.time(introAudio.currentTime, false);
      } else {
        tl.timeScale(1 + gsap.utils.clamp(-0.05, 0.05, diff * 0.6));
      }
    };
    gsap.ticker.add(syncHandler);
  }

  function unbindAudioSync() {
    if (syncHandler) {
      gsap.ticker.remove(syncHandler);
      syncHandler = null;
    }
    window.removeEventListener('pointerdown', unlockAudioOnGesture);
    window.removeEventListener('keydown', unlockAudioOnGesture);
  }

  function stopMusic(fade: boolean) {
    const hardStop = () => {
      introAudio.pause();
      introAudio.currentTime = 0;
    };
    if (fade && !introAudio.paused) {
      gsap.to(introAudio, { volume: 0, duration: 0.6, ease: 'power1.out', onComplete: hardStop });
    } else {
      hardStop();
    }
  }

  // ---------- Animasi ----------
  const ctx = gsap.context(() => {
    // Idle melayang untuk Aranara di hutan Sumeru
    critters.forEach((el, idx) => {
      gsap.to(el, {
        y: idx % 2 === 0 ? -14 : 12,
        rotation: idx % 2 === 0 ? 4 : -4,
        duration: 1.8 + idx * 0.25,
        repeat: -1,
        yoyo: true,
        ease: 'sine.inOut',
      });
    });

    const spanX = isMobile ? Math.max(120, window.innerWidth * 0.36) : Math.max(280, window.innerWidth * 0.34);
    const spanY = isMobile ? Math.max(70, window.innerHeight * 0.16) : Math.max(130, window.innerHeight * 0.2);
    const handPanX = isMobile ? 12 : 26;
    const handPanY = isMobile ? 8 : 14;

    // Persen, bukan piksel: posisi tetap benar walau gambar Nahida belum selesai dimuat
    gsap.set(splashChar, { xPercent: -50 });
    gsap.set(stage, { x: spanX * 0.92, y: spanY * 0.42, scale: 1.14 });
    gsap.set(hands, { x: -handPanX, y: -handPanY, rotation: -2.4, scale: 1.02 });
    gsap.set(splashSwoosh, { strokeDasharray: 1, strokeDashoffset: 1, attr: { pathLength: 1 } });

    tl = gsap.timeline({
      onComplete: () => {
        if (finished) return;
        finished = true;
        unbindAudioSync();
        window.removeEventListener('keydown', onKeyDown, true);
        keepCardMusic(introAudio); // lagu lanjut di kartu sampai ditutup
        finishImmediately();
      },
    });

    // ── FASE 1 (0 - 3.6s): kamera menyapu hutan kiri -> kanan -> tengah ──
    tl.to(stage, { duration: 1.25, x: spanX * 0.62, y: -spanY * 0.35, scale: 1.16, ease: 'power1.inOut' }, 0)
      .to(hands, { duration: 1.25, x: -handPanX * 0.6, y: handPanY * 0.45, rotation: -1.4, scale: 1.0, ease: 'power1.inOut' }, 0)

      .to(stage, { duration: 1.5, x: -spanX * 0.92, y: spanY * 0.22, scale: 1.08, ease: 'sine.inOut' }, 1.25)
      .to(hands, { duration: 1.5, x: handPanX, y: -handPanY * 0.4, rotation: 2.6, scale: 1.03, ease: 'sine.inOut' }, 1.25)

      .to(stage, { duration: 0.85, x: -spanX * 0.14, y: -spanY * 0.08, scale: 1.2, ease: 'power2.inOut' }, 2.75)
      .to(hands, { duration: 0.85, x: -handPanX * 0.22, y: 0, rotation: -0.5, scale: 0.97, ease: 'power2.inOut' }, 2.75)

      // ── FASE 2 (3.67s beat "Aha!" -> 9.76s): kunci target, zoom-in menuju drop ──
      .add(() => {
        wrap.classList.remove('phase-search');
        wrap.classList.add('phase-found');
        target.classList.add('visible');
        hud.classList.add('locked');
        hud.textContent = 'TEMAN BARU DITEMUKAN! ✦';
      }, T.found)
      .to(box, { duration: 0.3, opacity: 0, ease: 'power1.out' }, T.found) // kotak hilang saat zoom
      .to(stage, { duration: 1.25, x: 0, y: 0, scale: isMobile ? 1.38 : 1.56, ease: 'power3.out' }, T.found)
      .to(hands, { duration: 1.25, x: 0, y: 0, rotation: 0, scale: 1.08, ease: 'power2.out' }, T.found)
      .to(stage, { duration: T.drop - (T.found + 1.25), scale: isMobile ? 1.62 : 1.92, ease: 'power2.in' }, T.found + 1.25)
      .to(hands, { duration: T.drop - (T.found + 1.25), scale: 1.26, opacity: 0.25, ease: 'power2.in' }, T.found + 1.25);

    // ── FASE 3 (9.2s -> 15.46s): flash, splash art, foliage tumbuh, judul diketik ──
    tl.to(splashFlash, { duration: T.drop - T.flashStart - 0.03, opacity: 1, ease: 'power2.in' }, T.flashStart)
      .set(splashStage, { opacity: 1 }, T.drop - 0.02)
      .set(hud, { opacity: 0 }, T.drop)
      .to(splashFlash, { duration: 0.75, opacity: 0, ease: 'power2.out' }, T.drop + 0.03)
      // Nahida muncul dari blur putih lalu menajam (seperti video)
      .fromTo(
        splashChar,
        { opacity: 0, scale: 1.06, filter: 'blur(12px) brightness(1.4)' },
        { opacity: 1, scale: 1, filter: 'blur(0px) brightness(1)', duration: 0.5, ease: 'power2.out', clearProps: 'filter' },
        T.drop + 0.02
      );

    // Teks mengikuti suara di lagu (detik): "I" 4.75, "spy" 5.2, "a" 6.4, "new" 6.72, "friend" 6.95
    const spyWords = (line: string) => rootEl.querySelectorAll<HTMLElement>(line + ' .spy-word');
    const wordIn = (el: Element | undefined, at: number) => {
      if (!el) return;
      tl!.fromTo(
        el,
        { autoAlpha: 0, y: 30, scale: 0.6, filter: 'blur(8px)' },
        { autoAlpha: 1, y: 0, scale: 1, filter: 'blur(0px)', duration: 0.45, ease: 'back.out(2)' },
        at
      );
    };
    [4.75, 5.2].forEach((at, i) => wordIn(spyWords('.spy-line-a')[i], at));
    tl.to(spyWords('.spy-line-a'), { autoAlpha: 0, y: -24, duration: 0.3, stagger: 0.05, ease: 'power1.in' }, 6.05);
    [6.4, 6.72, 6.95].forEach((at, i) => wordIn(spyWords('.spy-line-b')[i], at));
    tl.to(spyWords('.spy-line-b'), { autoAlpha: 0, scale: 1.15, duration: 0.35, stagger: 0.04, ease: 'power1.in' }, 8.5);

    // Foliage: bertunas dari tepi bawah, rumpun kanan dulu lalu tengah & kiri, lalu terus membesar pelan
    const foliageTl = gsap.timeline();
    const growth: [string, number, number, number][] = [['right', 0, 0.68, 0.26], ['center', 0.26, 1.35, 0.4], ['left', 0.38, 1.5, 0.45]];
    growth.forEach(([name, base, durBase, spread]) => {
      const L = fgLayers[name];
      if (!L) return;
      const n = L.slices.length;
      L.slices.forEach((s, i) => {
        const delay = base + (i / Math.max(1, n - 1)) * spread + rand(0, 0.1);
        const dur = durBase + rand(0, 0.4);
        const dir = i % 2 ? 1 : -1;
        foliageTl
          .fromTo(
            s,
            { scaleY: 0.03, scaleX: 0.93, skewX: dir * rand(6, 11), yPercent: 7 },
            { scaleY: 1, scaleX: 1, skewX: 0, yPercent: 0, duration: dur, ease: 'back.out(1.35)' },
            delay
          )
          .fromTo(s, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.2, ease: 'power1.out' }, delay);
      });
      // pertumbuhan lambat setelah bertunas (di video daun makin besar sampai ~15 detik)
      foliageTl.fromTo(L.el, { scale: 0.86 }, { scale: 1.06, duration: T.exit - T.drop, ease: 'power2.out' }, base);
      // goyangan angin halus, berjalan setelah daun mekar
      ambient.push(
        gsap.to(L.el, {
          rotation: name === 'center' ? 0.9 : name === 'left' ? 1.1 : -1.1,
          skewX: name === 'center' ? -0.9 : 0.9,
          duration: rand(3.1, 4.2),
          repeat: -1,
          yoyo: true,
          ease: 'sine.inOut',
          paused: true,
        })
      );
    });
    tl.add(foliageTl, T.drop + 0.04);

    // Semanggi & gelembung: pop satu per satu (~12.3s) lalu melayang
    const popTl = gsap.timeline();
    const maxArea = Math.max(...particles.map((p) => p.area));
    particles.forEach((p, i) => {
      const big = p.area / maxArea;
      const delay = T.clovers + (1 - Math.min(1, big * 2.2)) * 0.55 + rand(0, 0.5);
      const spin = (i % 2 ? 1 : -1) * rand(70, 150);
      popTl.fromTo(
        p.outer,
        { scale: 0, rotation: p.area > 300 ? spin : 0, autoAlpha: 0 },
        { scale: 1, rotation: 0, autoAlpha: 1, duration: rand(0.65, 0.95), ease: 'back.out(2.1)' },
        delay
      );
      const k = window.innerWidth / 1280;
      const f = gsap.to(p.inner, {
        y: rand(6, 13) * k * (i % 2 ? 1 : -1),
        x: rand(-5, 5) * k,
        rotation: rand(5, 13) * (i % 2 ? -1 : 1),
        duration: rand(2.2, 3.8),
        repeat: -1,
        yoyo: true,
        ease: 'sine.inOut',
        paused: true,
      });
      f.progress(Math.random());
      ambient.push(f);
      if (p.area < 260) {
        ambient.push(
          gsap.to(p.outer, { opacity: rand(0.45, 0.7), duration: rand(0.7, 1.3), repeat: -1, yoyo: true, ease: 'sine.inOut', paused: true, delay: rand(0, 0.8) })
        );
      }
    });
    tl.add(popTl, 0);

    // Judul: diketik huruf demi huruf, swoosh cahaya lewat, bintang berkedip
    tl.fromTo(
      titleChars,
      { autoAlpha: 0, y: 18, skewX: -8 },
      { autoAlpha: 1, y: 0, skewX: 0, duration: 0.3, stagger: 0.04, ease: 'power2.out' },
      T.title
    );
    if (titleStar) {
      tl.fromTo(titleStar, { scale: 0, rotation: -90, transformOrigin: '50% 50%' }, { scale: 1, rotation: 0, duration: 0.55, ease: 'back.out(2.4)' }, T.title + 0.2);
      ambient.push(gsap.to(titleStar, { scale: 1.18, rotation: 14, duration: 1.4, repeat: -1, yoyo: true, ease: 'sine.inOut', paused: true, transformOrigin: '50% 50%' }));
    }
    tl.fromTo(splashSwoosh, { strokeDashoffset: 1, opacity: 1 }, { strokeDashoffset: 0, duration: 0.45, ease: 'power2.out' }, T.title - 0.05)
      .to(splashSwoosh, { opacity: 0, duration: 0.35, ease: 'power1.in' }, T.title + 0.3);

    tl.fromTo(
      splashPill,
      { clipPath: 'inset(0 100% 0 0 round 999px)', autoAlpha: 0, y: 6 },
      { clipPath: 'inset(0 0% 0 0 round 999px)', autoAlpha: 1, y: 0, duration: 0.45, ease: 'power2.out' },
      T.pill
    );
    if (sparkIcons.length) {
      tl.fromTo(sparkIcons, { opacity: 0, scale: 0.4 }, { opacity: 0.78, scale: 1, duration: 0.4, stagger: 0.07, ease: 'back.out(2)' }, T.pill - 0.15);
    }
    tl.fromTo(splashQuote, { autoAlpha: 0, y: 10, letterSpacing: '0.2em' }, { autoAlpha: 1, y: 0, letterSpacing: '0.07em', duration: 0.9, ease: 'power2.out' }, T.quote);

    // Nahida bernapas pelan
    if (splashCharImg) {
      ambient.push(gsap.to(splashCharImg, { y: -9, rotation: 0.6, transformOrigin: '50% 100%', duration: 3.4, repeat: -1, yoyo: true, ease: 'sine.inOut', paused: true }));
    }

    // Jalankan semua loop ambient setelah splash tampil
    tl.add(() => ambient.forEach((t) => t.play()), T.drop + 0.9);

    // Keluar mulus tepat di ketukan keras lagu
    tl.to(wrap, { duration: 0.7, opacity: 0, ease: 'power2.inOut' }, T.exit);
  }, wrap);

  // ---------- Lewati ----------
  function onKeyDown(e: KeyboardEvent) {
    if (e.key !== 'Escape') return;
    e.stopImmediatePropagation(); // ESC hanya melewati intro, tidak ikut menutup modal
    cleanupIntro();
  }

  function cleanupIntro() {
    if (finished) return;
    finished = true;
    unbindAudioSync();
    window.removeEventListener('keydown', onKeyDown, true);
    stopMusic(CFG.fadeMusicOnSkip);
    ctx.kill();
    finishImmediately();
  }

  window.addEventListener('keydown', onKeyDown, true);
  if (skipBtn) {
    skipBtn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      cleanupIntro();
    });
  }

  // ---------- Mulai lagu bersamaan dengan timeline ----------
  const attempt = introAudio.play();
  if (attempt && typeof attempt.then === 'function') {
    attempt.then(() => {
      audioUnlocked = true;
      bindAudioSync();
    }).catch(() => {
      // Autoplay bersuara diblokir: animasi tetap jalan, lagu menyusul saat sentuhan/klik/tombol pertama
      window.addEventListener('pointerdown', unlockAudioOnGesture, { once: true, passive: true });
      window.addEventListener('keydown', unlockAudioOnGesture, { once: true });
    });
  } else {
    audioUnlocked = true;
    bindAudioSync();
  }

  // Dipanggil saat komponen dilepas
  dispose = () => {
    unbindAudioSync();
    window.removeEventListener('keydown', onKeyDown, true);
    ctx.kill();
    if (!finished) {
      finished = true;
      stopMusic(false);
    }
  };
}

onMounted(() => {
  stopSpecialBacksound() // intro ini punya lagu sendiri
  if (root.value) startIntro(root.value)
})

onUnmounted(() => dispose())
</script>

<template>
  <div class="nikko-intro-wrap phase-search" id="nikkoIntroWrap" ref="root">
    <button type="button" class="nikko-intro-skip" id="nikkoIntroSkip" aria-label="Lewati Intro (ESC)">
      <span>Lewati</span>
      <kbd>ESC</kbd>
      <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M4 4l11 8-11 8zM16 4h4v16h-4z" /></svg>
    </button>

    <div class="nikko-world-stage" id="nikkoWorldStage">
      <div class="sunbeam s-beam-1"></div>
      <div class="sunbeam s-beam-2"></div>
      <div class="forest-pool"></div>

      <span class="firefly f1"></span>
      <span class="firefly f2"></span>
      <span class="firefly f3"></span>
      <span class="firefly f4"></span>
      <span class="firefly f5"></span>
      <span class="firefly f6"></span>

      <!-- Aranara di Hutan Sumeru -->
      <img :src="aranaraGreen" alt="" class="intro-critter critter-aranara-green" />
      <img :src="aranaraMusic" alt="" class="intro-critter critter-aranara-music" />
      <img :src="aranaraBlue" alt="" class="intro-critter critter-aranara-blue" />

      <div class="forest-floor"></div>

      <div class="nahida-target-wrap" id="nahidaTargetWrap">
        <div class="nahida-swing-glow"></div>
        <div class="nahida-shutter-flash"></div>
        <img :src="nahidaSplash" alt="Nahida" class="nahida-wink-img" />
      </div>
    </div>

    <div class="hands-viewfinder" id="handsViewfinder">
      <div class="viewfinder-box" id="viewfinderBox"></div>

      <svg class="vf-hand vf-hand-tl" viewBox="0 0 220 150" fill="none">
        <g transform="translate(0, 150) scale(1, -1)">
          <path
            d="M8 78 L66 72 C76 66, 84 52, 98 44 C112 36, 122 24, 126 12 C131 6, 139 8, 138 18 C137 32, 128 45, 114 55 L196 55 C208 55, 209 69, 197 71 L142 74 C147 80, 145 89, 137 91 C141 97, 138 105, 131 107 C134 113, 130 120, 122 122 C116 127, 94 128, 72 126 L8 134 Z"
            fill="#fde6d8"
            stroke="#3b2618"
            stroke-width="2.6"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
          <ellipse cx="195" cy="61" rx="7" ry="3.4" fill="#fff5f0" stroke="#3b2618" stroke-width="1.6" />
          <ellipse cx="131" cy="14" rx="3.2" ry="6.2" transform="rotate(18 131 14)" fill="#fff5f0" stroke="#3b2618" stroke-width="1.6" />
          <path d="M164 58 V68 M168 58 V68 M122 36 L128 40 M131 74 C131 80, 131 86, 129 91 M127 91 C127 97, 126 102, 124 107 M74 84 V116" stroke="#8c5a3c" stroke-width="1.5" stroke-linecap="round" />
        </g>
      </svg>

      <svg class="vf-hand vf-hand-br" viewBox="0 0 220 150" fill="none">
        <g transform="translate(220, 0) scale(-1, 1)">
          <path
            d="M8 78 L66 72 C76 66, 84 52, 98 44 C112 36, 122 24, 126 12 C131 6, 139 8, 138 18 C137 32, 128 45, 114 55 L196 55 C208 55, 209 69, 197 71 L142 74 C147 80, 145 89, 137 91 C141 97, 138 105, 131 107 C134 113, 130 120, 122 122 C116 127, 94 128, 72 126 L8 134 Z"
            fill="#fde6d8"
            stroke="#3b2618"
            stroke-width="2.6"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
          <ellipse cx="195" cy="61" rx="7" ry="3.4" fill="#fff5f0" stroke="#3b2618" stroke-width="1.6" />
          <ellipse cx="131" cy="14" rx="3.2" ry="6.2" transform="rotate(18 131 14)" fill="#fff5f0" stroke="#3b2618" stroke-width="1.6" />
          <path d="M164 58 V68 M168 58 V68 M122 36 L128 40 M131 74 C131 80, 131 86, 129 91 M127 91 C127 97, 126 102, 124 107 M74 84 V116" stroke="#8c5a3c" stroke-width="1.5" stroke-linecap="round" />
        </g>
      </svg>
    </div>

    <!-- Teks suara "I spy... a new friend": muncul bergantian di dua sisi -->
    <p class="spy-line spy-line-a">
      <span class="spy-word">I</span>
      <span class="spy-word">spy...</span>
    </p>
    <p class="spy-line spy-line-b">
      <span class="spy-word">a</span>
      <span class="spy-word">new</span>
      <span class="spy-word spy-friend">friend!</span>
    </p>

    <div class="nikko-hud-tag" id="nikkoHudTag">MENCARI TEMAN BARU...</div>

    <!-- Fase 3: Splash Art Reveal (gaya video Nahida) -->
    <div class="nahida-splash-stage" id="nahidaSplashStage">
      <div class="splash-content">
        <div class="splash-char-wrap" id="splashCharWrap">
          <img :src="nahidaSplash" alt="Nahida" class="splash-char-img" id="splashCharImg" />
        </div>

        <div class="splash-elements" id="splashElements" aria-hidden="true"><svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C9 7 6 10 6 14a6 6 0 0 0 12 0c0-4-3-7-6-12z"/></svg><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="2.4" fill="currentColor"/></svg><svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 3l3 7h7l-5.5 4.5L19 22l-7-4.5L5 22l2.5-7.5L2 10h7z"/></svg><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M12 12m-2 0a2 2 0 1 0 4 0a2 2 0 1 0-4 0M12 4a8 8 0 0 1 8 8M12 20a8 8 0 0 1-8-8"/></svg><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><circle cx="12" cy="12" r="8.5"/></svg><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M12 2v20M3.5 7l17 10M3.5 17l17-10"/></svg><svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2l8.5 5v10L12 22l-8.5-5V7z"/></svg></div>

        <div class="splash-text-wrap" id="splashTextWrap">
          <svg class="splash-swoosh" viewBox="0 0 560 190" aria-hidden="true">
            <path id="splashSwoosh" d="M8 128 C 70 34, 230 -6, 360 30 C 470 60, 548 122, 508 168" />
          </svg>
          <h2 class="splash-title" id="splashTitle" data-star-index="3">Febian Nikko</h2>
          <span class="splash-pill" id="splashPill">Physic of Purity · RPL</span>
        </div>
      </div>

      <!-- Foliage: dipotong jadi irisan lalu tumbuh dari bawah oleh intro.js (data-fg = nama rumpun) -->
      <div class="splash-fg-layer splash-fg-left" data-fg="left" :data-src="fgLeft"></div>
      <div class="splash-fg-layer splash-fg-center" data-fg="center" :data-src="fgCenter"></div>
      <div class="splash-fg-layer splash-fg-right" data-fg="right" :data-src="fgRight"></div>
      <!-- Partikel semanggi/gelembung: dibangun dari sprite atlas, muncul & melayang satu per satu -->
      <div class="splash-fg-layer splash-fg-particles" id="splashParticles" :data-src="particlesAtlas"></div>

      <p class="splash-quote" id="splashQuote">
        “A caged bird secluded within the confines of the Sanctuary of Surasthana who can only see the world in her dreams.”
      </p>
    </div>

    <div class="splash-flash" id="splashFlash"></div>
  </div>
</template>

<style>
@import url('https://fonts.googleapis.com/css2?family=Outfit:wght@400;600;700;800;900&family=Plus+Jakarta+Sans:ital,wght@0,400;0,600;1,400&family=Space+Grotesk:wght@500;700&family=Kurale&display=swap');
</style>

<style scoped>
/* ==================== NIKKO NAHIDA INTRO OVERLAY ==================== */
.nikko-intro-wrap {
  position: fixed;
  inset: 0;
  z-index: 99999;
  font-family: 'Plus Jakarta Sans', sans-serif;
  width: 100vw;
  height: 100vh;
  height: 100dvh;
  overflow: hidden;
  touch-action: none; /* jangan bisa digeser dengan jari */
  overscroll-behavior: none;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #06150f;
  transition: opacity 0.45s ease, visibility 0.45s ease;
}

.nikko-intro-skip {
  position: absolute;
  top: clamp(14px, 3vh, 24px);
  right: clamp(14px, 3vw, 28px);
  z-index: 30;
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  padding: 0.45rem 0.9rem;
  border-radius: 999px;
  background: rgba(5, 17, 12, 0.72);
  border: 1px solid rgba(167, 243, 208, 0.35);
  color: #ecfdf5;
  font-family: 'Space Grotesk', sans-serif;
  font-size: 0.76rem;
  font-weight: 600;
  cursor: pointer;
  backdrop-filter: blur(8px);
  transition: background 0.2s ease, border-color 0.2s ease, transform 0.2s ease;
}

.nikko-intro-skip:hover {
  background: rgba(16, 185, 129, 0.28);
  border-color: #6ee7b7;
  transform: translateY(-1px);
}

.nikko-intro-skip kbd {
  padding: 0.1rem 0.38rem;
  border-radius: 4px;
  background: rgba(255, 255, 255, 0.14);
  font-size: 0.65rem;
  letter-spacing: 0.05em;
}

.forest-pool {
  position: absolute;
  right: 12%;
  bottom: 14%;
  width: clamp(220px, 38vw, 520px);
  height: clamp(90px, 16vh, 180px);
  border-radius: 50%;
  background: radial-gradient(ellipse at center, rgba(56, 189, 248, 0.26) 0%, rgba(16, 185, 129, 0.14) 55%, transparent 78%);
  filter: blur(12px);
  pointer-events: none;
}

.intro-critter {
  position: absolute;
  z-index: 1;
  width: clamp(72px, 9.5vw, 128px);
  height: auto;
  pointer-events: none;
  filter: drop-shadow(0 12px 20px rgba(0, 0, 0, 0.45));
  will-change: transform;
}

.critter-aranara-green { bottom: 26%; left: 28%; }
.critter-aranara-music { top: 38%; left: 37%; width: clamp(66px, 8.2vw, 110px); }
.critter-aranara-blue  { bottom: 25%; right: 29%; }

.nahida-swing-glow {
  position: absolute;
  inset: -28px;
  border-radius: 50%;
  background: radial-gradient(circle, rgba(167, 243, 208, 0.34) 0%, rgba(74, 222, 128, 0.12) 55%, transparent 75%);
  pointer-events: none;
}

.nikko-world-stage {
  position: absolute;
  inset: -35vh -35vw;
  display: flex;
  align-items: center;
  justify-content: center;
  background: radial-gradient(circle at 50% 45%, #235941 0%, #0f2c20 48%, #05110c 100%);
  will-change: transform;
}

.nikko-intro-wrap .sunbeam {
  position: absolute;
  top: -10%;
  width: 24vw;
  height: 130%;
  background: linear-gradient(180deg, rgba(167, 243, 208, 0.14), transparent 78%);
  transform: rotate(18deg);
  pointer-events: none;
}

.nikko-intro-wrap .s-beam-1 { left: 26%; }
.nikko-intro-wrap .s-beam-2 { right: 24%; transform: rotate(-12deg); opacity: 0.7; }

.nikko-intro-wrap .forest-floor {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 36%;
  background: linear-gradient(180deg, transparent, rgba(5, 17, 12, 0.85));
  pointer-events: none;
}

.nikko-intro-wrap .firefly {
  position: absolute;
  width: 11px;
  height: 11px;
  border-radius: 50%;
  background: #a7f3d0;
  animation: firefly-float 3s ease-in-out infinite alternate;
}

.nikko-intro-wrap .f1 { top: 30%; left: 24%; }
.nikko-intro-wrap .f2 { top: 36%; right: 26%; animation-delay: 0.4s; }
.nikko-intro-wrap .f3 { bottom: 32%; left: 32%; animation-delay: 0.8s; }
.nikko-intro-wrap .f4 { bottom: 28%; right: 30%; animation-delay: 1.1s; }
.nikko-intro-wrap .f5 { top: 24%; left: 52%; animation-delay: 0.6s; }
.nikko-intro-wrap .f6 { bottom: 36%; left: 60%; animation-delay: 1.4s; }

@keyframes firefly-float {
  from {
    transform: translateY(0) scale(0.8);
    opacity: 0.45;
  }
  to {
    transform: translateY(-22px) scale(1.25);
    opacity: 1;
  }
}

.nahida-target-wrap {
  position: relative;
  z-index: 2;
  opacity: 0;
  transform: scale(0.78);
  transition: opacity 0.35s ease, transform 0.55s cubic-bezier(0.22, 1, 0.36, 1);
}

.nahida-target-wrap.visible {
  opacity: 1;
  transform: scale(1);
}

.nahida-wink-img {
  width: clamp(190px, 24vw, 260px);
  height: auto;
  display: block;
}

.nahida-shutter-flash {
  position: absolute;
  inset: -40px;
  border-radius: 50%;
  background: radial-gradient(circle, rgba(167, 243, 208, 0.6), transparent 68%);
  opacity: 0;
  pointer-events: none;
}

.nahida-target-wrap.visible .nahida-shutter-flash {
  animation: shutter-pop 0.55s ease-out;
}

@keyframes shutter-pop {
  0% {
    opacity: 1;
    transform: scale(0.5);
  }
  100% {
    opacity: 0;
    transform: scale(1.6);
  }
}

.hands-viewfinder {
  position: absolute;
  inset: 0;
  z-index: 3;
  width: 100vw;
  height: 100vh;
  pointer-events: none;
  will-change: transform;
}

.viewfinder-box {
  position: absolute;
  inset: clamp(28px, 6vh, 56px) clamp(28px, 6vw, 72px);
  border: 2px dashed rgba(167, 243, 208, 0.45);
  border-radius: 18px;
}

.vf-hand {
  position: absolute;
  width: clamp(160px, 24vw, 240px);
  height: auto;
  filter: drop-shadow(0 10px 20px rgba(0, 0, 0, 0.4));
}

.vf-hand-tl {
  top: clamp(8px, 2.5vh, 24px);
  left: clamp(8px, 2.5vw, 24px);
}

.vf-hand-br {
  bottom: clamp(8px, 2.5vh, 24px);
  right: clamp(8px, 2.5vw, 24px);
}

.spy-line {
  position: absolute;
  z-index: 5;
  display: flex;
  align-items: baseline;
  gap: 0.3em;
  margin: 0;
  font-family: 'Kurale', 'Outfit', Georgia, serif;
  font-size: min(5vw, 9vh);
  line-height: 1.1;
  white-space: nowrap;
  color: #ecfdf5;
  text-shadow:
    0 0 14px rgba(52, 211, 153, 0.9),
    0 3px 6px rgba(0, 0, 0, 0.6);
  pointer-events: none;
}

.spy-line-a {
  top: 62%;
  left: 9%;
}

.spy-line-b {
  top: 30%;
  right: 7%;
}

.spy-word {
  display: inline-block;
  visibility: hidden; /* dimunculkan GSAP sesuai suara */
}

.spy-friend {
  font-size: 1.4em;
  color: #bbf7a0;
}

.nikko-hud-tag {
  position: absolute;
  left: 50%;
  bottom: 24px;
  transform: translateX(-50%);
  z-index: 4;
  padding: 0.42rem 1.05rem;
  border-radius: 999px;
  background: rgba(5, 17, 12, 0.85);
  border: 1px solid rgba(110, 231, 183, 0.45);
  font-family: 'Space Grotesk', monospace;
  font-size: 0.8rem;
  font-weight: 700;
  letter-spacing: 0.14em;
  color: #a7f3d0;
  white-space: nowrap;
}

.nikko-hud-tag.locked {
  border-color: #34d399;
  color: #ffffff;
  background: rgba(16, 185, 129, 0.28);
}

/* ==================== FASE 3: SPLASH ART REVEAL ==================== */
/* Layout mengikuti video referensi 16:9 (tinggi letterbox ~9.6vh, judul di kanan, Nahida di kiri-tengah). */
.splash-flash {
  position: absolute;
  inset: 0;
  z-index: 20;
  background: radial-gradient(circle, #ffffff 0%, #ecfdf5 55%, #bff3de 100%);
  opacity: 0;
  pointer-events: none;
}

.nahida-splash-stage {
  --ink: #2a5a2f;
  position: absolute;
  inset: 0;
  z-index: 10;
  opacity: 0;
  pointer-events: none;
  overflow: hidden;
  background:
    radial-gradient(ellipse 27% 36% at 21% 56%, rgba(255, 164, 96, 0.72), rgba(255, 190, 130, 0) 74%),
    radial-gradient(ellipse 36% 32% at 5% 22%, rgba(112, 212, 194, 0.78), rgba(112, 212, 194, 0) 74%),
    radial-gradient(ellipse 46% 34% at 40% 94%, rgba(84, 202, 208, 0.72), rgba(84, 202, 208, 0) 72%),
    radial-gradient(ellipse 52% 58% at 80% 22%, #ffffff 0%, rgba(255, 255, 255, 0) 72%),
    linear-gradient(120deg, #c4eede 0%, #e6f6ee 55%, #f6fcf8 100%);
}

.splash-content {
  position: absolute;
  inset: 0;
}

.splash-char-wrap {
  position: absolute;
  z-index: 3;
  left: 38vw;
  top: 9.5vh;
  /* pemusatan (xPercent: -50) diatur GSAP di script, jangan pakai transform di sini */
  will-change: transform, opacity, filter;
}

.splash-char-img {
  display: block;
  height: min(100.5vh, 94vw);
  width: auto;
  max-width: none;
  filter: drop-shadow(0 18px 30px rgba(21, 100, 60, 0.22));
  will-change: transform;
}

/* Deretan simbol elemen kecil di kiri atas (seperti video) */
.splash-elements {
  display: none; /* disembunyikan sementara: ubah ke flex untuk memunculkan lagi */
  position: absolute;
  z-index: 6;
  left: 15.4vw;
  top: 17.5vh;
  transform: translate(-50%, -50%);
  gap: clamp(14px, 1.9vw, 38px);
  color: var(--ink);
}

.splash-elements svg {
  width: clamp(9px, 1vw, 20px);
  height: auto;
  display: block;
  opacity: 0;
}

/* Judul bergaya video: hijau tua, ekor melengkung, bintang 4 titik di atas "i" */
.splash-text-wrap {
  position: absolute;
  z-index: 6;
  left: 73vw;
  top: 41vh;
  transform: translateX(-50%);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1.8vh;
}

.splash-title {
  position: relative;
  margin: 0;
  font-family: 'Kurale', 'Outfit', Georgia, serif;
  font-size: min(6.7vw, 12.6vh);
  font-weight: 400;
  line-height: 1.05;
  letter-spacing: 0.01em;
  color: var(--ink);
  -webkit-text-stroke: 0.03em var(--ink);
  paint-order: stroke fill;
  text-shadow: 0 0 0.35em rgba(255, 255, 255, 0.75);
  white-space: nowrap;
}

.splash-title :deep(.ch) {
  display: inline-block;
  will-change: transform, opacity;
}

.splash-title :deep(.ch.has-star) {
  position: relative;
}

:deep(.title-star) {
  position: absolute;
  left: 52%;
  top: -0.02em;
  width: 0.3em;
  height: 0.3em;
  color: var(--ink);
  transform: translateX(-30%);
  overflow: visible;
  filter: drop-shadow(0 0 0.12em rgba(255, 255, 255, 0.9));
}

.splash-swoosh {
  position: absolute;
  left: -6%;
  top: -34%;
  width: 112%;
  height: 150%;
  overflow: visible;
  pointer-events: none;
}

.splash-swoosh path {
  fill: none;
  stroke: rgba(255, 255, 255, 0.9);
  stroke-width: 2.4;
  stroke-linecap: round;
  filter: drop-shadow(0 0 6px rgba(190, 255, 205, 0.95));
  opacity: 0;
}

.splash-pill {
  display: inline-block;
  padding: 0.42em 1.35em 0.5em;
  border-radius: 999px;
  background: rgba(42, 90, 49, 0.95);
  border: 1px solid rgba(255, 255, 255, 0.35);
  color: #e8f4d9;
  font-family: 'Kurale', 'Outfit', Georgia, serif;
  font-size: min(1.55vw, 2.9vh);
  letter-spacing: 0.03em;
  white-space: nowrap;
  box-shadow: 0 6px 18px rgba(30, 80, 45, 0.22);
}

.splash-quote {
  position: absolute;
  z-index: 6;
  left: 15.5vw;
  top: 77vh;
  transform: translateX(-50%);
  width: min(26vw, 420px);
  margin: 0;
  text-align: center;
  font-family: 'Kurale', 'Plus Jakarta Sans', Georgia, serif;
  font-size: min(0.95vw, 1.75vh);
  line-height: 1.4;
  letter-spacing: 0.07em;
  color: #24402a;
  text-shadow: 0 0 10px rgba(255, 255, 255, 0.95), 0 0 3px rgba(255, 255, 255, 0.8);
}

.splash-quote::before,
.splash-quote::after {
  content: '+';
  position: absolute;
  top: 50%;
  font-size: 2.2em;
  line-height: 0;
  font-weight: 300;
}

.splash-quote::before { left: -2.4em; }
.splash-quote::after { right: -2.4em; }

/* ---- Foliage: tiap rumpun dipotong jadi irisan oleh JS lalu tumbuh dari bawah ---- */
.splash-fg-layer {
  position: absolute;
  bottom: -0.7vh;
  height: auto;
  pointer-events: none;
  z-index: 4;
  container-type: inline-size;
  will-change: transform;
}

.splash-fg-left {
  left: -3vw;
  width: min(92vw, 170vh);
  transform-origin: 0% 100%;
}

.splash-fg-center {
  left: 4vw;
  width: min(88vw, 166vh);
  transform-origin: 50% 100%;
}

.splash-fg-right {
  right: -4vw;
  width: min(100vw, 180vh);
  transform-origin: 100% 100%;
}

.splash-fg-particles {
  left: 0;
  width: 100%;
  z-index: 5;
}

:deep(.fg-slice) {
  position: absolute;
  top: 0;
  height: 100%;
  overflow: hidden;
  transform-origin: 50% 100%;
  will-change: transform, opacity;
}

:deep(.fg-slice-img) {
  position: absolute;
  top: 0;
  height: 100%;
  max-width: none;
  display: block;
  user-select: none;
  -webkit-user-drag: none;
}

:deep(.fp) {
  position: absolute;
  will-change: transform, opacity;
}

:deep(.fp-i) {
  width: 100%;
  height: 100%;
  background-repeat: no-repeat;
  will-change: transform;
}

/* ---- Potret / layar sempit ---- */
@media (max-aspect-ratio: 1/1) {
  /* layar tegak: teks di atas lalu di bawah Nahida */
  .spy-line { left: 0; right: 0; justify-content: center; font-size: min(11vw, 6vh); }
  .spy-line-a { top: 19%; }
  .spy-line-b { top: 73%; }
  /* jauhkan Aranara dari Nahida di layar sempit */
  .critter-aranara-music { top: 30%; left: 29%; }
  .splash-char-wrap { left: 50vw; top: 9vh; }
  .splash-char-img { height: min(74vh, 165vw); }
  .splash-elements { left: 50vw; top: 8vh; }
  .splash-text-wrap { left: 50vw; top: 58vh; }
  .splash-title { font-size: min(12.5vw, 8.5vh); }
  .splash-pill { font-size: min(3.6vw, 2.4vh); }
  .splash-quote { left: 50vw; top: 76vh; width: 66vw; font-size: min(2.7vw, 1.6vh); }
  .splash-quote::before, .splash-quote::after { display: none; }
  .splash-fg-left { width: 112vh; left: -6vh; }
  .splash-fg-center { width: 124vh; left: calc(50vw - 60vh); }
  .splash-fg-right { width: 90vh; right: -5vh; }
  .splash-fg-particles { width: 96vh; left: calc(50vw - 48vh); }
}

@media (max-width: 640px) {
  .nikko-intro-skip kbd { display: none; }
  .vf-hand { width: clamp(118px, 32vw, 160px); }
}

@media (prefers-reduced-motion: reduce) {
  .nikko-intro-wrap .firefly { animation: none; }
}
</style>
