/* Tobi: una foto deformada en tiempo real (WebGL). Coordenadas de la foto original, 1489×1539. */
function crearTobi(cv,listo){
  var gl=cv.getContext('webgl2',{alpha:true,premultipliedAlpha:true,antialias:false});if(!gl)return null;
  var VS='#version 300 es\nin vec2 a;out vec2 v;void main(){v=vec2(a.x*.5+.5,.5-a.y*.5);gl_Position=vec4(a,0.,1.);}';
  var FS=['#version 300 es','precision highp float;in vec2 v;out vec4 o;uniform sampler2D N,B,C;uniform vec4 M;uniform vec2 look,ojo;',
  'uniform float giro,baja,oreI,oreD,cierra,leng,risa,ceja,nariz,resp,cola,sucio;',
  'const vec2 PV=vec2(756.,930.),E1=vec2(632.,490.),E2=vec2(853.,470.),O1=vec2(505.,430.),O2=vec2(945.,385.),CO=vec2(350.,985.);',
  'float g(vec2 p,vec2 c,vec2 s){vec2 d=(p-c)/s;return exp(-dot(d,d));}',
  'vec2 rot(vec2 p,vec2 c,float a){float s=sin(a),k=cos(a);p-=c;return vec2(k*p.x+s*p.y,-s*p.x+k*p.y)+c;}',
  'vec4 T(vec2 p){vec2 u=p/vec2(1489.,1539.);if(u.x<0.||u.x>1.||u.y<0.||u.y>1.)return vec4(0.);vec4 c=texture(N,u);vec4 b=texture(B,u);float l=texture(C,u).r;float m=b.a*sucio*(1.-smoothstep(.25,.75,l));c.rgb=mix(c.rgb,b.rgb,m);return vec4(c.rgb*c.a,c.a);}',
  'float yb(float x){float d=(x-756.)/95.;return 752.-10.*d*d;}',
  'vec3 parpado(vec2 q,vec2 c,float b,float ab){vec2 r=vec2(47.,40.);float dx=(q.x-c.x)/r.x;if(abs(dx)>1.||(b<.004&&ab<.004))return vec3(q,1.);',
  ' float k=sqrt(1.-dx*dx),yt=c.y-r.y*k,yo=c.y+r.y*k,A=c.y-100.,Z=c.y+96.,som=1.;float e=mix(yt,yo+1.,b),f=mix(yo,yt+4.,ab);',
  ' if(q.y>A&&q.y<e){som=1.-.66*b*exp(-(e-q.y)/4.5)-.08*b*smoothstep(A,e,q.y);q.y=A+(q.y-A)*(yt-A)/(e-A);}',
  ' else if(q.y<Z&&q.y>f){som=1.-.3*ab*exp(-(q.y-f)/6.);q.y=Z-(Z-q.y)*(Z-yo)/(Z-f);}return vec3(q,som);}',
  'void main(){vec2 p=M.xy+v*M.zw;float pe=smoothstep(1000.,1300.,p.y);',
  /* cola */
  ' float wc=smoothstep(420.,250.,p.x)*smoothstep(780.,870.,p.y)*(1.-smoothstep(1130.,1200.,p.y));vec2 pc=rot(p,CO,cola);p=mix(p,pc,wc);',
  ' p.x=760.+(p.x-760.)/(1.+resp*.010*pe);p.y+=resp*3.5*(1.-pe*.7);',
  ' float w=1.-smoothstep(690.,1010.,p.y);vec2 q=rot(p,PV,giro*w);q.y-=baja*w;',
  ' float pr=g(q,vec2(756.,650.),vec2(150.,170.))*34.+g(q,vec2(756.,500.),vec2(300.,320.))*20.;q-=look*vec2(1.,.8)*pr;',
  /* orejas: cada una gira en su base y se dobla hacia la punta */
  ' float ei=smoothstep(640.,520.,q.x)*smoothstep(500.,330.,q.y),ed=smoothstep(800.,900.,q.x)*smoothstep(450.,290.,q.y);',
  ' q=rot(q,O1,oreI*ei*(1.+.5*smoothstep(330.,120.,q.y)));q=rot(q,O2,oreD*ed*(1.+.5*smoothstep(290.,70.,q.y)));q.x+=look.x*12.*max(ei,ed);',
  ' q.y+=ceja*(g(q,E1+vec2(20.,-78.),vec2(66.,34.))+g(q,E2+vec2(-20.,-78.),vec2(66.,34.)))*17.;q.y+=nariz*g(q,vec2(754.,672.),vec2(86.,60.))*10.;',
  ' q.y+=risa*(g(q,vec2(640.,735.),vec2(60.,60.))+g(q,vec2(872.,725.),vec2(60.,60.)))*14.;',
  /* lengua: se estira y se recoge */
  ' float cm=1.-smoothstep(64.,104.,abs(q.x-764.));q.y-=leng*cm*smoothstep(765.,850.,q.y)*(1.-smoothstep(870.,1090.,q.y))*40.;',
  /* boca que se cierra: se pliega el hueco y sube el mentón */
  ' float som=1.,y0=yb(q.x),t=q.y-y0;if(t>0.&&cierra>.003){float d=abs(q.x-760.);float H=mix(148.,0.,smoothstep(62.,128.,d));H=max(H,(1.-smoothstep(96.,122.,d))*56.);float f=1.-smoothstep(0.,1.,t/390.);q.y+=cierra*H*f;som=1.-.62*cierra*exp(-t/5.)*(1.-smoothstep(80.,118.,d));}',
  ' vec3 a=parpado(q,E1,ojo.x,risa*.12);vec3 b=parpado(a.xy,E2,ojo.y,risa*.12);vec4 col=T(b.xy);col.rgb*=som*a.z*b.z;o=col;}'].join('\n');
  function sh(t,s){var x=gl.createShader(t);gl.shaderSource(x,s);gl.compileShader(x);if(!gl.getShaderParameter(x,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(x));return x}
  var P=gl.createProgram();try{gl.attachShader(P,sh(gl.VERTEX_SHADER,VS));gl.attachShader(P,sh(gl.FRAGMENT_SHADER,FS));gl.linkProgram(P)}catch(e){console.warn(e.message);return null}
  gl.useProgram(P);gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);var la=gl.getAttribLocation(P,'a');gl.enableVertexAttribArray(la);gl.vertexAttribPointer(la,2,gl.FLOAT,false,0,0);
  var U={};['N','B','C','M','look','ojo','giro','baja','oreI','oreD','cierra','leng','risa','ceja','nariz','resp','cola','sucio'].forEach(function(k){U[k]=gl.getUniformLocation(P,k)});
  function par(mip){gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,mip?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)}
  var n=0,ok=false;function ya(){if(++n===2){ok=true;listo&&listo()}}
  function tex(i,src){var im=new Image();im.onload=function(){gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,im);gl.generateMipmap(gl.TEXTURE_2D);par(1);ya()};im.src=src}
  tex(0,'img/tobi.webp');tex(1,'img/barro.webp');
  /* mapa de limpieza: lo que ya se frotó */
  var li=document.createElement('canvas');li.width=186;li.height=192;var lc=li.getContext('2d',{willReadFrequently:true}),nue=true;lc.fillStyle='#000';lc.fillRect(0,0,186,192);var tl=gl.createTexture();
  function sube(){gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,tl);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,li);par(0);nue=false}
  gl.uniform1i(U.N,0);gl.uniform1i(U.B,1);gl.uniform1i(U.C,2);
  var K=['lx','ly','giro','baja','oreI','oreD','cierra','leng','risa','ceja','nariz','cierre'],RI={lx:60,ly:60,giro:55,baja:70,oreI:130,oreD:130,cierra:170,leng:95,risa:80,ceja:120,nariz:240,cierre:200},S={},V={},M={};K.forEach(function(k){S[k]=V[k]=M[k]=0});
  var AM=[-40,-60,1489,1475],G={n:'calma',t:0,fin:0},mira={x:0,y:0,t:-9},pa={t:2,d:0},t0=0,ult=0,suc=1,fc=0,vc=6,sg=Math.sin;
  var EX={
   calma:function(t){var j=sg(t*9);return {leng:.10+j*.12,cierra:.05+.05*j,baja:j*1.2}},
   curiosa:function(t){return {giro:.19,cierra:1,ceja:.8,oreI:-.12,oreD:.10}},
   curiosa2:function(t){return {giro:-.19,cierra:1,ceja:.7,oreI:-.10,oreD:.12}},
   jadea:function(t){var j=sg(t*15);return {leng:.55+j*.35,cierra:.10+.12*j,risa:1,baja:j*3,oreI:.03*j,oreD:-.03*j,vc:15}},
   feliz:function(t){var j=sg(t*13);return {leng:.45+j*.3,risa:1,cierre:.86,giro:.12*sg(t*3.2),baja:j*3,oreI:-.22,oreD:.22,vc:19}},
   guino:function(t){return {giro:-.10,risa:1,uno:1,oreD:.28}},
   bano:function(t){return {cierre:1,cierra:1,baja:sg(t*5)*3,giro:.08*sg(t*2.4),oreI:-.34,oreD:.34,risa:.5}},
   caricia:function(t){return {cierre:.95,cierra:.85,baja:10+sg(t*6)*2,oreI:-.42,oreD:.42,risa:.8,giro:.06*sg(t*2.6),vc:14}},
   huele:function(t){return {nariz:sg(t*22),cierra:1,ly:-.35,ceja:.4}},
   oido:function(t){return {cierra:1,oreI:.30*Math.max(0,sg(t*9)),oreD:-.26*Math.max(0,sg(t*9+2)),ceja:.6}},
   sacude:function(t){var s=sg(t*27)*Math.exp(-t*.8);return {giro:.22*s,oreI:.55*s,oreD:.55*s,cierre:1,cierra:.6,vc:26}},
   pena:function(t){return {ceja:1.2,baja:12,cierra:1,oreI:-.30,oreD:.30,ly:.25,giro:.05,vc:1}}
  };
  function gesto(x,s){G={n:x,t:t0,fin:t0+(s||2.4)}}
  function paso(dt,t){if(t>G.fin&&G.n!=='calma')G={n:'calma',t:t,fin:0};var e=EX[G.n](t-G.t);K.forEach(function(k){M[k]=e[k]||0});vc+=((e.vc===undefined?7:e.vc)-vc)*Math.min(1,dt*4);fc+=dt*vc;
    var a=t-mira.t<3.5?1:0;M.lx+=a?mira.x:.35*sg(t*.43)+.2*sg(t*1.1);M.ly+=a?mira.y:.18*sg(t*.57);M.giro+=M.lx*-.035+.018*sg(t*.8);M.oreI+=.03*sg(t*1.3);M.oreD+=.03*sg(t*1.1+1);
    K.forEach(function(k){var r=RI[k],am=2*Math.sqrt(r)*(k.slice(0,3)==='ore'?.30:k==='giro'?.7:.95);for(var i=0;i<2;i++){V[k]+=((M[k]-S[k])*r-V[k]*am)*dt/2;S[k]+=V[k]*dt/2}});
    if(t>pa.t){pa.d=t;pa.t=t+(Math.random()<.22?.32:2.2+Math.random()*3)}}
  function pinta(t){if(nue)sube();var x=t-pa.d,b=x<.24?sg(Math.min(1,x/.24)*Math.PI):0,c=Math.max(0,Math.min(1,S.cierre)),o1=Math.max(b,c),o2=o1;if(G.n==='guino')o2=Math.max(o2,Math.min(1,(t-G.t)*7,Math.max(0,(G.fin-t)*7)));
    gl.viewport(0,0,cv.width,cv.height);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);gl.uniform4f(U.M,AM[0],AM[1],AM[2],AM[3]);gl.uniform2f(U.look,S.lx,S.ly);gl.uniform2f(U.ojo,o1,o2);gl.uniform1f(U.resp,sg(t*2.1));gl.uniform1f(U.cola,.16*sg(fc)*Math.min(1,vc/6)-.02);gl.uniform1f(U.sucio,suc);
    gl.uniform1f(U.cierra,Math.max(0,Math.min(1,S.cierra)));gl.uniform1f(U.risa,Math.max(0,S.risa));['giro','baja','oreI','oreD','leng','ceja','nariz'].forEach(function(k){gl.uniform1f(U[k],S[k])});gl.drawArrays(gl.TRIANGLE_STRIP,0,4)}
  var vis=true,raf=0;
  function mide(){var r=cv.clientWidth,d=Math.min(devicePixelRatio||1,1.75),w=Math.min(1400,Math.round(r*d)),h=Math.round(w*AM[3]/AM[2]);if(w>0&&(cv.width!==w||cv.height!==h)){cv.width=w;cv.height=h}}
  function bucle(ms){raf=0;if(!vis)return;var t=ms/1000,dt=Math.min(.04,t-ult||.016);ult=t;t0=t;if(ok){mide();paso(dt,t);pinta(t);A.alCuadro&&A.alCuadro(S)}raf=requestAnimationFrame(bucle)}
  var A={gesto:gesto,mirar:function(x,y){mira={x:Math.max(-1,Math.min(1,x)),y:Math.max(-1,Math.min(1,y)),t:t0}},estado:S,actual:function(){return G.n},ver:function(x){vis=x;if(x&&!raf)raf=requestAnimationFrame(bucle)},
    /* x,y de 0 a 1 dentro del lienzo */
    frota:function(x,y,r){var X=(AM[0]+x*AM[2])/8,Y=(AM[1]+y*AM[3])/8,g=lc.createRadialGradient(X,Y,0,X,Y,r/8);g.addColorStop(0,'rgba(255,255,255,.9)');g.addColorStop(.6,'rgba(255,255,255,.6)');g.addColorStop(1,'rgba(255,255,255,0)');lc.fillStyle=g;lc.fillRect(X-r/8,Y-r/8,r/4,r/4);nue=true},
    limpio:function(){var d=lc.getImageData(40,20,120,165).data,s=0;for(var i=0;i<d.length;i+=16)s+=d[i]>150?1:0;return s/(d.length/16)},
    ensucia:function(){lc.fillStyle='#000';lc.fillRect(0,0,186,192);nue=true;suc=1},deja:function(v){suc=v},
    foto:function(x,s){ok&&mide();G={n:x,t:0,fin:99};pa.t=99;pa.d=-9;mira.t=-9;t0=0;for(var i=0,T=0;i<s*60;i++){T+=1/60;t0=T;paso(1/60,T)}pinta(T)}};
  A.ver(true);return A;
}
