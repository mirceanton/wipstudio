import urllib.request,urllib.parse,urllib.error,http.cookiejar,json,os,time
base=os.environ.get('TEST_BASE_URL', 'http://127.0.0.1:39774')
for _ in range(60):
 try:
  urllib.request.urlopen(base+'/health',timeout=1); break
 except (OSError,urllib.error.HTTPError): time.sleep(1)
class NoRedirect(urllib.request.HTTPRedirectHandler):
 def redirect_request(self,*args,**kwargs): return None
opener=urllib.request.build_opener(NoRedirect())
try:
 opener.open(base+'/',timeout=10)
 raise AssertionError('root did not redirect')
except urllib.error.HTTPError as error:
 assert error.code in (302,303,307,308) and error.headers['Location'].endswith('/auth/sign-in'), (error.code,error.headers.get('Location'))
with urllib.request.urlopen(base+'/auth/sign-in',timeout=10) as response:
 assert b'Redirecting to single sign-on' in response.read()
print('automatic sign-in entry verified')
for code in ['denied','allowed']:
 op=urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()),NoRedirect())
 data=json.dumps({'providerId':'keycloak','callbackURL':base+'/projects'}).encode()
 req=urllib.request.Request(base+'/api/auth/sign-in/oauth2',data=data,headers={'Origin':base,'Content-Type':'application/json'},method='POST')
 with op.open(req,timeout=10) as r: login=json.load(r)
 state=urllib.parse.parse_qs(urllib.parse.urlparse(login['url']).query)['state'][0]
 try: op.open(base+'/api/auth/oauth2/callback/keycloak?'+urllib.parse.urlencode({'code':code,'state':state}),timeout=10)
 except urllib.error.HTTPError as error:
  assert error.code in (302,303), (error.code,error.read()[:500])
 with op.open(base+'/api/auth/get-session',timeout=10) as r:
  body=r.read(); session=json.loads(body) if body else None
 assert bool(session)==(code=='allowed'),(code,body)
 print(code, 'login result verified')
