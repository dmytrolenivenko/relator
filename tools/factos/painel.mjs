/*
 * Factos interessantes: one self-contained page, docs/factos/factos.html.
 * Text = docs/factos/achados.json (hand-written). Numbers = .work/factos/dados.json (tools/factos/analisa.mjs).
 * Data is embedded; all text is inserted with textContent only.
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '../..');
const A = JSON.parse(fs.readFileSync(path.join(ROOT, 'docs/factos/achados.json'), 'utf8'));
const d = JSON.parse(fs.readFileSync(path.join(ROOT, '.work/factos/dados.json'), 'utf8'));

// court and law dates that are not in the AR data (from the nota técnica, the OCC opinion and the Diário da República)
const ivaLinha = [
 { data: '2009-01-01', t: 'Verba 2.23 em vigor (Lei 64-A/2008): IVA a 6% na reabilitação urbana em ARU' },
 { data: '2012-08-14', t: 'Lei 32/2012: as câmaras podem delimitar uma ARU sem aprovar logo a ORU' },
 { data: '2019-01-01', t: 'Por volta de 2019 a AT começa a exigir ORU aprovada (segundo a OCC)', aprox: true },
 { data: '2023-10-06', t: 'Mais Habitação (Lei 56/2023) muda a verba para o futuro' },
 { data: '2025-03-26', t: 'STA uniformiza jurisprudência: sem ORU não há 6% (Proc. 012/24.9BALSB)', lado: 'estado' },
 { data: '2026-01-01', t: 'Tribunal Constitucional confirma essa leitura (Acórdão 108/2026, segundo a OCC)', lado: 'estado', aprox: true },
 ...d.iva.fases.filter(f => /Entrada|Votação na generalidade|Votação final global|Lei \(Publicação DR\)/.test(f.fase)).map(f => ({ data: f.data, t: ({ 'Entrada': 'PSD entrega o Projeto de Lei 642/XVII', 'Votação na generalidade': 'Aprovado na generalidade' + (f.unanime ? ', por unanimidade' : ''), 'Votação final global': 'Votação final global' + (f.unanime ? ', por unanimidade' : ''), 'Lei (Publicação DR)': 'Publicada a Lei n.º 48/2026, com efeitos desde 2009' })[f.fase] || f.fase, lado: 'setor' })),
];
const DATA = {
 ivaLinha, ivaAutores: d.iva.autoresPerfil,
 mauricio: { past: d.mauricio.past, cur: d.mauricio.cur, rows: d.empresasDeputados.find(o => /CFL/.test(o.org)).rows },
 avencas: d.avencas, nomes: d.nomes, limiar: d.limiar, limiarCompradores: d.limiarCompradores,
 gondomar: d.gondomar.flatMap(x => x.rows), dentsu: d.dentsu.flatMap(x => x.rows), derrapagens: d.derrapagens,
 umaProposta: d.umaProposta.top, paresTop: d.paresTop, leisRapidas: d.leisRapidas, autarquiasMes: d.autarquiasMes,
};
const css = fs.readFileSync(path.join(ROOT, 'docs/cofre/cofre.html'), 'utf8').match(/<style>([\s\S]*?)<\/style>/)[1];
const json = s => JSON.stringify(s).replace(/</g, '\\u003c');

const html = `<!DOCTYPE html>
<html lang="pt-PT"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${A.titulo} · interno</title>
<style>${css}
.f-prova{background:var(--s1);color:#fff}.f-pista{background:var(--s2);color:#fff}.f-ruido{background:var(--muted);color:var(--text-primary)}
.badge{display:inline-block;font-size:11px;font-weight:600;border-radius:999px;padding:2px 8px;margin-right:6px;vertical-align:2px;text-transform:uppercase;letter-spacing:.03em}
.item p{font-size:14.5px;line-height:1.55;margin:0 0 10px;max-width:76ch}.ress{font-size:13px;color:var(--text-secondary);border-left:3px solid var(--axis);padding:2px 0 2px 10px;margin:8px 0;max-width:76ch}
.fontes{font-size:12.5px;margin:6px 0 0;padding-left:18px}.fontes a{color:var(--s1)}td a{color:var(--s1)}
.sec-t{margin:28px 0 10px;font-size:22px}.num{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}
.tl{list-style:none;margin:10px 0;padding:0 0 0 16px;border-left:2px solid var(--grid)}.tl li{position:relative;margin:0 0 9px;font-size:13.5px}
.tl li::before{content:"";position:absolute;left:-22px;top:4px;width:10px;height:10px;border-radius:50%;background:var(--muted);border:2px solid var(--surface-1)}
.tl li.estado::before{background:var(--s1)}.tl li.setor::before{background:var(--s2)}.tl .dt{font-variant-numeric:tabular-nums;color:var(--text-secondary);margin-right:6px}
.legend{font-size:12px;color:var(--text-secondary);display:flex;gap:14px;flex-wrap:wrap;margin:4px 0}.legend i{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:5px;vertical-align:-1px}
nav.bar a{text-decoration:none}details summary{cursor:pointer;font-size:13px;color:var(--text-secondary);margin-top:8px}
.limits{font-size:13px;color:var(--text-secondary)}
.tw{overflow-x:auto;max-width:100%}.tw table{min-width:560px}.item{overflow-wrap:anywhere;min-width:0}.wrap{min-width:0}html,body{overflow-x:hidden}
</style></head>
<body><div class="viz-root"><div class="wrap">
<h1 id="h1"></h1><p class="sub" id="sub"></p>
<div class="legend"><span><i class="f-prova"></i>prova: facto direto</span><span><i class="f-pista"></i>pista: coincidência que merece pergunta</span><span><i class="f-ruido"></i>ruído: parecia, mas não é</span></div>
<nav class="bar" id="nav"></nav>
<main id="main"></main>
<p class="limits" id="limits"></p>
<p class="limits" id="gen"></p>
</div></div>
<div class="tip" id="tip" hidden></div>
<script>
const A=${json(A)}, D=${json(DATA)}, GEN=${json({ at: d.geradoEm, n: d.contratos })};
const el=(t,c,txt)=>{const e=document.createElement(t);if(c)e.className=c;if(txt!=null)e.textContent=txt;return e;};
const eur=n=>new Intl.NumberFormat('pt-PT',{maximumFractionDigits:0}).format(n)+' €';
const int=n=>new Intl.NumberFormat('pt-PT').format(n);
const tip=document.getElementById('tip');
const showTip=(ev,txt)=>{tip.textContent=txt;tip.style.display='block';tip.style.left=Math.min(ev.clientX+12,innerWidth-260)+'px';tip.style.top=(ev.clientY+12)+'px';};
const hideTip=()=>{tip.style.display='none';};
function table(cols,rows){const t=el('table');const h=t.createTHead().insertRow();cols.forEach(c=>{const th=el('th',c.num?'num':'',c.h);h.appendChild(th);});const b=t.createTBody();
 rows.forEach(r=>{const tr=b.insertRow();cols.forEach(c=>{const td=tr.insertCell();if(c.num)td.className='num';const v=c.f(r);if(c.link&&r.link){const a=el('a',null,v);a.href=r.link;a.target='_blank';a.rel='noopener';td.appendChild(a);}else td.textContent=v;});});const w=el('div','tw');w.appendChild(t);return w;}
function details(label,node){const x=el('details');x.appendChild(el('summary',null,label));x.appendChild(node);return x;}
const NS='http://www.w3.org/2000/svg';const sv=(t,a)=>{const e=document.createElementNS(NS,t);for(const k in a)e.setAttribute(k,a[k]);return e;};
// bar chart: one series, bars just below a legal limit are drawn in the accent and labelled
function bars(data,{x,y,label,hi,lab,fmt}){const W=760,H=240,P={l:52,r:8,t:18,b:34};const svg=sv('svg',{viewBox:'0 0 '+W+' '+H,width:'100%',role:'img','aria-label':label});
 const max=Math.max(...data.map(y));const n=data.length;const bw=(W-P.l-P.r)/n;const Y=v=>P.t+(H-P.t-P.b)*(1-v/max);
 for(let g=0;g<=4;g++){const v=max*g/4;svg.appendChild(sv('line',{x1:P.l,x2:W-P.r,y1:Y(v),y2:Y(v),stroke:'var(--grid)'}));const t=sv('text',{x:P.l-6,y:Y(v)+4,'text-anchor':'end','font-size':11,class:'sec'});t.textContent=int(Math.round(v));svg.appendChild(t);}
 data.forEach((r,i)=>{const h=H-P.b-Y(y(r));const x0=P.l+i*bw+1;const rect=sv('rect',{x:x0,y:Y(y(r)),width:Math.max(bw-2,1),height:Math.max(h,0),rx:Math.min(4,bw/3),fill:hi&&hi(r)?'var(--s2)':'var(--s1)'});svg.appendChild(rect);
  const hit=sv('rect',{x:P.l+i*bw,y:P.t,width:bw,height:H-P.t-P.b,fill:'transparent'});hit.addEventListener('mousemove',ev=>showTip(ev,fmt(r)));hit.addEventListener('mouseleave',hideTip);svg.appendChild(hit);
  if(lab&&lab(r)){const t=sv('text',{x:x0+bw/2,y:Y(y(r))-5,'text-anchor':'middle','font-size':11});t.textContent=lab(r);svg.appendChild(t);}
  if(x(r,i)){const t=sv('text',{x:x0+bw/2,y:H-P.b+16,'text-anchor':'middle','font-size':11,class:'sec'});t.textContent=x(r,i);svg.appendChild(t);}});
 return svg;}
const R={
 ivaLinha(){const ul=el('ul','tl');D.ivaLinha.forEach(e=>{const li=el('li',e.lado||'');li.appendChild(el('span','dt',(e.aprox?'± ':'')+e.data.slice(0,e.aprox?4:10)));li.appendChild(document.createTextNode(e.t));ul.appendChild(li);});
  const f=document.createDocumentFragment();const lg=el('div','legend');[['var(--s1)','decisão a favor das finanças'],['var(--s2)','passo a favor do setor']].forEach(([c,t])=>{const s=el('span');const i=el('i');i.style.background=c;s.appendChild(i);s.appendChild(document.createTextNode(t));lg.appendChild(s);});f.appendChild(lg);f.appendChild(ul);return f;},
 ivaAutores(){return details('Os 16 autores e a profissão declarada',table([{h:'Deputado',f:r=>r.nome},{h:'Círculo',f:r=>r.dist},{h:'Profissão',f:r=>r.prof}],D.ivaAutores));},
 mauricio(){const f=document.createDocumentFragment();f.appendChild(table([{h:'Publicado',f:r=>r.pub,link:1},{h:'Comprador',f:r=>r.buyer},{h:'Procedimento',f:r=>r.proc},{h:'Objeto',f:r=>r.obj.slice(0,90)},{h:'Valor',num:1,f:r=>eur(r.p)}],D.mauricio.rows));
  f.appendChild(details('Cargos declarados na biografia oficial da AR',(()=>{const u=el('ul','fontes');[...D.mauricio.cur.map(c=>'Atual: '+c),...D.mauricio.past.map(c=>'Antes: '+c)].forEach(c=>u.appendChild(el('li',null,c.replace(/\\s+/g,' '))));return u;})()));return f;},
 avencas(){const f=document.createDocumentFragment();const rows=Object.entries(D.avencas.porPartido).map(([k,v])=>({k,n:v.n,s:v.s})).sort((a,b)=>b.n-a.n);
  f.appendChild(table([{h:'Partido citado no contrato',f:r=>r.k},{h:'Contratos',num:1,f:r=>int(r.n)},{h:'Total',num:1,f:r=>eur(r.s)}],rows));
  f.appendChild(details('Exemplos',table([{h:'Publicado',f:r=>r.pub,link:1},{h:'Câmara',f:r=>r.buyer},{h:'Objeto',f:r=>r.obj.slice(0,110)},{h:'Valor',num:1,f:r=>eur(r.p)}],D.avencas.exemplos)));return f;},
 nomes(){return details('Os 6 nomes encontrados',table([{h:'Nome',f:r=>r.who},{h:'Quem é',f:r=>(r.kind==='ministro'?'ministro':r.party+', '+(r.dist||''))+' · '+(r.prof||'')},{h:'Contratos',num:1,f:r=>int(r.n)},{h:'Total',num:1,f:r=>eur(r.total)},{h:'Compradores',f:r=>[...new Set(r.rows.map(x=>x.buyer))].slice(0,3).join('; ')}],D.nomes));},
 limiar(){const f=document.createDocumentFragment();
  f.appendChild(bars(D.limiar,{label:'Ajustes diretos por escalão de 500 euros, de 15 000 a 31 000 euros',y:r=>r.n,x:r=>r.de%2000===0?(r.de/1000)+' mil':'',hi:r=>r.de===19500||r.de===29500,lab:r=>r.de===19500?'19 500–19 999 €: '+int(r.n):r.de===29500?'29 500–29 999 €: '+int(r.n):'',fmt:r=>int(r.de)+'–'+int(r.de+499)+' €: '+int(r.n)+' ajustes diretos'}));
  f.appendChild(el('p','sub','Ajustes diretos (regime geral) de 2022 a 2026 por escalão de 500 €. A laranja, o escalão mesmo abaixo do teto legal (20 mil para bens e serviços, 30 mil para obras).'));
  f.appendChild(details('Tabela',table([{h:'Escalão',f:r=>int(r.de)+'–'+int(r.de+499)+' €'},{h:'Ajustes diretos',num:1,f:r=>int(r.n)}],D.limiar)));
  f.appendChild(details('Quem mais compra entre 19 500 € e 19 999 €',table([{h:'Comprador',f:r=>r.buyer},{h:'Contratos',num:1,f:r=>int(r.n)}],D.limiarCompradores)));return f;},
 gondomar(){return table([{h:'Publicado',f:r=>r.pub,link:1},{h:'Fornecedor',f:r=>r.winner},{h:'Objeto',f:r=>r.obj.slice(0,90)},{h:'Valor',num:1,f:r=>eur(r.p)}],D.gondomar);},
 dentsu(){return table([{h:'Publicado',f:r=>r.pub,link:1},{h:'Fornecedor',f:r=>r.winner},{h:'Objeto',f:r=>r.obj.slice(0,80)},{h:'Valor',num:1,f:r=>eur(r.p)}],D.dentsu);},
 derrapagens(){return table([{h:'Publicado',f:r=>r.pub,link:1},{h:'Comprador',f:r=>r.buyer.slice(0,45)},{h:'Fornecedor',f:r=>r.winner.slice(0,45)},{h:'Inicial',num:1,f:r=>eur(r.p)},{h:'Depois',num:1,f:r=>eur(r.novo)},{h:'×',num:1,f:r=>String(r.x).replace('.',',')},{h:'Motivo declarado',f:r=>r.porque.slice(0,110)}],D.derrapagens);},
 umaProposta(){return details('Os 15 maiores',table([{h:'Publicado',f:r=>r.pub,link:1},{h:'Comprador',f:r=>r.buyer.slice(0,45)},{h:'Vencedor',f:r=>r.winner.slice(0,45)},{h:'Objeto',f:r=>r.obj.slice(0,80)},{h:'Valor',num:1,f:r=>eur(r.p)}],D.umaProposta));},
 paresTop(){return details('Os 15 maiores pares',table([{h:'Comprador',f:r=>r.buyer.slice(0,50)},{h:'Fornecedor',f:r=>r.winner.slice(0,50)},{h:'Ajustes diretos',num:1,f:r=>int(r.n)},{h:'Total',num:1,f:r=>eur(r.total)}],D.paresTop));},
 leisRapidas(){return details('As 12 iniciativas mais rápidas até à votação final',table([{h:'Dias',num:1,f:r=>String(r.dias)},{h:'Iniciativa',f:r=>r.tipo+' '+r.nr,link:1},{h:'Autores',f:r=>r.autores},{h:'Título',f:r=>r.titulo.slice(0,110)},{h:'Votação',f:r=>r.unanime?'unanimidade':r.votos.slice(0,90)}],D.leisRapidas));},
 autarquiasMes(){const f=document.createDocumentFragment();f.appendChild(bars(D.autarquiasMes,{label:'Ajustes diretos de câmaras e freguesias por mês',y:r=>r.n,x:r=>r.mes.endsWith('-01')?r.mes.slice(0,4):'',hi:r=>r.mes==='2025-10',lab:r=>r.mes==='2025-10'?'autárquicas':'',fmt:r=>r.mes+': '+int(r.n)+' ajustes diretos, '+eur(r.total)}));
  f.appendChild(el('p','sub','Ajustes diretos de câmaras e freguesias por mês, 2023–2026. A laranja, o mês das autárquicas (outubro de 2025). O último mês ainda está incompleto.'));
  f.appendChild(details('Tabela',table([{h:'Mês',f:r=>r.mes},{h:'Ajustes diretos',num:1,f:r=>int(r.n)},{h:'Valor',num:1,f:r=>eur(r.total)}],D.autarquiasMes)));return f;},
};
document.getElementById('h1').textContent=A.titulo;document.getElementById('sub').textContent=A.subtitulo;
const nav=document.getElementById('nav'),main=document.getElementById('main');
A.secoes.forEach(s=>{const a=el('a','chip',s.titulo);a.href='#'+s.id;nav.appendChild(a);
 const sec=el('section');sec.id=s.id;sec.appendChild(el('h2','sec-t',s.titulo));
 s.itens.forEach(it=>{const c=el('div','card item');const h=el('h3');h.appendChild(el('span','badge f-'+it.forca,it.forca));h.appendChild(document.createTextNode(it.titulo));c.appendChild(h);
  it.texto.forEach(p=>c.appendChild(el('p',null,p)));if(it.ressalva)c.appendChild(el('p','ress','Ressalva: '+it.ressalva));
  if(it.dados&&R[it.dados])c.appendChild(R[it.dados]());
  if(it.fontes){const u=el('ul','fontes');it.fontes.forEach(f=>{const li=el('li');const a=el('a',null,f.t);a.href=f.url;a.target='_blank';a.rel='noopener';li.appendChild(a);u.appendChild(li);});c.appendChild(u);}
  sec.appendChild(c);});main.appendChild(sec);});
document.getElementById('limits').textContent='Limites: '+A.limites;
document.getElementById('gen').textContent='Gerado a '+GEN.at.slice(0,10)+' a partir de '+int(GEN.n)+' contratos do base.gov (2022–2026), dos dados abertos da AR e dos documentos citados. Scripts: tools/factos/.';
</script></body></html>`;
fs.writeFileSync(path.join(ROOT, 'docs/factos/factos.html'), html);
console.log('docs/factos/factos.html', Math.round(html.length / 1024), 'KB');
