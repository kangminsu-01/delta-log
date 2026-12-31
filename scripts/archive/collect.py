from fetch import *
urls={'b'+n:'https://www.kaf.or.kr/result/?bmode=view&idx=175672'+n for n in '796 797 807 816 829 839 845 861 871 878 881 882 884'.split()}
for k in 'gg2111 gb2158 gj1046 gj1069 jeju1544 jeju1587 uaf3905 uaf3919 uaf3935 uaf3945 uaf3980 jn1066'.split():
 a,n=re.fullmatch('([a-z]+)([0-9]+)',k).groups();urls[k]='https://'+a+('.kaf' if a!='uaf' else '')+'.or.kr/'+('board/forum_01/view/' if a=='gg' else 'member_03/' if a=='gb' else 'forum_01/')+n
multi([('cat'+str(n),f'https://blog.naver.com/PostTitleListAsync.naver?blogId=sclty&currentPage={n}&categoryNo=10&countPerPage=30') for n in range(5,13)])
L=sorted([(a,u.unquote_plus(b),c) for f in glob.glob('cat*') for a,b,c in re.findall(r'"logNo":"(\d+)","title":"(.*?)".*?"addDate":"(.*?)"',read(f)) if '2020'<=c<'2024' and not re.search('아이스|드라이툴|빙벽|등산대회|월드컵|볼더링대회|패러|실내볼더|아시아선수권|유럽|세계선수권|산악스키',u.unquote_plus(b))])
for i,(a,t,c) in enumerate(L):print('POST',i,a,t[:36])
def pdf(k):
 url=urls[k];get((k,url,'-c',k+'jar'))
 if not os.path.exists(k):return
 ls=[(u.urljoin(url,html.unescape(s)),re.sub('<[^>]+>',' ',t)) for s,t in re.findall(r'<a[^>]*href="([^"]+)"[^>]*>(.*?)</a>',read(k),re.S) if 'download' in s or '.pdf' in s]
 for i,(s,t) in enumerate(ls):
  if len(ls)>1 and not re.search('속도|스피드|종합성적표전체',t):continue
  if u.urlparse(s).hostname not in [u.urlparse(url).hostname,'kalpine-homepage-attachments.s3.ap-northeast-2.amazonaws.com']:continue
  f=f'{k}_{i}.pdf';get((f,s,'-b',k+'jar','-e',url))
  print(f,Path(f).read_bytes()[:5] if os.path.exists(f) else 'error',flush=True)
with cf.ThreadPoolExecutor(5) as ex:list(ex.map(pdf,urls))
import pdfplumber
Path('pg').mkdir(exist_ok=True)
for f in glob.glob('*.pdf'):
 if not Path(f).read_bytes().startswith(b'%PDF'):continue
 with pdfplumber.open(f) as pdf:
  for i,p in enumerate(pdf.pages):
   a=[(w['text'],round((w['x0']+w['x1'])/2,1),round((w['top']+w['bottom'])/2,1)) for w in p.extract_words()]
   Path('pg/'+f[:-4]+'_'+str(i)).write_text(json.dumps(a,ensure_ascii=False))

for f in sorted(os.listdir('pg')):
 a=json.loads(read('pg/'+f))
 if not re.search('스피드|속도',''.join(t for t,x,y in a[:90])):continue
 for i in range(0,len(a),60):print('PAGE',f,json.dumps(a[i:i+60],ensure_ascii=False,separators=(',',':')))
