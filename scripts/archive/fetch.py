import os,json,re,glob,html,subprocess as sp,concurrent.futures as cf,urllib.parse as u
from pathlib import Path
def read(f):return Path(f).read_text()
def get(args):
 f,url,*opts=args
 if not os.path.exists(f):sp.run(['curl','-fsSL','--max-time','30','--retry','1',url,'-o',f,*opts])
def multi(ds,n=5):
 with cf.ThreadPoolExecutor(n) as ex:list(ex.map(get,ds))
