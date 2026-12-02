import { redirect } from 'next/navigation';

/** LOGEMENT MIS EN PAUSE (2026-12-02) — voir `services/logement/page.tsx`. */
export default function AnnonceLogementPage(): never {
  redirect('/services/emploi');
}
