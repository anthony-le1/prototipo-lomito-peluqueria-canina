var $=function(s,c){return (c||document).querySelector(s)},$$=function(s,c){return [].slice.call((c||document).querySelectorAll(s))};
function esc(s){return String(s).replace(/[&<>"']/g,function(c){return '&#'+c.charCodeAt(0)+';'})}
function decir(t){$('#vivo').textContent=t}
var OK='<svg viewBox="0 0 24 24"><path d="M5 12.500l4.500 4.500L19 7.500"/></svg>';
/* ── datos (ficticios) ── */
var ET=['Recibido','Baño','Secado','Corte','Listo'];
var FR=['ya llegó','está en el baño','está en secado','está en corte','está listo'];
var SV=[{k:'bano',n:'Baño',p:18},{k:'corte',n:'Baño y corte',p:28},{k:'cons',n:'Consulta',p:25}];
var TA=[{n:'Pequeño',x:0},{n:'Mediano',x:6},{n:'Grande',x:12}];
var HO=['11:00','12:30','15:00','16:30'];
var CO=[{n:'Osito',d:'Rizos parejos y ojos despejados.',p:34,m:100,i:'osito'},{n:'Schnauzer',d:'Barba, cejas y lomo bien marcados.',p:32,m:90,i:'schnauzer'},{n:'Deslanado',d:'Menos pelo en casa, sin perder el largo.',p:30,m:80,i:'deslanado'}];
var EX=[{n:'Uñas',p:4,m:10},{n:'Oídos',p:3,m:5},{n:'Dientes',p:6,m:10}];
var T=[{id:1,n:'Tobi',d:'Andrés',s:'Baño y corte',h:'10:00',p:28,e:2},{id:2,n:'Lola',d:'Marcela',s:'Baño',h:'10:30',p:24,e:1},{id:3,n:'Bruno',d:'Diego',s:'Osito',h:'09:30',p:34,e:3},{id:4,n:'Coco',d:'Elena',s:'Baño',h:'11:00',p:18,e:0},{id:5,n:'Max',d:'Javier',s:'Schnauzer',h:'09:00',p:32,e:4}];
var AV=[{t:'Hola, Javier. Max ya puede volver a casa. Te espera en recepción.',h:'10:52'}];
var usado={'11:00':1}, R={s:1,t:0,h:'12:30',n:'',ok:null}, C={c:0,t:0,nu:0,ex:{}}, sid=6;
function hora(){var d=new Date();return ('0'+d.getHours()).slice(-2)+':'+('0'+d.getMinutes()).slice(-2)}
function precio(){return SV[R.s].p+(R.s===2?0:TA[R.t].x)}
function libre(){return HO.filter(function(h){return !usado[h]})[0]}
function alta(o){T.push({id:sid++,n:o.n||'Tu mascota',d:o.d||'Cliente web',s:o.s,h:o.h,p:o.p,e:0});usado[o.h]=1;if(R.h===o.h)R.h=libre();equipo()}
/* ── reserva ── */
function rad(nm,arr,sel,dis){return arr.map(function(a,i){return '<label><input type="radio" name="'+nm+'" value="'+i+'"'+(i===sel?' checked':'')+(dis&&dis(i)?' disabled':'')+'><span>'+a+'</span></label>'}).join('')}
function reserva(){var e=$('#re');
  if(R.ok){e.innerHTML='<div class="hecho"><h2>'+esc(R.ok.n)+' tiene turno a las '+R.ok.h+'</h2><p>'+R.ok.s+', $'+R.ok.p+'. Te escribimos por WhatsApp en cada etapa.</p><div class="fin"><button class="btn" type="button" id="verEq">Ver en el equipo</button><button class="btn bo" type="button" id="otra">Otra reserva</button></div></div>';
    $('#verEq').onclick=function(){ir('equipo')};$('#otra').onclick=function(){R.ok=null;R.n='';reserva()};return}
  if(!R.h){e.innerHTML='<div class="hecho"><h2>Ya no quedan turnos</h2><p>Escríbenos y te buscamos el primero de mañana.</p><div class="fin"><button class="btn" type="button" data-wa="persona" data-d="Busco turno para mañana">Escribir por WhatsApp</button></div></div>';return}
  e.innerHTML='<h2>Reserva su turno</h2><fieldset class="op"><legend class="vivo">Servicio</legend>'+rad('s',SV.map(function(s){return s.n}),R.s)+'</fieldset>'+
   '<fieldset class="op"><legend class="vivo">Tamaño</legend>'+rad('t',TA.map(function(t){return t.n}),R.t,function(){return R.s===2})+'</fieldset>'+
   '<fieldset class="op"><legend class="vivo">Hora</legend>'+rad('h',HO,HO.indexOf(R.h),function(i){return usado[HO[i]]})+'</fieldset>'+
   '<input class="nom" id="nom" maxlength="24" placeholder="Nombre de tu mascota" aria-label="Nombre de tu mascota" autocomplete="off" value="'+esc(R.n)+'"><div class="fin"><div class="pr" id="pr">$'+precio()+'</div><button class="btn" type="button" id="ir">Reservar</button></div>';
  $('#nom').oninput=function(){R.n=this.value};
  $('#ir').onclick=function(){var n=R.n.trim();if(!n){$('#nom').focus();$('#nom').placeholder='¿Cómo se llama?';decir('Escribe el nombre de tu mascota');return}gesto('feliz',3);
    var o={n:n,s:SV[R.s].n,h:R.h,p:precio()};alta(o);R.ok=o;reserva();decir('Reserva lista para '+n+' a las '+o.h)};
}
$('#re').addEventListener('change',function(e){var i=e.target;if(i.type!=='radio')return;var v=+i.value;if(i.name==='s'){R.s=v;var tm=R.t;$$('input[name=t]').forEach(function(x){x.disabled=v===2})}else if(i.name==='t')R.t=v;else R.h=HO[v];$('#pr').textContent='$'+precio()});
/* ── en vivo ── */
function vivo(){var n=T[0];$('#vi').innerHTML='<h2>Tobi '+FR[n.e]+'</h2><p>'+(n.e===4?'Te espera en recepción.':'Entró a las '+n.h+'. Sigue: '+ET[n.e+1].toLowerCase()+'.')+'</p><ol class="pasos" aria-label="Etapa '+(n.e+1)+' de 5">'+ET.map(function(_,i){return '<li class="'+(i<n.e||n.e===4?'ok':i===n.e?'ya':'')+'"></li>'}).join('')+'</ol><button class="btn cl" type="button" data-wa="lista" data-d="¿Mi mascota está lista?">Seguir por WhatsApp</button>'}
/* ── cortes ── */
function cortes(){$('#b2').innerHTML=CO.map(function(c,i){return '<button class="t es" type="button" data-c="'+i+'" aria-pressed="'+(i===C.c)+'"><img src="img/'+c.i+'.webp" alt=""><i>'+OK+'</i><div><h2>'+c.n+'</h2><p>'+c.d+'</p></div></button>'}).join('')+
  '<div class="t ca"><h2 id="cn"></h2><fieldset class="op"><legend>Tamaño</legend>'+rad('ct',TA.map(function(t){return t.n}),C.t)+'</fieldset><fieldset class="op"><legend>Pelaje</legend>'+rad('cp',['Cepillado','Con nudos'],C.nu)+'</fieldset><fieldset class="op"><legend>Extras</legend>'+EX.map(function(x,i){return '<label><input type="checkbox" name="cx" value="'+i+'"><span>'+x.n+' +$'+x.p+'</span></label>'}).join('')+'</fieldset><div class="fin"><div class="pr" id="cpr"></div><small id="cm"></small></div><button class="btn" type="button" id="cir">Reservar este corte</button></div>';suma();
  $('#cir').onclick=function(){var x=calc();if(!libre()){WA.abrir('persona','Busco turno para mañana');return}WA.abrir('corteWeb','Quiero el corte '+CO[C.c].n.toLowerCase()+' ($'+x.p+')')}}
function calc(){var p=CO[C.c].p+TA[C.t].x+(C.nu?8:0),m=CO[C.c].m+C.t*20+(C.nu?25:0);EX.forEach(function(x,i){if(C.ex[i]){p+=x.p;m+=x.m}});return {p:p,m:m}}
function suma(){var x=calc();$('#cn').textContent=CO[C.c].n;$('#cpr').textContent='$'+x.p;$('#cm').textContent='Listo en '+Math.floor(x.m/60)+' h '+(x.m%60?x.m%60+' min':'')}
$('#b2').addEventListener('click',function(e){var b=e.target.closest('[data-c]');if(!b)return;C.c=+b.dataset.c;$$('.es').forEach(function(x){x.setAttribute('aria-pressed',x===b)});suma()});
$('#b2').addEventListener('change',function(e){var i=e.target;if(i.name==='ct')C.t=+i.value;if(i.name==='cp')C.nu=+i.value;if(i.name==='cx')C.ex[i.value]=i.checked;suma()});
/* ── carnet ── */
var hoy=new Date(),MES=['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'];
function dd(n){var d=new Date(hoy);d.setDate(d.getDate()+n);return d.getDate()+' '+MES[d.getMonth()]+' '+d.getFullYear()}
$('#vac').innerHTML=[['Séxtuple','Refuerzo: '+dd(18),0],['Antirrábica','Vence: '+dd(192),1],['Tos de las perreras','Vence: '+dd(140),1],['Desparasitación','Próxima: '+dd(47),1]].map(function(v){return '<div class="fila"><div><b>'+v[0]+'</b><small>'+v[1]+'</small></div><span class="es1 '+(v[2]?'v':'p')+'">'+(v[2]?'Al día':'Por vencer')+'</span></div>'}).join('');
$('#his').innerHTML=[['Baño y corte','Hoy'],['Control general',dd(-34)],['Baño',dd(-62)]].map(function(v){return '<div class="fila"><div><b>'+v[0]+'</b><small>'+v[1]+'</small></div></div>'}).join('');
(function(){var P=[11.8,11.9,12.1,12.2,12.3,12.4],x=function(i){return 14+i*58.400},y=function(v){return 96-(v-11.6)*88},m=hoy.getMonth(),l=P.map(function(v,i){return x(i)+','+y(v)}).join(' ');
 $('#pz').innerHTML='<polyline points="'+l+'" fill="none" stroke="#22313F" stroke-width="2.500" stroke-linecap="round" stroke-linejoin="round"/><circle cx="'+x(5)+'" cy="'+y(12.4)+'" r="6" fill="#22313F"/><text x="'+x(5)+'" y="'+(y(12.4)-14)+'" text-anchor="end" font-size="20" font-weight="600" fill="#22313F">12,4 kg</text>'+P.map(function(_,i){return '<text x="'+x(i)+'" y="126" text-anchor="middle" font-size="13" fill="#54626F">'+MES[(m-5+i+12)%12]+'</text>'}).join('')})();
/* ── equipo ── */
function equipo(){vivo();
  $('#num').innerHTML='<div><b>'+T.length+'</b><span>turnos</span></div><div><b>'+T.filter(function(t){return t.e<4}).length+'</b><span>en proceso</span></div><div><b>$'+T.reduce(function(a,t){return a+t.p},0)+'</b><span>del día</span></div>';
  $('#tb').innerHTML=ET.map(function(e,i){var L=T.filter(function(t){return t.e===i});return '<div class="co'+(i===4?' f':'')+'"><h2>'+e+'<span>'+L.length+'</span></h2>'+L.map(function(t){return '<div class="fi"><b>'+esc(t.n)+'</b><p>'+esc(t.s)+', '+t.h+'<br>'+esc(t.d)+'</p>'+(i<4?'<button type="button" data-a="'+t.id+'" aria-label="Pasar a '+esc(t.n)+' a '+ET[i+1]+'">'+(i===3?'Avisar que está listo':'Pasar a '+ET[i+1].toLowerCase())+'</button>':'<button type="button" data-e="'+t.id+'">Entregar</button>')+'</div>'}).join('')+'</div>'}).join('')+
  '<div class="av oc"><h2>Avisos por WhatsApp</h2><ol>'+AV.slice(0,4).map(function(a){return '<li>'+esc(a.t)+'<small>Enviado '+a.h+'</small></li>'}).join('')+'</ol></div>'}
$('#tb').addEventListener('click',function(e){var b=e.target.closest('button');if(!b)return;
  if(b.dataset.a){var t=T.filter(function(t){return t.id==b.dataset.a})[0];t.e++;var m=t.e===4?t.n+' ya puede volver a casa. Te espera en recepción.':t.e===1?t.n+' acaba de entrar al baño.':'';if(m){m='Hola, '+t.d+'. '+m;if(t.d==='Cliente web')m='Hola. '+m.split('. ').slice(1).join('. ');AV.unshift({t:m,h:hora()});decir('Aviso enviado: '+m)}equipo()}
  else if(b.dataset.e){var i=T.findIndex(function(t){return t.id==b.dataset.e});decir(T[i].n+' entregado');T.splice(i,1);equipo()}});
/* ── navegación y comparador ── */
function ir(v){$$('.view').forEach(function(s){s.classList.toggle('on',s.id===v)});$$('.tabs button').forEach(function(b){if(b.dataset.v===v)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')});scrollTo(0,0)}
document.addEventListener('click',function(e){var b=e.target.closest('[data-v]');if(b){ir(b.dataset.v);return}b=e.target.closest('[data-wa]');if(b)WA.abrir(b.dataset.wa,b.dataset.d)});
var ad=$('#ad'),rg=$('#rg');rg.addEventListener('input',function(){ad.style.setProperty('--x',rg.value+'%')});
function guino(){if(matchMedia('(prefers-reduced-motion:reduce)').matches)return;var t0=performance.now();(function f(n){var k=(n-t0)/1500;if(k>=1||document.activeElement===rg){if(k>=1)ad.style.setProperty('--x','50%');return}ad.style.setProperty('--x',(50+Math.sin(k*Math.PI*2)*16*(1-k))+'%');requestAnimationFrame(f)})(t0)}
reserva();cortes();equipo();
new IntersectionObserver(function(e,o){if(e[0].isIntersecting){o.disconnect();guino()}},{threshold:.6}).observe(ad);
/* ── Tobi en la portada: llega con lodo y se baña frotándolo ── */
var por=$('#por'),na=$('#na'),chi=$('#chi'),quieto=matchMedia('(prefers-reduced-motion:reduce)').matches,NA=null,siesta=0,gi=0,sucio=true,lavando=false,auto=0,ultB=0,ultF=0;
var IG='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.500s6 6.600 6 11a6 6 0 0 1-12 0c0-4.400 6-11 6-11z"/></svg>';
function letrero(){chi.innerHTML=sucio?IG+'Frótalo para bañarlo':'Ensuciarlo otra vez';chi.setAttribute('aria-label',sucio?'Bañar a Tobi':'Ensuciar a Tobi otra vez')}
function gesto(n,s){if(NA&&!quieto){NA.gesto(n,s);siesta=performance.now()+(s||2.4)*1000+2400+Math.random()*2200}na.classList.toggle('esp',n==='bano')}
function jabon(X,Y,k){for(var i=0;i<k;i++){var b=document.createElement('i'),z=12+Math.random()*30;b.className='jab';b.style.cssText='left:'+(X-z/2+(Math.random()-.5)*74)+'px;top:'+(Y-z/2+(Math.random()-.5)*58)+'px;width:'+z+'px;height:'+z+'px;--v:'+(.8+Math.random()*.9)+'s';por.appendChild(b);b.onanimationend=function(){this.remove()}}}
function gotas(){var r=na.getBoundingClientRect(),q=por.getBoundingClientRect(),X=r.left-q.left+r.width*.52,Y=r.top-q.top+r.height*.42;for(var i=0;i<46;i++){var g=document.createElement('i'),a=Math.random()*Math.PI*2,d=160+Math.random()*320;g.className='got';g.style.cssText='left:'+(X+Math.cos(a)*r.width*.16)+'px;top:'+(Y+Math.sin(a)*r.height*.18)+'px;--x:'+Math.cos(a)*d+'px;--y:'+(Math.sin(a)*d*.7+60)+'px;animation-delay:'+Math.random()*.55+'s';por.appendChild(g);g.onanimationend=function(){this.remove()}}}
function limpia(){if(!sucio)return;sucio=false;lavando=false;clearInterval(auto);letrero();decir('Tobi quedó limpio');if(!NA||quieto){NA&&(NA.deja(0),NA.foto('calma',.5),NA.ver(false));return}
  var t0=performance.now();(function f(n){var k=Math.min(1,(n-t0)/500);NA.deja(1-k);if(k<1)requestAnimationFrame(f)})(t0);
  gesto('sacude',1.3);gotas();setTimeout(function(){if(!sucio)gesto('feliz',3)},1300)}
function frota(x,y,r){NA.frota(x,y,r||130);var n=performance.now(),b=na.getBoundingClientRect(),q=por.getBoundingClientRect();if(n-ultB>45){ultB=n;jabon(b.left-q.left+x*b.width,b.top-q.top+y*b.height,2)}if(NA.actual()!=='bano'||n-ultF>900){ultF=n;gesto('bano',1.3)}if(NA.limpio()>.52)limpia()}
/* baño automático: recorre a Tobi en zigzag */
function banar(){if(!sucio||lavando)return;if(!NA||quieto){limpia();return}lavando=true;var p=0;clearInterval(auto);auto=setInterval(function(){p+=.016;var f=Math.floor(p*6),u=p*6-f;if(f%2)u=1-u;frota(.12+u*.74,.20+p*.82,190);if(p>=1)limpia()},38)}
function embarra(){sucio=true;lavando=false;if(NA){NA.ensucia();if(quieto){NA.foto('calma',.5);NA.ver(false)}}letrero();gesto('pena',2.6)}
function llega(){letrero();if(quieto)return;gesto(sucio?'pena':'jadea',2.6);setTimeout(function(){if(sucio&&!ultF)banar()},9000)}
letrero();chi.onclick=function(){sucio?banar():embarra()};
(function(){
  NA=crearTobi($('#cv'),function(){if(quieto){$('.fx',na).remove();NA.foto('calma',.5);NA.ver(false)}});
  if(!NA){$('#cv').remove();sucio=false;chi.remove();return}
  if(quieto)return;
  var cop=$('.cop',na),fx=$('.fx',na);
  NA.alCuadro=function(S){if(fx){fx.remove();fx=null}var k=na.clientWidth/1489;cop.style.transform='translate('+((Math.sin(S.giro)*665+S.lx*14)*k).toFixed(1)+'px,'+((S.baja+S.ly*9+(1-Math.cos(S.giro))*665)*k).toFixed(1)+'px) rotate('+S.giro.toFixed(4)+'rad)';
    var t=performance.now();if(t>siesta&&NA.actual()==='calma'&&it.hidden&&!lavando){var L=sucio?['pena','curiosa','huele','oido']:['jadea','curiosa','oido','guino','jadea','curiosa2','huele','feliz'];gesto(L[gi++%L.length],gi%4===1?3.2:2.2)}
    if(NA.actual()!=='bano')na.classList.remove('esp')};
  new IntersectionObserver(function(e){NA.ver(e[0].isIntersecting)}).observe(na);
  var mim=0,ux=0,uy=0;
  por.addEventListener('pointermove',function(e){var r=na.getBoundingClientRect(),x=(e.clientX-r.left)/r.width,y=(e.clientY-r.top)/r.height;NA.mirar((x-.52)*2,(y-.42)*2);
    if(sucio&&!lavando&&x>.04&&x<.94&&y>.04&&y<.98){if(Math.abs(e.clientX-ux)+Math.abs(e.clientY-uy)>5)frota(x,y)}
    else if(!sucio&&x>.36&&x<.68&&y>.1&&y<.36){mim+=Math.abs(e.clientX-ux);if(mim>90&&NA.actual()!=='caricia'){gesto('caricia',1.8);mim=0}}else mim=0;ux=e.clientX;uy=e.clientY});
  var toca=['guino','jadea','oido','sacude','feliz','curiosa'],ti=0;
  na.addEventListener('click',function(e){if(sucio){if(e.detail===0){banar();return}var r=na.getBoundingClientRect();frota((e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height,260);return}var g=toca[ti++%toca.length];if(g==='sacude')gotas();gesto(g,g==='jadea'?3:2)});
})();
$$('.pi button').forEach(function(b){var i=+b.dataset.s,g=['oido','feliz','curiosa'][i];
  b.addEventListener('pointerenter',function(e){if(e.pointerType==='mouse'&&!lavando)gesto(g,2.4)});b.addEventListener('focus',function(){if(b.matches(':focus-visible'))gesto(g,2.4)});
  b.addEventListener('click',function(){R.s=i;R.ok=null;reserva();gesto(g,2.4);setTimeout(function(){$('.b1').scrollIntoView({behavior:quieto?'auto':'smooth',block:'start'})},matchMedia('(hover:hover)').matches?250:700)})});
for(var bi=0;bi<8;bi++){(function(){var b=document.createElement('button'),z=18+Math.random()*42;b.type='button';b.className='bo';b.tabIndex=-1;b.setAttribute('aria-hidden','true');b.style.cssText='left:'+(5+bi*12)+'%;width:'+z+'px;height:'+z+'px;--x:'+(Math.random()*60-30)+'px;--s:'+(11+Math.random()*9)+'s;--d:-'+(Math.random()*18)+'s';
  b.onclick=function(){b.classList.add('pop');gesto('oido',1.4);setTimeout(function(){b.classList.remove('pop')},900)};por.appendChild(b)})()}
/* ── entrada ── */
var it=$('#int'),todo=$('#todo'),reloj;
function fuera(){if(it.classList.contains('fuera'))return;clearTimeout(reloj);it.classList.add('fuera');todo.inert=false;setTimeout(function(){it.hidden=true;llega()},560)}
function entrada(){clearTimeout(reloj);it.hidden=true;it.classList.remove('fuera');void it.offsetWidth;it.hidden=false;todo.inert=true;
  reloj=setTimeout(fuera,3850)}
$('#sk').onclick=fuera;$('#rep').onclick=function(){ir('inicio');entrada()};
document.addEventListener('keydown',function(e){if(e.key==='Escape'&&!it.hidden)fuera()});
if(matchMedia('(prefers-reduced-motion:reduce)').matches)it.hidden=true;else entrada();
