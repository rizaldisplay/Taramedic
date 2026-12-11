/** Validasi format & check digit LOINC (Mod 10) di sisi klien; backend tetap memvalidasi. */
export function loincValid(code: string): boolean {
  const m = /^(\d{1,5})-(\d)$/.exec(code);
  if (!m) return false;
  let sum = 0;
  let double = true;
  for (let i = m[1].length - 1; i >= 0; i--) {
    let d = Number(m[1][i]);
    if (double) {
      d *= 2;
      d = Math.floor(d / 10) + (d % 10);
    }
    sum += d;
    double = !double;
  }
  return (10 - (sum % 10)) % 10 === Number(m[2]);
}
