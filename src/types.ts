export type CardSide = 'blue' | 'red';

export type BaseSection =
  | 'clasicas'
  | 'creativas'
  | 'cultura-pop'
  | 'dificiles'
  | 'medicina'
  | 'personalizadas';

export type CardSection = BaseSection | (string & {});

export type CardGenre =
  | 'Esenciales'
  | 'Comida y Bebida'
  | 'Hogar y Objetos'
  | 'Animales y Naturaleza'
  | 'Lugares y Viajes'
  | 'Personas y Oficios'
  | 'Humor y Caos'
  | 'TikTok y Vida Real'
  | 'Relaciones y Citas'
  | 'Cine y Series'
  | 'Música'
  | 'Gaming y Anime'
  | 'Internet y Famosos'
  | 'Geografía e Historia'
  | 'Ciencia y Saber'
  | 'Retos y Gramática'
  | 'Anatomía'
  | 'Histología y Embriología'
  | 'Fisiología y Bioquímica'
  | 'Semiología y Clínica'
  | 'Patología'
  | 'Farmacología'
  | 'Microbiología e Inmunología'
  | 'Cirugía y Urgencias'
  | 'Personalizada'
  | (string & {});

export interface BastaCard {
  id: string;
  number: number;
  prompt: string;
  section: CardSection;
  sectionLabel: string;
  genre: CardGenre;
  side: CardSide;
  source?: string;
  isCustom?: boolean;
  createdAt?: number;
}

export type PlayMode = 'random' | 'winner';

export interface HistoryEntry {
  uid: string;
  cardId: string;
  number: number;
  prompt: string;
  sectionLabel: string;
  genre: string;
  side: CardSide;
  mode: PlayMode;
  timestamp: number;
  isCustom?: boolean;
}

export interface SectionOption {
  id: string;
  label: string;
  isCustomSection?: boolean;
}
