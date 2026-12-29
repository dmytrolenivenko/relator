// stream a base.gov contratos JSON array (from stdin) -> compact NDJSON (stdout)
import readline from 'node:readline';
let buf='';
const out=process.stdout;
function emit(s){
  s=s.trim(); if(s.endsWith(',')) s=s.slice(0,-1); if(s.endsWith(']')) s=s.slice(0,-1);
  if(!s.startsWith('{')) return;
  let r; try{ r=JSON.parse(s);}catch(e){ process.stderr.write('bad '+s.slice(0,80)+'\n'); return;}
  const props=(r.Lotes||[]).map(l=>l.NumPropostas||0);
  out.write(JSON.stringify({
    id:r.idcontrato, y:r.Ano, proc:r.tipoprocedimento, obj:(r.objectoContrato||'').slice(0,200),
    b:(r.adjudicante||[]).map(a=>[a.nifEntContrato,a.descEntContrato]),
    w:(r.adjudicatarios||[]).map(a=>[a.nifEntContrato,a.descEntContrato]),
    pub:r.dataPublicacao, cel:r.dataCelebracaoContrato, p:r.precoContratual, pe:r.PrecoTotalEfetivo, pb:r.precoBaseProcedimento,
    cpv:(r.CPV||[]).map(c=>c.cpvID).slice(0,2), np:props.length?Math.max(...props):null,
    conc:r.concorrentes?r.concorrentes.length:null, fad:(r.fundamentAjusteDireto||'').slice(0,160), mec:r.TipoMEC||'', reg:r.regime||'',
    cap:r.CausasAlteraPreco||''
  })+'\n');
}
let depth=0, inStr=false, esc=false, start=-1;
process.stdin.setEncoding('utf8');
process.stdin.on('data',chunk=>{
  let s=buf+chunk; let i=0; let lastCut=0;
  for(;i<s.length;i++){
    const c=s[i];
    if(inStr){ if(esc) esc=false; else if(c==='\\') esc=true; else if(c==='"') inStr=false; continue;}
    if(c==='"'){inStr=true;continue;}
    if(c==='{'){ if(depth===0) start=i; depth++; }
    else if(c==='}'){ depth--; if(depth===0){ emit(s.slice(start,i+1)); lastCut=i+1; start=-1; } }
  }
  buf = start>=0 ? s.slice(start) : '';
  if(start>=0){ /* rescan state: reset to beginning of object */ depth=0; inStr=false; esc=false; start=-1; buf=buf; reparse=true;}
});
let reparse=false;
