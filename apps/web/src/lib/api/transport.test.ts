import { afterEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { createTransport } from './transport';

/** Un transport « cookie » : aucune identification à joindre, aucune reprise de session. */
function transport() {
  return createTransport({
    base: 'http://api.test/v1',
    domainPrefix: '',
    credentials: { kind: 'cookie' },
    assertPath: () => undefined,
  });
}

const JSON_OK = (corps: unknown) =>
  new Response(JSON.stringify(corps), { status: 200, headers: { 'content-type': 'application/json' } });
const LIMITE = (secondes: string | null) =>
  new Response(JSON.stringify({ error: { code: 'RATE_LIMITED', message: 'Patientez', details: {} } }), {
    status: 429,
    headers: secondes === null ? {} : { 'retry-after': secondes },
  });

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('transport — limite de débit (429)', () => {
  it('rejoue UNE fois une lecture refusée, après Retry-After', async () => {
    vi.useFakeTimers();
    const fetchMock = vi.fn().mockResolvedValueOnce(LIMITE('1')).mockResolvedValueOnce(JSON_OK({ ok: true }));
    vi.stubGlobal('fetch', fetchMock);

    const resultat = transport().request('GET', '/x', z.object({ ok: z.boolean() }));
    await vi.advanceTimersByTimeAsync(2_000);

    await expect(resultat).resolves.toEqual({ ok: true });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('ne rejoue PAS une écriture refusée', async () => {
    const fetchMock = vi.fn().mockResolvedValue(LIMITE('1'));
    vi.stubGlobal('fetch', fetchMock);

    await expect(transport().request('POST', '/x', z.void(), { body: {} })).rejects.toMatchObject({ status: 429 });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('ne patiente pas au-delà de la borne : une limite à l’heure remonte tout de suite', async () => {
    const fetchMock = vi.fn().mockResolvedValue(LIMITE('3600'));
    vi.stubGlobal('fetch', fetchMock);

    await expect(transport().request('GET', '/x', z.void())).rejects.toMatchObject({ status: 429 });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('remonte l’erreur si le second essai est lui aussi refusé (un seul rejeu)', async () => {
    vi.useFakeTimers();
    const fetchMock = vi.fn().mockResolvedValue(LIMITE('1'));
    vi.stubGlobal('fetch', fetchMock);

    const resultat = transport().request('GET', '/x', z.void());
    const verdict = expect(resultat).rejects.toMatchObject({ status: 429 });
    await vi.advanceTimersByTimeAsync(5_000);

    await verdict;
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});

describe('transport — lectures identiques en vol', () => {
  it('partage une seule requête entre deux lectures simultanées du même chemin', async () => {
    const fetchMock = vi.fn().mockImplementation(() => Promise.resolve(JSON_OK({ n: 1 })));
    vi.stubGlobal('fetch', fetchMock);
    const t = transport();

    const [a, b] = await Promise.all([
      t.request('GET', '/compteurs', z.object({ n: z.number() })),
      t.request('GET', '/compteurs', z.object({ n: z.number() })),
    ]);

    expect(a).toEqual({ n: 1 });
    expect(b).toEqual({ n: 1 });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('relit ensuite : la lecture partagée est libérée dès qu’elle se termine', async () => {
    const fetchMock = vi.fn().mockImplementation(() => Promise.resolve(JSON_OK({ n: 1 })));
    vi.stubGlobal('fetch', fetchMock);
    const t = transport();

    await t.request('GET', '/compteurs', z.object({ n: z.number() }));
    await t.request('GET', '/compteurs', z.object({ n: z.number() }));

    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('ne partage pas une lecture annulable ni une écriture', async () => {
    const fetchMock = vi.fn().mockImplementation(() => Promise.resolve(JSON_OK({ n: 1 })));
    vi.stubGlobal('fetch', fetchMock);
    const t = transport();
    const controle = new AbortController();

    await Promise.all([
      t.request('GET', '/x', z.object({ n: z.number() }), { signal: controle.signal }),
      t.request('GET', '/x', z.object({ n: z.number() }), { signal: controle.signal }),
    ]);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
