"""HTTP gateway. Application tokens stay on the calling backend."""
from fastapi import Depends, FastAPI, HTTPException, Query
from fastapi.responses import JSONResponse
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel, ConfigDict, Field
from typing import Literal
from .contracts import Request, Invalid, NotFound, Conflict, Quota, LANGUAGES, OPERATIONS
from .settings import Settings
from .store import Store

bearer = HTTPBearer(auto_error=False)

class JobInput(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    operation: Literal["translate","summarize","rewrite","extract_actions"]
    language: Literal["fr","en","ar","tr","ru","uk"]
    source: str = Field(min_length=1,max_length=6000)
    idempotency_key: str = Field(min_length=8,max_length=128)
    available_at: int | None = None

class Decision(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)
    decision: Literal["approve","reject","cancel"]

class BodyLimit:
    """Limit request bodies, including chunked requests, before FastAPI parsing."""
    def __init__(self, app, limit=32768):
        self.app, self.limit = app, limit
    async def __call__(self, scope, receive, send):
        if scope["type"] != "http" or scope.get("method") not in {"POST","PUT","PATCH"}:
            return await self.app(scope, receive, send)
        chunks, size = [], 0
        while True:
            message = await receive()
            if message["type"] != "http.request":
                return
            body = message.get("body", b"")
            size += len(body)
            if size > self.limit:
                return await JSONResponse({"detail":"body_too_large"},status_code=413)(scope,receive,send)
            chunks.append(body)
            if not message.get("more_body"):
                break
        consumed = False
        async def buffered():
            nonlocal consumed
            if not consumed:
                consumed = True
                return {"type":"http.request","body":b"".join(chunks),"more_body":False}
            return await receive()
        await self.app(scope,buffered,send)

def create_app(store=None):
    app = FastAPI(title="Novatech AI", version="0.1.0", description="Private civil document processing")
    app.add_middleware(BodyLimit)
    db = store or Store(Settings.load().database_url)

    @app.exception_handler(Invalid)
    async def invalid_handler(request, exc):
        return JSONResponse({"detail":str(exc)},status_code=422)
    @app.exception_handler(NotFound)
    async def missing_handler(request, exc):
        return JSONResponse({"detail":"not_found"},status_code=404)
    @app.exception_handler(Conflict)
    async def conflict_handler(request, exc):
        return JSONResponse({"detail":str(exc)},status_code=409)
    @app.exception_handler(Quota)
    async def quota_handler(request, exc):
        return JSONResponse({"detail":str(exc)},status_code=429)

    def tenant(auth: HTTPAuthorizationCredentials | None = Depends(bearer)):
        account = db.authenticate(auth.credentials) if auth else None
        if not account:
            raise HTTPException(401,"unauthorized",headers={"WWW-Authenticate":"Bearer"})
        return account

    @app.get("/health")
    def health():
        return {"status":"ok"}

    @app.get("/ready")
    def ready():
        try:
            db.ready()
        except Exception:
            raise HTTPException(503,"database_unavailable") from None
        return {"status":"ready"}

    @app.get("/v1/capabilities")
    def capabilities(account=Depends(tenant)):
        return {"operations":list(OPERATIONS),"languages":list(LANGUAGES),
                "daily_limit":account["daily_limit"],"provider":"ollama","external_enabled":False}

    @app.post("/v1/jobs")
    def submit(data: JobInput, account=Depends(tenant)):
        req = Request.parse(data.model_dump())
        job, created = db.submit(account["id"],req)
        return JSONResponse(job,status_code=201 if created else 200)

    @app.get("/v1/jobs")
    def jobs(limit: int=Query(50,ge=1,le=100), offset: int=Query(0,ge=0,le=100000), account=Depends(tenant)):
        return {"jobs":db.list(account["id"],limit,offset)}

    @app.get("/v1/jobs/{jid}")
    def get(jid: str, account=Depends(tenant)):
        return db.get(account["id"],jid)

    @app.post("/v1/jobs/{jid}/decision")
    def decide(jid: str,data: Decision,account=Depends(tenant)):
        return db.decide(account["id"],jid,data.decision)

    return app

app = create_app()

