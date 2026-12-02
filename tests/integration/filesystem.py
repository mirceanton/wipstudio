import urllib.request, urllib.error, http.cookiejar, json, os, time
base=os.environ.get('TEST_BASE_URL', 'http://127.0.0.1:3000')
for _ in range(60):
    try:
        urllib.request.urlopen(base + '/health', timeout=1)
        break
    except (OSError, urllib.error.HTTPError):
        time.sleep(1)
opener=urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))
def req(method,path,data=None,headers=None):
    if isinstance(data,dict): data=json.dumps(data).encode(); headers={'Content-Type':'application/json', **(headers or {})}
    r=urllib.request.Request(base+path,data=data,headers={'Origin':base,**(headers or {})},method=method)
    try:
        with opener.open(r,timeout=10) as response: return response.status,response.headers,response.read()
    except urllib.error.HTTPError as e: return e.code,e.headers,e.read()
status,_,body=req('POST','/api/auth/sign-up/email',{'name':'Test','email':'test@example.invalid','password':'test-password-123'})
assert status==200,(status,body[:500]); print('signup passed')
status,_,body=req('POST','/api/projects',{'name':'Test project'})
assert status in (200,201),(status,body[:500]); project=json.loads(body); print('project response',project.keys()); pid=project.get('id') or project.get('project',{}).get('id')
assert pid,(status,body[:500])
status,_,body=req('POST','/api/upload/presigned',{'projectId':pid,'fileName':'test.wav','fileType':'audio/wav'})
assert status==200,(status,body[:500]); ticket=json.loads(body); print('upload ticket passed')
content=b'RIFF'+b'\0'*4+b'WAVE'+b'\0'*100
status,_,body=req('PUT',ticket['uploadUrl'],content,{'Content-Type':'audio/wav'})
assert status==201,(status,body[:500]);print('upload passed')
url='/api/storage/'+pid+'/'+ticket['objectUrl'].split('/')[-1]
status,headers,body=req('GET',url,headers={'Range':'bytes=1-3'})
assert status==206 and body==content[1:4],(status,body[:500]); print('range download passed')
status,_,body=req('PUT',ticket['uploadUrl'],content,{'Content-Type':'audio/wav'})
assert status != 201,(status,body[:500]);print('overwrite denied')

status,_,body=req('POST',f'/api/projects/{pid}/tracks',{'name':'Test track','audioUrl':ticket['objectUrl'],'waveformPeaks':[[0.1,0.2]]})
assert status in (200,201),(status,body[:800])
print('track creation passed')
other=urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))
try:
    other.open(base+url)
    raise AssertionError('unauthenticated read succeeded')
except urllib.error.HTTPError as error:
    assert error.code in (401,403,404), error.code
print('unauthenticated read denied')
