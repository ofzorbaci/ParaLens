import { afterEach, describe, expect, it, vi } from 'vitest';

const body = {
  rates: {
    '2020-03-12': { TRY: 7, USD: 1.1, GBP: 0.88 },
    '2020-03-13': { TRY: 6.985, USD: 1.1104, GBP: 0.8907 },
    '2020-03-16': { TRY: 7.2, USD: 1.12, GBP: 0.9 },
  },
};

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

describe('exchange rates', () => {
  it('asks the same address whatever the purchase date or currency, and only once', async () => {
    const fetch = vi.fn(async (_url: string) => new Response(JSON.stringify(body)));
    vi.stubGlobal('fetch', fetch);
    const { fetchTryRate, fetchTryRateSeries } = await import('../fx');

    // 14 March 2020 was a Saturday: Friday's rate counts.
    expect(await fetchTryRate('usd', '2020-03-14')).toBeCloseTo(6.2905, 4);
    expect(await fetchTryRate('eur', '2020-03-13')).toBe(6.985);
    expect(await fetchTryRate('gbp', 'latest')).toBeCloseTo(8, 6);
    expect([...(await fetchTryRateSeries('eur', '2020-03-13', '2020-03-16')).keys()]).toEqual(['2020-03-13', '2020-03-16']);
    await expect(fetchTryRate('usd', '2004-01-01')).rejects.toThrow();

    expect(fetch).toHaveBeenCalledTimes(1);
    expect(String(fetch.mock.calls[0][0])).not.toContain('2020-03');
  });

  it('tries again after a failed download', async () => {
    const fetch = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValue(new Response(JSON.stringify(body)));
    vi.stubGlobal('fetch', fetch);
    const { fetchTryRate } = await import('../fx');
    await expect(fetchTryRate('eur', 'latest')).rejects.toThrow();
    expect(await fetchTryRate('eur', 'latest')).toBe(7.2);
  });
});
