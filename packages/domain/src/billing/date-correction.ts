/** Oy o'qish qatori: `gross` — kreditdan oldingi narx, `credit` — qo'llangan BR-5/9 krediti. */
export interface TuitionLine {
  gross: bigint;
  credit: bigint;
}

export interface TuitionCorrection {
  /** Hisobda yozilgani; qator yo'q yoki bekor qilingan — 0/0. */
  written: TuitionLine;
  /** Qoida bo'yicha (BR-3, BR-4, Q-103) eski sanalar bilan. */
  before: TuitionLine;
  /** Xuddi shu qoida yangi sanalar bilan. */
  after: TuitionLine;
  /** Shu oyning to'liq narxi (chegirma bilan). */
  full: bigint;
  /** T-539: shu guruh kreditidan o'quvchining boshqa guruhi qatorida allaqachon berilgani. */
  elsewhere?: bigint;
}

export interface CorrectedTuition extends TuitionLine {
  /** Yozilgan summa hozirgi narx/chegirmadagidan farq qilgan — yangi summa hozirgisi bo'yicha. */
  repriced: boolean;
}

const clamp = (v: bigint, max: bigint) => (v < 0n ? 0n : v > max ? max : v);

function correctedGross({ written, before, after, full }: TuitionCorrection): bigint {
  // Sana bu oyga ta'sir qilmaydi — narx keyin o'zgargan bo'lsa ham tegilmaydi.
  if (before.gross === after.gross) return written.gross;
  // Oy ataylab yozilmagan (Q-94: tizimdan oldin to'langan) yoki qo'lda kiritilgan (T-145 eski qarz).
  if (before.gross > 0n && written.gross === 0n) return 0n;
  if (before.gross === 0n && written.gross > 0n) return written.gross;
  // Oy qisman bo'lishi kerak edi, lekin to'liq olingan (direktor qarori, T-525) — to'liqligicha.
  if (after.gross > 0n && written.gross !== before.gross && written.gross === full) return full;
  return after.gross;
}

/**
 * Yangi yozilgan oy — kredit to'liq; borida — faqat sana tufayli o'zgargan qismi. Ko'paysa —
 * boshqa guruh qatoriga o'tib ketgani ayriladi: bitta kredit ikki marta berilmaydi (T-539).
 */
function correctedCredit({ written, before, after, elsewhere = 0n }: TuitionCorrection): bigint {
  const credit =
    written.gross === 0n ? after.credit : written.credit + after.credit - before.credit;
  if (credit <= written.credit) return credit;
  const left = after.credit - elsewhere;
  const limited = left < credit ? left : credit;
  return limited > written.credit ? limited : written.credit;
}

/**
 * T-537: kelgan/ketgan sana tuzatilganda oy qatori qancha bo'lishi. Qoida farqi qo'llanadi: sana
 * ta'sir qilmagan oy so'mma-so'm o'zgarmaydi. Sof funksiya — ko'rib chiqish va saqlash bir xil.
 */
export function correctTuition(c: TuitionCorrection): CorrectedTuition {
  const gross = correctedGross(c);
  return {
    gross,
    credit: clamp(correctedCredit(c), gross),
    repriced:
      gross !== c.written.gross && c.written.gross > 0n && c.written.gross !== c.before.gross,
  };
}

export interface AllocationPart {
  paymentId: string;
  amount: bigint;
}

/**
 * Qator to'langanidan pastga tushsa, ortiqcha taqsimot bo'shaydi (avans bo'ladi). `parts` — oxirgi
 * to'lovdan boshlab: avval u bo'shaydi, birinchi to'lov o'z oyida qoladi. Qaytaradi: yangi summalar.
 */
export function releaseExcess(parts: readonly AllocationPart[], excess: bigint): AllocationPart[] {
  let left = excess;
  const changed: AllocationPart[] = [];
  for (const p of parts) {
    if (left <= 0n) break;
    const take = p.amount < left ? p.amount : left;
    left -= take;
    changed.push({ paymentId: p.paymentId, amount: p.amount - take });
  }
  return changed;
}
