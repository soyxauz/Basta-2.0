import { CLASICAS_CARDS } from './clasicas';
import { CREATIVAS_CARDS } from './creativas';
import { CULTURA_POP_CARDS } from './culturaPop';
import { DIFICILES_CARDS } from './dificiles';
import { MEDICINA_CARDS } from './medicina';
import type { BastaCard, SectionOption } from '../types';

export const BASE_DECK: BastaCard[] = [
  ...CLASICAS_CARDS,
  ...CREATIVAS_CARDS,
  ...CULTURA_POP_CARDS,
  ...DIFICILES_CARDS,
  ...MEDICINA_CARDS,
];

export const BASE_SECTIONS: SectionOption[] = [
  { id: 'all', label: 'Todas' },
  { id: 'clasicas', label: 'Clásicas' },
  { id: 'creativas', label: 'Creativas y TikTok' },
  { id: 'cultura-pop', label: 'Cultura Pop' },
  { id: 'dificiles', label: 'Retos Difíciles' },
  { id: 'medicina', label: 'Medicina' },
  { id: 'personalizadas', label: 'Personalizadas' },
];
