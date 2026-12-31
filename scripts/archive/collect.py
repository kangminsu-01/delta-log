from fetch import *
links=['https://www.kaf.or.kr/result/?bmode=view&idx=175672796','https://gg.kaf.or.kr/board/forum_01/view/2111','https://blog.naver.com/PostTitleListAsync.naver?blogId=sclty&currentPage=5&categoryNo=10&countPerPage=30','https://uaf.or.kr/forum_01/3980','https://gj.kaf.or.kr/forum_01/1046','https://jeju.kaf.or.kr/forum_01/1587','https://gb.kaf.or.kr/member_03/2158','https://jn.kaf.or.kr/forum_01/1066']
multi([(str(i),s) for i,s in enumerate(links)])
for i,s in enumerate(links):print('source',u.urlparse(s).netloc,len(read(str(i))) if os.path.exists(str(i)) else 'unavailable')

import world
