import { randomInt } from 'node:crypto';

/** No 0/O, 1/I/L, U: easy to read out on a support call. */
export const JOB_CODE_ALPHABET = '23456789ABCDEFGHJKMNPQRSTVWXYZ';
export const JOB_CODE_PATTERN = /^GRG-[23456789ABCDEFGHJKMNPQRSTVWXYZ]{5}$/;

/** Human job code like GRG-24A7K (30^5 ≈ 24M combinations; the DB unique index catches clashes). */
export function newJobCode(rand: (max: number) => number = randomInt): string {
  let s = '';
  for (let i = 0; i < 5; i++) s += JOB_CODE_ALPHABET[rand(JOB_CODE_ALPHABET.length)];
  return `GRG-${s}`;
}
