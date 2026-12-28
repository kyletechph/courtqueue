import type { Format } from '../data/types';

export const time = (iso: string | number) => new Date(iso).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
export const day = (iso: string) => new Date(iso).toLocaleDateString('en-US', { weekday: 'short' });
export const dayNumber = (iso: string) => new Date(iso).getDate();
export const longDay = (iso: string) => new Date(iso).toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' });
export const sameDay = (a: string | number | Date, b: string | number | Date) => new Date(a).toDateString() === new Date(b).toDateString();
export function ago(iso: string) {
  const m = Math.round((Date.now() - Date.parse(iso)) / 60000);
  if (m < 1) return 'Just now';
  if (m < 60) return `${m} min ago`;
  if (sameDay(iso, Date.now())) return time(iso);
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}
export const place = (n: number) => (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th');
export const peso = (n: number) => (n ? `P${n.toLocaleString('en-US')}` : 'Free');
export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
export const sportName = { badminton: 'Badminton', pickleball: 'Pickleball' } as const;
export const formats: { id: Format; title: string; about: string }[] = [
  { id: 'winners_losers', title: 'Winners and losers', about: 'Winners play winners. Losers play losers.' },
  { id: 'mix', title: 'Mix partners', about: 'Everyone gets a new partner each game.' },
  { id: 'fixed', title: 'Fixed pairs', about: 'Keep the same partner all session.' },
  { id: 'stay_on', title: 'Winners stay on', about: 'Winners keep the court. Losers rejoin the line.' },
];
/** Turns 0917 555 0142 into +639175550142. Returns null if it is not a PH mobile number. */
export function phMobile(raw: string) {
  const n = raw.replace(/[^\d]/g, '').replace(/^(63|0)/, '');
  return /^9\d{9}$/.test(n) ? `+63${n}` : null;
}
