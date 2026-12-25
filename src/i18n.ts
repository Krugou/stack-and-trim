export type Language = 'en' | 'fi';

const en = {
  description: 'A hypnotic, minimalist isometric timing game. Drop the block, trim the edge, climb.',
  stage: 'Isometric tower of blocks',
  start: 'Tap, click or press Space',
  restart: 'Tap to stack again',
  mute: 'Mute sound',
  perfect: 'Perfect',
  newBest: 'New personal best',
  resetScores: 'Reset scores',
  resetConfirm: 'Reset your personal best?',
  best: (height: number) => `Personal best ${height}`,
  gameOver: (height: number) => `Game over. Height ${height}.`,
};

export type Messages = typeof en;

const fi: Messages = {
  description: 'Hypnoottinen ja pelkistetty ajoituspeli. Pudota palikka, leikkaa reuna ja rakenna korkeammalle.',
  stage: 'Isometrinen palikkatorni',
  start: 'Napauta, klikkaa tai paina välilyöntiä',
  restart: 'Napauta ja pinoa uudelleen',
  mute: 'Mykistä äänet',
  perfect: 'Täydellinen',
  newBest: 'Uusi oma ennätys',
  resetScores: 'Nollaa tulokset',
  resetConfirm: 'Nollataanko oma ennätyksesi?',
  best: (height) => `Oma ennätys ${height}`,
  gameOver: (height) => `Peli päättyi. Korkeus ${height}.`,
};

export const messages: Record<Language, Messages> = { en, fi };

/** The saved choice wins, then the first supported browser language, then English. */
export function pickLanguage(saved: string | null, preferred: readonly string[]): Language {
  for (const tag of [saved, ...preferred]) {
    const code = tag?.toLowerCase().split('-')[0];
    if (code === 'en' || code === 'fi') return code;
  }
  return 'en';
}
