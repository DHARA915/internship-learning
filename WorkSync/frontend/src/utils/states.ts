import { COUNTRY_CODE } from '@/constants/countries';

let cache: Promise<Map<string, string[]>> | null = null;

/** Loads the state lists once (separate chunk, MIT-licensed `country-region-data`), keyed by ISO country code. */
function loadAll(): Promise<Map<string, string[]>> {
  cache ??= import('country-region-data').then(({ allCountries }) =>
    new Map(allCountries.map(([, code, regions]) => [code, regions.map(([name]) => name)])));
  return cache;
}

/** States / provinces / regions of a country (by its name as shown in the Country dropdown). */
export async function getStates(countryName: string): Promise<string[]> {
  const code = COUNTRY_CODE[countryName];
  if (!code) return [];
  return (await loadAll()).get(code) ?? [];
}
