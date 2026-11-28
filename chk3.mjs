import pg from 'pg';
import fs from 'node:fs';
const env = Object.fromEntries(fs.readFileSync('.env','utf8').split('\n').filter(l=>l.includes('=')&&!l.trim().startsWith('#')).map(l=>{const i=l.indexOf('=');return [l.slice(0,i).trim(), l.slice(i+1).trim().replace(/^["']|["']$/g,'')];}));
const c = new pg.Client({connectionString: env.DATABASE_URL});
await c.connect();
const r = await c.query("select reference, full_name, email, created_at from quote_requests order by created_at desc limit 5");
console.log(JSON.stringify(r.rows,null,1));
await c.end();
