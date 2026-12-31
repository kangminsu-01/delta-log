import urllib.request
import json
for year in [2020,2021]:
    url=f'https://www.worldclimbing.com/api/dapi/events/all?localStartDate=%24range%28{year}-01-01%2C{year}-12-31%29&limit=100'
    print(year,len(json.load(urllib.request.urlopen(url,timeout=30))['items']))
for url in ['https://www.kaf.or.kr/result/?bmode=view&idx=175672796','https://gg.kaf.or.kr/board/forum_01/view/2111','https://blog.naver.com/PostTitleListAsync.naver?blogId=sclty&currentPage=5&categoryNo=10&countPerPage=30']:
    print(url,len(urllib.request.urlopen(url,timeout=30).read()))
