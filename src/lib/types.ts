export type Kind = 'count' | 'balance' | 'share' | 'ratio' | 'rate' | 'growth' | 'index' | 'years' | 'money-nominal' | 'money-real' | 'money-ppp';
export interface Light { id: string; source: string; code: string; topics: string[]; title: string; unit: string; kind: Kind; decimals: number; first_year: number; last_year: number; ref_year: number; ref_n: number; n_countries: number; n_obs: number; release: string; retrieved: string; license: string; adj: string; num: string; den: string; est: string; n_intervals: number }
export interface Meta extends Light { official_name: string; definition: string; aggregation: string; limitations: string; method: string; relevance: string; original_source: string; periodicity: string; source_url: string }
export interface Packed { s: number; v: (number | null)[]; l?: (number | null)[]; h?: (number | null)[] }
export interface IndicatorDoc { version: string; meta: Meta; coverage: Record<string, number>; data: Record<string, Packed> }
export interface Entity { code: string; iso2: string; name: string; type: 'country' | 'territory' | 'aggregate'; region: string | null; income: string | null; region_name: string | null; income_name: string | null; capital: string | null; lat: number | null; lon: number | null; group?: 'world' | 'region' | 'income' | 'other' }
export type Pt = [number, number];
export interface Source { id: string; name: string; publisher: string; url: string; api: string; license: string; license_url: string; role: string; attribution: string; cadence: string; auth: string }
