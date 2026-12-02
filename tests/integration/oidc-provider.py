from http.server import BaseHTTPRequestHandler,HTTPServer
import json,urllib.parse,os
origin=os.environ.get('TEST_OIDC_ISSUER', 'http://127.0.0.1:39773')
class H(BaseHTTPRequestHandler):
 def log_message(self,*a): pass
 def reply(self,obj):
  raw=json.dumps(obj).encode();self.send_response(200);self.send_header('Content-Type','application/json');self.send_header('Content-Length',str(len(raw)));self.end_headers();self.wfile.write(raw)
 def do_GET(self):
  if self.path=='/.well-known/openid-configuration': self.reply({'issuer':origin,'authorization_endpoint':origin+'/authorize','token_endpoint':origin+'/token','userinfo_endpoint':origin+'/userinfo','jwks_uri':origin+'/jwks','response_types_supported':['code'],'subject_types_supported':['public'],'id_token_signing_alg_values_supported':['RS256']})
  elif self.path=='/userinfo':
   code=self.headers.get('Authorization','').removeprefix('Bearer ')
   self.reply({'sub':code,'email':code+'@example.invalid','email_verified':True,'name':code,'groups':['wipstudio'] if code=='allowed' else []})
  else: self.send_error(404)
 def do_POST(self):
  if self.path=='/token':
   params=urllib.parse.parse_qs(self.rfile.read(int(self.headers['Content-Length'])).decode());self.reply({'access_token':params.get('code',['denied'])[0],'token_type':'Bearer','expires_in':3600})
  else: self.send_error(404)
HTTPServer(('0.0.0.0',39773),H).serve_forever()
