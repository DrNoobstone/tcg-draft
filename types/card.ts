export type Rarity = 'Common' | 'Uncommon' | 'Rare' | 'Mythic';
export type ElementType = 'Aeris' | 'Ignis' | 'Aqua' | 'Terra' | 'Magica';
export type CardType = 'Charakter' | 'Ereignis' | 'Manifestation';

export interface Card {
  id: string;
  name: string;
  type: CardType;
  cost: number;
  Element: ElementType;
  rarity: Rarity;
  face: {
    front: {
      name: string;
      type: string;
      cost: number;
      image: string;
    };
  };
}

export interface CardPool {
  Common: Card[];
  Uncommon: Card[];
  Rare: Card[];
}
