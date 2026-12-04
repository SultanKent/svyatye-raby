#!/usr/bin/env python3
"""Normalize the verified translation export for the site's static catalog."""
import argparse,json,pathlib,shutil,re,html
p=argparse.ArgumentParser();p.add_argument('source');args=p.parse_args()
source=pathlib.Path(args.source);root=pathlib.Path(__file__).resolve().parents[1]
raw=json.loads((source/'catalog.json').read_text())
keys={'seascape':'sea','surpass':'mc'}
def clean_description(value):
 value=html.unescape(value)
 value=re.sub(r'\\+"', '"', value)
 value=re.sub(r'(?<=[.!?])(?=[А-ЯЁ])', '\n\n', value)
 value=value.replace('***','\n\n')
 return value.strip()

novels=[]
for n in raw['novels']:
 key=keys.get(n['key'],n['key']);chapters=[]
 for c in json.loads((source/n['indexPath']).read_text()):
  chapters.append({'id':str(c['id']),'number':c['number'],'volume':c['volume'],'name':c['title'],'branchId':c['branchId'],'teamId':68189 if 68189 in c['teamIds'] else 0,'teamIds':c['teamIds'],'readable':not c['locked'],'publishedAt':c['publishedAt'],'sourceUrl':c['sourceUrl'],'attributionMethod':c.get('attributionMethod','team_credit'),'uploaderId':c.get('uploaderId'),'ownerConfirmation':c.get('ownerConfirmation')})
 novels.append({'id':key,'sourceId':n['id'],'slug':n['slugUrl'],'title':n['title'].replace(' (Новелла)',''),'originalTitle':n['originalTitle'],'author':', '.join(n['authors']),'description':clean_description(n['description']),'genres':n['genres'],'status':n['status'],'translationStatus':n.get('translationStatus',''),'age':n.get('age',''),'sourceCredit':'Очумелые Шмелики' if key=='sin' else 'Святые Рабы','cover':f'/covers/{key}.jpg','chapterCount':len(chapters),'chapters':chapters,'sourceUrl':n['sourceUrl'],'rating':str(n.get('rating',{}).get('averageFormated','')),'contentNote':'В источнике эти главы сейчас подписаны другой командой. Перенесём тексты после уточнения принадлежности перевода.' if key=='sin' and not chapters else ''})
order=['dao','puppet','passive','sea','hell','mc','pale','sin','nightmare','utopia','ghost','sons','zhou','split']
novels.sort(key=lambda x:order.index(x['id']))
seeds={}
for f in (source/'content').glob('*.json'):
 c=json.loads(f.read_text());seeds[str(c['id'])]={'content':c['content'],'novelId':c['novelId'],'chapterId':str(c['id']),'sourceUrl':c['sourceUrl'],'attributionMethod':c.get('attributionMethod','team_credit')}
(root/'data/catalog.json').write_text(json.dumps(novels,ensure_ascii=False,separators=(',',':')))
(root/'data/seeded.json').write_text(json.dumps(seeds,ensure_ascii=False,separators=(',',':')))
shutil.copyfile(source/'report.json',root/'data/import-report.json')
shutil.copyfile(source/'team-members.json',root/'data/team-evidence.json')
print(json.dumps({'books':len(novels),'chapters':sum(n['chapterCount'] for n in novels),'preloaded':len(seeds)}))
