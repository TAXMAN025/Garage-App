import { JOB_CODE_ALPHABET, JOB_CODE_PATTERN, newJobCode } from './job-code.js';

describe('newJobCode', () => {
  it('makes GRG- plus 5 readable characters', () => {
    for (let i = 0; i < 500; i++) expect(newJobCode()).toMatch(JOB_CODE_PATTERN);
  });

  it('never uses look-alike characters', () => {
    for (const c of '01ILOU') expect(JOB_CODE_ALPHABET).not.toContain(c);
  });

  it('fits the 12-char code column', () => {
    expect(newJobCode().length).toBeLessThanOrEqual(12);
  });

  it('is driven by the random source', () => {
    expect(newJobCode(() => 0)).toBe('GRG-22222');
    expect(newJobCode((n) => n - 1)).toBe('GRG-ZZZZZ');
  });
});
