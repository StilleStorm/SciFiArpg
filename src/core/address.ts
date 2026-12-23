/** What the end of the address asks for (`#plotno`, `#pouczenia+plotno`): ways of running the game that only tests and measurements use. */
export const asked = (word: string): boolean => location.hash.slice(1).split('+').includes(word);
