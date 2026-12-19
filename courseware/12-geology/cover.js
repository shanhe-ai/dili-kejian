import { Valley, stable, uplift, WIDE } from './valley.js';
export const coverValley = () => new Valley({ phases: [stable(WIDE[0]), uplift(), stable(WIDE[1]), uplift(), stable(WIDE[2]), uplift(), stable(WIDE[3])] });
