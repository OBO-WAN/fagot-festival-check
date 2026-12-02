import { makeCsv } from './organizer-data';

export const CHARLA_TOPICS = [
  { value: 'first-aid', label: 'Primeros auxilios para el fagot: cómo detectar un problema y qué puedes hacer ante una emergencia.' },
  { value: 'common-problems', label: 'Problemas habituales: llaves, fugas de aire y notas que no responden.' },
  { value: 'other', label: 'Otro tema (puedes describirlo abajo).' },
] as const;

// Retain the meaning of earlier answers without offering these choices again.
const LEGACY_CHARLA_TOPICS = [
  { value: 'maintenance', label: 'Limpieza y mantenimiento cotidiano del fagot.' },
  { value: 'reeds-bocals', label: 'Cañas y tudeles: cómo influyen en la respuesta del instrumento.' },
  { value: 'comfort', label: 'Correas, apoyos y accesorios para tocar con más comodidad.' },
  { value: 'choosing-instrument', label: 'Qué revisar al elegir o comprar un fagot.' },
] as const;
const knownTopics = [...CHARLA_TOPICS, ...LEGACY_CHARLA_TOPICS];

export interface CharlaResponse {
  id: string;
  createdAt: string;
  topics: string[];
  question: string;
}

export function validTopics(value: unknown): value is string[] {
  return topicsMatch(value, CHARLA_TOPICS);
}

function topicsMatch(value: unknown, options: readonly { value: string }[]): value is string[] {
  return Array.isArray(value) && value.length >= 1 && value.length <= 2 &&
    new Set(value).size === value.length &&
    value.every(topic => options.some(option => option.value === topic));
}

export function normalizeCharlaResponse(row: Record<string, unknown>): CharlaResponse {
  if (!topicsMatch(row['topics'], knownTopics) || typeof row['question'] !== 'string' || [...row['question']].length > 1000) {
    throw new Error('Unexpected poll response data');
  }
  return { id: String(row['id']), createdAt: String(row['created_at']), topics: [...row['topics']], question: row['question'] };
}

export function charlaTotals(responses: CharlaResponse[]) {
  return knownTopics.flatMap(topic => {
    const votes = responses.filter(row => row.topics.includes(topic.value)).length;
    const current = CHARLA_TOPICS.some(option => option.value === topic.value);
    if (!current && !votes) return [];
    return [{ ...topic, label: current ? topic.label : `${topic.label} (opción anterior)`, votes,
      percentage: responses.length ? Math.round(votes * 100 / responses.length) : 0 }];
  }).sort((a, b) => b.votes - a.votes);
}

export function charlaCsv(responses: CharlaResponse[]): string {
  return makeCsv([
    ['Referencia', 'Fecha de envío', 'Temas elegidos', 'Duda o necesidad concreta'],
    ...responses.map(row => [row.id, row.createdAt,
      row.topics.map(value => knownTopics.find(topic => topic.value === value)?.label ?? value).join('\n'), row.question]),
  ]);
}
