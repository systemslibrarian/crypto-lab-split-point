import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('literature accuracy contracts', () => {
  it('keeps one-key privacy computational and two-key reconstruction explicit', () => {
    const readme = readFileSync('README.md', 'utf8');
    expect(readme).toContain('DPF security definition hides α from a server holding one key');
    expect(readme).toContain('Both keys together reconstruct the point function and reveal α');
    expect(readme).not.toContain('information-theoretic DPF privacy');
  });

  it('separates verifiable client-key admissibility from server-answer integrity', () => {
    const html = readFileSync('index.html', 'utf8');
    expect(html).toContain('checks whether the client’s keys share a function from the allowed family');
    expect(html).toContain('Assurance about what each server actually returned is a separate goal');
  });

  it('states the basic PIR baseline per record and per server', () => {
    const html = readFileSync('index.html', 'utf8');
    const readme = readFileSync('README.md', 'utf8');
    expect(html).toContain('sends one bit per record to each server');
    expect(readme).toContain('one bit per record per server');
  });

  it('keeps generic answer reconstruction strict without claiming authentication', () => {
    const client = readFileSync('src/pir/client.ts', 'utf8');
    expect(client).toContain('one matching non-zero length');
    expect(client).toContain('verifiable PIR can authenticate answers before reconstruct()');
  });
});
