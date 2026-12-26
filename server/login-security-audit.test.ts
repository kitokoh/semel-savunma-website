import { describe, expect, it, vi } from "vitest";
const values = vi.hoisted(()=>vi.fn(async()=>undefined));
const offset = vi.hoisted(()=>vi.fn(async()=>[]));
vi.mock("./_core/db", ()=>({ db: {
  insert:()=>({values}),
  select:()=>({from:()=>({where:()=>({orderBy:()=>({limit:()=>({offset})})})})}),
}}));
import { agentFamily, loginSecurityAuditRouter, recordPasswordLogin, trustedClientIp, retainedWindow } from "./login-security-audit";
const userId="11111111-1111-4111-8111-111111111111";
describe("login security",()=>{
  it("stores a fixed family, never arbitrary header text or forged IP",async()=>{
    await recordPasswordLogin(userId,{req:{header:(name:string)=>name==="user-agent"?"Chrome/100 token-secret":"198.51.100.7"}} as never);
    expect(values).toHaveBeenCalledWith({userId,method:"password",agentFamily:"Chrome",trustedIp:null});
    expect(agentFamily("token-secret")).toBe("Other");
    expect(agentFamily("Chrome/"+ "a".repeat(600))).toBe("Other");
  });
  it("uses only the exact configured socket peer and one valid IP",()=>{
    expect(trustedClientIp("192.0.2.2","198.51.100.7",undefined)).toBeNull();
    expect(trustedClientIp("192.0.2.3","198.51.100.7","192.0.2.2")).toBeNull();
    expect(trustedClientIp("192.0.2.2","198.51.100.7, 192.0.2.4","192.0.2.2")).toBeNull();
    expect(trustedClientIp("192.0.2.2","198.51.100.7","192.0.2.2")).toBe("198.51.100.7");
    expect(trustedClientIp("127.0.0.1","198.51.100.7","127.0.0.1")).toBeNull();
  });
  it("bounds the requested period to the last 30 days and now",()=>{
    const now=new Date("2026-12-26T12:00:00Z");
    expect(retainedWindow(now,"2020-01-01T00:00:00Z","2030-01-01T00:00:00Z")).toEqual({
      from:new Date("2026-11-26T12:00:00Z"), until:now,
    });
  });
  it("takes the peer from the Hono socket binding, not headers",async()=>{
    const old=process.env.SEMEL_LOGIN_AUDIT_TRUSTED_PROXY_PEER;
    process.env.SEMEL_LOGIN_AUDIT_TRUSTED_PROXY_PEER="192.0.2.2";
    try {
      for (const peer of ["192.0.2.2","192.0.2.3"]){
        await recordPasswordLogin(userId,{env:{incoming:{socket:{remoteAddress:peer,remoteFamily:"IPv4"}}},req:{header:(name:string)=>name==="x-forwarded-for"?"198.51.100.7":"Other"}} as never);
        expect(values).toHaveBeenLastCalledWith({userId,method:"password",agentFamily:"Other",trustedIp:peer==="192.0.2.2"?"198.51.100.7":null});
      }
    } finally {if(old===undefined)delete process.env.SEMEL_LOGIN_AUDIT_TRUSTED_PROXY_PEER;else process.env.SEMEL_LOGIN_AUDIT_TRUSTED_PROXY_PEER=old;}
  });
  it("denies anonymous, customer and ordinary admin",async()=>{
    const former=process.env.SUPER_ADMIN_ID;
    process.env.SUPER_ADMIN_ID=userId;
    try{
      for(const user of [null,{id:userId,role:"user"},{id:"other",role:"admin"}]){
        const caller=loginSecurityAuditRouter.createCaller({user} as never);
        await expect(caller.list({userId})).rejects.toMatchObject({code:user?"FORBIDDEN":"UNAUTHORIZED"});
      }
      const header=vi.fn();
      const caller=loginSecurityAuditRouter.createCaller({user:{id:userId,role:"admin"},c:{header}} as never);
      await expect(caller.list({userId})).resolves.toEqual({rows:[],nextOffset:null});
      expect(header).toHaveBeenCalledWith("Cache-Control","private, no-store");
      await expect(caller.list({userId,from:"not-a-date"})).rejects.toMatchObject({code:"BAD_REQUEST"});
      await expect(caller.list({userId,from:"2026-12-26T12:00:00Z",until:"2026-12-25T12:00:00Z"})).rejects.toMatchObject({code:"BAD_REQUEST"});
    } finally{if(former===undefined)delete process.env.SUPER_ADMIN_ID;else process.env.SUPER_ADMIN_ID=former;}
  });
});
