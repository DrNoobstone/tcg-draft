import { Card, CardPool } from '@/types/card';

const CARD_LIST_URL = 'https://itschotsch.github.io/tcg-maker/tcg-arena/card-list-dev.json';

export async function fetchCards(): Promise<Card[]> {
  const response = await fetch(CARD_LIST_URL);
  if (!response.ok) {
    throw new Error('Failed to fetch card list');
  }
  const data = await response.json();
  // The data is an object keyed by ID
  return Object.values(data) as Card[];
}

export function groupCardsByRarity(cards: Card[]): CardPool {
  return {
    Common: cards.filter(c => c.rarity === 'Common'),
    Uncommon: cards.filter(c => c.rarity === 'Uncommon'),
    Rare: cards.filter(c => c.rarity === 'Rare' || c.rarity === 'Mythic'),
  };
}

export function generatePack(pool: CardPool): Card[] {
  const pack: Card[] = [];
  const packIds = new Set<string>();

  const getRandomFromPool = (cards: Card[], count: number) => {
    const selected: Card[] = [];
    const available = [...cards];
    
    while (selected.length < count && available.length > 0) {
      const index = Math.floor(Math.random() * available.length);
      const card = available[index];
      if (!packIds.has(card.id)) {
        selected.push(card);
        packIds.add(card.id);
      }
      available.splice(index, 1);
    }
    return selected;
  };

  pack.push(...getRandomFromPool(pool.Common, 8));
  pack.push(...getRandomFromPool(pool.Uncommon, 5));
  pack.push(...getRandomFromPool(pool.Rare, 2));

  return pack;
}

export function generateSession(): Card[] {
  // This needs the pool, so we'll likely call this from a component after fetching
  return [];
}
