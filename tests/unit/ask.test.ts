import { describe, expect, it } from 'vitest'; import { readFileSync } from 'node:fs'; import { Asker } from '@/lib/ask';
const J = (f: string) => JSON.parse(readFileSync('public/data/v1/' + f, 'utf8')), A = new Asker([...J('regions.json'), ...J('countries.json')], J('indicators.json'));
const q = (s: string, f = {}) => { const p = A.parse(s, f); return { i: p.indicators.map(x => x.id), e: p.entities.map(x => x.code), t: p.intent, f: p.from, to: p.to, g: p.group?.code, amb: p.ambiguousIndicator?.map(c => c.id), place: p.ambiguousEntity?.choices.map(c => c.id), o: p.order, n: p.limit }; };
describe('questions from the brief', () => {
  it('population of India', () => expect(q('What is the population of India?')).toMatchObject({ i: ['population-total'], e: ['IND'], t: 'value' }));
  it('GDP per capita asks which measure', () => { const r = q('Compare GDP per capita in India and Canada from 2000 to 2024'); expect(r.amb).toContain('gdp-per-capita-ppp'); expect(r).toMatchObject({ e: ['IND', 'CAN'], t: 'compare', f: 2000, to: 2024, i: [] }); expect(q('Compare GDP per capita in India and Canada from 2000 to 2024', { indicator: 'gdp-per-capita-ppp' })).toMatchObject({ i: ['gdp-per-capita-ppp'], amb: undefined, e: ['IND', 'CAN'] }); });
  it('ranking', () => expect(q('Which countries have the highest renewable electricity share?')).toMatchObject({ i: ['renewable-electricity-share'], t: 'rank', o: 'high', e: [] }));
  it('trend', () => expect(q('Show unemployment trends in the United States.')).toMatchObject({ i: ['unemployment'], e: ['USA'], t: 'trend' }));
  it('two indicators', () => { const r = q('Compare education expenditure and life expectancy.'); expect(r.t).toBe('relate'); expect(r.i.sort()).toEqual(['education-spending', 'life-expectancy']); });
  it('download for a region', () => expect(q('Download population data for South Asia.')).toMatchObject({ i: ['population-total'], t: 'download', g: 'SAS' }));
  it('other examples', () => { expect(q('Global life expectancy')).toMatchObject({ i: ['life-expectancy'], e: ['WLD'] }); expect(q('Inflation in Brazil')).toMatchObject({ i: ['inflation-consumer'], e: ['BRA'] }); expect(q('Internet access in Africa')).toMatchObject({ i: ['internet-users'] }); expect(q('Internet access in Africa').place).toContain('SSF'); expect(q('Renewable energy in Germany').amb?.length).toBe(2); });
});
describe('language', () => {
  it('typing errors', () => { expect(q('life expectency in Germny')).toMatchObject({ i: ['life-expectancy'], e: ['DEU'] }); expect(q('populaton of Pakistn')).toMatchObject({ i: ['population-total'], e: ['PAK'] }); });
  it('aliases', () => { expect(q('population of the UK').e).toEqual(['GBR']); expect(q('U.S. unemployment').e).toEqual(['USA']); expect(q('literacy in Côte d’Ivoire').e).toEqual(['CIV']); expect(q('fertility in DR Congo').e).toEqual(['COD']); });
  it('places with several readings', () => { expect(q('population of Congo').place).toEqual(['COD', 'COG']); expect(q('population of Korea').place).toEqual(['KOR', 'PRK']); expect(q('population of South Korea')).toMatchObject({ e: ['KOR'], place: undefined }); });
  it('names inside names', () => { expect(q('population of Guinea-Bissau').e).toEqual(['GNB']); expect(q('population of Nigeria').e).toEqual(['NGA']); expect(q('population of Niger').e).toEqual(['NER']); expect(q('population of South Sudan').e).toEqual(['SSD']); });
  it('years', () => { expect(q('inflation in Japan since 1990')).toMatchObject({ f: 1990, to: undefined, t: 'trend' }); expect(q('inflation in Japan in 1995')).toMatchObject({ f: 1995, to: 1995, t: 'value' }); });
  it('top lists', () => expect(q('top 5 lowest infant mortality')).toMatchObject({ t: 'rank', o: 'low', n: 5 }));
  it('nonsense gives no indicator', () => { expect(q('tell me a joke').i).toEqual([]); expect(q('').i).toEqual([]); expect(q('<script>alert(1)</script>').i).toEqual([]); });
  it('every indicator is found by its own title', () => { const miss = J('indicators.json').filter((l: any) => !A.parse(l.title).indicators.some(i => i.id === l.id)).map((l: any) => l.id); expect(miss).toEqual([]); });
  it('every economy is found by its own name', () => { const miss = J('countries.json').filter((e: any) => !A.parse('population of ' + e.name).entities.some(x => x.code === e.code)).map((e: any) => e.name); expect(miss).toEqual([]); });
});
