#!/usr/bin/env python3
"""Import the owner's verified 14-book RanobeLib collection.

Chapter credits must identify team 68189, except for two explicitly documented
books: uncredited chapters uploaded by the verified team administrator in
274974, and owner-confirmed translations in 264421 retaining team 68660 credit.

Public API documented at https://github.com/Edgarchuk/MangaLibApi.
No authentication, cookies, referer spoofing, alternate proxies, paid unlocks,
or non-whitelisted books are used. Closed chapters remain metadata-only.

Usage:
  python import_team_novels.py --output ./novel-data --preload 2
  python import_team_novels.py --output ./novel-data --raw-cache ./ranobe-data
"""
from __future__ import annotations
import argparse, concurrent.futures, datetime, html, json, pathlib, threading, time
import urllib.request, urllib.error, urllib.parse

TEAM_ID=68189
SPLIT_BOOK_ID=274974
SPLIT_UPLOADER_ID=11190254
SIN_BOOK_ID=264421
SIN_UPLOADER_ID=11639185
SIN_CREDIT_ID=68660
# The owner explicitly confirmed both disputed translations in this session.
SIN_OWNER_CONFIRMATION='2026-12-05, both translations ours'
KNOWN_CHAPTER_REVISIONS={('passive','1','791'):4399771,
  ('nightmare','1','130'):4399894,('nightmare','1','145'):4399925}
TEAM_URL='https://ranobelib.me/ru/team/68189--sviatye-raby'
API='https://api.lib.social/api/'
# This exact 14-book collection was verified against the team's own catalog.
BOOKS=[('dao',183707,'dao-of-the-bizarre-immortal'),('puppet',198669,'xian-gong-kai-wu'),('passive',108568,'i-am-loaded-with-passive-skills'),('seascape',182361,'shrouded-seascape'),('hell',257173,'the-eighteen-levels-of-hell-lying-is-forbidden-here'),('surpass',191670,'ill-surpass-the-mc'),('sin',264421,'sinmonger'),('nightmare',271105,'kong-bu-xiu-xian-lu'),('utopia',228322,'malfunctioning-utopia'),('ghost',274046,'gui-she'),('sons',271941,'virtuous-sons'),('zhou',280522,'zhou-lin-wn'),('split',274974,'si-chong-fen-lie'),('pale',195655,'pale-lights')]
FIELDS=['summary','genres','tags','authors','teams','chap_count','status_id','background','rate_avg','rate']
HEADERS={'Site-Id':'3','Accept':'application/json'}
_lock=threading.Lock()
_next_start=0.0

def pace():
 global _next_start
 with _lock:
  now=time.monotonic(); reserved=max(now,_next_start);_next_start=reserved+.3
 delay=reserved-time.monotonic()
 if delay>0:time.sleep(delay)

def fetch(path):
 pace()
 url=API+path
 try:
  with urllib.request.urlopen(urllib.request.Request(url,headers=HEADERS),timeout=30) as response:
   return json.load(response)
 except urllib.error.HTTPError as e:
  # Do not retry access denials or rate limits, and never attempt an unlock.
  return {'_error':e.code,'_url':url}
 except Exception as e:return {'_error':str(e),'_url':url}

def write_json(path,value):
 path.parent.mkdir(parents=True,exist_ok=True)
 path.write_text(json.dumps(value,ensure_ascii=False,separators=(',',':')),encoding='utf-8')

def flatten(node):
 if isinstance(node,str):return node
 if isinstance(node,list):return ''.join(flatten(n) for n in node)
 if not isinstance(node,dict):return ''
 if node.get('type')=='hardBreak':return '\n'
 result=node.get('text','')+flatten(node.get('content',[]))
 return result+('\n\n' if node.get('type') in ['paragraph','heading','blockquote','listItem'] else '')

def team_matches(branch):
 return TEAM_ID in (branch.get('team_ids') or []) or any(t.get('id')==TEAM_ID for t in (branch.get('teams') or []))

def split_attribution(book_id,meta,branch,admin_verified):
 # Narrow, documented exception: this exact book is in the team's verified
 # catalog, its sole book-level team is 68189, and its uncredited chapters
 # were uploaded by that team's verified administrator. Preserve raw credits.
 credited_ids=set(branch.get('team_ids') or [])|{t.get('id') for t in (branch.get('teams') or [])}
 return (book_id==SPLIT_BOOK_ID and admin_verified
   and {t.get('id') for t in meta.get('teams',[])}=={TEAM_ID}
   and (branch.get('user') or {}).get('id')==SPLIT_UPLOADER_ID
   and credited_ids.issubset({0,None}))

def owner_confirmed_attribution(book_id,branch):
 # This exception is owner-authorized for one specific book and preserves
 # the credited team. It never grants access to another book or uploader.
 credited_ids=set(branch.get('team_ids') or [])|{t.get('id') for t in (branch.get('teams') or [])}
 return (book_id==SIN_BOOK_ID and (branch.get('user') or {}).get('id')==SIN_UPLOADER_ID
   and credited_ids=={SIN_CREDIT_ID})

def deduplicate_coordinates(chapters,key,book_id,slug_url,args,errors):
 groups={}
 for c in chapters:groups.setdefault((c['volume'],c['number'],c['branchId']),[]).append(c)
 output=[]
 for coordinate,group in groups.items():
  if len(group)==1:output.extend(group);continue
  volume,number,branch_id=coordinate
  query={'number':number,'volume':volume}
  if branch_id is not None:query['branch_id']=branch_id
  evidence_path=pathlib.Path(args.output)/'verification'/f'{key}-{volume}-{number}.json'
  result=(json.loads(evidence_path.read_text()) if args.raw_cache and evidence_path.exists()
    else fetch('manga/'+slug_url+'/chapter?'+urllib.parse.urlencode(query)))
  d=result.get('data',{})
  chosen=next((c for c in group if c['id']==d.get('id')),None)
  expected=KNOWN_CHAPTER_REVISIONS.get((key,volume,number))
  if (chosen and d.get('manga_id')==book_id and d.get('branch_id')==branch_id
    and team_matches(d) and not locked(d) and (expected is None or d['id']==expected)):
   output.append(chosen)
   write_json(evidence_path,result)
  else:
   # Retain no ambiguous revision when the canonical public response cannot
   # be matched safely. Report the problem instead of guessing an ID.
   errors.append({'kind':'canonical_revision','book':key,'volume':volume,'number':number,
     'expectedId':expected,'returnedId':d.get('id'),'error':result.get('_error') or 'Identity mismatch'})
 return output

def locked(record):
 if record.get('expired_type') not in [0,None]:return True
 rv=record.get('restricted_view')
 if isinstance(rv,dict) and rv.get('is_open') is False:return True
 bundle=record.get('bundle')
 if isinstance(bundle,dict) and bundle.get('is_open') is False:return True
 if record.get('publish_at'):
  try:
   publish=datetime.datetime.fromisoformat(record['publish_at'].replace('Z','+00:00'))
   if publish>datetime.datetime.now(datetime.timezone.utc):return True
  except (ValueError,TypeError):return True
 return False

def index_book(key,book_id,slug,args):
 slug_url=f'{book_id}--{slug}'
 raw_dir=pathlib.Path(args.raw_cache)/key if args.raw_cache else None
 def get_raw(filename,path):
  if raw_dir and (raw_dir/filename).exists():return json.loads((raw_dir/filename).read_text())
  return fetch(path)
 metadata=get_raw('meta.json','manga/'+slug_url+'?'+urllib.parse.urlencode([('fields[]',v) for v in FIELDS]))
 source_index=get_raw('source-index.json','manga/'+slug_url+'/chapters')
 errors=[]
 for label,d in [('metadata',metadata),('index',source_index)]:
  if d.get('_error'):errors.append({'kind':label,'error':d['_error']})
 meta=metadata.get('data',{})
 if meta and (meta.get('id')!=book_id or meta.get('site')!=3):
  return None,[],[{'kind':'identity','error':'Unexpected book identity'}]
 chapters=[]
 for c in source_index.get('data',[]):
  for b in c.get('branches',[]):
   attributed_split=split_attribution(book_id,meta,b,args.split_admin_verified)
   attributed_owner=owner_confirmed_attribution(book_id,b)
   if not team_matches(b) and not attributed_split and not attributed_owner:continue
   entry={'id':b['id'],'volume':c['volume'],'number':c['number'],'title':c.get('name') or '',
     'branchId':b.get('branch_id'),'teamIds':[t['id'] for t in b.get('teams',[])],
     'publishedAt':b.get('created_at'),'expiredType':b.get('expired_type'),
     'bundleId':c.get('bundle_id'),'restrictedView':b.get('restricted_view'),
     'publishAt':b.get('publish_at'),'locked':locked(b),'localContent':False,
     'sourceUrl':f'https://ranobelib.me/ru/{slug_url}/read/v{c["volume"]}/c{c["number"]}'}
   if b.get('branch_id') is not None:entry['sourceUrl']+='?bid='+str(b['branch_id'])
   if attributed_split:
    entry['attributionMethod']='team_admin_uploader'
    entry['uploaderId']=SPLIT_UPLOADER_ID
    entry['uploaderEvidencePath']='data[].branches[].user.id'
   if attributed_owner:
    entry['attributionMethod']='owner_confirmed'
    entry['ownerConfirmation']=SIN_OWNER_CONFIRMATION
    entry['uploaderId']=SIN_UPLOADER_ID
    entry['uploaderEvidencePath']='data[].branches[].user.id'
   chapters.append(entry)
 # API ordering is authoritative and preserves fractional chapters/specials.
 seen=set();chapters=[c for c in chapters if not (c['id'] in seen or seen.add(c['id']))]
 chapters=deduplicate_coordinates(chapters,key,book_id,slug_url,args,errors)
 novel={'id':book_id,'key':key,'slug':slug,'slugUrl':slug_url,'title':meta.get('rus_name') or meta.get('name') or slug,
  'originalTitle':meta.get('eng_name') or meta.get('name'),
  'authors':[a.get('rus_name') or a.get('name') for a in meta.get('authors',[])],
  'description':flatten(meta.get('summary')).strip(),
  'summaryDocument':meta.get('summary'),
  'genres':[g['name'] for g in meta.get('genres',[])],
  'tags':[t['name'] for t in meta.get('tags',[])],
  'country':(meta.get('type') or {}).get('label'),
  'age':(meta.get('ageRestriction') or {}).get('label'),
  'status':(meta.get('status') or {}).get('label'),
  'translationStatus':(meta.get('scanlateStatus') or {}).get('label'),
  'releaseDate':meta.get('releaseDateString'),'rating':meta.get('rating'),
  'cover':meta.get('cover'),'background':meta.get('background'),
  'sourceUrl':f'https://ranobelib.me/ru/book/{slug_url}',
  'teamId':TEAM_ID,'chapterCount':len(chapters),'sourceChapterCount':len(source_index.get('data',[])),
  'firstChapter':chapters[0] if chapters else None,'latestChapter':chapters[-1] if chapters else None,
  'latestPublishedAt':max((c['publishedAt'] for c in chapters if c.get('publishedAt')),default=None),
  'indexPath':f'indexes/{key}.json','preloadedChapterIds':[],
  'availability':'available' if chapters else 'no_team_chapters'}
 if book_id==SPLIT_BOOK_ID and chapters:
  novel['attributionMethod']='team_admin_uploader'
  novel['uploaderId']=SPLIT_UPLOADER_ID
 if book_id==SIN_BOOK_ID and chapters:
  novel['attributionMethod']='owner_confirmed'
  novel['ownerConfirmation']=SIN_OWNER_CONFIRMATION
  novel['uploaderId']=SIN_UPLOADER_ID
 print(json.dumps({'book':key,'chapters':len(chapters),'errors':errors},ensure_ascii=False),flush=True)
 return novel,chapters,errors

def preload(novel,entry,output):
 query={'number':entry['number'],'volume':entry['volume']}
 if entry['branchId'] is not None:query['branch_id']=entry['branchId']
 url='manga/'+novel['slugUrl']+'/chapter?'+urllib.parse.urlencode(query)
 target=output/'content'/f'{entry["id"]}.json'
 if target.exists():
  cached=json.loads(target.read_text());d=cached.get('sourceData',{})
 else:
  result=fetch(url)
  if result.get('_error'):return {'book':novel['key'],'chapter':entry['id'],'error':result['_error']}
  d=result.get('data',{})
 source_team_ids={t.get('id') for t in d.get('teams',[])}
 attributed_split=(novel['id']==SPLIT_BOOK_ID and entry.get('attributionMethod')=='team_admin_uploader'
  and entry.get('uploaderId')==SPLIT_UPLOADER_ID and source_team_ids.issubset({0,None}))
 attributed_owner=(novel['id']==SIN_BOOK_ID and entry.get('attributionMethod')=='owner_confirmed'
  and entry.get('ownerConfirmation')==SIN_OWNER_CONFIRMATION
  and entry.get('uploaderId')==SIN_UPLOADER_ID and source_team_ids=={SIN_CREDIT_ID})
 if d.get('id')!=entry['id'] or d.get('manga_id')!=novel['id'] or d.get('branch_id')!=entry['branchId'] or not (team_matches(d) or attributed_split or attributed_owner):
  return {'book':novel['key'],'chapter':entry['id'],'error':'Source identity/team mismatch'}
 if locked(d) or not d.get('content'):
  entry['locked']=True
  return {'book':novel['key'],'chapter':entry['id'],'error':'Locked or empty content'}
 content={'id':d['id'],'novelId':novel['id'],'key':novel['key'],'volume':d['volume'],'number':d['number'],
  'title':d.get('name') or entry['title'],'branchId':d.get('branch_id'),'teamIds':[t['id'] for t in d.get('teams',[])],
  'publishedAt':d.get('created_at'),'sourceUrl':entry['sourceUrl'],'content':d['content'],'attachments':d.get('attachments',[]),
  'sourceData':d}
 if attributed_split:
  content['attributionMethod']='team_admin_uploader'
  content['uploaderId']=SPLIT_UPLOADER_ID
  content['uploaderEvidencePath']='chapter-list:data[].branches[].user.id'
 if attributed_owner:
  content['attributionMethod']='owner_confirmed'
  content['ownerConfirmation']=SIN_OWNER_CONFIRMATION
  content['uploaderId']=SIN_UPLOADER_ID
  content['uploaderEvidencePath']='chapter-list:data[].branches[].user.id'
 write_json(target,content)
 entry['localContent']=True
 return {'book':novel['key'],'chapter':entry['id'],'ok':True}

def main():
 parser=argparse.ArgumentParser(description=__doc__)
 parser.add_argument('--output',default='./novel-data')
 parser.add_argument('--preload',type=int,default=2)
 parser.add_argument('--raw-cache')
 args=parser.parse_args();output=pathlib.Path(args.output);output.mkdir(parents=True,exist_ok=True)
 member_path=output/'team-members.json'
 members=(json.loads(member_path.read_text()) if args.raw_cache and member_path.exists()
   else fetch('teams/68189--sviatye-raby/users'))
 args.split_admin_verified=any(
  m.get('team_id')==TEAM_ID and (m.get('user') or {}).get('id')==SPLIT_UPLOADER_ID
  and m.get('requested_at') is None and any(r.get('id')==1 for r in m.get('roles',[]))
  for m in members.get('data',[]))
 write_json(member_path,members)
 with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool:
  results=list(pool.map(lambda b:index_book(*b,args),BOOKS))
 books=[];errors=[];indexes={}
 for n,chapters,err in results:
  errors.extend(err)
  if n:books.append(n);indexes[n['key']]=chapters
 # First 2 actual text chapters per book. Keep illustration-only entry in index.
 jobs=[]
 for n in books:
  candidates=[c for c in indexes[n['key']] if not c['locked'] and 'иллюстрац' not in c['title'].lower()]
  jobs.extend((n,c) for c in candidates[:max(0,args.preload)])
 with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool:
  for result in pool.map(lambda j:preload(j[0],j[1],output),jobs):
   if result.get('error'):errors.append(result)
   print(json.dumps({'preload':result},ensure_ascii=False),flush=True)
 for n in books:
  n['preloadedChapterIds']=[c['id'] for c in indexes[n['key']] if c['localContent']]
  write_json(output/'indexes'/f'{n["key"]}.json',indexes[n['key']])
 write_json(output/'catalog.json',{'teamId':TEAM_ID,'teamName':'Святые Рабы','sourceUrl':TEAM_URL,
   'importedAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'novels':books})
 write_json(output/'report.json',{'bookCount':len(books),'chapterCount':sum(len(c) for c in indexes.values()),
  'preloadedCount':sum(len(n['preloadedChapterIds']) for n in books),'errors':errors})
 print('DONE '+str(output),flush=True)
if __name__=='__main__':main()
