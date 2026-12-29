import json,urllib.request,urllib.parse,gzip,os,sys
O='/tmp/probe';os.makedirs(O,exist_ok=True);log=open(O+'/log.txt','w')
def get(n,u,cap=4_000_000,save=True):
    try:
        r=urllib.request.urlopen(urllib.request.Request(u,headers={'User-Agent':'VitalParallax-source-check (+https://github.com/sahiljangra12/vital-parallax)','Accept-Encoding':'gzip'}),timeout=60)
        b=r.read(200_000_000)
        if r.headers.get('Content-Encoding')=='gzip':b=gzip.decompress(b)
        if save:open(f'{O}/{n}','wb').write(b[:cap])
        print(n,r.status,len(b),r.headers.get('Last-Modified'),r.url[:120],file=log,flush=True);return b
    except Exception as e:
        x=''
        try:x=e.read()[:200]
        except Exception:pass
        print(n,'ERR',e,x,u[:160],file=log,flush=True)
WB='https://api.worldbank.org/v2/'
get('wb_sources.json',WB+'sources?format=json&per_page=100')
for s in(2,16,39,40,14,12):
    b=get(f'x{s}',WB+f'indicator?format=json&source={s}&per_page=5000',save=False)
    if b:
        try:open(f'{O}/wb_ind_{s}.tsv','w').write('\n'.join(i['id']+'\t'+i['name'] for i in json.loads(b)[1]))
        except Exception as e:print(s,e,file=log)
get('wb40.json',WB+'country/IND/indicator/SP.POP.6569.FE?source=40&format=json&per_page=200')
get('wb2pyr.json',WB+'country/IND/indicator/SP.POP.6569.FE?format=json&per_page=5')
get('wbmeta.json',WB+'sources/2/series/SH.XPD.CHEX.PP.CD/metadata?format=json')
get('wbmeta40.json',WB+'sources/40/series/SP.POP.6569.FE/metadata?format=json')
get('wbmeta16.json',WB+'sources/16/series/SH.STA.MMRT/metadata?format=json')
G='https://ghoapi.azureedge.net/api/'
b=get('x',G+'Indicator',save=False)
if b:open(O+'/who_ind.tsv','w').write('\n'.join(i['IndicatorCode']+'\t'+i['IndicatorName'] for i in json.loads(b)['value']))
for c in 'WHOSIS_000001 WHOSIS_000002 NCDMORT3070 NCD_BMI_30A NCD_HYP_PREVALENCE_A NCD_HYP_TREATMENT_A NCD_HYP_CONTROL_A NCD_DIABETES_PREVALENCE_AGESTD NCD_GLUC_04 WHS2_131 UHC_INDEX_REPORTED FINPROTECTION_CATA_TOT_10_POP MH_6 MH_7 MH_8 MH_9 MH_10 MH_12 MH_17 HWF_0001 HWF_0006 HWF_0010 HWF_0014 AIR_41 SDGPM25 NUTRITION_ANAEMIA_REPRODUCTIVEAGE_PREV NUTSTUNTINGPREV M_Est_tob_curr_std SA_0000001688 NCD_PAA WHS4_154 SDGSUICIDE GHED_CHEGDP_SHA2011 GHED_CHE_pc_PPP_SHA2011 WHS9_85 WHS6_102 MDG_0000000026'.split():get(f'who_{c}.json',G+c+'?$filter='+urllib.parse.quote("SpatialDim eq 'IND' or SpatialDim eq 'DEU'"),30000)
D='https://data.cdc.gov/resource/'
for i in 'yjkw-uj5s cwsq-ngmh swc5-untb w9j2-ggv5 6rkc-nb2q bi63-dtpu mpgq-jmmr ua7e-t2fy v6ab-adf5'.split():
    get(f'cdc_{i}.json',D+i+'.json?$limit=3');get(f'cdcmeta_{i}.json',f'https://data.cdc.gov/api/views/{i}.json',40000)
get('places_balt.json',D+"yjkw-uj5s.json?$where=countyfips='24510'&$limit=400")
get('places_balt_long.json',D+"cwsq-ngmh.json?$where=countyfips='24510'&$limit=3")
get('places_md_cty.json',D+"swc5-untb.json?stateabbr=MD&$limit=2500")
get('acs.json','https://api.census.gov/data/2023/acs/acs5/subject?get=NAME,S2701_C05_001E,S2701_C05_001M&for=tract:*&in=state:24%20county:510')
get('acs24.json','https://api.census.gov/data/2024/acs/acs5/profile?get=NAME,DP03_0062E,DP03_0062M&for=tract:*&in=state:24%20county:510')
get('acsfile.html','https://www2.census.gov/programs-surveys/acs/summary_file/',20000)
get('acs_b27.dat','https://www2.census.gov/programs-surveys/acs/summary_file/2023/table-based-SF/data/5YRData/acsdt5y2023-b19013.dat',3000)
get('tract.zip','https://www2.census.gov/geo/tiger/GENZ2023/shp/cb_2023_24_tract_500k.zip',20_000_000)
get('tigerweb.json','https://tigerweb.geo.census.gov/arcgis/rest/services/TIGERweb/tigerWMS_ACS2023/MapServer?f=json',30000)
get('hpsa.csv','https://data.hrsa.gov/DataDownload/DD_Files/BCD_HPSA_FCT_DET_PC.csv',6000)
get('hpsamh.csv','https://data.hrsa.gov/DataDownload/DD_Files/BCD_HPSA_FCT_DET_MH.csv',3000)
get('hc.csv','https://data.hrsa.gov/DataDownload/DD_Files/Health_Center_Service_Delivery_and_LookAlike_Sites.csv',6000)
get('cms.json','https://data.cms.gov/provider-data/api/1/datastore/query/xubh-q36u/0?conditions[0][property]=state&conditions[0][value]=MD&conditions[0][operator]=%3D&limit=200')
get('cmsmeta.json','https://data.cms.gov/provider-data/api/1/metastore/schemas/dataset/items/xubh-q36u')
get('bnia.json','https://data-bniajfi.opendata.arcgis.com/api/search/v1/collections/all/items?q=life%20expectancy&limit=8',200000)
get('balt_hosp.json','https://opendata.maryland.gov/api/catalog/v1?q=hospital&limit=15',200000)
E='https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/'
get('es_unmet.json',E+'hlth_silc_08?format=JSON&unit=PC&age=Y_GE16&sex=T&geo=DE&geo=EU27_2020',60000)
get('es_avoid.json',E+'hlth_cd_apr?format=JSON&geo=DE&sex=T',60000)
get('es_le_edu.json',E+'demo_mlexpecedu?format=JSON&geo=SE&sex=T',60000)
get('es_silc10.json',E+'hlth_silc_10?format=JSON&geo=DE&sex=T&age=Y_GE16',60000)
get('epmc.json','https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=DOI:10.1016/S0140-6736(18)30994-2&format=json&resultType=core',60000)
get('openalex.json','https://api.openalex.org/works?filter=primary_topic.field.id:36&per-page=2',20000)
get('whoterms.html','https://www.who.int/about/policies/publishing/copyright',300000)
get('unicef.xml','https://sdmx.data.unicef.org/ws/public/sdmxapi/rest/data/UNICEF,CME,1.0/IND.CME_MRY0T4._T._T?format=csv&startPeriod=2020',20000)
log.close();print(open(O+'/log.txt').read())
