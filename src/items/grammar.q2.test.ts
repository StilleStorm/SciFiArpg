/**
 * Q2 bug hunt (i18n): item name assembly (ITEMS 3.1, DESIGN 11). joinName puts the adjectives after the noun in roll order.
 * Two adjective affixes carry their own prepositional complement ("zgodny z regulaminem", "wycofany z obiegu", the unwanted
 * "zsynchronizowany z chmurą"); rolled first, they put a plain adjective after the complement, where it reads as if it
 * belonged to the complement's noun: "kabel różny zgodny z regulaminem markowy".
 */
import { describe, expect, it } from 'vitest';
import { pluralCategory } from '../i18n';
import { NBSP } from '../i18n/typography';
import { affixesOf, nameItem } from './grammar';
import { BASES_BY_ID } from './bases';

const plain = (s: string): string => s.split(NBSP).join(' ');

describe('Q2 item names', () => {
  it.fails('Q2-420 an adjective with a complement stands after the plain adjectives', () => {
    const base = BASES_BY_ID.get('kabel');
    expect(base?.gender).toBe('m'); // setup
    if (!base) return;
    const name = plain(nameItem(base, affixesOf(['zgodny', 'markowy'])));
    expect(name).toBe('kabel różny markowy zgodny z regulaminem'); // actual: 'kabel różny zgodny z regulaminem markowy'
  });

  it('contract: agreement follows the base gender, plurale tantum included (szelki, słuchawki)', () => {
    const name = (id: string, affixes: string[]): string => {
      const b = BASES_BY_ID.get(id);
      return b ? plain(nameItem(b, affixesOf(affixes))) : '';
    };
    expect(name('szelki', ['markowy'])).toBe('szelki regulowane markowe');
    expect(name('pieczatka', ['markowy'])).toBe('pieczątka serwisowa markowa');
    expect(name('liczydlo', ['markowy'])).toBe('liczydło markowe');
    expect(name('kabel', ['markowy', 'probny'])).toBe('kabel różny markowy w wersji próbnej');
  });

  it('contract: Polish plural categories for the integers the game prints', () => {
    const cat = (ns: number[]): string[] => ns.map((n) => pluralCategory(n));
    expect(cat([0, 1, 2, 4, 5, 11, 12, 14, 21, 22, 24, 25, 101, 102, 112, 114, 122, 1001])).toEqual([
      'many', 'one', 'few', 'few', 'many', 'many', 'many', 'many', 'many', 'few', 'few', 'many', 'many', 'few', 'many', 'many', 'few', 'many',
    ]);
    expect(cat([-1, -2, -5])).toEqual(['one', 'few', 'many']);
  });
});
