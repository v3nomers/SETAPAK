import fs from "node:fs/promises";
import path from "node:path";
import { Presentation, PresentationFile } from "@oai/artifact-tool";

const OUT_DIR = "C:/Users/PLN/SETAPAK/.tmp/setapak-wireframe/output";
const FINAL_PPTX = "C:/Users/PLN/SETAPAK/docs/SETAPAK_UIUX_Wireframe_Pack_v1.pptx";

const W = 1280;
const H = 720;

const C = {
  navy: "#123B5D",
  navy2: "#0A2B45",
  sky: "#35A7E0",
  skyPale: "#EAF6FC",
  mint: "#42C99A",
  mintPale: "#EAF9F3",
  gold: "#F4C542",
  goldPale: "#FFF8DE",
  coral: "#FF7A6B",
  coralPale: "#FFF0ED",
  ink: "#24323D",
  muted: "#657786",
  line: "#D8E5EC",
  paper: "#F7FBFD",
  white: "#FFFFFF",
  soft: "#EFF5F8",
  success: "#1F9E70",
  transparent: "#00000000",
};

const FONT = "Aptos";
const FONT_DISPLAY = "Aptos Display";

function line(fill = C.transparent, width = 0, style = "solid") {
  return { style, fill, width };
}

function box(slide, x, y, w, h, opts = {}) {
  const geometry = opts.geometry || "roundRect";
  const config = {
    geometry,
    name: opts.name,
    position: { left: x, top: y, width: w, height: h, rotation: opts.rotation || 0 },
    fill: opts.fill || C.white,
    line: opts.line || line(C.transparent, 0),
    shadow: opts.shadow,
  };
  if (["rect", "textbox", "roundRect"].includes(geometry)) {
    config.borderRadius = opts.radius ?? 18;
  }
  const shape = slide.shapes.add(config);
  return shape;
}

function text(slide, value, x, y, w, h, opts = {}) {
  const shape = slide.shapes.add({
    geometry: opts.geometry || "rect",
    name: opts.name,
    position: { left: x, top: y, width: w, height: h, rotation: opts.rotation || 0 },
    fill: opts.fill || C.transparent,
    line: opts.line || line(C.transparent, 0),
    borderRadius: opts.radius,
  });
  shape.text = value;
  shape.text.fontSize = opts.size || 18;
  shape.text.color = opts.color || C.ink;
  shape.text.bold = Boolean(opts.bold);
  shape.text.typeface = opts.face || FONT;
  shape.text.alignment = opts.align || "left";
  shape.text.verticalAlignment = opts.valign || "top";
  shape.text.insets = opts.insets || { left: 0, right: 0, top: 0, bottom: 0 };
  return shape;
}

function rule(slide, x, y, w, h = 1, color = C.line, width = 1) {
  const left = Math.min(x, x + w);
  const top = Math.min(y, y + h);
  const spanW = Math.abs(w);
  const spanH = Math.abs(h);
  return slide.shapes.add({
    geometry: "line",
    position: {
      left,
      top,
      width: spanW,
      height: spanH,
      verticalFlip: w * h < 0,
    },
    fill: C.transparent,
    line: line(color, width),
  });
}

function circle(slide, x, y, d, fill, opts = {}) {
  return box(slide, x, y, d, d, {
    geometry: "ellipse",
    fill,
    line: opts.line || line(C.transparent, 0),
    radius: 999,
    shadow: opts.shadow,
  });
}

function iconLabel(slide, label, x, y, d, fill, color = C.navy, size = 18) {
  circle(slide, x, y, d, fill);
  text(slide, label, x, y + 1, d, d - 1, {
    size,
    bold: true,
    color,
    align: "center",
    valign: "middle",
  });
}

function brandSteps(slide, x, y, scale = 1, onDark = false) {
  const colors = [C.sky, C.mint, C.gold];
  for (let i = 0; i < 3; i += 1) {
    box(slide, x + i * 34 * scale, y - i * 18 * scale, 28 * scale, 18 * scale, {
      fill: colors[i],
      radius: 999,
      rotation: -8,
    });
  }
  text(slide, "★", x + 105 * scale, y - 72 * scale, 34 * scale, 34 * scale, {
    size: 25 * scale,
    color: onDark ? C.white : C.gold,
    bold: true,
    align: "center",
    valign: "middle",
  });
}

function wordmark(slide, x, y, opts = {}) {
  text(slide, "SETAPAK", x, y, opts.w || 260, opts.h || 54, {
    size: opts.size || 34,
    color: opts.color || C.navy,
    bold: true,
    face: FONT_DISPLAY,
    valign: "middle",
  });
}

function header(slide, section, titleValue, subtitle, page) {
  text(slide, section.toUpperCase(), 64, 38, 360, 22, {
    size: 13,
    bold: true,
    color: C.sky,
    valign: "middle",
  });
  text(slide, titleValue, 64, 72, 1080, 72, {
    size: 36,
    bold: true,
    color: C.navy,
    face: FONT_DISPLAY,
    valign: "middle",
  });
  if (subtitle) {
    text(slide, subtitle, 64, 145, 1080, 34, {
      size: 18,
      color: C.muted,
      valign: "middle",
    });
  }
  text(slide, String(page).padStart(2, "0"), 1182, 40, 34, 22, {
    size: 13,
    color: C.muted,
    align: "right",
  });
  box(slide, 64, 194, 58, 5, { fill: C.gold, radius: 999 });
}

function footer(slide) {
  text(slide, "SETAPAK • UI/UX WIREFRAME PACK v1", 64, 686, 420, 16, {
    size: 10,
    color: "#8295A3",
  });
}

function note(slide, presenter, urls = []) {
  let content = presenter || "";
  if (urls.length) {
    content += "\n\n[Sources]\n";
    content += urls.map((url) => `- ${url}`).join("\n");
    content += "\n[/Sources]";
  }
  slide.speakerNotes.textFrame.setText(content);
}

function makeSlide(pres, bg = C.paper) {
  const slide = pres.slides.add();
  slide.background.fill = bg;
  return slide;
}

function button(slide, label, x, y, w, h, fill = C.sky, color = C.white, opts = {}) {
  const b = box(slide, x, y, w, h, {
    fill,
    radius: opts.radius ?? 14,
    line: opts.line || line(C.transparent, 0),
    shadow: opts.shadow,
  });
  text(slide, label, x + 8, y + 1, w - 16, h - 2, {
    size: opts.size || 16,
    bold: opts.bold !== false,
    color,
    align: "center",
    valign: "middle",
  });
  return b;
}

function chip(slide, label, x, y, w, fill, color, opts = {}) {
  box(slide, x, y, w, opts.h || 30, {
    fill,
    radius: 999,
    line: opts.line || line(C.transparent, 0),
  });
  text(slide, label, x + 8, y, w - 16, opts.h || 30, {
    size: opts.size || 13,
    bold: true,
    color,
    align: "center",
    valign: "middle",
  });
}

function phone(slide, x, y, w = 278, h = 480, opts = {}) {
  box(slide, x, y, w, h, {
    fill: opts.frame || C.navy2,
    radius: 34,
    shadow: opts.shadow || "shadow-md",
  });
  const pad = 10;
  box(slide, x + pad, y + pad, w - pad * 2, h - pad * 2, {
    fill: opts.screen || C.white,
    radius: 27,
  });
  box(slide, x + w / 2 - 32, y + 6, 64, 8, { fill: C.navy2, radius: 999 });
  text(slide, opts.time || "09:41", x + 22, y + 17, 48, 15, {
    size: 9,
    bold: true,
    color: opts.statusColor || C.navy,
  });
  text(slide, "•••", x + w - 58, y + 15, 36, 15, {
    size: 10,
    bold: true,
    color: opts.statusColor || C.navy,
    align: "right",
  });
  return {
    x: x + pad,
    y: y + pad,
    w: w - pad * 2,
    h: h - pad * 2,
    outerX: x,
    outerY: y,
    outerW: w,
    outerH: h,
  };
}

function phoneTopBar(slide, p, titleValue, opts = {}) {
  text(slide, opts.back ? "‹" : "", p.x + 12, p.y + 27, 24, 28, {
    size: 28,
    bold: true,
    color: C.navy,
    valign: "middle",
  });
  text(slide, titleValue, p.x + (opts.back ? 38 : 14), p.y + 30, p.w - (opts.back ? 78 : 28), 26, {
    size: opts.size || 17,
    bold: true,
    color: C.navy,
    align: opts.center ? "center" : "left",
    valign: "middle",
  });
  if (opts.audio) {
    iconLabel(slide, "A", p.x + p.w - 42, p.y + 27, 28, C.skyPale, C.sky, 12);
  }
}

function progress(slide, x, y, w, value, color = C.mint, bg = C.soft) {
  box(slide, x, y, w, 10, { fill: bg, radius: 999 });
  box(slide, x, y, Math.max(10, w * value), 10, { fill: color, radius: 999 });
}

function annotation(slide, num, titleValue, body, x, y, w, color = C.sky) {
  iconLabel(slide, String(num), x, y, 30, color, C.white, 14);
  text(slide, titleValue, x + 42, y - 1, w - 42, 25, {
    size: 17,
    bold: true,
    color: C.navy,
  });
  text(slide, body, x + 42, y + 26, w - 42, 50, {
    size: 15,
    color: C.muted,
  });
}

function stepPath(slide, pts, color = C.line) {
  for (let i = 0; i < pts.length - 1; i += 1) {
    const a = pts[i];
    const b = pts[i + 1];
    rule(slide, a.x, a.y, b.x - a.x, b.y - a.y, color, 3);
  }
}

function sectionCard(slide, x, y, w, h, fill, tag, titleValue, body) {
  box(slide, x, y, w, h, { fill, radius: 22 });
  text(slide, tag, x + 22, y + 18, w - 44, 20, {
    size: 12,
    bold: true,
    color: C.navy,
  });
  text(slide, titleValue, x + 22, y + 50, w - 44, 50, {
    size: 23,
    bold: true,
    color: C.navy,
    face: FONT_DISPLAY,
  });
  text(slide, body, x + 22, y + 108, w - 44, h - 126, {
    size: 16,
    color: C.ink,
  });
}

function miniMissionCard(slide, x, y, w, titleValue, meta, color, icon) {
  box(slide, x, y, w, 96, {
    fill: C.white,
    radius: 18,
    line: line(C.line, 1),
  });
  iconLabel(slide, icon, x + 16, y + 18, 56, color, C.navy, 20);
  text(slide, titleValue, x + 86, y + 17, w - 102, 24, {
    size: 17,
    bold: true,
    color: C.navy,
  });
  text(slide, meta, x + 86, y + 46, w - 102, 32, {
    size: 14,
    color: C.muted,
  });
}

function specPanelTitle(slide, x, y, w) {
  box(slide, x, y, w, 42, { fill: C.navy, radius: 12 });
  text(slide, "Spesifikasi interaksi", x + 16, y, w - 32, 42, {
    size: 17,
    bold: true,
    color: C.white,
    valign: "middle",
  });
}

async function writeBlob(filePath, blob) {
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  await fs.writeFile(filePath, new Uint8Array(await blob.arrayBuffer()));
}

async function build() {
  await fs.mkdir(OUT_DIR, { recursive: true });
  await fs.mkdir(path.dirname(FINAL_PPTX), { recursive: true });

  const pres = Presentation.create({ slideSize: { width: W, height: H } });

  // 01 — Cover
  {
    const s = makeSlide(pres, C.navy);
    circle(s, 1010, -150, 420, "#1B537B");
    circle(s, 1090, 480, 260, "#0E304B");
    box(s, 0, 625, W, 95, { fill: C.navy2, radius: 0 });
    brandSteps(s, 875, 398, 1.7, true);
    text(s, "GOLDEN BLUEPRINT → PROTOTYPE", 72, 70, 510, 28, {
      size: 14,
      bold: true,
      color: C.gold,
    });
    text(s, "SETAPAK", 72, 136, 620, 84, {
      size: 66,
      bold: true,
      color: C.white,
      face: FONT_DISPLAY,
      valign: "middle",
    });
    text(s, "UI/UX Wireframe Pack v1", 72, 224, 620, 56, {
      size: 34,
      color: "#CFEAF7",
      face: FONT_DISPLAY,
      valign: "middle",
    });
    text(s, "Belajar Bertahap, Tumbuh Hebat", 72, 316, 520, 38, {
      size: 22,
      bold: true,
      color: C.white,
    });
    text(s, "Acuan visual untuk MVP usia 4–5 tahun\n13 layar inti • 4 misi pertama • siap diprototipekan", 72, 374, 560, 76, {
      size: 19,
      color: "#CFE0EA",
    });
    chip(s, "MVP USIA 4–5", 72, 504, 164, C.mint, C.navy, { h: 36, size: 14 });
    chip(s, "26 JULI 2026", 248, 504, 164, C.sky, C.white, { h: 36, size: 14 });
    text(s, "DIRECTION DECK • EDITABLE POWERPOINT", 72, 663, 480, 18, {
      size: 11,
      bold: true,
      color: "#88AFC7",
    });
    note(s, "Deck ini mengubah Golden Blueprint menjadi arahan visual yang dapat langsung diprototipekan.");
  }

  // 02 — Principles
  {
    const s = makeSlide(pres);
    header(s, "Fondasi pengalaman", "Pengalaman anak harus singkat, aman, dan memberi rasa berhasil", "Empat prinsip ini menjadi filter bagi setiap layar dan interaksi.", 2);
    const cards = [
      { x: 64, fill: C.skyPale, n: "01", t: "Satu fokus", b: "Satu layar, satu tujuan, satu tombol utama.", accent: C.sky },
      { x: 354, fill: C.mintPale, n: "02", t: "Belajar aktif", b: "Layar memicu bicara, bergerak, dan mengamati dunia nyata.", accent: C.mint },
      { x: 644, fill: C.goldPale, n: "03", t: "Selalu terbantu", b: "Audio, contoh ulang, dan bantuan orang tua hadir saat dibutuhkan.", accent: C.gold },
      { x: 934, fill: C.coralPale, n: "04", t: "Kemajuan terlihat", b: "Anak merasakan capaian; orang tua memahami perkembangan.", accent: C.coral },
    ];
    cards.forEach((c) => {
      box(s, c.x, 238, 250, 340, { fill: c.fill, radius: 24 });
      iconLabel(s, c.n, c.x + 24, 264, 52, c.accent, C.white, 17);
      text(s, c.t, c.x + 24, 342, 202, 56, {
        size: 25,
        bold: true,
        color: C.navy,
        face: FONT_DISPLAY,
      });
      text(s, c.b, c.x + 24, 420, 202, 100, { size: 17, color: C.ink });
      box(s, c.x + 24, 540, 72, 6, { fill: c.accent, radius: 999 });
    });
    footer(s);
    note(
      s,
      "Prinsip desain memprioritaskan pengalaman singkat, pendampingan, aktivitas nyata, dan rasa berhasil.",
      [
        "https://repositori.kemendikdasmen.go.id/33597/",
        "https://www.who.int/publications/i/item/9789241550536",
        "https://publications.aap.org/aapnews/news/12960/Policy-addresses-how-to-help-parents-manage-young",
      ],
    );
  }

  // 03 — Roles
  {
    const s = makeSlide(pres);
    header(s, "Struktur pengguna", "Satu aplikasi, dua ruang yang sengaja dipisahkan", "Anak mendapat pengalaman sederhana; orang tua memegang kendali dan konteks.", 3);
    sectionCard(s, 64, 238, 456, 340, C.skyPale, "RUANG ANAK", "Main → dengar → lakukan", "• Pilih misi dari peta\n• Ikuti instruksi audio\n• Dapatkan bantuan tanpa rasa gagal\n• Rayakan progres kecil");
    sectionCard(s, 760, 238, 456, 340, C.mintPale, "RUANG ORANG TUA", "Atur → pantau → dampingi", "• Buat profil dan persetujuan\n• Buka dashboard dengan PIN\n• Lihat progres dan rekomendasi\n• Kelola privasi serta waktu layar");
    box(s, 566, 302, 148, 212, { fill: C.white, radius: 28, line: line(C.line, 2), shadow: "shadow-sm" });
    iconLabel(s, "PIN", 598, 330, 84, C.gold, C.navy, 18);
    text(s, "Gerbang\naman", 586, 436, 108, 54, { size: 20, bold: true, color: C.navy, align: "center" });
    rule(s, 520, 408, 46, 0, C.line, 3);
    rule(s, 714, 408, 46, 0, C.line, 3);
    footer(s);
    note(s, "Pemisahan ruang mencegah anak mengubah pengaturan atau melihat informasi orang tua tanpa PIN.");
  }

  // 04 — IA
  {
    const s = makeSlide(pres);
    header(s, "Arsitektur informasi", "Navigasi menjaga anak tetap di jalur belajar", "Tiga jalur utama: masuk, perjalanan anak, dan pendampingan orang tua.", 4);

    const start = box(s, 64, 278, 150, 70, { fill: C.navy, radius: 18 });
    text(s, "S01\nPembuka", 76, 289, 126, 48, { size: 16, bold: true, color: C.white, align: "center", valign: "middle" });
    const auth = box(s, 272, 278, 170, 70, { fill: C.skyPale, radius: 18, line: line(C.sky, 1.5) });
    text(s, "S02\nMasuk / daftar", 286, 289, 142, 48, { size: 16, bold: true, color: C.navy, align: "center", valign: "middle" });
    const profile = box(s, 500, 278, 170, 70, { fill: C.goldPale, radius: 18, line: line(C.gold, 1.5) });
    text(s, "S04\nProfil anak", 514, 289, 142, 48, { size: 16, bold: true, color: C.navy, align: "center", valign: "middle" });
    const assess = box(s, 728, 278, 170, 70, { fill: C.coralPale, radius: 18, line: line(C.coral, 1.5) });
    text(s, "S05\nAsesmen awal", 742, 289, 142, 48, { size: 16, bold: true, color: C.navy, align: "center", valign: "middle" });
    const home = box(s, 956, 278, 196, 70, { fill: C.mint, radius: 18 });
    text(s, "S06\nBeranda anak", 970, 289, 168, 48, { size: 16, bold: true, color: C.navy, align: "center", valign: "middle" });

    [ [start, auth], [auth, profile], [profile, assess], [assess, home] ].forEach(([a, b]) => {
      s.shapes.connect(a, b, { kind: "straight", fromSide: "right", toSide: "left", line: line(C.line, 2), tail: { type: "arrow", width: "sm", length: "sm" } });
    });

    const childNodes = [
      { x: 760, y: 424, w: 154, label: "S07\nPeta SETAPAK", fill: C.skyPale },
      { x: 944, y: 424, w: 154, label: "S08\nAktivitas", fill: C.skyPale },
      { x: 944, y: 532, w: 154, label: "S09\nMisi nyata", fill: C.goldPale },
      { x: 760, y: 532, w: 154, label: "S10\nHadiah", fill: C.mintPale },
    ].map((n) => {
      const sh = box(s, n.x, n.y, n.w, 70, { fill: n.fill, radius: 18, line: line(C.line, 1) });
      text(s, n.label, n.x + 10, n.y + 11, n.w - 20, 48, { size: 15, bold: true, color: C.navy, align: "center", valign: "middle" });
      return sh;
    });
    s.shapes.connect(home, childNodes[0], { fromSide: "bottom", toSide: "top", line: line(C.sky, 2), tail: { type: "arrow", width: "sm", length: "sm" } });
    s.shapes.connect(childNodes[0], childNodes[1], { kind: "straight", fromSide: "right", toSide: "left", line: line(C.sky, 2), tail: { type: "arrow", width: "sm", length: "sm" } });
    s.shapes.connect(childNodes[1], childNodes[2], { kind: "straight", fromSide: "bottom", toSide: "top", line: line(C.sky, 2), tail: { type: "arrow", width: "sm", length: "sm" } });
    s.shapes.connect(childNodes[2], childNodes[3], { kind: "straight", fromSide: "left", toSide: "right", line: line(C.sky, 2), tail: { type: "arrow", width: "sm", length: "sm" } });

    const pin = box(s, 64, 452, 150, 70, { fill: C.gold, radius: 18 });
    text(s, "S03\nPIN orang tua", 76, 463, 126, 48, { size: 15, bold: true, color: C.navy, align: "center", valign: "middle" });
    const dashboard = box(s, 272, 424, 170, 70, { fill: C.mintPale, radius: 18, line: line(C.mint, 1.5) });
    text(s, "S11\nDashboard", 286, 435, 142, 48, { size: 15, bold: true, color: C.navy, align: "center", valign: "middle" });
    const report = box(s, 500, 424, 170, 70, { fill: C.mintPale, radius: 18, line: line(C.mint, 1.5) });
    text(s, "S12\nLaporan mingguan", 514, 435, 142, 48, { size: 15, bold: true, color: C.navy, align: "center", valign: "middle" });
    const settings = box(s, 386, 532, 170, 70, { fill: C.soft, radius: 18, line: line(C.line, 1.5) });
    text(s, "S13\nPengaturan", 400, 543, 142, 48, { size: 15, bold: true, color: C.navy, align: "center", valign: "middle" });
    s.shapes.connect(pin, dashboard, { kind: "straight", fromSide: "right", toSide: "left", line: line(C.gold, 2), tail: { type: "arrow", width: "sm", length: "sm" } });
    s.shapes.connect(dashboard, report, { kind: "straight", fromSide: "right", toSide: "left", line: line(C.mint, 2), tail: { type: "arrow", width: "sm", length: "sm" } });
    s.shapes.connect(dashboard, settings, { fromSide: "bottom", toSide: "top", line: line(C.mint, 2), tail: { type: "arrow", width: "sm", length: "sm" } });
    footer(s);
    note(s, "Arsitektur informasi MVP mencakup 13 layar inti dan memisahkan jalur anak dari jalur orang tua.");
  }

  // 05 — Journey
  {
    const s = makeSlide(pres);
    header(s, "Alur utama", "Tujuh langkah membawa keluarga dari masuk hingga refleksi", "Alur pertama harus dapat diselesaikan tanpa kebingungan dan tanpa jalan buntu.", 5);
    const items = [
      ["1", "Orang tua\nmasuk", C.sky],
      ["2", "Buat\nprofil", C.mint],
      ["3", "Asesmen\nringkas", C.coral],
      ["4", "Pilih\nmisi", C.gold],
      ["5", "Aktivitas\nlayar", C.sky],
      ["6", "Misi\ndunia nyata", C.mint],
      ["7", "Hadiah &\nrefleksi", C.gold],
    ];
    const pts = items.map((_, i) => ({ x: 100 + i * 172, y: 386 }));
    stepPath(s, pts, "#C9DAE3");
    items.forEach((it, i) => {
      circle(s, pts[i].x - 38, pts[i].y - 38, 76, it[2], { shadow: "shadow-sm" });
      text(s, it[0], pts[i].x - 38, pts[i].y - 38, 76, 76, { size: 23, bold: true, color: C.navy, align: "center", valign: "middle" });
      text(s, it[1], pts[i].x - 68, pts[i].y + 58, 136, 64, { size: 17, bold: true, color: C.navy, align: "center" });
    });
    box(s, 64, 566, 1152, 76, { fill: C.white, radius: 20, line: line(C.line, 1) });
    text(s, "Momen kunci", 88, 585, 150, 28, { size: 16, bold: true, color: C.navy, valign: "middle" });
    text(s, "Anak harus merasa “aku bisa” sebelum sesi berakhir; orang tua harus tahu langkah pendampingan berikutnya.", 246, 585, 924, 30, { size: 18, color: C.ink, valign: "middle" });
    footer(s);
    note(s, "Gunakan alur ini sebagai skenario utama prototype dan usability test.");
  }

  // 06 — Design system
  {
    const s = makeSlide(pres);
    header(s, "Sistem visual", "Warna dan bentuk membuat arah tindakan mudah dikenali", "Visual ramah anak, tetapi tetap tenang dan jelas bagi orang tua.", 6);
    text(s, "PALET WARNA", 64, 238, 260, 22, { size: 13, bold: true, color: C.muted });
    const swatches = [
      [C.navy, "Navy\nArah & kepercayaan", C.white],
      [C.sky, "Sky\nTindakan utama", C.navy],
      [C.mint, "Mint\nKemajuan", C.navy],
      [C.gold, "Gold\nHadiah", C.navy],
      [C.coral, "Coral\nPerhatian", C.navy],
    ];
    swatches.forEach((sw, i) => {
      box(s, 64 + i * 146, 276, 128, 118, { fill: sw[0], radius: 18 });
      text(s, sw[1], 76 + i * 146, 306, 104, 64, { size: 14, bold: true, color: sw[2], align: "center", valign: "middle" });
    });
    box(s, 824, 238, 392, 156, { fill: C.white, radius: 22, line: line(C.line, 1) });
    text(s, "Tipografi", 848, 262, 150, 26, { size: 16, bold: true, color: C.muted });
    text(s, "Judul ramah & tegas", 848, 302, 320, 44, { size: 28, bold: true, color: C.navy, face: FONT_DISPLAY });
    text(s, "Isi singkat, kalimat langsung, bahasa Indonesia sederhana.", 848, 352, 328, 28, { size: 16, color: C.ink });

    box(s, 64, 440, 354, 176, { fill: C.skyPale, radius: 22 });
    text(s, "SPASI & RADIUS", 88, 464, 220, 20, { size: 13, bold: true, color: C.muted });
    [8, 16, 24].forEach((n, i) => {
      box(s, 88 + i * 92, 510, 64, 64, { fill: C.white, radius: n, line: line(C.sky, 1.5) });
      text(s, String(n), 88 + i * 92, 528, 64, 28, { size: 16, bold: true, color: C.navy, align: "center", valign: "middle" });
    });
    box(s, 454, 440, 354, 176, { fill: C.mintPale, radius: 22 });
    text(s, "TARGET SENTUH", 478, 464, 220, 20, { size: 13, bold: true, color: C.muted });
    button(s, "LANJUT", 510, 510, 210, 64, C.mint, C.navy, { size: 18, radius: 18 });
    text(s, "Besar, tunggal, mudah dijangkau", 478, 584, 306, 20, { size: 14, color: C.muted, align: "center" });
    box(s, 844, 440, 372, 176, { fill: C.goldPale, radius: 22 });
    text(s, "SUARA MEREK", 868, 464, 220, 20, { size: 13, bold: true, color: C.muted });
    text(s, "“Ayo coba lagi.”", 868, 506, 300, 32, { size: 22, bold: true, color: C.navy });
    text(s, "Hangat, tidak menghakimi,\ndan memberi petunjuk konkret.", 868, 548, 300, 52, { size: 16, color: C.ink });
    footer(s);
    note(s, "Palet ini mengikuti identitas visual SETAPAK yang disepakati dalam Golden Blueprint.");
  }

  // 07 — Components
  {
    const s = makeSlide(pres);
    header(s, "Komponen inti", "Sedikit komponen membuat pengalaman konsisten", "Setiap komponen punya satu peran yang mudah dipahami anak maupun orang tua.", 7);
    box(s, 64, 242, 730, 372, { fill: C.white, radius: 24, line: line(C.line, 1) });
    text(s, "Contoh komponen", 90, 266, 300, 30, { size: 19, bold: true, color: C.navy });
    miniMissionCard(s, 90, 320, 322, "Cari yang Sama", "3–4 menit • Visual", C.skyPale, "1");
    miniMissionCard(s, 440, 320, 322, "Cerita Pendek", "4–5 menit • Bahasa", C.goldPale, "3");
    button(s, "MULAI MISI", 90, 446, 224, 58, C.sky, C.white, { size: 17 });
    button(s, "MINTA BANTUAN", 332, 446, 224, 58, C.white, C.navy, { size: 15, line: line(C.line, 1) });
    iconLabel(s, "A", 586, 446, 58, C.skyPale, C.sky, 17);
    progress(s, 90, 552, 322, 0.64, C.mint);
    chip(s, "SEDANG BERKEMBANG", 440, 540, 238, C.mintPale, C.success, { h: 36 });
    box(s, 836, 242, 380, 372, { fill: C.navy, radius: 24 });
    text(s, "Aturan penggunaan", 866, 272, 320, 34, { size: 23, bold: true, color: C.white, face: FONT_DISPLAY });
    const rules = [
      "Satu tombol utama per keadaan",
      "Bantuan selalu terlihat",
      "Progres tidak memakai nilai merah",
      "PIN melindungi ruang orang tua",
    ];
    rules.forEach((r, i) => {
      iconLabel(s, "✓", 866, 338 + i * 58, 30, i === 2 ? C.gold : C.mint, C.navy, 14);
      text(s, r, 910, 338 + i * 58, 270, 34, { size: 16, color: C.white, valign: "middle" });
    });
    footer(s);
    note(s, "Komponen dirancang reusable untuk mempercepat pembuatan prototype dan implementasi.");
  }

  // 08 — S01
  {
    const s = makeSlide(pres);
    header(s, "Layar S01", "Pembuka langsung mengenalkan rasa SETAPAK", "Tidak ada pilihan rumit; satu tindakan membawa orang tua masuk.", 8);
    const p = phone(s, 770, 218, 300, 440, { screen: C.skyPale });
    brandSteps(s, p.x + 68, p.y + 138, 0.85, false);
    wordmark(s, p.x + 48, p.y + 210, { w: 184, h: 44, size: 28 });
    text(s, "Belajar Bertahap,\nTumbuh Hebat", p.x + 42, p.y + 264, 194, 58, { size: 17, bold: true, color: C.navy, align: "center" });
    button(s, "MULAI", p.x + 40, p.y + 350, 200, 52, C.sky, C.white, { size: 17 });
    annotation(s, 1, "Janji produk", "Nama dan tagline muncul sebagai orientasi awal.", 64, 266, 470, C.sky);
    annotation(s, 2, "Satu jalan masuk", "Tombol utama besar; tidak ada keputusan tambahan.", 64, 370, 470, C.mint);
    annotation(s, 3, "Rasa tenang", "Animasi ringan boleh hadir, tanpa suara otomatis.", 64, 474, 470, C.gold);
    footer(s);
    note(s, "S01 adalah splash/intro. Durasi pendek dan tidak memutar suara otomatis.");
  }

  // 09 — S02
  {
    const s = makeSlide(pres);
    header(s, "Layar S02", "Masuk dan persetujuan dibingkai sebagai langkah orang tua", "Bahasa menjelaskan tujuan data sebelum persetujuan diberikan.", 9);
    const p = phone(s, 760, 216, 320, 446, { screen: C.white });
    phoneTopBar(s, p, "Akun orang tua", { center: true });
    text(s, "Selamat datang", p.x + 28, p.y + 82, p.w - 56, 36, { size: 24, bold: true, color: C.navy, align: "center" });
    text(s, "Simpan progres dan dampingi\nperjalanan belajar anak.", p.x + 28, p.y + 124, p.w - 56, 46, { size: 14, color: C.muted, align: "center" });
    box(s, p.x + 26, p.y + 196, p.w - 52, 48, { fill: C.soft, radius: 12 });
    text(s, "Email orang tua", p.x + 42, p.y + 210, p.w - 84, 20, { size: 13, color: C.muted });
    box(s, p.x + 26, p.y + 258, p.w - 52, 48, { fill: C.soft, radius: 12 });
    text(s, "Kata sandi", p.x + 42, p.y + 272, p.w - 84, 20, { size: 13, color: C.muted });
    box(s, p.x + 30, p.y + 322, 18, 18, { fill: C.white, radius: 4, line: line(C.sky, 2) });
    text(s, "Saya memahami data digunakan untuk\nmenyimpan profil dan progres belajar.", p.x + 58, p.y + 318, p.w - 84, 42, { size: 11.5, color: C.ink });
    button(s, "LANJUT", p.x + 26, p.y + 378, p.w - 52, 48, C.sky, C.white, { size: 15 });
    annotation(s, 1, "Konteks sebelum form", "Orang tua memahami manfaat akun terlebih dahulu.", 64, 268, 480, C.sky);
    annotation(s, 2, "Persetujuan eksplisit", "Jelaskan data minimum, tujuan, dan kendali pengguna.", 64, 382, 480, C.coral);
    annotation(s, 3, "Jalur pemulihan", "Lupa kata sandi dan bantuan tersedia di bawah layar.", 64, 496, 480, C.mint);
    footer(s);
    note(s, "Persetujuan harus eksplisit dan menggunakan bahasa yang mudah dipahami orang tua.");
  }

  // 10 — S03 + S04
  {
    const s = makeSlide(pres);
    header(s, "Layar S03–S04", "PIN melindungi ruang orang tua; profil tetap cepat dibuat", "Dua layar ini menandai pemisahan yang jelas antara kendali orang tua dan pengalaman anak.", 10);
    const p1 = phone(s, 120, 228, 286, 430, { screen: C.goldPale });
    phoneTopBar(s, p1, "Ruang orang tua", { center: true });
    iconLabel(s, "PIN", p1.x + 82, p1.y + 88, 102, C.gold, C.navy, 21);
    text(s, "Masukkan PIN", p1.x + 34, p1.y + 210, p1.w - 68, 34, { size: 23, bold: true, color: C.navy, align: "center" });
    text(s, "Agar pengaturan tetap aman", p1.x + 34, p1.y + 252, p1.w - 68, 24, { size: 13, color: C.muted, align: "center" });
    for (let i = 0; i < 4; i += 1) circle(s, p1.x + 64 + i * 38, p1.y + 308, 16, i < 2 ? C.navy : C.white, { line: line(C.navy, 1.5) });

    const p2 = phone(s, 512, 228, 286, 430, { screen: C.white });
    phoneTopBar(s, p2, "Profil anak", { back: true });
    circle(s, p2.x + 86, p2.y + 74, 84, C.skyPale, { line: line(C.sky, 1.5) });
    text(s, "A", p2.x + 86, p2.y + 77, 84, 78, { size: 34, bold: true, color: C.sky, align: "center", valign: "middle" });
    box(s, p2.x + 24, p2.y + 178, p2.w - 48, 46, { fill: C.soft, radius: 12 });
    text(s, "Nama panggilan", p2.x + 40, p2.y + 191, p2.w - 80, 18, { size: 13, color: C.muted });
    text(s, "Usia", p2.x + 26, p2.y + 246, 90, 22, { size: 13, bold: true, color: C.navy });
    ["4", "5", "6"].forEach((age, i) => chip(s, age, p2.x + 24 + i * 70, p2.y + 278, 54, i === 0 ? C.sky : C.soft, i === 0 ? C.white : C.navy, { h: 42, size: 15 }));
    button(s, "SIMPAN PROFIL", p2.x + 24, p2.y + 352, p2.w - 48, 48, C.mint, C.navy, { size: 14 });

    box(s, 864, 268, 352, 322, { fill: C.navy, radius: 24 });
    text(s, "Keputusan desain", 892, 296, 292, 30, { size: 22, bold: true, color: C.white, face: FONT_DISPLAY });
    const decisions = [
      "PIN 4 digit, bukan sandi akun",
      "Profil memakai nama panggilan",
      "Usia dipilih, bukan tanggal lahir",
      "Avatar opsional dan non-foto",
    ];
    decisions.forEach((d, i) => {
      iconLabel(s, String(i + 1), 892, 350 + i * 54, 28, i === 0 ? C.gold : C.mint, C.navy, 12);
      text(s, d, 934, 350 + i * 54, 242, 34, { size: 15, color: C.white, valign: "middle" });
    });
    footer(s);
    note(s, "Data profil anak diminimalkan: nama panggilan, rentang usia, dan avatar non-foto.");
  }

  // 11 — S05
  {
    const s = makeSlide(pres);
    header(s, "Layar S05", "Asesmen awal terasa seperti permainan singkat", "Hasil memetakan titik mulai; bukan memberi label atau nilai pada anak.", 11);
    const p = phone(s, 790, 218, 292, 440, { screen: C.coralPale });
    phoneTopBar(s, p, "Yuk, coba!", { audio: true });
    chip(s, "1 DARI 4", p.x + 20, p.y + 74, 82, C.white, C.coral, { h: 28, size: 11 });
    text(s, "Mana yang sama?", p.x + 28, p.y + 118, p.w - 56, 38, { size: 23, bold: true, color: C.navy, align: "center" });
    iconLabel(s, "A", p.x + 38, p.y + 190, 76, C.white, C.navy, 26);
    iconLabel(s, "B", p.x + 132, p.y + 190, 76, C.white, C.navy, 26);
    iconLabel(s, "A", p.x + 85, p.y + 286, 76, C.sky, C.white, 26);
    progress(s, p.x + 34, p.y + 388, p.w - 68, 0.25, C.coral);
    annotation(s, 1, "Empat micro-task", "Visual, motorik, bahasa reseptif, dan bunyi awal.", 64, 260, 510, C.coral);
    annotation(s, 2, "Tanpa skor", "Sistem menyimpan sinyal kemampuan, bukan angka untuk anak.", 64, 374, 510, C.mint);
    annotation(s, 3, "Bisa dilewati", "Orang tua dapat berhenti bila anak tidak nyaman.", 64, 488, 510, C.gold);
    footer(s);
    note(s, "Asesmen awal menggunakan tugas sederhana dan hasilnya hanya memengaruhi rekomendasi titik mulai.", ["https://repositori.kemendikdasmen.go.id/33597/"]);
  }

  // 12 — S06
  {
    const s = makeSlide(pres);
    header(s, "Layar S06", "Beranda anak hanya menampilkan keputusan yang diperlukan", "Satu misi rekomendasi menjadi fokus; progres lain tetap terlihat sebagai konteks.", 12);
    const p = phone(s, 764, 214, 320, 450, { screen: C.skyPale });
    text(s, "Halo, Aira!", p.x + 22, p.y + 36, 150, 28, { size: 21, bold: true, color: C.navy });
    iconLabel(s, "A", p.x + p.w - 56, p.y + 28, 38, C.white, C.sky, 14);
    box(s, p.x + 22, p.y + 88, p.w - 44, 176, { fill: C.white, radius: 22, shadow: "shadow-sm" });
    chip(s, "MISI HARI INI", p.x + 42, p.y + 108, 112, C.goldPale, C.navy, { h: 26, size: 10 });
    text(s, "Cari yang Sama", p.x + 42, p.y + 150, p.w - 84, 32, { size: 22, bold: true, color: C.navy });
    text(s, "Latih perhatian visual\n± 3 menit", p.x + 42, p.y + 190, p.w - 84, 42, { size: 13, color: C.muted });
    button(s, "MULAI", p.x + 42, p.y + 230, p.w - 84, 44, C.sky, C.white, { size: 14 });
    text(s, "Perjalananmu", p.x + 22, p.y + 298, 150, 24, { size: 16, bold: true, color: C.navy });
    progress(s, p.x + 22, p.y + 334, p.w - 44, 0.32, C.mint);
    text(s, "4 dari 12 langkah", p.x + 22, p.y + 352, p.w - 44, 20, { size: 11.5, color: C.muted });
    button(s, "LIHAT PETA", p.x + 22, p.y + 388, p.w - 44, 42, C.white, C.navy, { size: 13, line: line(C.line, 1) });
    annotation(s, 1, "Fokus harian", "Rekomendasi utama mengurangi pilihan berlebih.", 64, 266, 510, C.sky);
    annotation(s, 2, "Durasi transparan", "Anak dan orang tua tahu sesi akan singkat.", 64, 380, 510, C.gold);
    annotation(s, 3, "Peta sebagai konteks", "Peta tersedia, tetapi tidak mengalahkan misi utama.", 64, 494, 510, C.mint);
    footer(s);
    note(s, "Beranda anak mengutamakan satu misi rekomendasi dan satu CTA.");
  }

  // 13 — S07
  {
    const s = makeSlide(pres);
    header(s, "Layar S07", "Peta SETAPAK mengubah progres menjadi perjalanan", "Node berikutnya jelas, node mendatang terlihat, dan node terkunci tidak terasa menghukum.", 13);
    const p = phone(s, 760, 214, 324, 450, { screen: C.white });
    phoneTopBar(s, p, "Peta SETAPAK", { back: true });
    const pts = [
      { x: p.x + 70, y: p.y + 360 },
      { x: p.x + 178, y: p.y + 300 },
      { x: p.x + 96, y: p.y + 226 },
      { x: p.x + 198, y: p.y + 158 },
      { x: p.x + 122, y: p.y + 90 },
    ];
    stepPath(s, pts, "#CADCE6");
    const fills = [C.mint, C.mint, C.sky, C.soft, C.soft];
    const labels = ["✓", "✓", "3", "4", "5"];
    pts.forEach((pt, i) => {
      circle(s, pt.x - 30, pt.y - 30, 60, fills[i], { line: i > 2 ? line(C.line, 1) : line(C.transparent, 0), shadow: i === 2 ? "shadow-md" : undefined });
      text(s, labels[i], pt.x - 30, pt.y - 30, 60, 60, { size: 19, bold: true, color: i > 2 ? C.muted : C.navy, align: "center", valign: "middle" });
    });
    chip(s, "LANGKAH BERIKUTNYA", p.x + 58, p.y + 405, 170, C.skyPale, C.sky, { h: 28, size: 10 });
    annotation(s, 1, "Jalur tidak linear kaku", "Rekomendasi mengarahkan, tetapi orang tua bisa mengulang.", 64, 260, 520, C.sky);
    annotation(s, 2, "Terkunci dengan lembut", "Gunakan warna netral dan alasan yang positif.", 64, 382, 520, C.gold);
    annotation(s, 3, "Capaian menetap", "Langkah selesai tetap bisa dimainkan kembali.", 64, 504, 520, C.mint);
    footer(s);
    note(s, "Peta adalah metafora progres. Hindari leaderboard atau perbandingan antar-anak.");
  }

  // 14 — S08 states
  {
    const s = makeSlide(pres);
    header(s, "Layar S08", "Mesin aktivitas memiliki empat keadaan yang selalu dapat diprediksi", "Normal, bantuan, berhasil, dan jeda memakai struktur yang sama agar anak tidak kehilangan orientasi.", 14);
    const states = [
      { x: 64, label: "NORMAL", fill: C.skyPale, title: "Pilih yang sama", action: "A  B  A", btn: "PILIH", accent: C.sky },
      { x: 360, label: "BANTUAN", fill: C.goldPale, title: "Lihat contoh", action: "A  →  A", btn: "COBA LAGI", accent: C.gold },
      { x: 656, label: "BERHASIL", fill: C.mintPale, title: "Hebat!", action: "★  +1", btn: "LANJUT", accent: C.mint },
      { x: 952, label: "JEDA", fill: C.soft, title: "Istirahat?", action: "Tarik napas", btn: "KEMBALI", accent: C.navy },
    ];
    states.forEach((st) => {
      const p = phone(s, st.x, 246, 252, 372, { screen: st.fill, shadow: "shadow-sm" });
      chip(s, st.label, p.x + 18, p.y + 40, p.w - 36, C.white, st.accent, { h: 26, size: 10 });
      text(s, st.title, p.x + 22, p.y + 100, p.w - 44, 40, { size: 21, bold: true, color: C.navy, align: "center" });
      box(s, p.x + 22, p.y + 162, p.w - 44, 84, { fill: C.white, radius: 18 });
      text(s, st.action, p.x + 32, p.y + 184, p.w - 64, 38, { size: 22, bold: true, color: C.navy, align: "center", valign: "middle" });
      button(s, st.btn, p.x + 24, p.y + 286, p.w - 48, 44, st.accent, st.accent === C.navy ? C.white : C.navy, { size: 13 });
    });
    footer(s);
    note(s, "State machine ini menjadi acuan komponen Activity Engine untuk semua misi layar.");
  }

  // 15 — S09
  {
    const s = makeSlide(pres);
    header(s, "Layar S09", "Misi dunia nyata memindahkan belajar dari layar ke rumah", "Instruksi anak singkat; detail pendampingan tersedia bagi orang tua.", 15);
    const p = phone(s, 790, 218, 292, 440, { screen: C.goldPale });
    phoneTopBar(s, p, "Misi nyata", { back: true, audio: true });
    iconLabel(s, "3", p.x + 88, p.y + 82, 86, C.gold, C.navy, 24);
    text(s, "Cari 3 benda\nberwarna biru", p.x + 32, p.y + 194, p.w - 64, 70, { size: 24, bold: true, color: C.navy, align: "center" });
    text(s, "Lihat di sekitarmu.\nAjak orang tua, ya.", p.x + 36, p.y + 272, p.w - 72, 46, { size: 14, color: C.ink, align: "center" });
    button(s, "SUDAH SELESAI", p.x + 28, p.y + 364, p.w - 56, 48, C.mint, C.navy, { size: 14 });
    text(s, "POLA PENDAMPINGAN", 64, 260, 500, 22, { size: 13, bold: true, color: C.muted });
    const steps = [
      ["1", "Anak melihat instruksi", C.skyPale],
      ["2", "Orang tua mendampingi", C.goldPale],
      ["3", "Anak menandai selesai", C.mintPale],
    ];
    steps.forEach((it, i) => {
      box(s, 64, 306 + i * 92, 500, 70, { fill: it[2], radius: 18 });
      iconLabel(s, it[0], 82, 323 + i * 92, 36, i === 1 ? C.gold : (i === 2 ? C.mint : C.sky), C.navy, 14);
      text(s, it[1], 138, 322 + i * 92, 394, 38, { size: 18, bold: true, color: C.navy, valign: "middle" });
    });
    footer(s);
    note(s, "Misi nyata mengurangi waktu layar dan memperkuat co-play bersama orang tua.", ["https://www.who.int/publications/i/item/9789241550536", "https://publications.aap.org/aapnews/news/12960/Policy-addresses-how-to-help-parents-manage-young"]);
  }

  // 16 — S10
  {
    const s = makeSlide(pres);
    header(s, "Layar S10", "Hadiah menutup sesi dengan rasa berhasil dan satu refleksi", "Penguatan berfokus pada usaha dan proses, bukan sekadar benar atau salah.", 16);
    const p = phone(s, 770, 214, 314, 450, { screen: C.mintPale });
    [ [p.x + 28, p.y + 76, 18, C.gold], [p.x + 212, p.y + 90, 14, C.coral], [p.x + 52, p.y + 170, 12, C.sky], [p.x + 220, p.y + 188, 18, C.gold] ].forEach((a) => circle(s, a[0], a[1], a[2], a[3]));
    text(s, "★", p.x + 80, p.y + 70, 120, 120, { size: 70, bold: true, color: C.gold, align: "center", valign: "middle" });
    text(s, "Hebat, Aira!", p.x + 38, p.y + 202, p.w - 76, 38, { size: 25, bold: true, color: C.navy, align: "center" });
    text(s, "Kamu menyelesaikan\nCari yang Sama", p.x + 42, p.y + 250, p.w - 84, 46, { size: 15, color: C.ink, align: "center" });
    chip(s, "+ 1 LANGKAH", p.x + 72, p.y + 314, p.w - 144, C.white, C.success, { h: 34, size: 12 });
    button(s, "SELESAI", p.x + 28, p.y + 380, p.w - 56, 46, C.mint, C.navy, { size: 14 });
    annotation(s, 1, "Rayakan usaha", "Gunakan kalimat spesifik: mencoba, mendengar, mengamati.", 64, 266, 506, C.mint);
    annotation(s, 2, "Hadiah ringan", "Bintang dan progres mendukung perjalanan, bukan kompetisi.", 64, 386, 506, C.gold);
    annotation(s, 3, "Refleksi orang tua", "Satu pertanyaan singkat muncul setelah ruang anak ditutup.", 64, 506, 506, C.sky);
    footer(s);
    note(s, "Reward bersifat intrinsik dan progresif; tidak ada leaderboard atau perbandingan.");
  }

  // 17 — S11
  {
    const s = makeSlide(pres);
    header(s, "Layar S11", "Dashboard menerjemahkan aktivitas menjadi langkah pendampingan", "Orang tua melihat pola perkembangan dan tindakan berikutnya, bukan tumpukan angka.", 17);
    box(s, 64, 234, 1152, 386, { fill: C.white, radius: 24, line: line(C.line, 1), shadow: "shadow-sm" });
    text(s, "Ringkasan Aira", 92, 258, 320, 32, { size: 23, bold: true, color: C.navy });
    chip(s, "MINGGU INI", 1016, 256, 158, C.skyPale, C.sky, { h: 30, size: 11 });
    box(s, 92, 312, 246, 124, { fill: C.mintPale, radius: 18 });
    text(s, "4", 116, 330, 92, 58, { size: 44, bold: true, color: C.success, face: FONT_DISPLAY });
    text(s, "misi selesai", 116, 390, 170, 24, { size: 15, color: C.ink });
    box(s, 362, 312, 246, 124, { fill: C.skyPale, radius: 18 });
    text(s, "18 mnt", 386, 330, 180, 58, { size: 35, bold: true, color: C.sky, face: FONT_DISPLAY });
    text(s, "aktivitas terpandu", 386, 390, 180, 24, { size: 15, color: C.ink });
    box(s, 632, 312, 246, 124, { fill: C.goldPale, radius: 18 });
    text(s, "3", 656, 330, 90, 58, { size: 44, bold: true, color: C.navy, face: FONT_DISPLAY });
    text(s, "misi dunia nyata", 656, 390, 190, 24, { size: 15, color: C.ink });
    box(s, 902, 312, 272, 124, { fill: C.coralPale, radius: 18 });
    text(s, "Konsisten", 926, 342, 224, 34, { size: 24, bold: true, color: C.coral, face: FONT_DISPLAY });
    text(s, "ritme belajar", 926, 390, 200, 24, { size: 15, color: C.ink });

    text(s, "Area perkembangan", 92, 474, 300, 26, { size: 17, bold: true, color: C.navy });
    const tracks = [
      ["Perhatian visual", 0.72, C.sky],
      ["Motorik halus", 0.56, C.coral],
      ["Bahasa & cerita", 0.64, C.gold],
    ];
    tracks.forEach((tr, i) => {
      text(s, tr[0], 92, 516 + i * 38, 180, 20, { size: 14, color: C.ink });
      progress(s, 280, 520 + i * 38, 310, tr[1], tr[2]);
    });
    box(s, 650, 474, 524, 108, { fill: C.navy, radius: 18 });
    text(s, "Rekomendasi berikutnya", 674, 492, 260, 24, { size: 14, bold: true, color: C.gold });
    text(s, "Ulangi “Cerita Pendek” dan ajak Aira\nmenyebutkan dua tokoh yang diingat.", 674, 526, 454, 44, { size: 16, color: C.white });
    footer(s);
    note(s, "Dashboard berfokus pada tren kualitatif dan rekomendasi yang dapat dilakukan orang tua.");
  }

  // 18 — S12
  {
    const s = makeSlide(pres);
    header(s, "Layar S12", "Laporan mingguan merangkum cerita perkembangan", "Format satu halaman membuat progres mudah dibaca, disimpan, atau dibahas bersama pendidik.", 18);
    box(s, 168, 232, 592, 410, { fill: C.white, radius: 16, line: line(C.line, 1), shadow: "shadow-md" });
    wordmark(s, 200, 254, { w: 180, h: 34, size: 22 });
    text(s, "Laporan Mingguan Aira", 200, 306, 500, 34, { size: 26, bold: true, color: C.navy, face: FONT_DISPLAY });
    text(s, "20–26 Juli 2026", 200, 346, 300, 24, { size: 14, color: C.muted });
    box(s, 200, 390, 528, 78, { fill: C.mintPale, radius: 16 });
    text(s, "Yang paling terlihat", 220, 405, 220, 20, { size: 13, bold: true, color: C.success });
    text(s, "Aira semakin konsisten mengikuti instruksi dua langkah.", 220, 434, 470, 24, { size: 16, bold: true, color: C.navy });
    text(s, "Aktivitas minggu ini", 200, 500, 240, 24, { size: 16, bold: true, color: C.navy });
    ["4 misi selesai", "3 aktivitas nyata", "18 menit terpandu"].forEach((it, i) => chip(s, it, 200 + i * 172, 538, 154, [C.skyPale, C.goldPale, C.mintPale][i], C.navy, { h: 34, size: 11 }));
    text(s, "Saran pekan depan: ulangi cerita dan lanjutkan pola bunyi awal.", 200, 594, 500, 24, { size: 14, color: C.ink });

    box(s, 824, 270, 328, 260, { fill: C.navy, radius: 24 });
    text(s, "Ringkas, bukan rapor", 852, 300, 272, 38, { size: 23, bold: true, color: C.white, face: FONT_DISPLAY });
    text(s, "• soroti perubahan\n• gunakan bahasa positif\n• berikan satu saran\n• hindari ranking", 852, 360, 250, 130, { size: 17, color: C.white });
    button(s, "SIMPAN PDF", 850, 552, 142, 48, C.sky, C.white, { size: 13 });
    button(s, "BAGIKAN", 1008, 552, 142, 48, C.white, C.navy, { size: 13 });
    footer(s);
    note(s, "Laporan satu halaman menyajikan ringkasan kualitatif dan tindakan sederhana.");
  }

  // 19 — S13
  {
    const s = makeSlide(pres);
    header(s, "Layar S13", "Privasi dan kendali diletakkan di tempat yang mudah ditemukan", "Pengaturan menggunakan bahasa manfaat, bukan istilah teknis.", 19);
    const p = phone(s, 770, 214, 318, 450, { screen: C.white });
    phoneTopBar(s, p, "Pengaturan", { back: true });
    const rows = [
      ["Profil anak", "Nama, usia, avatar"],
      ["Waktu belajar", "Pengingat & jeda"],
      ["Audio", "Suara instruksi"],
      ["Data & privasi", "Unduh atau hapus"],
      ["Bantuan", "Panduan orang tua"],
    ];
    rows.forEach((r, i) => {
      box(s, p.x + 20, p.y + 74 + i * 62, p.w - 40, 52, { fill: i === 3 ? C.coralPale : C.soft, radius: 12 });
      text(s, r[0], p.x + 34, p.y + 83 + i * 62, 160, 20, { size: 13.5, bold: true, color: C.navy });
      text(s, r[1], p.x + 34, p.y + 104 + i * 62, 180, 16, { size: 10.5, color: C.muted });
      text(s, "›", p.x + p.w - 54, p.y + 87 + i * 62, 22, 22, { size: 20, bold: true, color: C.muted, align: "right" });
    });
    annotation(s, 1, "Data minimum", "Nama panggilan, rentang usia, progres, dan pengaturan.", 64, 258, 520, C.sky);
    annotation(s, 2, "Kontrol nyata", "Unduh dan hapus data dapat dilakukan tanpa menghubungi admin.", 64, 378, 520, C.coral);
    annotation(s, 3, "Tanpa foto anak", "Avatar ilustrasi menjadi pilihan standar MVP.", 64, 498, 520, C.gold);
    footer(s);
    note(s, "Pengaturan privasi harus menyediakan akses, unduh, dan hapus data secara jelas.");
  }

  // 20 — Mission 1
  {
    const s = makeSlide(pres);
    header(s, "Misi 01", "Cari yang Sama melatih perhatian visual tanpa beban membaca", "Aktivitas pertama harus dapat dipahami melalui contoh dan audio.", 20);
    chip(s, "3–4 MENIT", 64, 232, 116, C.skyPale, C.sky, { h: 32, size: 11 });
    chip(s, "PERHATIAN VISUAL", 192, 232, 174, C.mintPale, C.success, { h: 32, size: 11 });
    box(s, 64, 286, 666, 326, { fill: C.skyPale, radius: 26 });
    text(s, "Pilih gambar yang sama dengan contoh", 92, 312, 610, 32, { size: 22, bold: true, color: C.navy, align: "center" });
    box(s, 308, 368, 176, 96, { fill: C.white, radius: 20, line: line(C.sky, 2) });
    text(s, "▲ ●", 328, 392, 136, 44, { size: 30, bold: true, color: C.navy, align: "center", valign: "middle" });
    const choices = [["▲ ●", C.mintPale], ["● ▲", C.white], ["▲ ▲", C.white]];
    choices.forEach((ch, i) => {
      box(s, 104 + i * 198, 500, 170, 78, { fill: ch[1], radius: 18, line: line(i === 0 ? C.mint : C.line, i === 0 ? 2 : 1) });
      text(s, ch[0], 120 + i * 198, 518, 138, 42, { size: 25, bold: true, color: C.navy, align: "center", valign: "middle" });
    });
    box(s, 774, 286, 442, 326, { fill: C.white, radius: 24, line: line(C.line, 1) });
    text(s, "Instruksi\nAudio + contoh animasi singkat\n\nRespon benar\nSorot hijau, pujian proses, lanjut\n\nRespon belum tepat\nTidak ada silang merah; ulangi contoh\n\nSinyal tersimpan\nAkurasi dan kebutuhan bantuan", 802, 366, 360, 210, { size: 16, color: C.ink });
    specPanelTitle(s, 798, 306, 394);
    footer(s);
    note(s, "Misi 1 mengukur perhatian visual secara ringan. Tidak menampilkan skor kepada anak.");
  }

  // 21 — Mission 2
  {
    const s = makeSlide(pres);
    header(s, "Misi 02", "Ikuti Jejak menghubungkan gerak tangan dan urutan", "Jejak cukup lebar untuk jari kecil dan tetap berhasil meski tidak presisi sempurna.", 21);
    chip(s, "3–4 MENIT", 64, 232, 116, C.coralPale, C.coral, { h: 32, size: 11 });
    chip(s, "MOTORIK HALUS", 192, 232, 160, C.goldPale, C.navy, { h: 32, size: 11 });
    box(s, 64, 286, 666, 326, { fill: C.coralPale, radius: 26 });
    text(s, "Tarik dari titik awal ke bintang", 92, 312, 610, 32, { size: 22, bold: true, color: C.navy, align: "center" });
    const pathPts = [
      { x: 144, y: 526 },
      { x: 242, y: 438 },
      { x: 352, y: 520 },
      { x: 468, y: 412 },
      { x: 602, y: 482 },
    ];
    stepPath(s, pathPts, "#F5B0A9");
    pathPts.forEach((pt, i) => {
      circle(s, pt.x - 12, pt.y - 12, 24, i === 0 ? C.sky : C.white, { line: line(C.coral, 2) });
    });
    text(s, "★", 574, 434, 56, 56, { size: 38, bold: true, color: C.gold, align: "center", valign: "middle" });
    box(s, 774, 286, 442, 326, { fill: C.white, radius: 24, line: line(C.line, 1) });
    text(s, "Instruksi\nIkuti jalur sampai bintang\n\nToleransi\nJejak lebar; deviasi kecil tetap diterima\n\nBantuan\nJalur menyala dari titik terakhir\n\nSinyal tersimpan\nSelesai, durasi, jumlah bantuan", 802, 366, 360, 210, { size: 16, color: C.ink });
    specPanelTitle(s, 798, 306, 394);
    footer(s);
    note(s, "Misi 2 mengutamakan rasa berhasil dan koordinasi tangan-mata, bukan presisi.");
  }

  // 22 — Mission 3
  {
    const s = makeSlide(pres);
    header(s, "Misi 03", "Cerita Pendek melatih mendengar dan mengingat", "Anak mendengar cerita sangat singkat lalu memilih jawaban berbasis gambar.", 22);
    chip(s, "4–5 MENIT", 64, 232, 116, C.goldPale, C.navy, { h: 32, size: 11 });
    chip(s, "BAHASA & CERITA", 192, 232, 164, C.skyPale, C.sky, { h: 32, size: 11 });
    box(s, 64, 286, 666, 326, { fill: C.goldPale, radius: 26 });
    iconLabel(s, "A", 92, 312, 52, C.sky, C.white, 17);
    text(s, "Dengarkan cerita", 160, 320, 480, 30, { size: 22, bold: true, color: C.navy });
    box(s, 92, 376, 586, 78, { fill: C.white, radius: 18 });
    text(s, "“Lala membawa payung kuning saat hujan.”", 118, 394, 534, 42, { size: 19, color: C.navy, align: "center", valign: "middle" });
    text(s, "Payung Lala warna apa?", 92, 478, 586, 30, { size: 20, bold: true, color: C.navy, align: "center" });
    ["BIRU", "KUNING", "HIJAU"].forEach((it, i) => button(s, it, 104 + i * 190, 536, 166, 48, i === 1 ? C.gold : C.white, C.navy, { size: 14, line: line(i === 1 ? C.gold : C.line, 1) }));
    box(s, 774, 286, 442, 326, { fill: C.white, radius: 24, line: line(C.line, 1) });
    text(s, "Instruksi\nDengar cerita, lalu pilih gambar\n\nKontrol audio\nPutar ulang selalu tersedia\n\nBantuan\nPertanyaan dipendekkan, bukan dijawabkan\n\nSinyal tersimpan\nPutar ulang, jawaban, bantuan", 802, 366, 360, 210, { size: 16, color: C.ink });
    specPanelTitle(s, 798, 306, 394);
    footer(s);
    note(s, "Misi 3 menggunakan audio dan jawaban visual agar tidak bergantung pada kemampuan membaca.");
  }

  // 23 — Mission 4
  {
    const s = makeSlide(pres);
    header(s, "Misi 04", "Bunyi Pertama mengenalkan kesadaran fonologis", "Anak mencocokkan bunyi awal dengan gambar, bukan mengeja kata.", 23);
    chip(s, "3–4 MENIT", 64, 232, 116, C.mintPale, C.success, { h: 32, size: 11 });
    chip(s, "KESADARAN BUNYI", 192, 232, 186, C.coralPale, C.coral, { h: 32, size: 11 });
    box(s, 64, 286, 666, 326, { fill: C.mintPale, radius: 26 });
    text(s, "Mana yang dimulai dengan bunyi /b/?", 92, 312, 610, 32, { size: 22, bold: true, color: C.navy, align: "center" });
    iconLabel(s, "A", 308, 362, 92, C.sky, C.white, 25);
    const pics = [["BOLA", "●"], ["IKAN", "◇"], ["MATA", "◉"]];
    pics.forEach((it, i) => {
      box(s, 94 + i * 198, 486, 174, 96, { fill: i === 0 ? C.white : "#F7FBFD", radius: 20, line: line(i === 0 ? C.mint : C.line, i === 0 ? 2 : 1) });
      text(s, it[1], 108 + i * 198, 497, 146, 44, { size: 30, bold: true, color: i === 0 ? C.sky : C.navy, align: "center", valign: "middle" });
      text(s, it[0], 108 + i * 198, 546, 146, 22, { size: 13, bold: true, color: C.navy, align: "center" });
    });
    box(s, 774, 286, 442, 326, { fill: C.white, radius: 24, line: line(C.line, 1) });
    text(s, "Instruksi\nDengar bunyi, pilih gambar\n\nAudio\nBunyi dapat diputar ulang tanpa batas\n\nBantuan\nUcapkan bunyi lebih lambat + contoh lain\n\nSinyal tersimpan\nPilihan, putar ulang, bantuan", 802, 366, 360, 210, { size: 16, color: C.ink });
    specPanelTitle(s, 798, 306, 394);
    footer(s);
    note(s, "Misi 4 menilai kesadaran bunyi awal tanpa menuntut anak membaca atau mengeja.");
  }

  // 24 — Acceptance and next
  {
    const s = makeSlide(pres, C.navy);
    text(s, "LANGKAH BERIKUTNYA", 64, 52, 360, 22, { size: 13, bold: true, color: C.gold });
    text(s, "Wireframe siap naik menjadi prototype klik", 64, 88, 1070, 62, { size: 40, bold: true, color: C.white, face: FONT_DISPLAY, valign: "middle" });
    text(s, "Prototype harus lulus tiga gerbang sebelum coding MVP dimulai.", 64, 158, 900, 32, { size: 19, color: "#CFE0EA" });
    const gates = [
      { x: 64, n: "01", t: "Alur", b: "Orang tua menyelesaikan onboarding; anak menyelesaikan satu misi tanpa jalan buntu.", fill: C.sky },
      { x: 436, n: "02", t: "Kejelasan", b: "CTA utama, bantuan audio, PIN, dan progres dipahami tanpa penjelasan tambahan.", fill: C.mint },
      { x: 808, n: "03", t: "Kenyamanan", b: "Bahasa, durasi, feedback, dan visual terasa aman bagi anak usia 4–5 tahun.", fill: C.gold },
    ];
    gates.forEach((g) => {
      box(s, g.x, 238, 332, 222, { fill: C.white, radius: 24 });
      iconLabel(s, g.n, g.x + 24, 262, 52, g.fill, C.navy, 16);
      text(s, g.t, g.x + 24, 330, 284, 32, { size: 25, bold: true, color: C.navy, face: FONT_DISPLAY });
      text(s, g.b, g.x + 24, 378, 284, 62, { size: 15, color: C.ink });
    });
    box(s, 64, 506, 1076, 104, { fill: "#1B537B", radius: 22 });
    text(s, "Sprint berikutnya", 90, 528, 220, 26, { size: 15, bold: true, color: C.gold });
    text(s, "Bangun prototype klik 13 layar + 4 misi → uji dengan 3–5 orang tua → revisi → kunci UI kit untuk coding.", 90, 564, 1004, 30, { size: 20, bold: true, color: C.white });
    brandSteps(s, 1120, 610, 0.65, true);
    text(s, "SETAPAK • UI/UX WIREFRAME PACK v1", 64, 682, 420, 16, { size: 10, color: "#88AFC7" });
    text(s, "24", 1182, 52, 34, 22, { size: 13, color: "#88AFC7", align: "right" });
    note(s, "Keputusan yang diminta: setujui arah wireframe untuk dilanjutkan ke prototype klik.");
  }

  for (const [index, slide] of pres.slides.items.entries()) {
    const stem = `slide-${String(index + 1).padStart(2, "0")}`;
    const png = await pres.export({ slide, format: "png", scale: 1 });
    await writeBlob(path.join(OUT_DIR, `${stem}.png`), png);
    const layout = await slide.export({ format: "layout" });
    await fs.writeFile(path.join(OUT_DIR, `${stem}.layout.json`), await layout.text());
  }

  const montage = await pres.export({ format: "webp", montage: true, scale: 1 });
  await writeBlob(path.join(OUT_DIR, "deck-montage.webp"), montage);

  const pptx = await PresentationFile.exportPptx(pres);
  await pptx.save(FINAL_PPTX);

  console.log(`Created ${FINAL_PPTX}`);
  console.log(`Slides: ${pres.slides.items.length}`);
}

build().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
