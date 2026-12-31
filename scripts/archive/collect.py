import hashlib,subprocess,time
expected={"hub/index.html":"8163d7ea7447fe71531c56127b54d3dc8dc59d9f9a7034cba7489df58c8a6c29","js/competition/public-results.js":"ca9709f1a2502926a4ea82b0c9b090a8d4521feeb8e449a2c326fd636f41bcdb","data/world-speed-2020-2021.json":"d5ece3f10ab0d74f069d912d9daee3ca06c3c07f03ff72073aee460eac4c6f0a","data/manual-results.json":"0afd74a2a9577fc64b6430dc0c65c7d4b0249565353b3396d65b889be0d53c2d","js/competition/athletes.js":"28e1e3878a474e88c3d1ae74212aae4d16177641715a9fc82ac91f7b4b0a9dd9","sw.js":"3cbb4a7c9ebdca37e4c04456f4b3a34611d37bcb30636a6936a96b8f2b786b4b","data/blog-notices.json":"f78fc343923c4b554fa96649a27a20d916d101c32f7c7fae0b787a9cccf43acb"}
for retry in range(9):
 for path,digest in list(expected.items()):
  r=subprocess.run(['curl','--max-time','20','-fsSL','https://delta-log.org/'+path+'?check=c710bc1-'+str(retry)],capture_output=True)
  if r.returncode==0 and hashlib.sha256(r.stdout).hexdigest()==digest:
   print('Verified',path,len(r.stdout))
   del expected[path]
  else:print('Pending',path,r.returncode,r.stderr[:90])
 if not expected:break
 time.sleep(12)
assert not expected, list(expected)
