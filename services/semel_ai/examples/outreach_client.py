"""Server-side integration example. Do not expose API keys in a browser."""
import os,json,urllib.request,urllib.parse
class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self,req,fp,code,msg,headers,newurl):return None
class OutreachClient:
    def __init__(self,base_url,workspace,key):
        parsed=urllib.parse.urlsplit(base_url)
        if not parsed.hostname or parsed.username or parsed.password or not (parsed.scheme=="https" or (parsed.scheme=="http" and parsed.hostname in ("localhost","127.0.0.1"))):raise ValueError("Use HTTPS, or loopback for a local test")
        self.base=base_url.rstrip("/")+"/api/w/"+str(int(workspace))
        self.key=key
    def _call(self,path,data=None):
        headers={"Authorization":"Bearer "+self.key,"Accept":"application/json","Content-Type":"application/json"}
        request=urllib.request.Request(self.base+path,data=json.dumps(data).encode() if data is not None else None,headers=headers)
        with urllib.request.build_opener(NoRedirect()).open(request,timeout=30) as response:
            raw=response.read(2_000_001)
            if len(raw)>2_000_000:raise ValueError("Response too large")
            return json.loads(raw)
    def overview(self):return self._call("/overview")
    def analytics(self):return self._call("/analytics")
    def contacts(self):return self._call("/contacts")
    def add_unverified(self,email,organization,source):
        return self._call("/contacts",{"email":email,"organization":organization,"source":source})
    def new_campaign(self,name,objective):
        return self._call("/campaigns",{"name":name,"objective":objective})
    def draft(self,campaign_id,contact_id,subject,body):
        return self._call("/messages",{"campaign_id":campaign_id,"contact_id":contact_id,"subject":subject,"body":body})
if __name__=="__main__":
    client=OutreachClient(os.environ["OUTREACH_URL"],os.environ["OUTREACH_WORKSPACE"],os.environ["OUTREACH_API_KEY"])
    print(json.dumps(client.overview(),ensure_ascii=False,indent=2))
