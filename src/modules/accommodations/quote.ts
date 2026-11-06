// Mensagem de cotação montada só no navegador: modelo fixo, sem IA e sem enviar nada ao PertoDali.

// "AAAA-MM-DD" do <input type="date"> em dia UTC; null se a data não existir (ex.: 30/02).
function parseDay(iso: string) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return null;
  const t = Date.UTC(+m[1], +m[2] - 1, +m[3]);
  return new Date(t).getUTCDate() === +m[3] ? t : null;
}

const br = (iso: string) => iso.split("-").reverse().join("/");
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export const MAX_GUESTS = 50;

// "Hoje" no calendário de Brasília, no mesmo formato do <input type="date">.
export const todayInBrazil = (now = new Date()) => now.toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });

export function quoteMessage({ name, checkIn, checkOut, guests }: { name: string; checkIn: string; checkOut: string; guests: number }, now = new Date()) {
  const start = parseDay(checkIn);
  const end = parseDay(checkOut);
  if (start == null || end == null || end <= start || !Number.isInteger(guests) || guests < 1 || guests > MAX_GUESTS) return null;
  if (start < parseDay(todayInBrazil(now))!) return null;
  const nights = Math.round((end - start) / 864e5);
  return `Olá! Encontrei ${name} no PertoDali e gostaria de saber o preço e a disponibilidade para ${plural(guests, "hóspede", "hóspedes")}, com entrada em ${br(checkIn)} e saída em ${br(checkOut)} (${plural(nights, "noite", "noites")}). Obrigado!`;
}

// wa.me pede o número com o país: DDD + número (10 ou 11 dígitos) ganha o 55.
export function whatsappUrl(phone: string, text: string) {
  let digits = phone.replace(/\D/g, "").replace(/^0+/, "");
  if (digits.length === 10 || digits.length === 11) digits = `55${digits}`;
  if (!/^55\d{10,11}$/.test(digits)) return null;
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}
