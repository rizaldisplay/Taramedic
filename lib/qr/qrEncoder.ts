/**
 * Encoder QR Code minimal tanpa dependensi (ISO/IEC 18004): mode byte, koreksi galat M,
 * versi 1–6 (≤106 byte). Cukup untuk kode pairing perangkat & URL pendek.
 * Diadaptasi dari algoritma referensi Project Nayuki (MIT).
 */

const ECC_PER_BLOCK_M = [-1, 10, 16, 26, 18, 24, 16];
const BLOCKS_M = [-1, 1, 1, 1, 2, 2, 4];
const VERSI_MAKS = 6;

const bit = (x: number, i: number) => ((x >>> i) & 1) !== 0;

function rawDataModules(ver: number): number {
  let r = (16 * ver + 128) * ver + 64;
  if (ver >= 2) {
    const n = Math.floor(ver / 7) + 2;
    r -= (25 * n - 10) * n - 55;
    if (ver >= 7) r -= 36;
  }
  return r;
}

const dataCodewords = (ver: number) => Math.floor(rawDataModules(ver) / 8) - ECC_PER_BLOCK_M[ver] * BLOCKS_M[ver];

function gfMul(x: number, y: number): number {
  let z = 0;
  for (let i = 7; i >= 0; i--) {
    z = (z << 1) ^ ((z >>> 7) * 0x11d);
    z ^= ((y >>> i) & 1) * x;
  }
  return z & 0xff;
}

function rsDivisor(degree: number): number[] {
  const r = new Array<number>(degree).fill(0);
  r[degree - 1] = 1;
  let root = 1;
  for (let i = 0; i < degree; i++) {
    for (let j = 0; j < r.length; j++) {
      r[j] = gfMul(r[j], root);
      if (j + 1 < r.length) r[j] ^= r[j + 1];
    }
    root = gfMul(root, 0x02);
  }
  return r;
}

function rsRemainder(data: number[], divisor: number[]): number[] {
  const r = divisor.map(() => 0);
  for (const b of data) {
    const f = b ^ (r.shift() as number);
    r.push(0);
    divisor.forEach((c, i) => (r[i] ^= gfMul(c, f)));
  }
  return r;
}

function alignmentPositions(ver: number, size: number): number[] {
  if (ver === 1) return [];
  const n = Math.floor(ver / 7) + 2;
  const step = Math.ceil((ver * 4 + 4) / (n * 2 - 2)) * 2;
  const r = [6];
  for (let pos = size - 7; r.length < n; pos -= step) r.splice(1, 0, pos);
  return r;
}

/** Matriks modul (true = gelap). Melempar galat bila data terlalu panjang. */
export function encodeQr(text: string): boolean[][] {
  const bytes = Array.from(new TextEncoder().encode(text));
  let ver = 1;
  while (ver <= VERSI_MAKS && 4 + 8 + bytes.length * 8 > dataCodewords(ver) * 8) ver++;
  if (ver > VERSI_MAKS) throw new Error('Teks terlalu panjang untuk QR.');

  // --- bit data: mode byte (0100), jumlah karakter (8 bit untuk versi 1–9), isi, terminator, padding
  const bits: number[] = [];
  const tulis = (v: number, n: number) => {
    for (let i = n - 1; i >= 0; i--) bits.push((v >>> i) & 1);
  };
  tulis(0b0100, 4);
  tulis(bytes.length, 8);
  bytes.forEach((b) => tulis(b, 8));
  const kapasitas = dataCodewords(ver) * 8;
  tulis(0, Math.min(4, kapasitas - bits.length));
  tulis(0, (8 - (bits.length % 8)) % 8);
  for (let pad = 0xec; bits.length < kapasitas; pad ^= 0xec ^ 0x11) tulis(pad, 8);
  const data: number[] = [];
  for (let i = 0; i < bits.length; i += 8) data.push(bits.slice(i, i + 8).reduce((a, b) => (a << 1) | b, 0));

  // --- ECC + interleave
  const nBlok = BLOCKS_M[ver];
  const eccLen = ECC_PER_BLOCK_M[ver];
  const raw = Math.floor(rawDataModules(ver) / 8);
  const nPendek = nBlok - (raw % nBlok);
  const panjangPendek = Math.floor(raw / nBlok);
  const div = rsDivisor(eccLen);
  const blok: number[][] = [];
  for (let i = 0, k = 0; i < nBlok; i++) {
    const dat = data.slice(k, k + panjangPendek - eccLen + (i < nPendek ? 0 : 1));
    k += dat.length;
    const ecc = rsRemainder(dat, div);
    if (i < nPendek) dat.push(0);
    blok.push(dat.concat(ecc));
  }
  const kodeword: number[] = [];
  for (let i = 0; i < blok[0].length; i++) {
    blok.forEach((b, j) => {
      if (i !== panjangPendek - eccLen || j >= nPendek) kodeword.push(b[i]);
    });
  }

  // --- matriks
  const size = ver * 4 + 17;
  const m: boolean[][] = Array.from({ length: size }, () => new Array<boolean>(size).fill(false));
  const fungsi: boolean[][] = Array.from({ length: size }, () => new Array<boolean>(size).fill(false));
  const set = (x: number, y: number, gelap: boolean) => {
    m[y][x] = gelap;
    fungsi[y][x] = true;
  };

  for (let i = 0; i < size; i++) {
    set(6, i, i % 2 === 0);
    set(i, 6, i % 2 === 0);
  }
  const finder = (cx: number, cy: number) => {
    for (let dy = -4; dy <= 4; dy++)
      for (let dx = -4; dx <= 4; dx++) {
        const d = Math.max(Math.abs(dx), Math.abs(dy));
        const x = cx + dx;
        const y = cy + dy;
        if (x >= 0 && x < size && y >= 0 && y < size) set(x, y, d !== 2 && d !== 4);
      }
  };
  finder(3, 3);
  finder(size - 4, 3);
  finder(3, size - 4);

  const al = alignmentPositions(ver, size);
  al.forEach((ay, i) =>
    al.forEach((ax, j) => {
      if ((i === 0 && j === 0) || (i === 0 && j === al.length - 1) || (i === al.length - 1 && j === 0)) return;
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(ax + dx, ay + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
    }),
  );

  const formatBits = (mask: number) => {
    const d = (0 << 3) | mask; // ECL M = 00
    let rem = d;
    for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
    const b = ((d << 10) | rem) ^ 0x5412;
    for (let i = 0; i <= 5; i++) set(8, i, bit(b, i));
    set(8, 7, bit(b, 6));
    set(8, 8, bit(b, 7));
    set(7, 8, bit(b, 8));
    for (let i = 9; i < 15; i++) set(14 - i, 8, bit(b, i));
    for (let i = 0; i < 8; i++) set(size - 1 - i, 8, bit(b, i));
    for (let i = 8; i < 15; i++) set(8, size - 15 + i, bit(b, i));
    set(8, size - 8, true);
  };
  formatBits(0);

  let i = 0;
  for (let kanan = size - 1; kanan >= 1; kanan -= 2) {
    if (kanan === 6) kanan = 5;
    for (let v = 0; v < size; v++)
      for (let j = 0; j < 2; j++) {
        const x = kanan - j;
        const naik = ((kanan + 1) & 2) === 0;
        const y = naik ? size - 1 - v : v;
        if (!fungsi[y][x] && i < kodeword.length * 8) {
          m[y][x] = bit(kodeword[i >>> 3], 7 - (i & 7));
          i++;
        }
      }
  }

  const balik = (mask: number) => {
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        let inv: boolean;
        switch (mask) {
          case 0: inv = (x + y) % 2 === 0; break;
          case 1: inv = y % 2 === 0; break;
          case 2: inv = x % 3 === 0; break;
          case 3: inv = (x + y) % 3 === 0; break;
          case 4: inv = (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0; break;
          case 5: inv = ((x * y) % 2) + ((x * y) % 3) === 0; break;
          case 6: inv = (((x * y) % 2) + ((x * y) % 3)) % 2 === 0; break;
          default: inv = (((x + y) % 2) + ((x * y) % 3)) % 2 === 0;
        }
        if (!fungsi[y][x] && inv) m[y][x] = !m[y][x];
      }
  };

  // Penalti sederhana (deret ≥5, blok 2×2, keseimbangan) untuk memilih mask.
  const penalti = () => {
    let p = 0;
    let gelap = 0;
    for (let a = 0; a < size; a++) {
      let rH = 1;
      let rV = 1;
      for (let b = 1; b < size; b++) {
        if (m[a][b] === m[a][b - 1]) rH++;
        else {
          if (rH >= 5) p += rH - 2;
          rH = 1;
        }
        if (m[b][a] === m[b - 1][a]) rV++;
        else {
          if (rV >= 5) p += rV - 2;
          rV = 1;
        }
      }
      if (rH >= 5) p += rH - 2;
      if (rV >= 5) p += rV - 2;
    }
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        if (m[y][x]) gelap++;
        if (x < size - 1 && y < size - 1 && m[y][x] === m[y][x + 1] && m[y][x] === m[y + 1][x] && m[y][x] === m[y + 1][x + 1]) p += 3;
      }
    p += Math.floor(Math.abs(gelap * 20 - size * size * 10) / (size * size)) * 10;
    return p;
  };

  let terbaik = 0;
  let minP = Infinity;
  for (let mask = 0; mask < 8; mask++) {
    balik(mask);
    formatBits(mask);
    const p = penalti();
    if (p < minP) {
      minP = p;
      terbaik = mask;
    }
    balik(mask);
  }
  balik(terbaik);
  formatBits(terbaik);
  return m;
}

/** Jalur SVG (satu path) untuk matriks QR, dengan zona tenang 4 modul. */
export function qrSvgPath(m: boolean[][], tepi = 4): { path: string; ukuran: number } {
  let path = '';
  m.forEach((baris, y) =>
    baris.forEach((gelap, x) => {
      if (gelap) path += `M${x + tepi} ${y + tepi}h1v1h-1z`;
    }),
  );
  return { path, ukuran: m.length + tepi * 2 };
}
