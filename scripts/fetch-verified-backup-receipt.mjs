// A one-shot, in-memory recipient key. Save only the original pair descriptor
// and checksums to the private rescue directory, outside all Git worktrees.
import { spawnSync } from "node:child_process";
import { constants, generateKeyPairSync, privateDecrypt } from "node:crypto";
import { existsSync, mkdirSync, realpathSync, readFileSync, writeFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import assert from "node:assert/strict";
const repo="kitokoh/semel-savunma-website";

const sha=process.argv[2];
function check(ok,reason){if(!ok)throw Error(reason)}
function gh(...args) {
  const run=spawnSync("gh",args,{stdio:["ignore","pipe","pipe"],windowsHide:true,encoding:"utf8",timeout:55000,env:{...process.env,GH_PROMPT_DISABLED:"1"}});
  if(run.status!==0)throw Error("GitHub indisponible ou demande non autorisée.");
  return run.stdout.trim();
}
function decodeProof(bytes) {
  const body=bytes.toString("utf8");
  const m=/^semel-pair-v1\n(semel-[0-9]{8}T[0-9]{6}Z) (run\.[A-Za-z0-9]{8})\n([0-9a-f]{64}  postgresql\.dump\n[0-9a-f]{64}  media-blobs\.dump\n)$/.exec(body);
  check(m && m[0]===body, "Relevé incohérent");
  const [,tag,run,manifest]=m;
  return {tag,run,manifest};
}
async function main(){
  check(/^[a-f0-9]{40}$/.test(sha),"Fournir la révision complète vérifiée.");
  check(process.argv[3], "Indiquer un dossier privé existant hors dépôt.");
  const base=realpathSync(process.argv[3]);
  check(statSync(base).isDirectory(), "Dossier privé requis.");
  for(let dir=base;;dir=dirname(dir)){
    check(!existsSync(join(dir,".git")), "Le relevé doit rester hors du dépôt.");
    if(dirname(dir)===dir)break;
  }
  check(gh("api","repos/"+repo+"/git/ref/heads/main","--jq",".object.sha")===sha,"La branche a changé.");
  const {privateKey,publicKey}=generateKeyPairSync("rsa",{modulusLength:3072});
  const spki=publicKey.export({type:"spki",format:"der"}).toString("base64");
  const url=gh("workflow","run","backup-capacity-diagnostic.yml","--repo",repo,"--ref","main","-f","verified_pair=true","-f","recipient_public_key="+spki);
  const match=/\/actions\/runs\/([0-9]+)$/.exec(url);
  check(match && url.startsWith("https://github.com/"+repo+"/actions/runs/"),"Association de la demande impossible.");
  const run=match[1];
  console.log("Diagnostic chiffré lancé : "+url);
  let ready=false;
  for(let i=0;i<42;i++){
    await sleep(6000);
    const meta=JSON.parse(gh("api","repos/"+repo+"/actions/runs/"+run));
    check(meta.head_sha===sha && meta.run_attempt===1 && meta.event==="workflow_dispatch" && meta.head_branch==="main" && meta.path===".github/workflows/backup-capacity-diagnostic.yml","Source du relevé non vérifiée.");
    if(meta.status==="completed"){
      check(meta.conclusion==="success","Serveur non vérifié ou restauration associée absente.");
      ready=true;break;
    }
  }
  check(ready,"Délai de la sonde dépassé.");
  const dir=join(base,"releve-"+run);
  mkdirSync(dir,{mode:0o700});
  gh("run","download",run,"-R",repo,"-n","semel-backup-capacity-sealed","--dir",dir);
  const packet=join(dir,"semel-capacity-"+run+"-1.oaep");
  check(statSync(packet).size===384,"Taille incorrecte.");
  const bytes=privateDecrypt({key:privateKey,padding:constants.RSA_PKCS1_OAEP_PADDING,oaepHash:"sha256"},readFileSync(packet));
  const receipt=decodeProof(bytes);
  bytes.fill(0);
  const opts={encoding:"utf8",flag:"wx",mode:0o600};
  writeFileSync(join(dir,"last-pair.sha256"),receipt.manifest,opts);
  writeFileSync(join(dir,"last-pair"),receipt.tag+" "+receipt.run+"\n",opts);
  writeFileSync(join(dir,"origine.json"),JSON.stringify({sha,action:url,retrieved:new Date().toISOString()},null,2),opts);
  console.log("RELEVE_VERIFIE — deux empreintes conservées séparément des archives.");
}
if(process.argv[2]==="--self-test"){
  const expected="semel-pair-v1\nsemel-20270101T100000Z run.abcd1234\n"+"a".repeat(64)+"  postgresql.dump\n"+"b".repeat(64)+"  media-blobs.dump\n";
  assert.equal(decodeProof(Buffer.from(expected)).run,"run.abcd1234");
  for(const bad of [expected+"x",expected.replace("run.","../"),expected.replace("postgresql","other"),expected.slice(0,-1)])assert.throws(()=>decodeProof(Buffer.from(bad)));
  console.log("Relevé fictif et quatre refus validés.");
}else{
  main().catch(e=>{console.error("Réception interrompue : "+(e.message.startsWith("error:")?"enveloppe invalide":e.message.slice(0,110)));process.exitCode=1});
}
