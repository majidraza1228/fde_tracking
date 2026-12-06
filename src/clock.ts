/** The only place in src/ allowed to read the wall clock. Everything else takes a Clock. */
export type Clock = () => Date;

export const systemClock: Clock = () => new Date();
