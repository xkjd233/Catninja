(()=>{
'use strict';
const T=THREE, PI=Math.PI, TAU=2*PI, {sin,cos,sqrt,abs,max,min,atan2,hypot,pow,floor}=Math;
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z), col=c=>new T.Color(c);
const $=s=>document.getElementById(s), clamp=(n,l,h)=>max(l,min(n,h)), sat=x=>clamp(x,0,1), mix=(a,b,t)=>a+(b-a)*t;
const smooth=t=>t*t*(3-2*t), damp=(a,b,k,dt)=>mix(a,b,1-Math.exp(-k*dt));
const diff=(a,b)=>atan2(sin(a-b),cos(a-b)), turn=(a,b,k,dt)=>a+diff(b,a)*(1-Math.exp(-dt*k));
const dist=(a,b)=>hypot(a.x-b.x,a.z-b.z), yawTo=(a,b)=>atan2(b.x-a.x,b.z-a.z);
let seed=459857;
const random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
const rand=(a,b)=>mix(a,b,random()), pick=a=>a[floor(random()*a.length)];
const canvas=$('stage'), scene=new T.Scene(), camera=new T.PerspectiveCamera(59,innerWidth/innerHeight,.055,250);
const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});
renderer.setPixelRatio(min(devicePixelRatio,1.6,2070/innerWidth));
renderer.setSize(innerWidth,innerHeight,false);
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=T.PCFSoftShadowMap;
renderer.outputColorSpace=T.SRGBColorSpace;
scene.background=col(0x375977);
scene.fog=new T.FogExp2(0x375278,.027);
const hemi=new T.HemisphereLight(0xc4d9ff,0xb894ac,1.85);
const moonlight=new T.DirectionalLight(0xbad9ff,2.79);
moonlight.position.set(14,26,-18);
moonlight.castShadow=true;
Object.assign(moonlight.shadow.camera,{left:-26,right:26,top:26,bottom:-26,near:.4,far:85});
moonlight.shadow.mapSize.set(2048,2048);
moonlight.shadow.bias=-.00024;moonlight.shadow.normalBias=.033;
const soft=new T.DirectionalLight(0xffe6df,.85);
soft.position.set(-4,6,4);
scene.add(hemi,moonlight,soft);
const group=(par,x=0,y=0,z=0)=>{const g=new T.Group();g.position.set(x,y,z);if(par)par.add(g);return g};
const world=group(scene);
const cube=new T.BoxGeometry(),gem=new T.IcosahedronGeometry(1,0),stone=new T.DodecahedronGeometry(1,0);
const cylinders=new Map(),paints=new Map();
const ink=(c,bright=false)=>{
 if(c?.isMaterial)return c;
 let key=c+':'+bright;
 if(!paints.has(key))paints.set(key,bright?new T.MeshBasicMaterial({color:c}):new T.MeshLambertMaterial({color:c,flatShading:true}));
 return paints.get(key);
};
function mesh(p,geo,c,x,y,z,w=1,h=1,d=1,rx=0,ry=0,rz=0){
 const m=new T.Mesh(geo,ink(c));m.position.set(x,y,z);m.scale.set(w,h,d);m.rotation.set(rx,ry,rz);
 m.castShadow=m.receiveShadow=!m.material.isMeshBasicMaterial;p.add(m);
 return m;
}
const box=(p,c,x,y,z,w,h,d,rx,ry,rz)=>mesh(p,cube,c,x,y,z,w,h,d,rx,ry,rz);
const rock=(p,c,x,y,z,w,h,d,rx,ry,rz)=>mesh(p,stone,c,x,y,z,w,h,d,rx,ry,rz);
const poly=(p,c,x,y,z,w,h,d,rx,ry,rz)=>mesh(p,gem,c,x,y,z,w,h,d,rx,ry,rz);
function tube(p,c,x,y,z,rt,rb,h,n=8,rx=0,ry=0,rz=0){
 const r=rt/rb,k=r+'_'+n;
 if(!cylinders.has(k))cylinders.set(k,new T.CylinderGeometry(r,1,1,n,1,false,PI/n));
 return mesh(p,cylinders.get(k),c,x,y,z,rb,h,rb,rx,ry,rz);
}
function strut(p,c,a,b,r,s=r,n=7) {
 const v=V().subVectors(b,a),mid=V().lerpVectors(a,b,.5);
 let m=tube(p,c,mid.x,mid.y,mid.z,s,r,v.length(),n);
 m.quaternion.setFromUnitVectors(V(0,1,0),v.normalize());return m;
}
function bar(p,c,a,b,w,d=w){
 const v=V().subVectors(b,a),mid=V().lerpVectors(a,b,.5);
 let m=box(p,c,mid.x,mid.y,mid.z,w,v.length(),d);
 m.quaternion.setFromUnitVectors(V(0,1,0),v.normalize());return m;
}
function triangles(coords,colors){
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(coords,3));
 if(colors)g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
 g.computeVertexNormals();return g;
}
// Bake all colored primitives in a rigid part to one draw per lighting mode.
const baked=new T.MeshLambertMaterial({vertexColors:true,flatShading:true,side:T.DoubleSide});
const unlit=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
function bake(p,shadow=true,mat=baked){
 const batches=[[],[]];
 p.updateWorldMatrix(true,true);
 const inv=new T.Matrix4().copy(p.matrixWorld).invert();
 p.traverse(m=>{if(m.isMesh&&!m.material.map&&!m.material.transparent&&!m.userData.keep)batches[+!!m.material.isMeshBasicMaterial].push(m)});
 const output=[];
 for(let b=0;b<2;b++){
  if(!batches[b].length)continue;
  let n=0;
  for(const m of batches[b])n+=m.geometry.index?.count||m.geometry.attributes.position.count;
  const pos=new Float32Array(n*3),rgb=new Float32Array(n*3),v=V(),tm=new T.Matrix4(),c=new T.Color();let j=0;
  for(const m of batches[b]){
   const g=m.geometry,src=g.attributes.position,cc=g.attributes.color;
   tm.multiplyMatrices(inv,m.matrixWorld);
   const count=g.index?.count||src.count;
   for(let i=0;i<count;i++){
    let id=g.index?g.index.getX(i):i;
    v.fromBufferAttribute(src,id).applyMatrix4(tm).toArray(pos,j);
    if(cc)c.fromBufferAttribute(cc,id).multiply(m.material.color);else c.copy(m.material.color);
    c.toArray(rgb,j);j+=3;
   }
   m.removeFromParent();
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.BufferAttribute(pos,3));geo.setAttribute('color',new T.BufferAttribute(rgb,3));geo.computeVertexNormals();
  const obj=new T.Mesh(geo,b?unlit:mat);obj.castShadow=!b&&shadow;obj.receiveShadow=!b;obj.userData.keep=true;
  p.add(obj);output.push(obj);
 }
 return output;
}
function makeTexture(w,h,fn){
 const c=document.createElement('canvas');c.width=w;c.height=h;
 fn(c.getContext('2d'),w,h);
 const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;return tex;
}
const haloTex=makeTexture(128,128,(ctx)=>{
 const g=ctx.createRadialGradient(64,64,0,64,64,64);
 [[0,1],[.13,.72],[.34,.35],[.58,.127],[.84,.024],[1,0]].forEach(([n,a])=>g.addColorStop(n,'rgba(255,255,255,'+a+')'));
 ctx.fillStyle=g;ctx.fillRect(0,0,128,128);
});
const plain=new T.PlaneGeometry();
function aura(p,x,y,z,w,h,c,opacity=.5){
 let a=new T.Sprite(new T.SpriteMaterial({map:haloTex,color:c,transparent:true,opacity,depthWrite:false,blending:T.AdditiveBlending,fog:false}));
 a.position.set(x,y,z);a.scale.set(w,h,1);a.renderOrder=4;p.add(a);return a;
}
const radials=new Map();
function spot(p,x,y,z,w,d,c=0x020619,opacity=.7,lit=false){
 let k=[c,opacity,lit].join(':');
 if(!radials.has(k))radials.set(k,new T.MeshBasicMaterial({map:haloTex,color:c,transparent:true,opacity,depthWrite:false,blending:lit?T.AdditiveBlending:T.NormalBlending}));
 const m=mesh(p,plain,radials.get(k),x,y,z,w,d,1,-PI/2);m.renderOrder=lit?1:0;return m;
}
function putLight(x,y,z,c,power,range){
 const light=new T.PointLight(c,power,range,1.7);light.position.set(x,y,z);scene.add(light);return light;
}
function makeSky(){
 const sky=new T.Mesh(new T.SphereGeometry(170,40,26),new T.ShaderMaterial({
  side:T.BackSide,depthWrite:false,fog:false,uniforms:{time:{value:0}},
  vertexShader:'varying vec3 dir; void main(){ dir=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader:'varying vec3 dir; uniform float time;\n'+
  'float hash(vec2 p){ vec3 p3=fract(vec3(p.xyx)*.1031); p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z); }\n'+
  'float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);}\n'+
  'float fbm(vec2 p){return .5*noise(p)+.26*noise(p*2.1)+.15*noise(4.4*p)+.09*noise(p*9.);}\n'+
  'void main(){vec3 d=normalize(dir);float y=max(0.,d.y);vec2 uv=vec2(atan(d.x,-d.z),asin(d.y));\n'+
  'vec3 c=mix(vec3(.39,.57,.72),vec3(.09,.195,.36),smoothstep(-.08,.30,y)); c=mix(c,vec3(.019,.046,.125),smoothstep(.18,.85,y));\n'+
  'vec2 st=uv*210.;float s=hash(floor(st));c+=smoothstep(.992,1.,s)*smoothstep(.0,.24,y)*(1.-smoothstep(.015,.18,length(fract(st)-.5)))*.69;\n'+
  'float r=length(d-normalize(vec3(.174,.313,-1.)));float a=1.-smoothstep(.047,.049,r);c+=vec3(.48,.63,.75)*(.38*exp(-4.5*r)+.52*exp(-23.*abs(r-.048)));\n'+
  'float f=fbm(uv*36.)*.7+fbm(uv*110.)*.3;c=mix(c,vec3(1.,.985,.887)-smoothstep(.49,.8,f)*vec3(.07,.078,.063),a);\n'+
  'vec2 cloud=vec2(uv.x*3.+time*.0015,uv.y*18.);float q=smoothstep(.40,.74,fbm(cloud+fbm(cloud*1.14)*.7));\n'+
  'c=mix(c,vec3(.14,.255,.415)+vec3(.3,.39,.47)*exp(-4.*r),q*(.7-.29*a)*smoothstep(.02,.18,y));gl_FragColor=vec4(c,1.); }'
 }));scene.add(sky);sky.renderOrder=-999;return sky;
}
const sky=makeSky();

const lanterns=[],dark=0x1d1c30,lacquer=0xa92a19,ochre=0xd6a252,beam=0x4c2728,roof=0x1f2f47;
function vista(){
 const far=group(scene);
 // Layered silhouettes in aerial perspective, with a separate skyline for the distant pagodas.
 function ridge(a,b,y,c1,c2,N){
  const xyz=[],rgb=[];
  let points=[];
  for(let j=0;j<N;j++){
   const t=TAU*j/N,R=rand(a,b),h=y*(.49+.27*sin(4*t+1)+rand(.02,.54));
   points.push([sin(t)*R,h,cos(t)*R]);
  }
  for(let j=0;j<N;j++){
   const A=points[j],B=points[(j+1)%N],c=col(c1).lerp(col(c2),random()).toArray(),d=col(c2).toArray();
   const u=[A[0]*.72,-5,A[2]*.72],v=[B[0]*.72,-5,B[2]*.72];
   xyz.push(...A,...u,...B,...B,...u,...v);
   rgb.push(...c,...d,...c,...c,...d,...d);
  }
  const m=new T.Mesh(triangles(xyz,rgb),new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,fog:false}));scene.add(m);
 }
 ridge(87,109,17,0x566f91,0x7190a8,84);
 ridge(57,80,11,0x30486c,0x577697,68);
 ridge(38,54,7.7,0x1e3553,0x405e80,64);
 for(let i=0;i<155;i++){
  const t=rand(0,TAU),r=rand(25,34),x=sin(t)*r,z=cos(t)*r;
  if(abs(x)<13&&z<0)continue;
  const h=rand(4.5,11),m=ink(pick([0x10233a,0x162c40,0x142435]),true);
  for(let j=0;j<3;j++)tube(far,m,x,h*(.23+.23*j),z,0,1.9-j*.46,h*.54,5);
 }
 for(const [x,z,height] of [[-20,-34,18],[24,-37,12],[-27,21,14]]){
  const c=ink(0x152640,true),p=group(far,x,0,z);
  for(let i=0;i<5;i++){
   let w=5.8-.58*i,y=height-10+i*2;
   box(p,c,0,y,0,w,2.5,w);
   for(let u=-1;u<2;u++)box(p,ink(0xffc47b,true),u*.67,y, w/2,.22,.56,.05);
   tube(p,c,0,y+1.32,0,w*.42,w*1.25,1.45,4);
   for(let s of [-1,1])bar(p,c,V(w*.79*s,y+.66,w*.8),V(w*.98*s,y+1.07,w*.95),.22,.21);
  }
  tube(p,c,0,height+.65,0,.02,.27,4.7,7);
 }
 bake(far,false,new T.MeshBasicMaterial({fog:false}));
}
function timber(p,x,z,w,ang=0){
 const g=group(p,x,0,z);g.rotation.y=ang;
 for(let s of [-1,1])box(g,0x5f2c26,0,.67+s*.28,0,w,.12,.15);
 for(let i=0;i<=w/1.5;i++){
  const a=i*1.5-w/2;
  box(g,0x88372a,a,.54,0,.18,1.16,.18);box(g,0x222638,a,1.13,0,.235,.1,.235);
 }
}
function tree(p,x,z,h=5,s=1){
 const g=group(p,x,-.09,z),trunk=0x32202a,w=h*.071;
 g.scale.x=s;g.scale.z=s;
 const v=V(rand(-.3,.3),h*.4,rand(-.25,.25)),u=V(rand(-.8,.6),h*.74,rand(-.65,.35));
 strut(g,trunk,V(),v,w,w*.65);strut(g,trunk,v,u,w*.67,w*.38);
 for(let i=0;i<6;i++){
  let a=i*1.03;
  strut(g,trunk,V(0,.7,0),V(sin(a)*w*2.25,0,cos(a)*w*2.25),w*.56,w*.13);
 }
 const shades=[0x80202e,0x9d1823,0xca2824,0xcd3224,0xe35420,0xf57326];
 for(let j=0;j<10;j++){
  const a=j*2.4,r=j<7?rand(.28,.49):rand(.02,.15);
  const tip=V(sin(a)*r*h,(j<7?rand(.58,.95):rand(.94,1.07))*h,cos(a)*r*h),root=j<5?v:u;
  const mid=V().lerpVectors(root,tip,.58);mid.y-=h*.085;
  strut(g,trunk,root,mid,w*.29,w*.16,5);strut(g,trunk,mid,tip,w*.16,w*.05,5);
  for(let k=0;k<5;k++){
   let leaf=tip.clone().add(V(rand(-1,1),rand(-.44,.42),rand(-.95,.95)).multiplyScalar(h*.23));
   if(k<3)strut(g,trunk,mid,leaf,w*.079,.011,4);
   const radius=rand(.095,.245)*h;
   poly(g,shades[clamp(floor(2+(leaf.y/h-.78)*7+rand(-1.6,1.8)),0,5)],leaf.x,leaf.y,leaf.z,radius*1.23,radius*.52,radius,rand(-.19,.19),a,rand(-.26,.26));
   if(k<3)poly(g,pick(shades.slice(1,5)),leaf.x+.27,leaf.y-.32,leaf.z+.08,radius*.73,.26,radius*.7,.2,a+.8,.29);
  }
 }
 
}
function paper(p,x,y,z,size=1){
 const g=group(p,x,y,z);g.scale.setScalar(size);
 tube(g,ink(0xff6624,true),0,0,0,.32,.32,.71,9);
 for(let s of [-1,1]){
  tube(g,0x381b1f,0,s*.438,0,.204,.204,.091,9);
  tube(g,ink(0xff9b43,true),0,s*.372,0,s>0?.21:.32,s<0?.21:.32,.095,9);
 }
 for(let j=-2;j<=2;j++)tube(g,0x993223,0,j*.128,0,.324,.324,.016,9);
 tube(g,0x912024,0,-.613,0,.05,.09,.281,6);
 tube(g,0x221821,0,.68,0,.02,.02,.46,5);
 aura(g,0,0,.23,3.9,3.9,0xff4816,.55);
}
// Only the tide design is visible before the two pieces of the token are brought together.
function crest(p,x,y,z,size=1,c=ochre,half=0){
 const g=group(p,x,y,z);g.scale.setScalar(size);
 const m=ink(c,true);
 if(half){
  const cut=new T.Shape();
  cut.absarc(0,0,.271,PI/2,half>0?-PI/2:1.5*PI,half>0);
  for(const [a,b] of [[-.006,-.166],[.018,-.07],[-.019,-.013],[.012,.037],[-.015,.124],[.014,.196],[0,.271]])cut.lineTo(a,b);
  cut.closePath();
  const shard=new T.ExtrudeGeometry(cut,{depth:.029,steps:1,bevelSize:.007,bevelThickness:.006,bevelSegments:1,curveSegments:15});
  mesh(g,shard,0x9d4921,0,0,-.053);
  mesh(g,new T.ShapeGeometry(cut),0x562719,0,0,-.011);
 }
 mesh(g,new T.TorusGeometry(.238,.018,5,32,half?PI:TAU),m,0,0,0,1,1,1,0,0,half>0?-PI/2:PI/2);
 const lines=[
  [[-.187,-.026],[-.115,.015],[-.042,.115],[.049,.151],[.12,.121],[.144,.064],[.092,.088],[.053,.056],[.094,-.006],[.181,-.034]],
  [[-.177,-.083],[-.102,-.061],[-.044,-.016],[.01,-.023],[.084,-.078],[.17,-.073]],
  [[-.117,-.148],[-.038,-.104],[.02,-.103],[.105,-.153]]
 ];
 for(const line of lines)for(let j=1;j<line.length;j++){
  let [a,b]=line[j-1],[d,e]=line[j];
  if(half&&a*half<0&&d*half<0)continue;
  if(half&&a*half<0){b=mix(b,e,-a/(d-a));a=0}
  if(half&&d*half<0){e=mix(b,e,-a/(d-a));d=0}
  bar(g,m,V(a,b,0),V(d,e,0),.03,.019);
 }
 return g;
}
function banner(p,x,z,h=3){
 const g=group(p,x,0,z);
 tube(g,0x33232c,0,h/2,0,.036,.053,h+.34,6);
 tube(g,0xd4a855,0,h+.2,0,0,.093,.18,6);
 box(g,beam,.45,h-.13,0,1.11,.073,.09);
 box(g,0x9f1921,.52,h-1.284,0,.81,2.26,.047);
 for(let j of [-1,1]){
  box(g,0xc58c55,.52+j*.34,h-1.284,.026,.018,2.25,.012);
  box(g,0xc58c55,.52,h-2.23+j*.044,.026,.81,.026,.012);
 }
 crest(g,.52,h-.98,.033);
 box(g,0x363440,0,.19,0,.45,.38,.42);
}
function torii(p,x,z,scale=1){
 const g=group(p,x,0,z);g.scale.setScalar(scale);
 for(const j of [-1,1]){
  const a=2.94*j;
  tube(g,0xc42d15,a,2.48,0,.226,.289,4.96,10);
  tube(g,0x282533,a,.512,0,.305,.349,.99,9);
  for(let y of [.16,.92,3.6,4.12,4.62]){
   tube(g,y===.92||y===4.12?ochre:dark,a,y,0,y<2?.34:.267,y<2?.34:.267,.09,9);
  }
  box(g,0x433e43,a,.097,0,.93,.32,.885);
  paper(g,a*.757,2.92,0,.83);
  box(g,0x32212c,j*3.58,3.887,0,.092,.45,.44);
 }
 box(g,lacquer,0,3.88,0,7.8,.344,.386);
 box(g,0xcf3416,0,4.75,0,7.92,.316,.48);
 for(let j of [-1,1]){
  box(g,lacquer,j*4.19,4.847,0,1.34,.305,.5,0,0,j*.15);
  box(g,0x1f2130,j*4.21,5.061,0,1.68,.23,.708,0,0,j*.15);
  box(g,ochre,j*4.88,4.976,0,.062,.275,.527,0,0,j*.15);
 }
 box(g,0x161d2c,0,4.97,0,7.275,.205,.708);
 box(g,0x2b1c22,0,4.28,.218,.773,1.055,.131);
 box(g,0xcf9854,0,4.28,.29,.664,.962,.037);
 box(g,0x272030,0,4.28,.314,.583,.874,.028);
 crest(g,0,4.28,.344);
 for(let j=0;j<18;j++){
  const P=i=>V((i-9)*.326,3.112+.0075*(i-9)*(i-9),.212);
  strut(g,0xb28348,P(j),P(j+1),.042,.043,5);
  if(j>2&&j<16&&j%2){
   let pt=P(j);
   for(let k=0;k<3;k++)box(g,0xebe6cf,pt.x+k*.047,pt.y-.104-k*.109,pt.z,.095,.17,.022,0,0,k%2?.81:-.54);
  }
 }
}
function house(p,x,z,w,ang=0,levels=1){
 const g=group(p,x,0,z);g.rotation.y=ang;
 box(g,0x373749,0,.331,-2,w+.4,.693,5.3);
 box(g,0x542428,0,1.89,-2,w,2.65,4);
 for(let j=0;j<levels;j++){
  const width=w-j*2,y=j*2.4,q=width/2;
  box(g,0x712728,0,1.97+y,-2,width,2.56,3.94);
  for(let k=0;k<width-1;k++){
   let a=k-q+1;
   box(g,ink(k%2?0xd36631:0xe98947,true),a,y+1.94,-.008,.94,1.78,.056);
   for(let v of [-1,0,1])box(g,0x4b2426,a+v*.32,y+1.95,.062,.042,1.81,.074);
  }
  for(let k=0;k<5;k++)box(g,0x3c2427,0,y+1.05+k*.44,.068,width,.061,.09);
  for(let k=-q;k<=q;k+=2){
   tube(g,0x92211e,k,y+1.99,.21,.17,.22,2.92,7);
   box(g,0x2b1d23,k,y+3.22,.16,.65,.32,.62);
   if(abs(k)>2&&j===0)paper(g,k,y+2.63,.68,.67);
  }
  box(g,0x522529,0,3.36+y,-2,width+2,.32,6);
  for(let v of [-1,1]){
   box(g,roof,0,4.25+y,-2+v*1.67,width+2.68,.22,3.814,v*.41);
   box(g,0x121d31,0,3.54+y,-2+v*3.44,width+3.02,.26,.42);
   for(let a=-q-1.32;a<=q+1.32;a+=.32)box(g,0x30405a,a,4.393+y,-2+v*1.67,.067,.106,3.814,v*.41);
   for(let s of [-1,1])box(g,roof,s*(q+1.46),3.756+y,-2+v*3.335,1.83,.31,.672,v*.21,0,s*.34);
  }
  box(g,0x283146,0,5.042+y,-2,width+3,.37,.485);
 }
 box(g,0x2c2231,0,1.934,.222,2.85,2.52,.19);
 box(g,0x956240,0,1.934,.33,.05,2.52,.04);
 crest(g,0,2.14,.37,2.7);
}

// High island arena. A single ornamental inlay sits on top of the radial paving.
const RADIUS=11.8,beacons=[],rainPhase={value:0},titleMoon={value:0};
// Batched gate guardians sit beyond the playable rim. Their broken armour mirrors
// the intact one across the bridge, leaving the middle of each avenue clear.
function sentry(arm,s,broken){
 const g=group(arm,s*5.32,-.03,-13.91),slate=0x53647b,edge=0x8694a4,cut=0x283344,wear=0x414f61;
 g.rotation.y=-s*.39;
 for(const [y,r,h,c] of [[-1,1.41,2.85,cut],[.41,1.29,.26,slate],[.61,1.12,.24,wear],[.82,1.25,.21,edge]]){
  tube(g,c,0,y,0,r*.94,r,h,8);
 }
 box(g,cut,0,.566,1.071,.65,.37,.065);
 for(let j=0;j<3;j++)box(g,0xaf8d5d,0,.48+j*.085,1.11,.27+.14*(j%2),.024,.022);
 rock(g,wear,0,1.82,-.18,.861,1.27,.65);
 for(let j=0;j<4;j++)tube(g,j===2?slate:wear,0,2.14+j*.177,-.02,.81+.046*j,.74+.046*j,.198,8);
 for(let a of [-1,1]){
  rock(g,slate,a*.536,1.285,.16,.515,.433,.747,.25,.27*a,.2*a);
  for(let k=0;k<4;k++)box(g,k%2?slate:wear,a*.764,2.821-.149*k,.054,.587,.195,.971,.02,.03,-a*.196);
  strut(g,wear,V(a*.89,2.48,.044),V(a*.704,2.15,.57),.304,.264,6);
  strut(g,slate,V(a*.736,2.12,.51),V(a*.197,2.133,.851),.253,.17,6);
  rock(g,edge,a*.133,2.138,.84,.196,.18,.161);
  // Sloping cheek guards and the crescent of a weathered helmet.
  box(g,wear,a*.387,3.13,-.009,.21,.595,.678,.01,0,.25*a);
  const stub=V(.338*a,3.748,.353);
  strut(g,edge,V(0,3.544,.394),stub,.108,.135);
  if(!broken||a===s)strut(g,edge,stub,V(.632*a,4.213,.322),.135,.012);
  else strut(g,wear,stub,V(.43*a,3.845,.321),.135,.104);
 }
 rock(g,slate,0,3.186,.096,.455,.518,.394,.177);
 tube(g,wear,0,3.599,.017,.12,.553,.426,8);
 tube(g,cut,0,3.402,.016,.504,.62,.114,8);
 box(g,cut,0,3.258,.439,.558,.112,.117);
 strut(g,edge,V(0,3.297,.492),V(0,3.131,.553),.071,.096,4);
 tube(g,wear,0,1.49,.879,.109,.041,1.058,4);
 tube(g,edge,0,2.281,.879,.246,.226,.069,7);
 tube(g,cut,0,2.57,.879,.059,.061,.552,7);
 tube(g,0xa08258,0,2.858,.879,.095,.114,.106,7);
 if(broken){
  const split=0x212e3e;
  bar(g,split,V(.51,1,1.092),V(.288,.789,1.207),.056);
  bar(g,split,V(.288,.789,1.207),V(.369,.638,1.107),.053);
  rock(g,wear,.989,.945,.303,.205,.15,.224);
  rock(g,edge,.819,.994,.62,.167,.135,.211);
 }
}
function brazier(arm,s,hearths){
 const g=group(arm,s*2.56,0,-13.54);
 tube(g,0x3d4556,0,-.661,0,.48,.636,2.16);
 tube(g,0xb08353,0,.425,0,.548,.531,.111,8);
 tube(g,0x222337,0,.704,0,.427,.279,.437);
 tube(g,0x251e28,0,1.024,0,.586,.362,.292);
 tube(g,0xff6518,0,1.192,0,.494,.461,.052);
 for(let j=0;j<8;j++){
  const a=(j+.5)*PI/4;
  strut(g,0x201927,V(.391*sin(a),.968,.391*cos(a)),V(.614*sin(a),1.456,.614*cos(a)),.043,.022,4);
 }
 tube(g,0x6a4233,0,1.176,0,.572,.553,.078);
 const glow=aura(g,0,1.475,0,5.76,5.07,0xff5109,.8);
 hearths.push({glow,point:g.localToWorld(V(0,1.179,0))});
}
// Clip the near side only when a camera swings past the rail. Work in the
// final camera's world space so even a very quick turn remains unobstructed.
function rimClear(root,windTime=null){
 const paints=new Map();
 root.traverse(obj=>{
  if(!obj.isMesh&&!obj.isSprite)return;
  const original=obj.material;
  if(paints.has(original)){obj.material=paints.get(original);return}
  const mat=original.clone();
  const flutter=windTime?`
   float low=clamp((5.92-transformed.y)*.34,0.,1.);
   float gust=sin(windTime*3.82+transformed.y*2.92+transformed.x*.723+transformed.z*1.754);
   transformed.x+=low*(.128+.331*storm+.171*gust);
   transformed.z+=low*gust*(.121+.133*storm);
  `:'';
  mat.onBeforeCompile=shader=>{
   if(windTime)Object.assign(shader.uniforms,{windTime,storm:rainPhase});
   const test=`
    float nearSide=length(cameraPosition.xz);
    edgeDistance=nearSide>11.9?nearSide*9.5-dot(cameraPosition.xz,prop.xz):1.;
   `;
   const varying='varying float edgeDistance;\n';
   const source=varying+shader.vertexShader;
   shader.fragmentShader=varying+shader.fragmentShader.replace(/void main\(\s*\)\s*\{/, 'void main(){ if(edgeDistance<0.)discard;');
   const projection='#include <project_vertex>';
   if(original.isSprite){
    shader.vertexShader=source.replace('#include <logdepthbuf_vertex>',`
     vec3 prop=modelMatrix[3].xyz;
     ${test}
     #include <logdepthbuf_vertex>`);
   }else{
    shader.vertexShader=(windTime?'uniform float windTime,storm;\n':'')+source.replace(projection,`
     ${flutter}
     ${projection}
     vec4 prop=vec4(transformed,1.);
     #ifdef USE_INSTANCING
       prop=instanceMatrix*prop;
     #endif
     prop=modelMatrix*prop;
     ${test}
    `);
   }
  };
  mat.customProgramCacheKey=()=>windTime?'tide-cloth':'tide-rim';
  paints.set(original,mat);obj.material=mat;
 });
}
function firelight(hearths){
 const fire=new T.InstancedMesh(new T.ConeGeometry(1,1,5),new T.MeshBasicMaterial({fog:false}),hearths.length*14);
 const tip=new T.Object3D();
 const tones=[0xff5914,0xff981e,0xffdc73,0xffbc44,0xff5115,0xffd471,0xffe29b];
 for(let k=0;k<fire.count;k++)fire.setColorAt(k,col(tones[k%7]));
 fire.frustumCulled=false;rimClear(fire);scene.add(fire);
 return (t,u)=>{
  hearths.forEach(({glow,point},j)=>{
   glow.material.opacity=.732+.082*sin(t*8+j)+.038*sin(t*13+j);
   for(let i=0;i<14;i++){
    const a=i*2.4+j,v=t*(.77+.155*(i%4))+.194*i+j;
    const spark=i>10,q=spark?v%1:0,r=spark?.019:.156+.028*sin(v*11);
    const h=spark?.055:(.43+.16*sin(v*7)+.165*sin(v*11)+(i<4?.356:-.04));
    const drift=.119+.093*u+.071*sin(5*v)+.071*sin(13*v);
    tip.position.set(point.x+.248*sin(a)+drift*(.54+q*2),point.y+h*.5+q*1.81,point.z+.25*cos(a));
    tip.rotation.set(.152*sin(v*9),v,-drift*1.14);tip.scale.set(r,h,r);
    tip.updateMatrix();fire.setMatrixAt(j*14+i,tip.matrix);
   }
  });
  fire.instanceMatrix.needsUpdate=true;
 };
}
// A single rain draw. Every streak travels through the arena in world space.
// Rings start exactly where the corresponding drops reach the paving.
function squall(lamps){
 const geometry=new T.BufferGeometry(),positions=[],colors=[],rippleData=[];
 rainGeometry=geometry;
 const drops=5632;
 for(let i=0;i<drops;i++){
  const x=rand(-15,15),z=rand(-15,15),delay=random(),rate=rand(1.17,1.77);
  // Interleave showers so the shorter draw ranges on lean and normal
  // settings still contain every grade of drop, including fine drizzle.
  const rank=(i*.61803398875)%1;
  for(const part of [0,1]){
   positions.push(x,delay,z);colors.push(part,rate,rank);
   rippleData.push(0,0);
  }
  if(i%3||x*x+z*z>154)continue;
  for(let j=0;j<12;j++)for(const k of [j,j+1]){
   positions.push(x,delay,z);colors.push(2,rate,rank);
   rippleData.push(sin(k*TAU/12),cos(k*TAU/12));
  }
  // Three short ballistic flecks form a crown on the largest impacts.
  if(!reducedMotion&&rate>1.38)for(let j=0;j<3;j++){
   const a=delay*TAU+j*2.0944,r=.63+.18*j;
   for(const part of [3,4]){
    positions.push(x,delay,z);colors.push(part,rate,rank);
    rippleData.push(r*sin(a),r*cos(a));
   }
  }
 }
 geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 geometry.setAttribute('drop',new T.Float32BufferAttribute(colors,3));
 geometry.setAttribute('rim',new T.Float32BufferAttribute(rippleData,2));
 const uniforms={wetTime:{value:0},storm:rainPhase,menu:titleMoon,bolt:sky.material.uniforms.stratus,
  lamps:{value:lamps},motion:{value:reducedMotion?.43:1}};
 const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms,
  vertexShader:`
   attribute vec3 drop;
   attribute vec2 rim;
   uniform float wetTime,storm,menu,bolt,motion;
   uniform vec4 lamps;
   varying vec4 light;
   void main(){
    float clock=wetTime*drop.y+position.y;
    float f=fract(clock),age=f/drop.y;
    bool falling=drop.x<1.5;
    float a=motion*(1.-.7*menu)*(1.-smoothstep(.19+.75*storm,.29+.75*storm,drop.z));
    if(a<=0.||(drop.x>=3.&&age>.192)||(!falling&&age>.416)){
     light=vec4(0.);gl_Position=vec4(2.,2.,2.,1.);return;
    }
    // Give each successive impact a new patch of stone. A descending
    // streak and the crown in the next cycle share the same landing site.
    float cycle=floor(clock)+(falling?1.:0.);
    vec2 shift=fract(position.yx+cycle*vec2(.7548777,.5698403))-.5;
    vec3 at=position;
    at.xz+=shift*1.63;
    float size=fract(position.y*19.27+drop.y*5.7+cycle*.382);
    if(falling){
     float gust=sin(wetTime*1.77+at.z*.57+at.x*.21);
     float wind=.139+.155*storm+.052*gust+.054*(size-.5);
     at.y=(1.-f)*10.+drop.x*(.059+.121*size)*drop.y*(1.+.68*storm);
     at.xz+=at.y*vec2(-wind,.062+.052*storm+.035*gust);
     a*=mix((.124+.188*size+.047*storm+.104*bolt),.008,drop.x);
    }else{
     a*=1.-smoothstep(11.98,12.26,length(at.xz));
     at.y=.009;
     if(drop.x<2.5){
      float radius=.014+(.295+.177*size)*age;
      at.xz+=rim*radius;
      // Only the arcs turned toward the eye catch the sky reflection.
      float facing=dot(rim,normalize(cameraPosition.xz-at.xz+vec2(.0001)));
      a*=(.097+.229*facing*facing)*(1.-smoothstep(.014,.415,age));
     }else{
      float span=length(rim);
      float flight=max(0.,age-(drop.x-3.)*.018);
      float duration=.113+.058*size+.05*(span-.6);
      at.xz+=flight*(rim*.474+vec2(.071+.071*storm,-.035));
      at.y+=max(0.,4.91*flight*(duration-flight));
      a*=(1.-smoothstep(duration*.56,duration,age))*mix(.457,.132,drop.x-3.);
     }
    }
    vec4 p=viewMatrix*vec4(at,1.);
    gl_Position=projectionMatrix*p;
    // Keep the close combat silhouettes and attack cues readable, even in
    // the downpour. The heaviest sheets of rain pass behind the fighters.
    float edge=smoothstep(.21,.78,abs(gl_Position.x)/max(.01,gl_Position.w));
    float fade=falling?smoothstep(1.31,4.32+storm*1.54,-p.z):1.-smoothstep(6.,12.,-p.z);
    if(falling)fade*=mix(.54+.46*edge,1.,smoothstep(4.,8.,-p.z));
    // The nearest lit beacon lends a little warm light to the spray.
    float lamp=at.x>0.?(at.z>0.?lamps.x:lamps.y):(at.z>0.?lamps.w:lamps.z);
    vec3 dist=abs(at)-vec3(6.116,1.37,6.116);
    float ember=lamp*.87/(1.+.49*dot(dist,dist));
    light=vec4(mix(vec3(.58,.787,1.),vec3(1.,.614,.29),ember),a*fade);
   }`,
  fragmentShader:`varying vec4 light;void main(){gl_FragColor=light;}`});
 const streaks=new T.LineSegments(geometry,mat);
 streaks.frustumCulled=false;scene.add(streaks);
 return uniforms.wetTime;
}
function bronzeFloor(lamps){
 const tex=makeTexture(2048,2048,(c,w,h)=>{
  c.translate(w/2,h/2);
  c.fillStyle='#2d3c4b';c.fillRect(-1024,-1024,2048,2048);
  const circle=(r,w,col,start=0,end=TAU)=>{
   c.strokeStyle=col;c.lineWidth=w;c.beginPath();c.arc(0,0,r,start,end);c.stroke();
  };
  const band=(r,v,t,u,fill)=>{
   c.beginPath();c.arc(0,0,v,t,u);c.arc(0,0,r,u,t,true);c.closePath();
   c.fillStyle=fill;c.fill();c.strokeStyle='#263440';c.lineWidth=2;c.stroke()
  };
  const tile=pick;
  for(let [a,b,n] of [[0,142,8],[142,322,16],[322,490,24],[490,626,32],[626,712,36],[712,850,40],[850,985,48],[985,1024,64]]){
   for(let i=0;i<n;i++){
    let ang=(i+.5*(n%3))*TAU/n;
    band(a+1,b-1,ang,ang+TAU/n,tile(['#506478','#536676','#475e70','#516576','#465970','#56677b']));
    circle(b-3,2,'#7e92a366',ang+.004,ang+TAU/n-.004)
   }
  }
  for(let i=0;i<37000;i++){
   c.fillStyle=i%2?'#cbe8ff10':'#1c162321';c.fillRect(rand(-1024,1024),rand(-1024,1024),rand(1,10),rand(.7,2.3));
  }
  const brass='#c49656',ink='#223040',patina='#97785b',glint='#efd594';
  for(const [r,t] of [[165,5],[334,3],[495,5],[640,5],[692,3],[858,6],[978,4],[988,5]]){
   circle(r,t+5,ink);circle(r,t,patina);circle(r+1,1.6,glint);
  }
  for(let i=0;i<72;i++){
   c.save();c.rotate(i*TAU/72);
   c.fillStyle=i%9?brass:glint;c.fillRect(-1.8,650,3.6,i%3?14:31);
   if(i%3===0){
    c.translate(0,918);c.rotate(PI/4);c.fillStyle=ink;c.fillRect(-26,-26,52,52);
    c.strokeStyle=brass;c.lineWidth=4;c.strokeRect(-24,-24,48,48);
    c.fillStyle=brass;c.fillRect(-6,-6,12,12);
   }
   c.restore();
  }
  for(let i=0;i<8;i++){
   c.save();c.rotate(i*PI/4);
   for(let s of [-1,1]){
    c.save();c.scale(s,1);
    c.beginPath();c.moveTo(0,592);c.lineTo(16,506);c.lineTo(0,472);
    c.lineTo(50,511);c.lineTo(18,540);c.closePath();c.fillStyle='#d7ab68b0';c.fill();
    c.restore();
   }
   c.restore();
  }
  circle(126,13,brass);circle(119,2,glint);
  for(let i=0;i<3;i++){
   c.rotate(TAU/3);c.beginPath();c.moveTo(-36,11);c.bezierCurveTo(-96,50,-103,-83,12,-107);c.bezierCurveTo(-38,-83,20,-26,-36,11);c.fillStyle='#c9945a';c.fill();
  }
  for(let i=0;i<118;i++){
   let x=rand(-994,994),y=rand(-994,994),dx=rand(-16,16);
   c.strokeStyle='#14213166';c.lineWidth=rand(.6,2.3);c.beginPath();c.moveTo(x,y);
   for(let j=0;j<5;j++)c.lineTo(x+=dx+rand(-11,11),y+=rand(-7,15));
   c.stroke();
  }
 });
 tex.anisotropy=min(12,renderer.capabilities.getMaxAnisotropy());
 // Sample an irregular, broken glaze over the existing stonework. For each
 // visible fragment, project the viewing ray through the floor to the true
 // depths of the lanterns and braziers. No extra render of the 3D scene.
 const water=new Uint8Array(256*256*4);
 let n=40111;
 for(let i=0;i<water.length;i++){n=(Math.imul(n,1664525)+1013904223)>>>0;water[i]=n>>>24}
 const noise=new T.DataTexture(water,256,256);
 noise.wrapS=noise.wrapT=T.RepeatWrapping;noise.magFilter=noise.minFilter=T.LinearFilter;noise.needsUpdate=true;
 const mat=new T.MeshPhongMaterial({map:tex,color:0xd8e4ef,specular:0x344b65,shininess:31});
 const uniforms={stoneNoise:{value:noise},lamps:{value:lamps},storm:rainPhase,rainTime:{value:0},bolt:{value:0}};
 mat.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,uniforms);
  shader.fragmentShader=`
   uniform sampler2D stoneNoise;
   uniform vec4 lamps;
   uniform float storm,rainTime,bolt;
   float halo(vec2 d){return 1./(1.+dot(d,d));}
  `+shader.fragmentShader.replace('#include <opaque_fragment>',`
    vec2 stone=(vMapUv-.5)*vec2(24.98,-24.98);
    vec2 offset=stone-cameraPosition.xz;
    float h=max(.49,cameraPosition.y);
    vec2 grad=offset/h;
    vec2 ray=normalize(offset+vec2(.0001));
    mat2 polar=mat2(ray.x,-ray.y,ray.y,ray.x);
    vec2 ripple=texture2D(stoneNoise,polar*stone*vec2(.157,.038)+rainTime*.031).rg-.5;
    vec2 wet=texture2D(stoneNoise,stone*.005).ba;
    wet+=texture2D(stoneNoise,stone*.019).ba*.486;
    float glaze=smoothstep(.56,.82,wet.x+.128*ripple.y);
    float fresnel=1.-h*inversesqrt(h*h+dot(offset,offset));
    vec2 rough=vec2(.22,.57)*(ripple+.484*wet-.36);
    vec2 mirror=stone+grad*1.478+rough;
    float keep=mirror.x>0.? (mirror.y>0.?lamps.x:lamps.y):(mirror.y>0.?lamps.w:lamps.z);
    vec2 lantern=polar*((abs(mirror)-vec2(6.116))*sign(mirror));
    float lamp=keep*(halo(lantern*vec2(.97,2.96))*.624+halo(lantern*vec2(.58,1.63))*.154);
    vec2 ember=abs(stone+grad*1.53+rough*2.);
    if(ember.x>ember.y)ember=ember.yx;
    lamp+=halo((ember-vec2(2.56,13.54))*vec2(1.52,1.04))*.615;
    vec3 sheen=vec3(.937,.263,.048)*lamp;
    float trace=smoothstep(.72,.995,dot(ray,normalize(vec2(.185,-1.))));
    sheen+=vec3(.24,.417,.627)*(trace*.314+bolt*.189);
    float coat=clamp(.25+glaze*.78+storm*.169,0.,1.);
    outgoingLight=outgoingLight*(1.-.221*coat)+(sheen+vec3(.02,.052,.108))*coat*
      (.24+.86*fresnel)*(.98+.468*ripple.x);
    #include <opaque_fragment>
  `);
 };
 const base=mesh(world,new T.CircleGeometry(12.49,96),mat,0,0,0,1,1,1,-PI/2);
 base.receiveShadow=true;base.castShadow=false;
 return (t,strike)=>{
  for(let i=0;i<beacons.length;i++)lamps.setComponent(i,beacons[i].up?1:0);
  uniforms.rainTime.value=t;uniforms.bolt.value=strike;
 };
}
function makeArena(){
 scene.fog=new T.FogExp2(0x294c69,.024);
 moonlight.position.set(-8,20,-15);moonlight.intensity=2.63;hemi.intensity=1.73;soft.intensity=1.06;
 Object.assign(moonlight.shadow.camera,{left:-15,right:15,top:15,bottom:-15});moonlight.shadow.camera.updateProjectionMatrix();
 sky.material.uniforms.flare=rainPhase;
 sky.material.uniforms.titleMoon=titleMoon;
 const stratus={value:0},fork={value:0};
 Object.assign(sky.material.uniforms,{stratus,fork});
 sky.material.fragmentShader="uniform float flare,titleMoon,stratus,fork;\n"+sky.material.fragmentShader.replace(
  'vec3(.174,.313,-1.)','mix(vec3(.225,.253,-1.),vec3(.041,.354,-1.),titleMoon)').replace('.047,.049','.123,.125').replace('abs(r-.048)','abs(r-.124)').replace(
  'gl_FragColor=vec4(c,1.);',`
   if(flare>.002){
    vec2 front=uv*vec2(4.,12.)-time*vec2(.175,.066);
    float bank=fbm(front+q);
    vec3 night=mix(vec3(.025,.038,.104),vec3(.234,.31,.484),smoothstep(.29,.72,bank));
    night+=vec3(.54,.24,.17)*pow(max(.0,1.-r),4.)*(1.-smoothstep(.41,.68,bank));
    c=mix(c,night+c*vec3(.21,.17,.28),flare);
   }
   if(stratus>.012&&d.y>.057){
    float u=mod(uv.x+.7854,1.5708)-.7854;
    float b=noise(vec2(uv.y*26.,fork))-.5;
    float tip=u+.167-fork*.149-uv.y*.185+b*.116+.031*(noise(vec2(uv.y*121.,fork))-.5);
    float twig=tip-abs(uv.y-.393)*.59-b*.053;
    float rim=exp(-abs(tip)*374.)+exp(-abs(twig)*594.)*.63*(1.-smoothstep(.331,.41,uv.y));
    c+=stratus*smoothstep(.057,.187,d.y)*vec3(.541,.736,1.)*(.14+.326*q+.612*exp(-13.*abs(tip))+1.63*rim);
   }
   gl_FragColor=vec4(c,1.);
  `);
 vista();const lampStatus=new T.Vector4(1,1,1,1),reflect=bronzeFloor(lampStatus),hearths=[];
 const cliffs=group(scene),island=group(world),crown=group(world),fall=group(scene);
 const standards=group(scene),windTime={value:0};
 const seaM=new T.ShaderMaterial({uniforms:{time:{value:0},flare:rainPhase},vertexShader:'varying vec3 p;void main(){p=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}',
  fragmentShader:'varying vec3 p;uniform float time,flare;void main(){vec2 a=p.xz;float w=sin(a.y*17.+sin(a.x*2.+time)*2.+time*2.)*.5+sin(a.y*8.+time*2.4+sin(a.x*.6))* .5;float glow=exp(-abs(a.x-2.-w*3.)*.3)*step(.2,w)*.8;vec3 c=mix(vec3(.043,.18,.27),vec3(.31,.5,.59),.4+.31*w)+vec3(.23,.38,.37)*glow;gl_FragColor=vec4(mix(c,c.bgr,flare*.53),1.);}'});
 mesh(scene,plain,seaM,0,-2.35,0,180,180,1,-PI/2).castShadow=false;
 tube(island,0x283746,0,-1.69,0,12.42,11.96,3.2,64);
 tube(island,0xb07b3a,0,-.116,0,12.59,12.6,.141,64);
 for(let j=0;j<36;j++){
  const a=j*TAU/36,x=12.38*sin(a),z=12.38*cos(a);
  const g=group(island,x,0,z);g.rotation.y=a;
  box(g,0x495166,0,-.025,0,2.14,.154,.44);
  if(j%9===0)continue;
  box(g,0x54302a,0,.24,0,2.19,.128,.15);
  box(g,0xc7401a,0,.435,0,2.18,.089,.147);
  for(const s of [-1,1]){
   box(g,0x8c2b1b,1.07*s,.334,0,.119,.71,.136);box(g,ochre,1.07*s,.72,0,.138,.074,.142);
  }
  if(j%3===0){
   box(g,0x6a2824,0,.913,.219,.105,1.43,.117);
   box(g,0x391e22,0,1.57,-.017,.15,.091,.678);
   tube(g,ochre,0,1.74,.227,.004,.113,.231,6);
   paper(g,0,.978,-.207,.66);
  }
 }
 // Long bridges to a bell gate and two illuminated towers.
 for(let j=0;j<4;j++){
  let arm=group(cliffs);arm.rotation.y=j*PI/2;
  for(let k=0;k<32;k++){
   let z=-12.65-k*.34,y=-.08+sin(k/31*PI)*.39;
   box(arm,k%2?0x672e23:0x773428,0,y,z,4.18,.137,.326);
   for(let s of [-1,1]){
    if(k%3===0)box(arm,0x982a19,s*1.97,y+.484,z,.142,1.06,.149);
    box(arm,0xc34224,1.97*s,y+.928,z,.168,.107,.37);
    if(k%9===1){
     box(arm,0x622a29,s*2.141,y+1.51,z,.099,1.31,.124);
     box(arm,0x35202a,s*1.966,y+2.108,z,.618,.104,.178);
     paper(arm,s*1.804,y+1.46,z,.72);
    }
   }
  }
  torii(arm,0,-15,j===0?1.23:1.02);
  if(j!==0)house(arm,0,-23,12,0,j%2?3:2);
  if(j===0){
   for(let z of [-19.1,-22.54,-25.76])torii(arm,0,z,.94);
   for(let s of [-1,1])house(arm,s*11,-24,10,0,s===1?2:4);
  }
  for(let s of [-1,1]){
   for(let k=0;k<14;k++){
    const x=rand(3.7,18)*s,z=-rand(16,29),h=rand(1,6);
    rock(arm,pick([0x172636,0x20374a,0x34475e]),x,-1.7,z,rand(2,6),h,rand(2,5),0,rand(0,6));
   }
   const treeRoot=group(arm,s*9,1.15,-15.95);
   tree(treeRoot,0,0,rand(7.4,10.3),1.17);
   tree(arm,s*6.45,-17.86,6.7);
   sentry(arm,s,s===(j%2?-1:1));
   brazier(arm,s,hearths);
   const g=group(standards,s*7.663,0,-12.46);
   g.position.applyAxisAngle(V(0,1,0),arm.rotation.y);
   g.rotation.y=arm.rotation.y-s*.431;g.scale.set(1.42,1.376,1.42);
   banner(g,-.5,0,4.41);
   for(let k=0;k<4;k++){
    const x=s*(5.5+rand(0,8)),z=-rand(18,23);
    tube(arm,0x193044,x,4.5,z,.052,.129,10,7);
   }
   // Cascades fill the channels between the islands.
   for(let k=0;k<27;k++){
    let u=rand(0,1),x=s*(13.3+u*4.9),z=-14.4+rand(-.46,.46),h=6.4+sin(u*PI)*3.1;
    box(arm,0x33495a,x,h/2-1.6,z-1.32,.43,h+1,2.4);
    box(arm,pick([0x739cb8,0x9cafbf,0x628cae]),x,h/2-1.88,z,.36,h+.74,.4,-.08);
    if(k%2)box(arm,ink(0xcee1df,true),x,h-1.68,z-.18,.259,.07,.66);
    const v=V(x,rand(-2,5),z+.552);v.applyAxisAngle(V(0,1,0),arm.rotation.y);
    box(fall,ink(0xa7c8da,true),v.x,v.y,v.z,.048,rand(.24,1.09),.051);
   }
  }
 }
 const leaves=group(world);
 for(let j=0;j<1560;j++){
  const a=rand(0,TAU),r=rand(5.7,12.29)+.19*sin(a*8);
  if(r<8&&random()<.6)continue;
  poly(leaves,pick([0xd03814,0x7e1720,0xe79736,0x78211a,0xee6325]),r*sin(a),.018,r*cos(a),rand(.031,.095),.008,rand(.054,.117),.06,rand(0,6),.042);
 }
 bake(leaves,false);bake(island);bake(cliffs,false);bake(fall,false);
 bake(standards,false);rimClear(standards,windTime);
 rimClear(island);rimClear(cliffs);rimClear(fall);
 for(const h of hearths)h.glow.material.opacity=.726;
 // Four destructible lamps occupy the diagonal lanes.
 for(let j=0;j<4;j++){
  const a=PI/4+j*PI/2,x=sin(a)*8.65,z=cos(a)*8.65,g=group(crown,x,0,z);
  g.rotation.y=a;
  const ring=mesh(crown,new T.RingGeometry(.879,.91,32),ink(0xffb552,true),x,.026,z,1,1,1,-PI/2);
  for(let [y,r,h,c] of [[.104,.645,.196,0x282d40],[.255,.515,.12,0x9a7850],[.637,.325,.68,0x682e23],[.934,.465,.135,0xc59253],[1.091,.559,.131,0x40232a],[1.46,.277,.756,ink(0xffe4a5,true)],[1.904,.441,.101,0x784b31]]){
   tube(g,c,0,y,0,r,r,h,8);
  }
  for(let k=0;k<4;k++){
   const u=k*PI/2;box(g,0x4a2925,.297*sin(u),1.482,.297*cos(u),.068,.827,.068);
  }
  tube(g,0x292637,0,2.076,0,.081,.705,.236,6);
  tube(g,ochre,0,2.29,0,.006,.101,.258,8);bake(g);
  const orb=aura(g,0,1.478,0,4.09,4.09,0xff7925,.87);
  const shine=spot(crown,x,.032,z,5.04,5.04,0xff8234,.58,true);
  const light=putLight(x,1.93,z,0xff8332,9,6);
  beacons.push({x,z,g,ring,orb,light,shine,up:true});
 }
 // Petals, embers, wind and distant spray.
 // Lobed maple leaves share a single folded, double-sided silhouette.
 const leaf=[];
 const lobes=[[0,1.16],[.19,.44],[.79,.76],[.56,.21],[1,.215],[.54,-.276],[.65,-.493],[.066,-.513],[0,-1],[-.066,-.513],[-.65,-.493],[-.54,-.276],[-1,.215],[-.56,.21],[-.79,.76],[-.19,.44]];
 for(let i=0;i<lobes.length;i++){
  const a=lobes[i],b=lobes[(i+1)%lobes.length];
  leaf.push(0,0,-.12,...a,.075*abs(a[0]),...b,.075*abs(b[0]));
 }
 const motes=new T.InstancedMesh(triangles(leaf),new T.MeshBasicMaterial({side:T.DoubleSide}),248),wind=[],dummy=new T.Object3D();
 for(let j=0;j<motes.count;j++){
  motes.setColorAt(j,col(pick([0xce391a,0xff6c20,0xffcb72,0xffda9c,0xc12316])));
  wind.push([rand(-15,15),rand(0,13),rand(-15,15),rand(.55,1.4),rand(.018,.073)]);
 }
 world.add(motes);motes.frustumCulled=false;
 const tintA=col(0x284767),tintB=col(0x3d4666),cloud=col(0x849fc1);
 const keepSeed=seed;
 const rain=squall(lampStatus),flame=firelight(hearths);
 seed=keepSeed;
 let lastPhase=0,stormAge=0;
 return (t,phase,dt)=>{
  const u=rainPhase.value=damp(rainPhase.value,phase,1.7,dt);
  sky.position.copy(camera.position);sky.material.uniforms.time.value=t;seaM.uniforms.time.value=t;
  if(phase&&!lastPhase)stormAge=0;
  lastPhase=phase;
  stormAge+=dt;
  const tick=stormAge%6.857;
  const film=p.a?.kind==='finish'&&p.a.last;
  const signal=b.a&&!b.a.did?smooth(sat((b.a.hit-b.a.age-.41)*4)):1;
  // Roll the storm light back before a blade signal. During the execution
  // tie its last bloom to the cut, not to the normal weather timer.
  const light=film?.72*Math.exp(-6.7*abs(p.a.age-1.72)):
   signal*(Math.exp(-5.37*abs(tick-.692))+.271*Math.exp(-9.4*abs(tick-1.102)));
  const strike=phase&&!reducedMotion?light:0;
  stratus.value=strike;fork.value=floor(stormAge/6.857)%3;
  scene.fog.density=.024+.008*u;
  scene.fog.color.copy(tintA).lerp(tintB,u).lerp(cloud,.752*strike);
  soft.color.setRGB(1,.851-.219*u,.774-.094*u);
  hemi.intensity=1.73-.22*u+.47*strike;
  moonlight.intensity=2.63-.412*u+2.073*strike;
  rain.value=t;windTime.value=t;flame(t,u);reflect(t,strike);
  fall.position.y=-.72*((t*3.55)%1);
  for(const [i,b] of beacons.entries()){
   b.g.visible=b.ring.visible=b.shine.visible=b.up;
   b.light.intensity=b.up?9+1.05*sin(t*4.53+i):0;
   b.orb.material.opacity=.78+.117*sin(t*4.812+i);
  }
  wind.forEach(([x,y,z,v,s],i)=>{
   const a=t*v,h=13-(a+y)%13;
   dummy.position.set((x+15+.67*a+sin(a+i)*.337)%30-15,h,z+.541*cos(a+i));
   const span=s*sat((dummy.position.distanceToSquared(camera.position)-1.45)*.178);
   dummy.rotation.set(2*a+i,1.43*a,3*a);dummy.scale.set(span,span*1.18,span);dummy.updateMatrix();motes.setMatrixAt(i,dummy.matrix);
  });motes.instanceMatrix.needsUpdate=true;
 };
}

const duoqiMap=new T.Texture();
duoqiMap.colorSpace=T.SRGBColorSpace;
duoqiMap.anisotropy=min(8,renderer.capabilities.getMaxAnisotropy());
const duoqiReady=new T.ImageLoader().loadAsync(DUOQI_PHOTO).then(image=>{
 duoqiMap.image=image;duoqiMap.needsUpdate=true;
});
function unmasked(head){
 // Front projection from the supplied photo. The file contains a half-size
 // crop of (344,552)-(2120,2832), with no camera or location metadata.
 // Rows follow the central part, brows, eye line, nose, philtrum and jaw.
 // y, width, front, center u/v, left/right u extents, relief at midline
 const rows=[
  [.239,.086,.084,406,69,188,201,0],
  [.211,.146,.149,415,128,298,317,0],
  [.174,.166,.166,422,206,360,386,0],
  [.127,.172,.174,431,321,371,383,0],
  [.082,.169,.176,439,428,367,358,0],
  [.055,.166,.177,444,487,363,351,.002],
  [.033,.164,.171,448,538,358,351,.006],
  [.013,.163,.169,451,580,354,350,.012],
  [-.012,.163,.172,455,638,351,344,.017],
  [-.043,.16,.176,459,711,346,337,.023],
  [-.068,.158,.173,461,767,340,328,.036],
  [-.082,.155,.172,463,801,333,317,.024],
  [-.094,.153,.17,464,824,328,310,.005],
  [-.121,.145,.17,467,888,309,291,.006],
  [-.139,.136,.17,469,927,291,274,.012],
  [-.154,.124,.17,471,966,269,242,.011],
  [-.167,.112,.168,473,995,247,219,.004],
  [-.186,.09,.166,476,1041,199,175,.004],
  [-.205,.063,.157,479,1088,147,121,.007],
  [-.215,.039,.136,481,1115,89,71,.002],
  [-.221,.012,.113,482,1129,31,32,0]
 ];
 const pts=[],uv=[],indices=[],n=32;
 for(let i=0;i<rows.length;i++){
  const [y,w,z,u,v,l,r,nose]=rows[i];
  for(let j=0;j<=n;j++){
   const theta=(j/n-.5)*PI,s=sin(theta),c=max(0,cos(theta));
   const x=w*s*1.035,texX=s*(1+.117*c*c)*(s<0?l:r);
   const back=max(0,(-y-.153)*1.47);
   const socket=.007*Math.exp(-pow((y-.014)/.021,2)-pow((abs(x)-.066)/.038,2));
   const cheek=.009*Math.exp(-pow((y+.038)/.036,2)-pow((abs(x)-.083)/.031,2));
   const depth=back+(z-back)*pow(c,.706)+nose*Math.exp(-pow(x/.034,2))+cheek-socket;
   pts.push(x,y,depth);
   uv.push((u+texX)/888,1-(v-texX*.067)/1140);
   const k=i*(n+1)+j;
   if(i&&j)indices.push(k-n-2,k-1,k,k-n-2,k,k-n-1);
  }
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(pts,3));
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 g.setIndex(indices);g.computeVertexNormals();
 const skin=new T.MeshLambertMaterial({map:duoqiMap,color:0xd8cac6,emissiveMap:duoqiMap,emissive:0x9d9896,side:T.DoubleSide});
 const front=new T.Mesh(g,skin);
 front.name='多奇 · 真容';head.add(front);
 closeHead(head,g,n,rows,skin,true);
 head.scale.setScalar(.808);
 ears(head,true);windHair(head,true);
 return front;
}
// Continue both UV seams onto the back of the jaw. Using a separate flat
// colour here leaves a vertical divide in the side-on finisher camera.
function closeHead(head,g,n,rows,skin,boss){
 const pts=[],uv=[],ids=[],m=24,fn=g.attributes.normal;
 for(let i=0;i<rows.length;i++){
  const y=rows[i][0],w=rows[i][1]*(boss?1.035:1);
  const d=g.attributes.position.getZ(i*(n+1));
  for(let j=0;j<=m;j++){
   const a=PI*j/m,back=sin(a),side=j<m/2?1:0;
   const edge=i*(n+1)+side*n,source=g.attributes.uv;
   const x=source.getX(edge),v=source.getY(edge);
   const hue=boss?(side?.82:.196):(side?.829:.337);
   const u=smooth(sat(back*1.68));
   const h=sat((-y-.029)/.161),taper=h*h*(.141+.067*back);
   pts.push(w*cos(a),y+.071*back*h,d-back*min(.145,w*1.09)*(1-taper));
   uv.push(mix(x,hue,u),mix(v,boss?.398:.351,u*.49));
   const k=i*(m+1)+j;
   if(i&&j)ids.push(k-m-2,k-1,k,k-m-2,k,k-m-1);
  }
 }
 const back=new T.BufferGeometry();
 back.setAttribute('position',new T.Float32BufferAttribute(pts,3));
 back.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 back.setIndex(ids);back.computeVertexNormals();
 const bn=back.attributes.normal;
 for(let i=0;i<rows.length;i++)for(const side of [0,1]){
  const a=i*(n+1)+side*n,b=i*(m+1)+(1-side)*m;
  const normal=V().fromBufferAttribute(fn,a).add(V().fromBufferAttribute(bn,b)).normalize();
  fn.setXYZ(a,normal.x,normal.y,normal.z);bn.setXYZ(b,normal.x,normal.y,normal.z);
 }
 mesh(head,back,skin,0,0,0);
 // The jaw lifts away from the high collar during a parry. Keep the
 // upper neck inside both the skull and collar at full head rotation.
 const neckGeo=new T.SphereGeometry(1,24,16),st=neckGeo.attributes.uv;
 for(let j=0;j<st.count;j++){
  const x=neckGeo.attributes.position.getX(j),y=neckGeo.attributes.position.getY(j);
  st.setXY(j,(boss?.756:.789)+.048*x,(boss?.343:.324)+.037*y);
 }
 const under=skin.clone();
 under.color.multiplyScalar(.81);under.emissive.multiplyScalar(.78);
 const neck=mesh(head,neckGeo,under,0,-.142,-.016,.107,.137,.107);
 neck.userData.keep=true;
}
// The scalp and the individual locks share a single indexed mesh. The
// colour along each strand follows the strand, not the image projection.
function windHair(head,boss){
 const pts=[],rgb=[],ids=[];
 function surface(n,m,sample){
  for(let i=0;i<=n;i++)for(let j=0;j<=m;j++){
   const [point,color]=sample(i/n,j/m,i,j),k=pts.length/3;
   point.toArray(pts,pts.length);color.toArray(rgb,rgb.length);
   if(i&&j)ids.push(k-m-2,k-1,k,k-m-2,k,k-m-1);
  }
 }
 const dark=col(0x10111b),lit=col(boss?0x272b38:0x202332);
 // An asymmetric cap fits the cranial vault, leaving the temples open.
 surface(19,48,(u,v)=>{
  const a=v*TAU,c=cos(a),d=sin(a),h=1.885-.843*c+.062*sin(a*3);
  const t=.0005+u*h,rad=sin(t);
  return [V(.192*d*rad,.048+.224*cos(t),-.029+.219*rad*c),dark.clone().lerp(lit,.19+.16*cos(a*13))];
 });
 function lock(points,width,shade,thin=.59){
  const path=new T.CatmullRomCurve3(points.map(q=>V(...q)));
  const count=width>.009?12:8,segments=width>.009?9:5;
  const curve=path.getSpacedPoints(count),frame=path.computeFrenetFrames(count,false);
  surface(count,segments,(u,v,i,j)=>{
   const a=v*TAU,w=width*(.16+.96*pow(sin(PI*pow(u,.82)),.79))*(1-.965*pow(u,4));
   const p=curve[i].clone().addScaledVector(frame.normals[i],w*sin(a)).addScaledVector(frame.binormals[i],thin*w*cos(a));
   const k=.58*shade+.28*pow(sin(PI*u),2)+.19*cos(j*2.6);
   return [p,dark.clone().lerp(lit,sat(k))];
  });
 }
 // Nape layers bend out over the ear and taper back into the neck.
 for(let i=0;i<29;i++){
  const angle=1.043+4.199*i/28,c=cos(angle),s=sin(angle),ruff=.025*sin(i*8.31);
  const low=-.196+.164*max(0,c+.61)+ruff;
  lock([[.115*s,.207,-.028+.125*c],[.19*s,.115,-.03+.219*c],[.193*s,.035,-.026+.211*c],[.163*s-.027,low,-.034+.183*c]],.029+.006*sin(i*2.4),.6+.38*cos(i*3.74));
 }
 const part=boss?-.021:.069;
 for(const s of [-1,1]){
  for(let i=0;i<13;i++){
   const t=i/12,h=.014*sin(i*4.36);
   const end=.116-.304*t+h;
   lock([[part,.207+.045*t,.145-.21*t],[part*.5+s*(.081+.025*t),.254-.073*t+h,.129-.262*t],[s*(.174+.018*t),.16-.078*t+h,.121-.313*t],[s*(.192+.031*sin(i*1.7))-.012,.056-.136*t+h,end]],.032+.009*cos(i*2.4),.45+.37*sin(6.93*i));
  }
  // Fine wisps break up the contour around the central part.
  for(let i=0;i<14;i++){
   const z=.143-.014*i,y=.24+.012*cos(3.2*i);
   lock([[part,.217,z],[.083*s,y+.014,z+.032],[.163*s,y-.045,z],[.217*s-.029,.084+.053*cos(i*1.7),z-.007]],.002+.002*(i%3),.93);
  }
 }
 if(!boss){
  for(let i=0;i<9;i++){
   const t=i/8;
   lock([[.041,.211,.132],[.084+.048*t,.165+.084*t,.166-.034*t],[.109+.068*t,.143+.034*t,.161-.039*t],[.135+.054*t,.057+.015*cos(11*t),.123-.044*t]],.019,.45+.27*cos(5*i));
  }
  // Brush from the right part across the forehead, keeping the lenses clear.
  for(let j=0;j<10;j++){
   const t=j/9;
   lock([[.072,.183+.064*t,.121],[.017-.059*t,.179+.067*t,.185-.022*t],[-.052-.091*t,.121+.043*t,.187-.047*t],[-.084-.121*t,.063+.026*sin(6.3*t),.149-.038*t]],.014+.011*t,.56+.37*cos(j*2.8));
  }
  lock([[.049,.234,.094],[.055,.168,.18],[.043,.108,.192],[.082,.076,.157]],.015,.54);
  lock([[.032,.231,.146],[.024,.15,.185],[.016,.119,.185],[.055,.068,.18]],.005,.96);
  lock([[.102,.166,.141],[.139,.124,.136],[.167,.071,.098]],.02,.5);
 }else{
  lock([[-.03,.215,.15],[-.096,.168,.169],[-.122,.039,.138]],.021,.55);
  lock([[-.039,.219,.138],[-.071,.142,.171],[-.058,.054,.181]],.008,.72);
  lock([[.009,.23,.123],[.136,.217,.157],[.249,.129,.062]],.023,.72);
  lock([[-.041,.218,.113],[-.174,.154,.138],[-.266,.093,.085]],.022,.73);
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(pts,3));
 g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
 g.setIndex(ids);g.computeVertexNormals();
 const hair=mesh(head,g,new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,specular:0x252937,shininess:22}),0,0,0);
 hair.name='发束';hair.userData.keep=true;
}
function traceLine(obj,color,points,r,closed=false){
 const path=new T.CatmullRomCurve3(points.map(v=>v.isVector3?v:V(...v)),closed);
 return mesh(obj,new T.TubeGeometry(path,max(8,points.length*3),r,6,closed),color,0,0,0);
}
function ears(head,boss){
 const flesh=boss?0xbf876f:0xab705d;
 for(const s of [-1,1]){
  const ear=group(head,s*(boss?.166:.159),-.026,-.004);ear.rotation.set(0,s*1.01,-s*.153);
  mesh(ear,new T.SphereGeometry(1,16,12),flesh,0,0,0,.032,.053,.023);
  mesh(ear,new T.SphereGeometry(1,12,8),boss?0x804839:0x753f36,0,.006,.018,.019,.036,.006);
  traceLine(ear,boss?0xcd9381:0xb67866,[[-s*.017,-.029,.017],[-s*.021,.023,.014],[0,.048,.011],[s*.023,.023,.014],[s*.016,-.013,.019],[0,-.038,.013]],.006);
  traceLine(ear,flesh,[[s*.003,-.02,.02],[-s*.005,.012,.026],[s*.008,.026,.02]],.004);
 }
}
// Blade along +Y. Keep the combat tip and grip registration unchanged.
// Folded spine, paired groove, shinogi, narrow irregular hamon and kissaki.
function swordSteel(p,boss,charged=false){
 const length=boss?1.396:1.219,xyz=[],rgb=[];
 const colors=(charged?[0x3b94b0,0x52d5fe,0x438ed4,0x539dcd,0x8defff,0x61beff,0xbef5ff,0xf1ffff]:
 boss?[0x5c413b,0xd0ab70,0x443537,0x816452,0xead3a6,0x8e7770,0xd9c8b0,0xffefd6]:
 [0x3a4850,0xacc5cd,0x1c2838,0x425667,0xc2d9e4,0x596979,0xc6d6dc,0xf4fbff]).map(c=>col(c).toArray());
 for(const s of [-1,1]){
  let prev;
  for(let i=0;i<=76;i++){
   const u=i/76,y=.196+length*u,k=pow(sat((u-.922)/.078),1.58),tip=1-k;
   const w=(boss?.033:.027)*(1-.226*u)*(charged?1.062:1),x=.083*u*u;
   const h=s*(charged?.0101:.0089)*(1-u*.29)*(1-k*.97);
   const wave=.067*sin(64*u)+.098*sin(36*u+sin(23*u))+.037*sin(115*u);
   const row=[[-1,0],[-1,.51],[-.83,.93],[-.66,.56],[-.53,.6],[-.41,1],[.44+wave,.39],[.883,.115],[1,0]]
    .map(([a,b])=>[x+w*(a*tip-k*.83),y,h*b]);
   if(prev)for(let j=0;j<8;j++){
    const quad=[prev[j],prev[j+1],row[j],row[j],prev[j+1],row[j+1]];
    if(s<0)quad.reverse();
    for(const v of quad){xyz.push(...v);rgb.push(...colors[j===5&&u>.921?6:j])}
   }
   prev=row;
  }
 }
 return mesh(p,triangles(xyz,rgb),ink(0xffffff,charged),0,0,0);
}
// Elliptical ferrules and oval lacquer sections share the same sweep.
// Radius axes stay aligned with the steel even at the raised saya tip.
function furniture(p,c,y0,y1,w,d=w,offset=0,tip=offset,n=20){
 const g=new T.CylinderGeometry(1,1,1,n),a=g.attributes.position;
 for(let i=0;i<a.count;i++)a.setXYZ(i,a.getX(i)*w+mix(offset,tip,a.getY(i)+.5),mix(y0,y1,a.getY(i)+.5),a.getZ(i)*d);
 g.computeVertexNormals();const obj=mesh(p,g,c,0,0,0);obj.userData.tailored=true;
 return obj;
}
// Reflect cool sky and a narrow warm horizon in the wet ground steel.
// The handle binding absorbs that reflection even in close-up lighting.
function forgeMaterial(boss){
 const mat=new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,shininess:67,specular:boss?0xc6a082:0x9cb9ce});
 mat.customProgramCacheKey=()=>'forged-steel-'+boss;
 mat.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec3 vForged;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvForged=position;');
  shader.fragmentShader='varying vec3 vForged;\n'+shader.fragmentShader
   .replace('#include <specularmap_fragment>',`
    #include <specularmap_fragment>
    float exposed=step(.218,vForged.y);
    specularStrength*=mix(.11+.37*smoothstep(.061,.26,vColor.r),.8,exposed);
   `)
   .replace('#include <opaque_fragment>',`
    vec3 reflection=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
    float slope=reflection.y+.064*sin(vForged.y*3.1)-.176*reflection.x;
    float band=exp(-11.*abs(slope-.09));
    float sharp=exp(-36.*abs(reflection.x+.333+vForged.y*.21));
    vec3 sky=mix(vec3(.054,.063,.10),vec3(.37,.54,.72),smoothstep(-.14,.31,slope));
    vec3 flash=band*vec3(.79,.58,.32)+sharp*vec3(.42,.6,.79);
    outgoingLight=mix(outgoingLight,outgoingLight*.63+(sky+flash)*sqrt(vColor.rgb),exposed);
    #include <opaque_fragment>
   `);
 };
 return mat;
}
function katana(p,boss){
 const dark=0x1e2028,rim=boss?0xc09958:0xa78553,gold=boss?0xecd096:0xd6bb89;
 const wrap=boss?0x631d21:0x1c2834,thread=boss?0x9b4134:0x414658;
 // A dark silk braid over mottled ray skin. Each crossing hugs the
 // oval grip instead of sticking out as a pair of rectangular pegs.
 furniture(p,boss?0x9c6c44:0x94816e,-.227,.094,.026,.017);
 for(let i=0;i<9;i++)for(const k of [-1,1]){
  const y=-.207+i*.035;
  const pts=[],colors=[];
  for(let j=0;j<24;j++){
   const pt=(j,h)=>{
    const a=TAU*j/24,r=.0283+.00086*k*sin(2*a);
    return [sin(a)*r,y+.0184*k*sin(a)+h,(r-.0082)*cos(a)];
   };
   for(const [h0,h1,c] of [[-.011,.0089,wrap],[.0089,.011,thread]]){
    const colr=col(c).toArray();
    for(const v of [pt(j,h0),pt(j+1,h0),pt(j,h1),pt(j,h1),pt(j+1,h0),pt(j+1,h1)]){
     pts.push(...v);colors.push(...colr);
    }
   }
  }
  mesh(p,triangles(pts,colors),0xffffff,0,0,0);
 }
 for(const y of [-.242,.082]){
  furniture(p,dark,y,y+.03,.032,.024);
  for(const h of [0,.023])furniture(p,rim,y+h,y+h+.005,.033,.025);
  for(const z of [-.024,.024])mesh(p,gem,gold,0,y+.014,z,.008,.007,.002);
 }
 furniture(p,rim,.111,.12,.045,.029);
 // Thin iron tsuba, engraved gold inlay and pierced wave petals.
 const n=boss?6:4,ring=(r,h,y,c,squash=1)=>{
  const o=mesh(p,new T.TorusGeometry(r,h,6,40),c,0,y,0,1,squash,1,PI/2);o.userData.tailored=true;
 };
 const size=boss?.087:.078;
 furniture(p,dark,.119,.141,.046,.04);
 ring(size,.009,.13,dark);ring(size,.0028,.139,rim);ring(size,.0025,.121,rim);
 for(let i=0;i<n;i++){
  const a=TAU*(i+.5)/n,petal=group(p);petal.rotation.y=a;
  const r=size*.54;
  for(const [y,c,thick] of [[.13,dark,.0097],[.138,rim,.0021]]){
   const leaf=mesh(petal,new T.TorusGeometry(.023,thick,6,16),c,0,y,r,.89,1.38,1,PI/2);
   leaf.userData.tailored=true;
  }
  mesh(petal,stone,gold,0,.14,r+.028,.004,.004,.005);
 }
 furniture(p,gold,.14,.149,.044,.032);
 furniture(p,rim,.149,.215,.034,.015);
 furniture(p,dark,.158,.162,.035,.0155);
 for(const z of [-.015,.015]){
  const sigil=group(p,0,.187,z);
  for(let j=0;j<3;j++)mesh(sigil,gem,gold,(j-1)*.009,.004*cos(j*PI),0,.005,.009,.002);
 }
 const blade=swordSteel(p,boss);
 if(!boss){
  // The grip and tsuba keep their dimensions when the steel is inside
  // the scabbard. Retract only the exposed section, from the collar.
  blade.userData.keep=true;
  blade.material=forgeMaterial(false);
  p.userData.steel=blade;
 }
}
// Fit curved garment panels to sections of the body. The rows run from the
// collar down, with optional offset, dipped hem and front ridge. A partial
// circumference makes a cupped plate instead of a solid cylinder.
function tailoring(parent,color,rows,arc=PI,turn=0,n=20){
 const vertices=[],faces=[],full=arc===PI,w=full?n:n+1;
 for(let i=0;i<rows.length;i++){
  const [y,rx,rz,z=0,x=0,dip=0,ridge=0]=rows[i];
  for(let k=0;k<w;k++){
   const a=arc*(k/n*2-1),angle=a+turn,h=cos(a);
   const r=1+ridge*pow(max(0,h),9);
   vertices.push(x+sin(angle)*rx*r,y-dip*h,z+cos(angle)*rz*r);
   if(!i||(!full&&k===n))continue;
   const u=i*w+k,v=i*w+(k+1)%w;
   faces.push(u-w,u,v-w,u,v,v-w);
  }
 }
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
 geo.setIndex(faces);geo.computeVertexNormals();
 const m=mesh(parent,geo,color,0,0,0);m.userData.tailored=true;
 return m;
}
function cord(parent,color,path,r=.008,n=10){
 const curve=new T.CatmullRomCurve3(path.map(pt=>V(...pt)));
 const m=mesh(parent,new T.TubeGeometry(curve,n,r,6,false),color,0,0,0);
 m.userData.tailored=true;return m;
}
// Bake retains one draw per part. Restore authored normals only on the
// curved pieces so the raised metal trim keeps crisp machined edges.
function fitKit(root,material){
 root.updateWorldMatrix(true,true);
 const inv=root.matrixWorld.clone().invert(),items=[];
 let offset=0;
 root.traverse(m=>{
  if(!m.isMesh||m.userData.keep||m.material.map||m.material.transparent||m.material.isMeshBasicMaterial)return;
  const g=m.geometry;
  if(m.userData.tailored)items.push([offset,g,new T.Matrix3().getNormalMatrix(inv.clone().multiply(m.matrixWorld))]);
  offset+=g.index?.count||g.attributes.position.count;
 });
 const [part]=bake(root,true,material);
 if(!part)return;
 const normal=part.geometry.attributes.normal,v=V();
 for(const [first,g,rot] of items){
  const a=g.attributes.normal,sign=rot.determinant()<0?-1:1;
  for(let i=0;i<(g.index?.count||a.count);i++){
   v.fromBufferAttribute(a,g.index?g.index.getX(i):i).applyNormalMatrix(rot).multiplyScalar(sign);
   normal.setXYZ(first+i,v.x,v.y,v.z);
  }
 }
}
function lacquerMaterial(hero){
 const mat=new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,shininess:31,
   specular:hero?0x546785:0x99715a});
 const mend=mat.userData.mend={value:0};
 mat.customProgramCacheKey=()=>'tide-lacquer-'+hero;
 mat.onBeforeCompile=shader=>{
  shader.uniforms.uMend=mend;
  shader.vertexShader='varying vec3 vTailor;\n'+shader.vertexShader.replace('#include <begin_vertex>',
   '#include <begin_vertex>\nvTailor=position;');
  shader.fragmentShader='varying vec3 vTailor;uniform float uMend;\n'+shader.fragmentShader
    .replace('#include <specularmap_fragment>',`
      #include <specularmap_fragment>
      float metal=smoothstep(.026,.11,max(vColor.b,vColor.g));
      specularStrength*=mix(.027,.79,metal);
      vec2 weave=vec2(vTailor.x+.63*vTailor.z,vTailor.y-.51*vTailor.z)*849.;
      float fade=1.-smoothstep(.75,3.,max(fwidth(weave.x),fwidth(weave.y)));
      diffuseColor.rgb*=1.+.21*fade*sin(weave.x)*cos(weave.y);
    `)
    .replace('#include <opaque_fragment>',`
      float rim=1.-clamp(abs(dot(normal,normalize(vViewPosition))),0.,1.);
      outgoingLight+=(.008+.038*metal)*rim*rim*vec3(${hero?'.39,.62,1.':'.92,.59,.31'});
      outgoingLight+=uMend*vec3(.096,.99,.48)*(.012+rim*rim*.87);
      #include <opaque_fragment>
    `);
 };
 return mat;
}
// Saya follows the arc of the hero blade. The brass lip is genuinely
// hollow, so the empty sheath still reads correctly over the shoulder.
function mountSaya(torso){
 const start=sayaMouth,end=sayaFoot;
 const length=start.distanceTo(end),saya=group(torso,...start.toArray());
 saya.quaternion.setFromUnitVectors(V(0,1,0),end.clone().sub(start).normalize());
 const gilt=0xab8050,iron=0x222329,cording=0x542428;
 const x=u=>.079*u*u;
 const shell=(a,b,w,d,c)=>furniture(saya,c,a*length,b*length,w,d,x(a),x(b),16);
 const vertices=[],colors=[],ns=20;
 const face=(u,v,k,shade)=>{
  const q=[v[k],v[k+1],u[k],v[k+1],u[k+1],u[k]];
  const color=col(shade).toArray();
  for(const point of q){vertices.push(...point);colors.push(...color)}
 };
 let prev;
 for(const [u,w,d,c] of [[.027,.03,.012,iron],[0,.03,.012,0x100f13],[0,.043,.024,gilt],[.009,.043,.024,gilt],
  ...Array.from({length:20},(_,i)=>[.01+i*.05,.041-i*.00038,.022-i*.00018,0x181c29]),
  [.987,.032,.018,0x181c29],[1,.028,.014,iron],[1.01,0,0,gilt]]){
  const row=[];
  for(let j=0;j<=ns;j++){
   const a=TAU*j/ns;
   row.push([x(u)+w*sin(a),u*length,d*cos(a)]);
   if(j&&prev)face(prev,row,j-1,c);
  }
  prev=row;
 }
 mesh(saya,triangles(vertices,colors),0xffffff,0,0,0);
 shell(.027,.029,.036,.017,0x08080b);
 // Narrow ridges pick up moonlight along the lacquer. A leather strap
 // and wrapped crimson sageo couple the two mounts to the back.
 for(const k of [-1,1])cord(saya,0x444353,Array.from({length:11},(_,i)=>[x(i/10)+k*(.026-.00055*i),i/10*length,-.017+.00023*i]),.00175,24);
 for(const t of [.014,.191,.456,.933]){
  const w=.044-t*.006;
  shell(t,t+.047,w,.025,iron);
  for(const a of [t+.002,t+.039])shell(a,a+.004,w+.001,.026,gilt);
  for(const k of [-1,1])mesh(saya,stone,gilt,x(t)+k*.012,(t+.022)*length,-.024,.005,.008,.002);
 }
 // A leather carrier spans the two brackets, with broad padded mounts
 // that meet the back even in the side view of the final sword lock.
 const backPlate=group(torso);
 backPlate.position.copy(start);backPlate.quaternion.copy(saya.quaternion);
 box(backPlate,0x302027,.006,.343*length,.048,.105,.449,.032);
 for(const side of [-1,1]){
  const x=.006+side*.043;
  bar(backPlate,0x543a32,V(x,.176*length,.029),V(x,.514*length,.029),.006);
  for(const t of [.21,.477])rock(backPlate,gilt,x,length*t,.026,.006,.006,.005);
 }
 for(const t of [.211,.477]){
  const a=start.clone().lerp(end,t);a.z+=.053;
  bar(torso,0x34242a,a,V(a.x,a.y,-.062),.089,.088);
  shell(t-.025,t+.023,.048,.033,0x352329);
  for(const u of [t-.023,t+.016])shell(u,u+.005,.049,.034,gilt);
 }
 for(let i=0;i<14;i++){
  const t=.24+i*.014;
  shell(t,t+.0136,.043,.024,i%4===0?0x722b26:cording);
  cord(saya,i%4?0x301a20:0xb27b50,[[-.032+x(t),t*length,-.016],[x(t),t*length+.011,-.025],[.033+x(t),t*length+.019,-.016]],.0024,6);
 }
 const loop=group(torso,.065,.636,-.123);
 loop.rotation.z=.61;
 // The tails disappear between two folds wound around the collar.
 for(const [i,c] of [0x763233,0x8a3735,0x813332].entries()){
  const obj=mesh(loop,new T.SphereGeometry(1,18,10),c,.005*i,.025*(i-1),-.004*i,.059,.032,.056,.15,-.32,i===1?.43:-.26);
  obj.userData.tailored=true;
 }
 cord(loop,0x9b4943,[[-.053,-.04,0],[-.048,-.038,-.038],[-.014,-.01,-.064],[.025,.011,-.057],[.054,.031,-.031]],.004,12);
 return saya;
}
const sayaMouth=V(-.302,.694,-.183),sayaFoot=V(.475,-.314,-.191);
const sayaAxis=sayaFoot.clone().sub(sayaMouth).normalize();
// Cloth has fixed arc length and transverse folds. Use the same rest
// lengths, stitching and attachments in the studio, title and live duel.
const silkRows=32,silkCols=8;
function tieScarves(body,flags,boss){
 const silk=makeTexture(512,128,(ctx,w,h)=>{
  ctx.fillStyle=boss?'#752523':'#933831';ctx.fillRect(0,0,w,h);
  for(let y=0;y<h;y+=2){
   ctx.fillStyle=y%4?'#ffe8ce12':'#3712151b';ctx.fillRect(0,y,w,1);
  }
  ctx.lineWidth=1;
  for(let i=-h;i<w;i+=3){
   ctx.strokeStyle='#2c11151c';ctx.beginPath();ctx.moveTo(i,0);ctx.lineTo(i+h,h);ctx.stroke();
  }
  for(const s of [-1,1]){
   const y=s<0?6:h-6;
   ctx.fillStyle=boss?'#b98a54':'#ae5140';ctx.fillRect(0,y-1,w,2);
   ctx.fillStyle=boss?'#d7ab70':'#d27059';
   for(let x=0;x<w;x+=7)ctx.fillRect(x,y+s*3,4,1);
  }
  if(boss){
   ctx.strokeStyle='#b28347';ctx.lineWidth=3;
   for(let x=425;x<463;x+=19){
    ctx.beginPath();ctx.moveTo(x,4);ctx.lineTo(x+13,64);ctx.lineTo(x,124);ctx.stroke();
   }
  }
 });
 silk.anisotropy=2;
 const mat=new T.MeshPhongMaterial({map:silk,side:T.DoubleSide,specular:0x271b19,shininess:19,emissive:0x0e0101});
 for(let i=0;i<(boss?4:2);i++){
  const f=new T.BufferGeometry(),uv=[],idx=[],n=silkCols+1;
  for(let j=0;j<=silkRows;j++)for(let k=0;k<n;k++){
   uv.push(j/silkRows,k/silkCols);
   if(k&&j){
    const a=j*n+k;
    idx.push(a-n-1,a-n,a-1,a-1,a-n,a);
   }
  }
  f.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  f.setAttribute('position',new T.BufferAttribute(new Float32Array((silkRows+1)*n*3),3).setUsage(T.DynamicDrawUsage));
  f.setIndex(idx);
  const scarf=new T.Mesh(f,mat);
  scarf.frustumCulled=false;scarf.castShadow=true;body.add(scarf);flags.push(f);
 }
}
function streamScarves(m,t,run=0,strike=0,turning=0,settle=0,cover=false){
 const boss=m.boss,chest=m.pelvis.quaternion.clone().multiply(m.body.quaternion);
 const downLocal=V(0,-1,0).applyQuaternion(chest.invert()),air=V(),p0=V(),across=V(),fold=V();
 const pace=sat(run*.83+strike*.65),drift=cover?.94:boss?.29:.45;
 const gust=drift+.057*sin(1.77*t)+pace*.25;
 for(const [i,f] of m.flags.entries()){
  const pos=f.attributes.position,short=i%2,side=i<2?1:-1;
  const seg=(boss?(short?.694:.936):(short?.774:1.002))/silkRows;
  const anchorX=boss?.147*side:.061,anchorY=boss?.513:.632,anchorZ=boss?-.168:-.138;
  p0.set(anchorX,anchorY,anchorZ);
  for(let j=0;j<=silkRows;j++){
   const u=j/silkRows,a=t*3.21-6.9*u-i*.54,b=t*5.3-11.2*u-i*.73;
   const flap=sin(a)*.267+sin(b)*.126,drag=ease(0,.37,u);
   // Tension along the two selvedges dissipates from the knot. Carry
   // the fabric behind the shoulders before it can fall towards a leg.
   const reach=(boss?.55:.98)-short*(boss?.31:.38);
   air.set(side*(reach*gust+.182*sin(a+.85)*drag)+(boss?.21:.36)*turning*drag,
    (cover?.123:.052)-short*.278+drag*(flap+.091*pace),
    -.534+.214*drag-.98*pace+(boss?.16:0)+drag*.13*cos(a)-short*.137);
   air.addScaledVector(downLocal,(cover?.136:boss?.86:.698)*drag*(1-.876*pace)+.097);
   air.lerp(fold.set(side*.816,0,-.47),settle);
   air.normalize();
   if(j)p0.addScaledVector(air,seg);
   // Build the width basis in the plane of the cloth, then twist it
   // about the tangent to avoid billboard-like strips on side views.
   across.set(.53*side,1,.026);
   across.addScaledVector(air,-across.dot(air)).normalize();
   across.applyAxisAngle(air,side*(.48*sin(a+.74)+.264*cos(b+.17)+short*.32)*(.29+.71*u));
   fold.crossVectors(air,across);
   const width=(boss?.046:.068)*(short?.724:1)*(.56+.44*ease(0,.244,u))*(1-.19*u);
   for(let k=0;k<=silkCols;k++){
    const v=k/silkCols*2-1;
    const tail=ease(.83,1,u)*(boss?.029*(abs(v)-1):.036*v-.026*(1-abs(v))+.011*sin(k*5.1+i));
    const wave=width*(.19*cos(4.8*v+a*.46)+.081*cos(8*v-b*.69)+.076*v*v);
    let x=p0.x+across.x*v*width+air.x*tail+fold.x*wave;
    let y=p0.y+across.y*v*width+air.y*tail+fold.y*wave;
    let z=p0.z+across.z*v*width+air.z*tail+fold.z*wave;
    const below=max(0,downLocal.x*x+downLocal.y*y+downLocal.z*z-m.pelvis.position.y+.038+i*.006);
    pos.setXYZ(j*(silkCols+1)+k,x-below*downLocal.x,y-below*downLocal.y,z-below*downLocal.z);
   }
  }
  pos.needsUpdate=true;f.computeVertexNormals();
 }
}
function character(role){
 const hero=role==='hero',boss=role==='boss',rig=group(scene),pelvis=group(rig),body=group(pelvis),head=group(body,0,hero?.842:.826,hero?.028:.015);
 const sword=group(body);
 const black=0x10121d,armor=hero?0x293850:boss?0x32303a:0x513237,trim=boss?0xeabc6a:hero?0xb99361:0x997257;
 rig.scale.setScalar(boss?1.225:1);
 const limbs=[],flags=[];
 const mat=lacquerMaterial(hero);
 const mask=boss?group(head):head,trueFace=boss?group(head):null;
 let flyingMask,saya;
 function lock(p){bake(p,true,mat)}
 const torso=group(body);
 if(boss)tailoring(torso,black,[[.795,.052,.051],[.765,.071,.079],[.66,.082,.079],[.568,.097,.079]]);
 if(hero){
  // The carrying brackets stay on the chest when the left hand
  // unhooks the scabbard. Bake the sheath in its own mouth frame.
  saya=mountSaya(torso);
  body.add(saya);
  fitKit(saya,mat);
 }else if(boss){
  head.userData.crest=group(mask);
  unmasked(trueFace);lock(trueFace);trueFace.visible=false;
 }
 const plume=[],tassets=[];
 tieScarves(body,flags,boss);
 katana(sword,boss);
 fitKit(sword,forgeMaterial(boss));
 fitKit(torso,mat);
 if(boss){
  // Detached headgear uses the same geometry as the worn helmet. The
  // broken left antler has its own independent trajectory.
  flyingMask=group(scene);flyingMask.visible=false;
  flyingMask.userData={origin:V(),attitude:new T.Quaternion(),axis:V()};
  for(const part of mask.children)if(part!==head.userData.crest)flyingMask.add(part.clone());
  const surge=group(sword);
  swordSteel(surge,true,true);
  bake(surge,false);
  for(let j=0;j<5;j++)aura(surge,.025,.342+j*.277,0,.65,.715,0x37cdff,.44);
  sword.userData.surge=surge;
 }
 for(let s of [-1,1]){
  const thigh=group(pelvis),calf=group(pelvis),foot=group(pelvis);
  const arm=group(body),bracer=group(body),fist=group(body);
  const flex=makeGlove(fist,bracer,s,boss,mat);
  const contact=spot(rig,0,.016,0,.34,.62,0x020309,.93);
  contact.material=contact.material.clone();
  limbs.push({s,thigh,calf,foot,arm,bracer,fist,flex,contact});
 }
 const glow=hero?aura(sword,0,.185,0,.918,.918,0xfead36,0):null;
 // Healing closes the existing left glove around a single pill.
 let palm,pellet,crestChip;
 if(hero){
  const fist=limbs[1].fist;
  palm=group(fist,-.008,.008,.009);
  pellet=group(palm);pellet.visible=false;
  rock(pellet,ink(0xb2ffb2,true),0,0,0,.031,.031,.031);
  tube(pellet,ink(0xffec9b,true),0,0,0,.031,.031,.006,10,.34);
  aura(pellet,0,0,0,.72,.72,0x66ffbf,.96);
 }
 if(boss){
  // Independent world transform lets the severed horn keep its trajectory
  // once the owner is knocked away.
  crestChip=head.userData.crest.clone();crestChip.visible=false;
  crestChip.scale.setScalar(1.225);scene.add(crestChip);
  crestChip.userData={pivot:V(),attitude:new T.Quaternion()};
 }
 const blob=spot(scene,0,.049,0,1.68,1.02,0x040818,.98);
 return {plume,tassets,rig,pelvis,body,head,sword,saya,glow,palm,pellet,crestChip,mask,trueFace,flyingMask,blob,hero,boss,mat,limbs,flags,phase:rand(0,6),bend:hero?1:0,move:0};
}
const down=V(0,-1,0),up=V(0,1,0);
function solveLimb(A,B,C,a,b,len1,len2,axis) {
 const v=V().subVectors(b,a),r=max(.01,v.length());v.multiplyScalar(1/r);
 const along=clamp((len1*len1-len2*len2+r*r)/(2*r),0,len1);
 const t=axis.addScaledVector(v,-axis.dot(v)).normalize();
 const joint=a.clone().addScaledVector(v,along).addScaledVector(t,sqrt(max(0,len1*len1-along*along)));
 function section(part,from,to,l){
  let dir=V().subVectors(to,from);part.position.copy(from);
  part.scale.y=dir.length()/l;part.quaternion.setFromUnitVectors(down,dir.normalize());
 }
 section(A,a,joint,len1);section(B,joint,b,len2);C.position.copy(b);
}
function renderPortrait(m){
 const cam=new T.PerspectiveCamera(31,1,.05,5);
 cam.position.set(.346,1.855,1.317);cam.lookAt(.016,1.718,0);
 const saved=m.rig.parent,tmp=new T.Scene();
 const fill=new T.DirectionalLight(0xffddbe,2.32);fill.position.set(1,2,3);
 const rim=new T.DirectionalLight(0xb8e9ff,4);rim.position.set(-2,3,-1);
 tmp.add(m.rig,new T.HemisphereLight(0xfff1db,0x8e8aa2,1.45),rim,fill);
 m.rig.position.set(0,0,0);m.rig.rotation.y=0;
 m.pelvis.position.y=.92;m.body.rotation.set(0,-.246,0);m.head.rotation.set(.056,.259,.014);
 // Solve a relaxed stance before the first portrait so the weighted sleeves
 // and scarf follow the same hierarchy as they do on stage.
 for(const {s,arm,bracer,fist,thigh,calf,foot} of m.limbs){
  solveLimb(arm,bracer,fist,V(s*.268,.493,.008),V(s*.37,-.11,.128),.338,.324,V(s*.72,-1,-.43));
  solveLimb(thigh,calf,foot,V(s*.12,0,0),V(s*.22,-.81,0),.462,.465,V(s*.31,0,1));
 }
 m.sword.visible=false;
 renderer.setSize(384,384,false);renderer.setClearColor(0x78201b,1);
 renderer.render(tmp,cam);$('portrait').src=canvas.toDataURL('image/png');

 m.sword.visible=true;saved.add(m.rig);
 renderer.setSize(innerWidth,innerHeight,false);
}

// Local axes are shared by the single- and two-handed grips. Positive Y
// points to the guard, +Z runs out of the wrist, s*X is the back of the hand.
function makeGlove(fist,bracer,s,boss,mat){
 const leather=boss?0x271e23:0x1a1c26,welt=boss?0x52332c:0x33313a;
 const stitch=boss?0xaf7444:0x876349,wrap=boss?0x672525:0x292931;
 const glove=group(fist),band=group(bracer);
 // The sleeve ends inside this band. The cap follows the forearm and
 // overlaps the heel of the hand even when the blade is vertical.
 const r=boss?.059:.049;
 tailoring(band,leather,[[-.204,r*.75,r*.77],[-.22,r,r],[-.24,r*.99,r*.98],[-.26,r*.84,r*.89],[-.284,.033,.034],[-.312,.019,.017],[-.318,.001,.001]]);
 for(const [y,w,k] of [[-.22,.016,1.04],[-.238,.014,1.02],[-.254,.014,.95]]){
  const loop=group(band,0,y,0);loop.rotation.z=s*.069;
  tailoring(loop,wrap,[[w*.6,r*k*.96,r*k*.96],[w*.4,r*k,r*k],[-w*.4,r*k,r*k],[-w*.56,r*k*.95,r*k*.95]],PI,0,16);
 }
 for(const y of [-.218,-.222,-.247]){
  const scale=y<-.24?.975:1.048;
  tailoring(band,y===-.222?leather:stitch,[[y+.00085,r*scale,r*scale],[y-.00085,r*scale,r*scale]],PI,0,18);
 }
 fitKit(band,mat);
 const ball=(p,c,x,y,z,a,b,d,rot=0)=>{
  const obj=mesh(p,new T.SphereGeometry(1,12,9),c,s*x,y,z,a,b,d,0,rot*s,0);
  obj.userData.tailored=true;return obj;
 };
 ball(glove,leather,.016,-.012,-.047,.034,.042,.047,-.31);
 ball(glove,leather,.036,0,-.009,.023,.054,.053,.165);
 // Recessed plate on the back of the glove, stitched down the side.
 ball(glove,wrap,.049,.001,-.009,.013,.046,.041,.14);
 for(const y of [-.032,.032]){
  cord(glove,welt,[[s*.052,y*.6,-.036],[s*.058,y,-.013],[s*.056,y,.018]],.0018,8);
  ball(glove,stitch,.054,y,-.021,.0023,.003,.003);
 }
 fitKit(glove,mat);
 // Each finger is one continuous swept surface. Interpolate joint angles
 // before computing the chain, keeping the phalanges at their true length.
 const coords=[],colors=[],ix=[],loops=10,paths=[];
 for(let j=0;j<5;j++){
  const thumb=j===4,base=coords.length/3;
  const rows=thumb?10:13;
  for(let n=0;n<rows;n++){
   for(let k=0;k<loops;k++){
    const a=k*TAU/loops;
    const tone=col(n===4||n===8?leather:welt).lerp(col(leather),.63).multiplyScalar(.84+.15*cos(a+.24*j));
    coords.push(0,0,0);colors.push(tone.r,tone.g,tone.b);
    if(n){
     const q=base+n*loops+k,v=base+n*loops+(k+1)%loops;
     if(s===1)ix.push(q-loops,v-loops,q,q,v-loops,v);
     else ix.push(q-loops,q,v-loops,q,v,v-loops);
    }
   }
  }
  paths.push({j,base,rows});
 }
 const geo=new T.BufferGeometry();
 const pos=new T.Float32BufferAttribute(coords,3).setUsage(T.DynamicDrawUsage);
 geo.setAttribute('position',pos);geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.setIndex(ix);
 const fingers=new T.Mesh(geo,mat);
 fingers.castShadow=fingers.receiveShadow=true;fingers.frustumCulled=false;fist.add(fingers);
 fingers.name='五指';
 let last=-1;
 function flex(open){
  if(abs(open-last)<.002)return;
  last=open;
  for(const {j,base,rows} of paths){
   const thumb=j===4,h=thumb?1:.995-.021*j-(j===3?.078:0);
   let x=thumb?.013:.043,y=thumb?.019:.038-j*.025,z=thumb?-.056:.008-.002*j;
   for(let n=0;n<rows;n++){
    const u=n/(rows-1);
    const bent=.18+3.15*u;
    const free=.03+(.73+.148*j)*u;
    const a=mix(bent,free,open),dx=-sin(a),dz=cos(a);
    if(n){
     if(thumb){
      x=.013-(.065+.005*open)*sin(u*2.01);
      y=.019+.038*sin(u*2.67)+.026*u*open;
      z=-.056+.079*u-.012*open*u;
     }else{
      const len=.01095*h*(n===12?.47:1);
      x+=dx*len;z+=dz*len;
      y+=.00058*(1.38-j)*open-.00023;
     }
    }
    const tip=sqrt(max(.001,1-pow(max(0,(u-.84)/.16),2))),rad=(thumb?.0168:.0131*h)*tip*(1.02-.115*u+.046*cos(u*PI*5));
    const tx=thumb?(.065+.005*open)*2.01*cos(u*2.01):dz,tz=thumb?.079-.012*open:-dx;
    const ax=thumb?tz/hypot(tx,tz):tx,az=thumb?tx/hypot(tx,tz):tz;
    for(let k=0;k<loops;k++){
     const b=k*TAU/loops,w=rad*cos(b);
     pos.setXYZ(base+n*loops+k,s*(x+w*ax),y+rad*sin(b),z+w*az);
    }
   }
  }
  pos.needsUpdate=true;geo.computeVertexNormals();
 }
 flex(0);
 return flex;
}
function dressHands(m,heal=0,crush=0){
 const left=m.limbs[1],edge=V(0,1,0).applyQuaternion(m.sword.quaternion);
 const gap=left.fist.position.distanceTo(m.sword.position.clone().addScaledVector(edge,-.161));
 const loose=ease(.018,.161,gap)*.82;
 left.flex(mix(loose,1-sat(crush),sat(heal)));
}

// Runtime package prepared by model/prepare.py. Mesh buffers and maps are
// shared across the stage and inspection room, while skeletons stay separate.
const actorReady=[],actorMeshes={};
function actorMap(data){
 const t=new T.Texture();
 t.colorSpace=T.SRGBColorSpace;t.flipY=false;
 t.anisotropy=min(8,renderer.capabilities.getMaxAnisotropy());
 actorReady.push(new T.ImageLoader().loadAsync('data:image/webp;base64,'+data).then(i=>{t.image=i;t.needsUpdate=true}));
 return t;
}
const ninjaDetail=actorMap(ACTORS.detail),ninjaPhoto=actorMap(ACTORS.portrait);
// The turntable, arena and flying armour share the same Texture objects.
// A quality change releases the old GPU allocation, retaining the original
// browser image for a later return to high quality without any downloads.
function actorResolution(level){
 const cap=min(renderer.capabilities.maxTextureSize,level==='fine'?4096:level==='normal'?2048:1024);
 for(const {map} of Object.values(actorMeshes)){
  const src=map.userData.full??=map.image;
  if(!src||map.image.width===min(src.width,cap))continue;
  let next=src;
  if(src.width>cap){
   next=document.createElement('canvas');next.width=cap;next.height=Math.round(src.height*cap/src.width);
   const pen=next.getContext('2d');pen.imageSmoothingQuality='high';
   pen.drawImage(src,0,0,next.width,next.height);
  }
  map.dispose();map.image=next;map.needsUpdate=true;
 }
}
function readActor(name){
 const {layout:g,data,map}=ACTORS[name],bytes=Uint8Array.from(atob(data),ch=>ch.charCodeAt(0));
 const attr=([offset,count],type,size,n=false)=>new T.BufferAttribute(new type(bytes.buffer,offset,count),size,n);
 const streams={position:attr(g.position,Float32Array,3),normal:attr(g.normal,Int16Array,3,true),
  uv:attr(g.uv,Uint16Array,2,true),skinIndex:attr(g.skinIndex,Uint8Array,4),skinWeight:attr(g.skinWeight,Uint8Array,4,true)};
 const parts={};
 for(const [name,index] of Object.entries(g.primitives)){
  const geo=new T.BufferGeometry();
  for(const [key,value] of Object.entries(streams))geo.setAttribute(key,value);
  geo.setIndex(attr(index,Uint16Array,1));parts[name]=geo;
 }
 return {parts,map:actorMap(map),bones:g.bones};
}
// A real rounded rim, split bridge, hinge pins and thin temples. The contact
// points sit on the head rather than on a screen-facing portrait plane.
// A few tapered locks break up the hard contour of the baked bangs.
// Use a fixed sequence here to leave the encounter's random choices intact.
function fringe(head){
 const points=[],idx=[],hues=[];
 const starts=[
  [[-.041,.127,.047],[-.038,.096,.108],[-.025,.05,.122],[.003,.014,.103]],
  [[-.034,.134,.033],[-.007,.106,.113],[.012,.055,.125],[.042,.01,.103]],
  [[-.02,.131,.047],[.028,.09,.116],[.05,.052,.112],[.064,.018,.087]],
  [[-.038,.125,.043],[-.065,.092,.081],[-.064,.044,.084],[-.078,.013,.065]],
  [[-.044,.118,.05],[-.082,.09,.081],[-.096,.04,.046],[-.084,-.009,.034]],
  [[-.024,.122,.046],[.056,.114,.074],[.097,.054,.045],[.082,-.01,.049]],
  [[-.041,.127,.042],[-.05,.077,.104],[-.044,.044,.101],[-.032,.021,.094]]
 ];
 for(const [i,pts] of starts.entries()){
  if(i===4||i===5)continue;
  for(let j=0;j<7;j++){
   const h=j-3;
   const curve=new T.CatmullRomCurve3(pts.map(([x,y,z],k)=>V(x+h*.00135+.0017*sin(i*31+j*7+k),y+.003*sin(i*8+j+k)-(k===0?.019:0),z+.0019*sin(i*h)+.001*h-(k===1?.017:k===0?.016:.003))));
   const path=curve.getPoints(15),base=points.length/3;
   const dark=col(j%3?0x211c1d:0x17181f),lit=col(j%2?0x372e2b:0x2d2d36);
   for(const [n,p] of path.entries()){
    const u=n/15,w=(j===3?.0034:.00088+.0004*cos(h))*(.04+.96*pow(1-u,.7));
    for(const s of [-1,0,1]){
     points.push(p.x+s*w,p.y,p.z+(s===0?w*.33:0));
     const c=dark.clone().lerp(lit,s===0?.62:.12);hues.push(c.r,c.g,c.b);
    }
    if(n>0)for(let k=0;k<2;k++){
     const a=base+(n-1)*3+k;idx.push(a,a+3,a+1,a+1,a+3,a+4);
    }
   }
  }
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(points,3));
 g.setAttribute('color',new T.Float32BufferAttribute(hues,3));g.setIndex(idx);g.computeVertexNormals();
 const f=new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,roughness:.64,side:T.DoubleSide}));
 f.name='额发';head.add(f);
}
function spectacles(head){
 fringe(head);
 const frame=group(head,0,-.004,-.004);
 function pipe(points,r,color,loop=false){
  const curve=new T.CatmullRomCurve3(points.map(p=>V(...p)),loop);
  mesh(frame,new T.TubeGeometry(curve,max(9,points.length*3),r,7,loop),color,0,0,0);
 }
 const ink=0x0a0c12,blue=0x161a23;
 for(const s of [-1,1]){
  const rim=[[.0085,.001],[.014,.007],[.031,.010],[.054,.010],[.067,.0075],[.071,.002],[.069,-.014],[.064,-.028],[.055,-.0315],[.026,-.0315],[.015,-.027],[.0105,-.015]];
  const path=rim.map(([x,y])=>[s*x,y+.001,.108-.016*(x/.071)**2-.055*abs(y)]);
  pipe(path,.00121,ink,true);pipe(path.slice(0,6),.00189,blue);
  pipe([[.067*s,.008,.093],[.075*s,.007,.084],[.079*s,.005,.044],[.082*s,.003,.002],[.08*s,-.009,-.018]],.0031,ink);
  pipe([[.069*s,.008,.094],[.074*s,.008,.09],[.076*s,.008,.084]],.00156,0xb4bec4);
 }
 // Clear lens with a soft grazing reflection. Leave depth untouched so the
 // eyes remain visible behind the frame from oblique angles.
 const lensMaterial=new T.MeshPhongMaterial({color:0xadc9d7,transparent:true,opacity:.024,side:T.DoubleSide,depthWrite:false,specular:0x14232d,shininess:26});
 for(const side of [-1,1]){
  const lens=new T.Mesh(new T.CircleGeometry(1,32),lensMaterial);
  lens.scale.set(.030,.019,1);lens.position.set(.039*side,-.0085,.102);
  lens.rotation.y=.205*side;lens.userData.keep=true;frame.add(lens);
 }
 pipe([[-.011,.004,.108],[0,.006,.111],[.011,.004,.108]],.0027,ink);
 bake(frame,true,new T.MeshPhongMaterial({vertexColors:true,shininess:71,specular:0x394554,side:T.DoubleSide}));
}
// Head space is the original orthographic projection in units of 1024 px.
// Preserve the actual eye contours and brow line from the user photographs.
// A second clean plate supplies skin under the rims, fabric and stray fringe.
const detailCode=`
 vec3 h=(vRest-vec3(0.,.842,.028))/2.18;
 vec2 pix=vec2(.5+h.x/.145,.5-(h.y+.002)/.145)*1024.;
 vec2 uv0=pix/1024.;
 vec3 plate=texture2D(uDetail,uv0).rgb;
 float facing=smoothstep(.010,.027,h.z);
 vec2 d=pix-vec2(512.,522.);
`;
const photoCode=`
 // One exposure for both lids, brows and irises. The measured camera
 // roll is shared by both eyes. Mask off the printed rims because the
 // glasses have their own geometry in front of the face.
 vec2 eye=vec2(abs(d.x)-110.,d.y-2.);
 vec2 screen=vec2(248.,254.)+mat2(.927,-.175,.148,.91)*(d-vec2(0.,2.));
 vec3 shot=texture2D(uPhoto,screen/vec2(512.,384.)).rgb;
 vec3 skin=shot*vec3(1.56,1.31,1.03);
 float tone=dot(shot,vec3(.69,.18,.13));
 vec3 neutral=vec3(1.67,1.055,.805)*tone;
 float shade=1.-smoothstep(.052,.24,tone);
 skin=mix(skin,neutral,.51+.43*shade);
 vec2 iris=eye-vec2(0.,0.);
 float ring=1.-smoothstep(13.,20.,length(iris));
 float inside=1.-smoothstep(10.,18.,abs(eye.y+.09*eye.x));
 float wet=1.-smoothstep(1.,3.5,length(vec2(d.x-sign(d.x)*110.,eye.y)-vec2(-5.,-5.)));
 skin=mix(skin,vec3(.012,.008,.006),.49*ring*inside);
 skin+=vec3(.32,.36,.41)*wet;
 float stray=1.-smoothstep(.42,1.,length(vec2(eye.x/110.,eye.y/43.)));
 vec3 base=mix(diffuseColor.rgb,plate,facing);
 vec3 cheek=texture2D(uDetail,(pix+vec2(0.,45.))/1024.).rgb;
 base=mix(base,cheek,.77*stray*facing);
 float brow=smoothstep(43.,67.,-eye.y)*(1.-smoothstep(86.,119.,abs(eye.x)))*(1.-smoothstep(128.,181.,-eye.y));
 float arch=length(vec2((eye.x-1.)/79.,(eye.y-.04*eye.x)/31.));
 float lid=(1.-smoothstep(.65,1.12,arch))*(1.-smoothstep(50.,69.,eye.x));
 // Soft transition only on the skin outside the lash line.
 base=mix(base,skin,facing*max(brow,lid));
 float collar=(1.-smoothstep(.708,.736,vRest.y))*(1.-smoothstep(.065,.096,abs(vRest.x)));
 diffuseColor.rgb=mix(base,vec3(.012,.014,.021),collar*(1.-smoothstep(.025,.105,base.r-base.g)));
`;
function fabric(m,key,map){
 const boss=m.boss,face=key==='face',hair=key==='hair',veil=key==='veil',plume=key==='plume';
 const detail=face||hair||veil,armour=boss&&!plume;
 const surface=new T.MeshStandardMaterial({map,roughness:face?.85:hair?.78:.72,metalness:0,side:T.DoubleSide});
 surface.customProgramCacheKey=()=>String(boss)+'_'+key;
 surface.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,{uDetail:{value:ninjaDetail},uPhoto:{value:ninjaPhoto},uMend:m.mat.userData.mend});
  shader.vertexShader='varying vec3 vRest;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvRest=position;');
  const detailMix=face?photoCode:hair?
   'diffuseColor.rgb=mix(diffuseColor.rgb,min(plate,vec3(.043,.04,.041)),.86*smoothstep(.018,.043,h.z));':
   'diffuseColor.rgb=mix(diffuseColor.rgb,min(plate,vec3(.054)),facing*.73);';
  shader.fragmentShader='varying vec3 vRest;uniform sampler2D uDetail,uPhoto;uniform float uMend;\n'+shader.fragmentShader
   .replace('#include <map_fragment>','#include <map_fragment>\n'+(detail?detailCode+detailMix:''))
   .replace('#include <metalnessmap_fragment>',`
    #include <metalnessmap_fragment>
    vec3 albedo=diffuseColor.rgb;
    float brass=0.;float red=0.;
    ${armour?`
     brass=smoothstep(.075,.26,albedo.r)*smoothstep(.22,.46,albedo.g/(.002+albedo.r))*(1.-smoothstep(.58,.94,albedo.b/(albedo.g+.001)));
     red=smoothstep(.02,.10,albedo.r-albedo.g)*(1.-brass);
     float mail=smoothstep(.014,.048,albedo.r-albedo.b);
     diffuseColor.rgb=albedo*(1.08+.72*red+brass*.44)*vec3(1.14,1.,.98);
     roughnessFactor=mix(.67,.315,mail)-.10*brass;
     metalnessFactor=.045+.13*red+.57*brass;
    `:face?'diffuseColor.rgb*=1.05;':plume?'roughnessFactor=.55;':`
     vec2 fiber=vec2(vRest.x+.62*vRest.z,vRest.y-.58*vRest.z)*1140.;
     float thread=sin(fiber.y+abs(fiber.x))*cos(fiber.y*.51-abs(fiber.x));
     float resolved=1.-smoothstep(.8,3.,length(fwidth(fiber)));
     red=smoothstep(.036,.114,albedo.r-albedo.g);
     diffuseColor.rgb*=1.03+.085*resolved*thread+.38*red;
     roughnessFactor=clamp(roughnessFactor-.06*red+.058*thread*resolved,.32,.85);
    `}
   `)
   .replace('#include <opaque_fragment>',`
    float edge=1.-clamp(abs(dot(normal,normalize(vViewPosition))),0.,1.);
    vec3 rim=vec3(.036,.071,.126);
    outgoingLight+=edge*edge*(rim*(.58+brass+red*.5)+uMend*vec3(.09,.87,.45));
    outgoingLight+=${face?'diffuseColor.rgb*.285':'diffuseColor.rgb*.099'};
    ${armour?`
     outgoingLight+=brass*vec3(.112,.062,.022);
    `:''}
    ${key==='helmet'?`
     float ember=1.-smoothstep(.45,1.,length((vec3(abs(vRest.x),vRest.yz)-vec3(.041,.881,.177))/vec3(.043,.013,.042)));
     outgoingLight+=vec3(1.67,.29,.027)*ember*smoothstep(.066,.32,albedo.r);
    `:''}
    #include <opaque_fragment>
   `);
 };
 return surface;
}
function installSuit(m){
 if(m.suit)return;
 const id=m.hero?'cat':'duoqi';
 const {parts,map,bones}=actorMeshes[id]??=readActor(id);
 const chains={pelvis:m.pelvis,chest:m.body,head:m.head};
 for(const {s,arm,bracer,thigh,calf,foot} of m.limbs){
  const side=s===1?'L':'R';
  for(const [name,link] of Object.entries({arm,fore:bracer,thigh,shin:calf,foot}))chains[name+side]=link;
 }
 const rigBones=Object.keys(bones).map(key=>chains[key]);
 if(rigBones.some(x=>!x))throw Error('Missing IK chain');
 const inv=Object.values(bones).map(p=>new T.Matrix4().makeTranslation(-p[0],-p[1],-p[2]));
 const skeleton=new T.Skeleton(rigBones,inv);
 if(m.hero){spectacles(m.head);m.head.scale.set(1.041,1.013,1.015)}
 const surface=(name,skinned=false)=>{
  const obj=new (skinned?T.SkinnedMesh:T.Mesh)(parts[name],fabric(m,name,map));
  obj.name=id+' · '+name;obj.castShadow=obj.receiveShadow=true;obj.frustumCulled=false;
  if(skinned){
   obj.bind(skeleton,new T.Matrix4());m.rig.add(obj);
  }else obj.position.set(...bones.head).multiplyScalar(-1);
  return obj;
 };
 m.suit=surface('body',true);
 if(m.hero){
  for(const name of ['hair','face','veil'])surface(name,true);
 }else{
  for(const name of ['shoulderL','shoulderR'])surface(name,true);
  // These use the same materials and geometry in the air. No second layer
  // of armour stays on the general when his mask comes off.
  const shell=surface('helmet'),horn=surface('horn');
  m.mask.add(shell);m.head.userData.crest.add(horn);
  const plume=group(m.mask,0,.231,-.062),tuft=surface('plume');
  tuft.position.sub(plume.position);plume.add(tuft);m.plume.push(plume);
  m.flyingMask.clear();m.flyingMask.add(shell.clone(),plume.clone());
  m.crestChip.add(horn.clone());
 }
}

// Detachable lacquer armour. Cut the animated GLB itself, so a lost plate
// cannot remain painted onto the general. The normal fight uses the original
// three draws. Only the first impact enables the partitioned body.
const {fitFracture,resetFracture,shearArmor,updateFracture}=(()=>{
 const coat=new T.MeshPhongMaterial({color:0x282638,specular:0x504451,side:T.DoubleSide,shininess:13});
 coat.onBeforeCompile=s=>{
  s.vertexShader='attribute float aSlash;varying float vSlash;varying vec3 vCloth;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvCloth=position;vSlash=aSlash;');
  s.fragmentShader='varying float vSlash;varying vec3 vCloth;\n'+s.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec2 cell=vec2(vCloth.x+.68*vCloth.z,vCloth.y)*vec2(32.,48.);
   float line=abs(fract(cell.x+cell.y)-.5)+abs(fract(cell.x-cell.y)-.5);
   float stitch=1.-smoothstep(.045,.14,min(line,1.-line));
   float strap=smoothstep(.22,.3,abs(fract(cell.y*.31)-.5));
   diffuseColor.rgb*=.69+.46*strap;
   diffuseColor.rgb+=stitch*vec3(.097,.056,.031);
  `).replace('#include <opaque_fragment>',`
   float split=abs(vSlash+.0014*sin(cell.x*8.)*cos(cell.y*6.));
   float seam=1.-smoothstep(.0015,.006,split);
   outgoingLight*=.58+.42*smoothstep(.003,.013,split);
   outgoingLight+=vec3(.91,.17,.023)*seam*(.69+.31*sin(4.2*(cell.x+cell.y)))+vec3(.13,.022,.005)*exp(-split*57.);
   #include <opaque_fragment>
  `);
 };
 // Share the same vertex buffers and live skeleton as the original. Only
 // indices are per section. No global geometry is edited in the turntable.
 function section(root,src,indices,back=false){
  const geo=new T.BufferGeometry();
  for(const [name,attr] of Object.entries(src.geometry.attributes))geo.setAttribute(name,attr);
  geo.setIndex(indices);
  const panel=new T.SkinnedMesh(geo,back?coat:src.material);
  panel.bind(src.skeleton,src.bindMatrix);panel.frustumCulled=false;
  panel.castShadow=panel.receiveShadow=true;
  root.add(panel);return panel;
 }
 function fitFracture(m){
  if(m.fracture)return;
  const panels=group(m.rig),parts=[],sources=[m.suit,...m.rig.children.filter(q=>q.isSkinnedMesh&&q.name.includes('shoulder'))];
  panels.visible=false;
  for(const src of sources){
   const {index,attributes:{position,skinIndex,skinWeight}}=src.geometry;
   const keep=[],sets=new Map();
   const shoulder=src!==m.suit,tri=V(),temp=V();
   for(let i=0;i<index.count;i+=3){
    const ids=[index.array[i],index.array[i+1],index.array[i+2]];
    let arm=0;tri.set(0,0,0);
    for(const j of ids){
     tri.add(temp.fromBufferAttribute(position,j));
     for(let k=0;k<4;k++){
      const joint=skinIndex.array[4*j+k];
      if(joint===3||joint===4||joint===8||joint===9)arm+=skinWeight.array[4*j+k]/255;
     }
    }
    tri.multiplyScalar(1/3);
    const {x,y,z}=tri,side=x>0?1:-1;
    let kind,tier=0;
    if(shoulder){kind='shoulder';tier=y>.45?0:y>.342?1:2}
    else if(arm>1.5){
     if(y<.146&&y>-.094)kind='cuff';
    }else if(y>.119&&y<.572-.15*abs(x)&&z>-.068){
     kind='chest';tier=y>.358+.064*abs(x)?0:1;
    }else if(y<.012&&y>-.188&&abs(x)>.053&&z>-.105){
     kind='flank';tier=abs(x)>.198?1:0;
    }
    if(!kind){keep.push(...ids);continue}
    const id=kind+side+'.'+tier;
    if(!sets.has(id))sets.set(id,{id,kind,tier,side,ids:[],center:V(),broken:false});
    const part=sets.get(id);part.ids.push(...ids);part.center.add(tri);
   }
   if(keep.length)section(panels,src,keep);
   for(const q of sets.values()){
    const {side,ids,kind,center}=q;
    const limb=m.limbs.find(l=>l.s===side);
    const joint=kind==='shoulder'?limb.arm:kind==='cuff'?limb.bracer:m.body;
    q.bone=joint;
    center.multiplyScalar(3/ids.length);
    if(kind==='shoulder'||kind==='cuff')center.sub(V(side*.268,kind==='shoulder'?.493:.155,.008));
    q.out=V(side*(kind==='shoulder'?1.9:kind==='flank'&&q.tier?1.25:.47),0,1).normalize();
    q.surface=section(panels,src,ids);
    // The detached shoulder shells already have complete sleeves beneath.
    // The one-piece torso and bracers need a continuous, skinned lining.
    if(!shoulder){q.lining=section(panels,src,ids,true);q.lining.visible=false}
    parts.push(q);
   }
  }
  m.fracture={parts,sources,panels,loose:[],marks:[],hits:0,burst:false};
 }
 function releaseShard(piece){
  const {mesh,shadow}=piece;
  mesh.removeFromParent();mesh.geometry.dispose();mesh.material.dispose();
  shadow.removeFromParent();shadow.material.dispose();
 }
 function resetFracture(m){
  const kit=m.fracture;
  if(!kit)return;
  kit.panels.visible=false;
  for(const src of kit.sources)src.visible=true;
  for(const part of kit.parts){
   part.surface.visible=true;part.broken=false;
   if(part.lining)part.lining.visible=false;
  }
  for(const piece of kit.loose)releaseShard(piece);
  for(const mark of kit.marks){
   mark.mesh.removeFromParent();mark.mesh.geometry.dispose();mark.mesh.material.dispose();
   mark.glow.removeFromParent();mark.glow.material.dispose();
  }
  kit.loose.length=kit.marks.length=kit.hits=0;kit.burst=false;
 }
 // Freeze exactly the hit panel in its current joint space, including the
 // bend of the sleeve or hip. Preserve UV seams through the clipping plane.
 function split(part,normal){
  const {surface:obj,bone,out}=part;
  const {position,uv}=obj.geometry.attributes;
  const local=bone.matrixWorld.clone().invert().multiply(obj.matrixWorld);
  const sides=[{pos:[],rgb:[],tex:[]},{pos:[],rgb:[],tex:[]}],scar=[];
  const cache=new Map(),sum=V();
  const verts=part.ids.map(i=>{
   if(!cache.has(i)){
    const p=obj.applyBoneTransform(i,V().fromBufferAttribute(position,i)).applyMatrix4(local);
    cache.set(i,{point:p,u:uv.getX(i),v:uv.getY(i)});
   }
   const v=cache.get(i);sum.add(v.point);return v;
  });
  const center=sum.multiplyScalar(1/verts.length);
  for(const v of cache.values())v.dist=normal.dot(v.point)-normal.dot(center);
  // The lining remains skinned after release. Interpolate signed distance
  // from THIS stroke so the hot incision bends with the next pose.
  if(part.lining){
   const geo=part.lining.geometry;
   if(!geo.attributes.aSlash)geo.setAttribute('aSlash',new T.BufferAttribute(new Float32Array(position.count),1));
   const line=geo.attributes.aSlash;
   for(const [i,v] of cache)line.setX(i,v.dist);
   line.needsUpdate=true;
  }
  function add(side,tri){
   for(const v of tri){
    v.point.toArray(side.pos,side.pos.length);
    side.rgb.push(1.6,1.23,1.12);side.tex.push(v.u,v.v);
   }
  }
  for(let i=0;i<verts.length;i+=3){
   const tri=verts.slice(i,i+3);
   if(tri.every(v=>v.dist>=0)){add(sides[0],tri);continue}
   if(tri.every(v=>v.dist<=0)){add(sides[1],tri);continue}
   const halves=[[],[]],cut=[];
   for(let j=0;j<3;j++){
    const a=tri[j],b=tri[(j+1)%3];
    halves[+(a.dist<0)].push(a);
    if((a.dist<0)===(b.dist<0))continue;
    const t=a.dist/(a.dist-b.dist);
    const v={point:a.point.clone().lerp(b.point,t),u:mix(a.u,b.u,t),v:mix(a.v,b.v,t)};
    halves[0].push(v);halves[1].push(v);cut.push(v.point);
   }
   for(const [k,poly] of halves.entries()){
    for(let j=2;j<poly.length;j++)add(sides[k],[poly[0],poly[j-1],poly[j]]);
   }
   if(cut.length===2){
    const [a,b]=cut;
    for(const [pt,w] of [[a,-1],[a,1],[b,1],[a,-1],[b,1],[b,-1]])
     pt.clone().addScaledVector(normal,.006*w).addScaledVector(out,.004).toArray(scar,scar.length);
   }
  }
  // Weld by position, not UV, to distinguish seams from exposed edges.
  // Fold a gilded return around both the fresh cut and the torn perimeter.
  for(const side of sides){
   const edges=new Map(),key=p=>p.map(x=>Math.round(100000*x)).join(',');
   for(let i=0;i<side.pos.length;i+=9){
    const tri=[i,i+3,i+6].map(k=>side.pos.slice(k,k+3)),ids=tri.map(key);
    for(let j=0;j<3;j++){
     const k=(j+1)%3,id=ids[j]<ids[k]?ids[j]+'|'+ids[k]:ids[k]+'|'+ids[j];
     if(!edges.delete(id))edges.set(id,[tri[j],tri[k]]);
    }
   }
   for(const [a,b] of edges.values()){
    const raw=abs(normal.dot(V(...a).sub(center)))+abs(normal.dot(V(...b).sub(center)))<.0001;
    for(const [pt,w] of [[a,0],[a,1],[b,1],[a,0],[b,1],[b,0]]){
     V(...pt).addScaledVector(out,-.014*w).toArray(side.pos,side.pos.length);
     if(raw)side.rgb.push(1,.63,.21);
     else if(w)side.rgb.push(.08,.022,.019);
     else side.rgb.push(.55,.25,.058);
     side.tex.push(-1,-1);
    }
   }
  }
  return {sides,scar,center};
 }
 function shellMetal(map){
  const mat=new T.MeshPhongMaterial({vertexColors:true,map,side:T.DoubleSide,specular:0xd7ae71,shininess:29});
  mat.onBeforeCompile=s=>{
   s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`
    if(vMapUv.y>=0.) diffuseColor*=gl_FrontFacing?texture2D(map,vMapUv):vec4(.089,.035,.022,1.);
   `);
  };
  return mat;
 }
 function peel(kit,part,along,across,chain,burst){
  const {bone,out}=part;
  const rot=bone.getWorldQuaternion(new T.Quaternion());
  const localAcross=across.clone().applyQuaternion(rot.clone().invert());
  const normal=localAcross.addScaledVector(out,-localAcross.dot(out)*.94).normalize();
  const {sides,scar,center}=split(part,normal);
  const strength=min(1,chain/8);
  const tip=center.clone().addScaledVector(out,.078);
  const glow=aura(bone,tip.x,tip.y,tip.z,.53,.53,0xff8732,.90);
  const light=new T.MeshBasicMaterial({color:0xfffbd4,side:T.DoubleSide,transparent:true,depthWrite:false});
  const mark=mesh(bone,triangles(scar),light,0,0,0);
  mark.renderOrder=3;kit.marks.push({mesh:mark,glow,age:0,strength});
  const outward=out.clone().applyQuaternion(rot);
  const scale=bone.getWorldScale(V());
  for(const [k,half] of sides.entries()){
   if(!half.pos.length)continue;
   const g=triangles(half.pos,half.rgb);
   g.setAttribute('uv',new T.Float32BufferAttribute(half.tex,2));
   g.computeBoundingBox();
   const mid=g.boundingBox.getCenter(V());g.translate(-mid.x,-mid.y,-mid.z);
   const foil=new T.Mesh(g,shellMetal(part.surface.material.map));
   foil.position.copy(mid).applyMatrix4(bone.matrixWorld);
   foil.quaternion.copy(rot);foil.scale.copy(scale);scene.add(foil);
   const sign=k===0?1:-1;
   const velocity=along.clone().multiplyScalar((burst?3.58:2.31)+k*.69+.95*strength)
    .addScaledVector(across,sign*(1.08+.12*part.tier))
    .addScaledVector(outward,1.42);
   velocity.y+=1.42+.39*strength;
   const axis=across.clone().multiplyScalar(sign).addScaledVector(outward,.62).addScaledVector(along,-.32).normalize();
   const shadow=spot(scene,0,.023,0,.38,.215,0x0d0711,0);
   // spot caches materials. Each moving shadow fades independently.
   shadow.material=shadow.material.clone();
   const spin=(8.33+k*4.19+strength*3.9)*(reducedMotion?.55:1);
   kit.loose.push({mesh:foil,shadow,age:0,velocity,axis,spin,contacts:0,life:1.38+.22*k+.24*strength});
  }
  part.surface.visible=false;part.broken=true;
  if(part.lining)part.lining.visible=true;
 }
 // Prefer plates on the departing side of the blade. The perspective
 // projection also distinguishes horizontal shoulder cuts from plunges.
 function choose(m,stroke){
  const at=m.body.localToWorld(V(0,.391,.22)).project(camera);
  let best=-Infinity,target;
  for(const part of m.fracture.parts){
   if(part.broken)continue;
   const p=part.center.clone().applyMatrix4(part.bone.matrixWorld).project(camera);
   const x=(p.x-at.x)*camera.aspect,y=at.y-p.y;
   const dot=stroke.dx*x+stroke.dy*y,cross=abs(stroke.dx*y-stroke.dy*x);
   // Aim the opening stroke at the visible breastplate. Sideways cuts
   // then carry into the shoulders, downward cuts into the hanging guards.
   const first=m.fracture.hits===1;
   const weight=part.kind==='shoulder'?.079:part.kind==='chest'?(first?.46:.136):part.kind==='cuff'?-.057:0;
   const score=weight+dot*.64-cross-.012*part.tier;
   if(score>best){best=score;target=part}
  }
  return target;
 }
 function shearArmor(m,stroke,count){
  const kit=m.fracture;
  if(!kit||count<=kit.hits)return;
  kit.hits=count;
  kit.panels.visible=true;
  for(const src of kit.sources)src.visible=false;
  m.rig.updateMatrixWorld(true);
  const target=choose(m,stroke);
  if(!target)return;
  const along=V(stroke.dx,-stroke.dy,0).applyQuaternion(camera.quaternion).normalize();
  const across=V(stroke.dy,stroke.dx,0).applyQuaternion(camera.quaternion).normalize();
  peel(kit,target,along,across,count,false);
 }
 function scatter(m,kit){
  kit.burst=true;
  const count=min(6,1+floor(kit.hits/2));
  // The final crossing cut releases the remaining lames out from the
  // breastplate. More cuts leave fewer fastenings to resist the blow.
  const rest=kit.parts.filter(q=>!q.broken);
  const order={chest:0,shoulder:1,flank:2,cuff:3};
  rest.sort((a,b)=>order[a.kind]-order[b.kind]||a.tier-b.tier);
  for(const [j,q] of rest.slice(0,count).entries()){
   const angle=(j%2?1:-1)*(.89+.21*floor(j/2));
   const dir=V(sin(angle),cos(angle),.16).normalize().applyQuaternion(camera.quaternion);
   const across=V(cos(angle),-sin(angle),0).applyQuaternion(camera.quaternion);
   peel(kit,q,dir,across,kit.hits,true);
  }
 }
 // Resting height is the lowest transformed vertex, not the centre of a
 // bounding sphere. This keeps long curved fragments in contact as they roll.
 function advance(q,dt){
  const {mesh,velocity,shadow}=q;
  q.age+=dt;
  const t=dt*(reducedMotion?.77:q.age<.085?.74:.92);
  const pos=mesh.position;
  velocity.y-=10.8*t;pos.addScaledVector(velocity,t);
  mesh.rotateOnWorldAxis(q.axis,t*q.spin);
  if(pos.y<.32){
   const row=V(0,1,0).applyQuaternion(mesh.quaternion.clone().invert()).multiply(mesh.scale);
   const {position}=mesh.geometry.attributes;
   let low=0;
   for(let j=0;j<position.count;j++)low=min(low,position.getX(j)*row.x+position.getY(j)*row.y+position.getZ(j)*row.z);
   if(pos.y+low<.017){
    pos.y=.017-low;
    if(velocity.y<0){
     q.contacts++;velocity.y=q.contacts>2?0:-.32*velocity.y;
     const slide=q.contacts<3?.71:Math.exp(-9*t);
     velocity.x*=slide;velocity.z*=slide;
     q.spin*=q.contacts<3?.53:Math.exp(-14*t);
    }
   }
  }
  const a=1-ease(q.life-.46,q.life,q.age);
  mesh.material.emissive.setRGB(1,.341,.086).multiplyScalar(.73*Math.exp(-16*q.age));
  if(a<1&&!mesh.material.transparent){
   mesh.material.transparent=true;mesh.material.depthWrite=false;mesh.material.needsUpdate=true;
  }
  mesh.material.opacity=a;
  shadow.position.set(pos.x,.023,pos.z);
  shadow.material.opacity=a*.61*sat(1-pos.y*1.84);
 }
 function updateFracture(m,dt){
  const kit=m.fracture;
  if(!kit||!kit.hits)return;
  if(state.finish==='win'&&!kit.burst)scatter(m,kit);
  for(const mark of kit.marks){
   mark.age+=dt;
   const heat=Math.exp(-4*mark.age);
   mark.glow.material.opacity=(.74+.52*mark.strength)*heat;
   mark.glow.visible=heat>.017;
   mark.mesh.material.color.setRGB(1,.104+.81*heat,.014+.58*heat);
   mark.mesh.material.opacity=1.-ease(.045,.215,mark.age);
   mark.mesh.visible=mark.age<.215;
  }
  for(let i=kit.loose.length-1;i>=0;i--){
   const q=kit.loose[i];
   advance(q,dt);
   if(q.age>=q.life){releaseShard(q);kit.loose.splice(i,1)}
  }
 }
 return {fitFracture,resetFracture,shearArmor,updateFracture};
})();


// Strikes are built from anticipation, a brief cutting arc and committed follow-through.
// Both fighters solve their wrists against the SAME world-space point for a blade clash.
const ease=(a,b,x)=>smooth(sat((x-a)/(b-a)));
function releaseMask(m,e,elapsed){
 const shell=m.flyingMask,{origin,attitude,axis}=shell.userData;
 m.mask.visible=!e.phase;m.trueFace.visible=!!e.phase;
 shell.visible=!!(e.phase&&e.enter&&elapsed<1.63);
 if(!e.phase){
  m.mask.getWorldPosition(origin);m.mask.getWorldQuaternion(attitude);
  axis.set(cos(e.yaw),0,-sin(e.yaw));
 }
 if(!shell.visible)return;
 // Carry the helmet to the other side of the slash, with a single short
 // bounce where the iron rim meets the flagstones.
 const t=min(1.38,elapsed),land=(3.26+sqrt(3.26**2+31.2*max(.01,origin.y-.337)))/15.6;
 const bounce=max(0,t-land);
 const dist=3.93*min(t,land)+.38*(1-Math.exp(-5*bounce));
 shell.position.copy(origin).addScaledVector(axis,dist);
 shell.position.x-=axis.z*min(t,.69)*.408;
 shell.position.z+=axis.x*min(t,.69)*.408;
 shell.position.y=t<=land?origin.y+3.26*t-7.8*t*t:.337+max(0,bounce*(1.85-7.8*bounce));
 const spin=min(t,land)+.174*(1-Math.exp(-8*bounce));
 shell.quaternion.copy(attitude);shell.rotateY(-4.29*spin);shell.rotateZ(5.72*spin);
 shell.scale.setScalar(1.225*(1-ease(1.36,1.63,elapsed)));
}
function breakHorn(m,e,elapsed){
 releaseMask(m,e,elapsed);
 const piece=m.crestChip,crest=m.head.userData.crest,{pivot,attitude}=piece.userData;
 const center=V(-.1968,.2391,.1366);
 // Save the last point of attachment while the horn is intact. Rotate
 // around the moving fragment's center, not the helmet's origin.
 if(!e.phase){
  pivot.copy(center);crest.localToWorld(pivot);crest.getWorldQuaternion(attitude);
 }
 crest.visible=!e.phase;
 piece.visible=!!(e.phase&&e.enter&&elapsed<1.13);
 if(!piece.visible)return;
 piece.scale.setScalar(1.225*(1-ease(.86,1.13,elapsed)));
 piece.quaternion.copy(attitude);piece.rotateZ(-8.91*elapsed);piece.rotateX(4.97*elapsed);
 const fly=min(.79,elapsed);
 piece.position.copy(pivot);
 piece.position.x-=(cos(e.yaw)*2.74+sin(e.yaw)*.77)*fly;
 piece.position.z+=(sin(e.yaw)*2.74-cos(e.yaw)*.77)*fly;
 piece.position.y=max(.091,pivot.y+3.57*fly-9.46*fly*fly);
 piece.position.sub(center.multiplyScalar(piece.scale.x).applyQuaternion(piece.quaternion));
}
function gauntlet(m,active,crush,burst){
 m.pellet.visible=active>.003&&!burst;
 m.pellet.scale.setScalar((1-.73*crush)*min(1,2.71*active));
}
// Local +Y is the sword axis. The hand is otherwise free to turn about
// the grip so the cuff stays on its own forearm even in an overhead guard.
function gripFrame(limb,axis,weight,dt){
 const {fist,bracer,s}=limb;
 const fore=fist.position.clone().sub(bracer.position).normalize();
 const y=axis.clone(),z=fore.clone().addScaledVector(y,-fore.dot(y));
 const loose=V(.12*s,1,.33);
 loose.addScaledVector(fore,-loose.dot(fore)).normalize();
 if(weight<.999){
  const hand=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(V().crossVectors(loose,fore).normalize(),loose,fore));
  if(weight<=.001){fist.quaternion.copy(hand);return}
  limb.relaxed=hand;
 }
 // A point thrust can put forearm and sword almost in line. Keep the
 // last roll through the singularity, easing out when the elbow bends.
 const previous=V(0,0,1).applyQuaternion(fist.quaternion);
 previous.addScaledVector(y,-previous.dot(y));
 if(previous.lengthSq()<1e-5)previous.copy(V(1,0,0).applyQuaternion(fist.quaternion)).cross(y);
 previous.normalize();
 const radius=z.length();
 if(radius<1e-5)z.copy(previous);
 else{
  z.normalize();
  if(dt!==null){
   const angle=atan2(V().crossVectors(previous,z).dot(y),previous.dot(z));
   const limit=max(.01,dt*17)*ease(.04,.31,radius);
   z.copy(previous).applyAxisAngle(y,clamp(angle,-limit,limit));
  }
 }
 fist.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(V().crossVectors(y,z),y,z));
 if(weight<.999)fist.quaternion.slerp(limb.relaxed,1-weight);
}
function carrySword(m,right,left,edge,dt,guide){
 const {limbs,sword}=m;
 for(const part of limbs){
  const {s,arm,bracer,fist}=part,point=s<0?right:left;
  const {contact,foot}=part;
  const heel=V(0,-.1,.059).applyQuaternion(foot.quaternion).add(foot.position)
   .applyQuaternion(m.pelvis.quaternion).add(m.pelvis.position);
  const ground=m.rig.position.y/m.rig.scale.y;
  contact.position.set(heel.x,.016-ground,heel.z);
  contact.rotation.z=foot.rotation.y+m.pelvis.rotation.y;
  contact.material.opacity=.95*(1-ease(.014,.195,heel.y+ground));
  contact.visible=contact.material.opacity>.01;
  const anchor=V((m.hero?.246:.268)*s,.493,.008);
  const direction=point.clone().sub(anchor);
  // A fixed elbow pole folds through the armpit when a hand drops by
  // the hip. Bias it behind the shoulder for low guards, under for high.
  const raised=ease(-.18,.23,direction.z),cross=ease(.21,.482,-s*direction.x);
  const rear=ease(.03,.35,-direction.z);
  const pole=V(s*(.26+.43*cross+.86*rear),-.35-.73*raised-.28*rear,-1.22+.76*raised+1.12*cross);
  if(s<0&&guide)pole.lerp(V(-.12,-1,1.1),guide.lift);
  // Transport the previous elbow around the new shoulder-to-hand line.
  // Crossing a pole used to flip a bent elbow in one frame on a thrust.
  direction.normalize();
  pole.addScaledVector(direction,-pole.dot(direction));
  const poleLength=pole.length();
  if(dt!==null&&part.elbowSet){
   const previous=bracer.position.clone().sub(anchor);
   previous.addScaledVector(direction,-previous.dot(direction));
   if(previous.lengthSq()>.00001){
    previous.normalize();
    const rotation=atan2(V().crossVectors(previous,pole).dot(direction),previous.dot(pole));
    const limit=dt*17*ease(.018,.31,poleLength);
    pole.copy(previous).applyAxisAngle(direction,clamp(rotation,-limit,limit));
   }
  }
  part.elbowSet=true;
  solveLimb(arm,bracer,fist,anchor,point,.338,.324,pole);
  // Carry sleeve roll across the hinge. Rotating both segments from
  // world down independently twists a raised forearm at the elbow.
  const upper=bracer.position.clone().sub(anchor).normalize();
  const lower=point.clone().sub(bracer.position).normalize();
  bracer.quaternion.setFromUnitVectors(upper,lower).multiply(arm.quaternion);
  const weight=s<0?1:1-ease(.012,.188,left.distanceTo(right.clone().addScaledVector(edge,-.161)));
  if(s>0&&guide?.holding){
   const axis=up.clone().applyQuaternion(m.saya.quaternion).negate();
   gripFrame(part,axis,guide.holding,dt);
  }else gripFrame(part,edge,weight,dt);
 }
 sword.position.copy(right);
 // The steel has its own cutting plane. Aim the sharpened edge at the
 // floor in guard and keep the preceding roll through vertical swings.
 const x=V(1,0,0).applyQuaternion(sword.quaternion);
 x.addScaledVector(edge,-x.dot(edge));
 if(x.lengthSq()<1e-5)x.copy(V(0,0,1).applyQuaternion(sword.quaternion)).cross(edge);
 x.normalize();
 const bladeDown=down.clone().addScaledVector(edge,edge.y);
 if(bladeDown.lengthSq()>.03){
  bladeDown.normalize();
  const angle=atan2(V().crossVectors(x,bladeDown).dot(edge),x.dot(bladeDown));
  const limit=dt===null?PI:11*dt;
  x.applyAxisAngle(edge,clamp(angle,-limit,limit));
 }
 sword.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(x,edge,V().crossVectors(x,edge)));
}
// Keep a travelling hand on the outside of the ribcage. On the return
// the elbow can now cross the chest instead of folding through the back.
function outsideTunic(hand,side){
 const front=ease(.333,.115,side*hand.x)*(1-ease(.606,.83,hand.y));
 const reach=.321+.046*ease(.236,.416,hand.y);
 hand.z+=front*max(0,reach-hand.z);
}
// The studio uses the same grip and shoulder solution as live combat.
function showcaseStance(m,big,t){
 const breath=sin(t*1.94),h=(big?.993:.962)+.005*breath;
 m.pelvis.position.set(0,h,0);
 m.pelvis.rotation.y=big?.13:-.11;
 m.body.rotation.set((big?.019:.086)+.008*breath,big?.16:-.11,big?-.012:.019);
 m.head.position.y=big?.826:.842;
 m.head.rotation.set(-.018-.008*breath,(big?-.31:.195)+.023*sin(t*.74),.009);
 for(const {s,thigh,calf,foot} of m.limbs){
  const ankle=V((big?.226:.192)*s,.107-h,s*(big?.147:.233));
  ankle.applyAxisAngle(up,-m.pelvis.rotation.y);
  solveLimb(thigh,calf,foot,V(s*.12,0,0),ankle,.462,.465,V(.25*s,0,1));
  foot.rotation.y=s*(s>0?.089:.392)-m.pelvis.rotation.y;
 }
 const right=big?V(-.355,-.032+.008*breath,.293):V(-.046,.157+.009*breath,.486);
 const edge=(big?V(-.566,-.222+.014*breath,.86):V(-.138,.323+.016*breath,.94)).normalize();
 const left=big?V(.295,-.066,.162):right.clone().addScaledVector(edge,-.161);
 m.sword.scale.y=big?1.136:1;
 carrySword(m,right,left,edge,null);
 dressHands(m);
}
function clearFloor(body,right,axis,length,dead,sweep){
 // Solve in world space. Keep the cutting edge above the paving during
 // follow-through even as the attacker pitches or turns his shoulders.
 const hand=body.localToWorld(right.clone());
 const rot=body.getWorldQuaternion(new T.Quaternion());
 axis.applyQuaternion(rot);
 const height=mix(mix(.112,.20,sweep),.068,dead);
 const limit=clamp((height-hand.y)/length,-1,1);
 if(axis.y<limit||dead){
  const y=mix(max(limit,axis.y),limit,dead);
  if(abs(axis.x)+abs(axis.z)<.001)axis.z=.001;
  axis.y=0;axis.setLength(sqrt(max(0,1-y*y)));axis.y=y;
 }
 axis.applyQuaternion(rot.invert());
}
// Blend from the last *solved* stance, including interrupted swings. The
// strike clock, spark position and planted heel are never interpolated.
function handover(e,dt){
 const m=e.model,a=e.a,contact=state.contact;
 if(!m.flow||state.mode==='title'||m.flow.wall>state.wallTime){
  m.flow={swing:a,contact:null,wall:state.wallTime,hurt:0,blend:0,age:0};
  m.pace=0;
  for(const limb of m.limbs)limb.elbowSet=false;
 }
 const f=m.flow,fresh=contact&&contact!==f.contact;
 const jolted=e.hurt>f.hurt+.04;
 if(fresh||jolted||a!==f.swing){
  f.start={
   hip:m.pelvis.position.clone(),waist:m.pelvis.rotation.clone(),chest:m.body.rotation.clone(),
   wrists:m.limbs.map(l=>l.fist.position.clone()),feet:m.limbs.map(l=>l.foot.position.clone()),
   axis:up.clone().applyQuaternion(m.sword.quaternion)
  };
  f.age=a&&a!==f.swing?a.age:dt;
  f.duration=fresh?.096:jolted?.072:a?min(.152,a.hit*.57):.169;
 }else f.age+=dt;
 f.hurt=e.hurt;f.swing=a;f.wall=state.wallTime;
 f.blend=f.start?1-ease(0,f.duration,f.age):0;
 if(fresh){
  const kind=contact.kind||(contact.bossTurn?'boss':p.deflect?'perfect':'block');
  const defender=kind==='block'?b.blockT>p.blockT:kind==='boss';
  const heavy=contact.heavy||(defender?p.a:b.pose)?.weight===2;
  f.clash={strong:kind!=='block',heavy,side:contact.side,defending:defender===(e===b),age:0,
   lead:m.limbs[1].foot.getWorldPosition(V())};
 }else if(f.clash)f.clash.age+=dt;
 f.contact=contact;
 if(f.clash&&(f.clash.age>.47||state.bind||e.death||e.breakT||e.enter||p.a?.kind==='finish'||p.roll||p.vaultT||jolted))f.clash=null;
 return f;
}
function blendAngles(goal,start,t){
 goal.set(mix(goal.x,start.x,t),mix(goal.y,start.y,t),mix(goal.z,start.z,t));
}
function arcToward(axis,target,t){
 if(!t)return;
 if(t>=1){axis.copy(target);return}
 const q=new T.Quaternion().setFromUnitVectors(axis.normalize(),target);
 axis.applyQuaternion(new T.Quaternion().slerp(q,t));
}
// Paired poses share one clock. Positions and blade bearings are in each
// fighter's facing frame, independent of the rotation of his shoulders.
// time  pelvis xyz   turn pitch bank   weapon hand xyz   yaw lift   grip   gaze yaw pitch
// Negative time is the interactive pause. Both tracks settle at the
// same zero pose from which the player can release the attack.
const tideCut=[
 [-.82, 0,.87,0,    .16,.16,0,      -.35,1.01,.24,-1.48,.11,0,   0,.15],
 [-.61,-.03,.73,-.04,-.34,.34,.05,  -.61,1.04,.04,-1.79,.13,0,   0,.19],
 [-.37, .04,.67,-.11,-.68,.46,.12,  -.72, .85,-.26,-2.22,.09,0, -.04,.16],
 [-.11, .06,.61,-.13,-.81,.56,.15,  -.60, .76,-.41,-2.74,.13,0, -.11,.07],
 [0,   .06,.61,-.13,-.81,.56,.15,   -.59, .76,-.42,-2.76,.15,0, -.11,.04],
 [.18,  0,.62,.06, -.47,.73,.13,   -.58, .75,-.16,-2.88,-.21,0,   0,-.24],
 [.34,-.04,.68,0,  -.36,.41,.19,   -.62,1.26,-.08,-1.69,.42,0,    0,-.12],
 [.43,  0,.74,.05,  .36,.24,.04,   -.49,1.28,.21, -.73,.68,.69,  0,-.03],
 [.51, .02,.76,.04, .24,.18,-.07,  -.24,1.08,.33,  .64,.86,1,     0,-.15],
 [.58, .02,.68,-.02,.16,.25,-.12,  -.26, .99,.28,  .66,.87,1,     0,-.13],
 [.72,-.04,.71,.02, .25,.21,-.14,  -.28,1.05,.33,  .77,.87,1,     0,-.13],
 [.84,-.04,.77,.02, .64,.09,-.17,  -.11,1.35,.49,  .87,1.11,1,   .22,-.19],
 [.93, .02,.72,-.03,.29,.17,-.03,  -.34,1.17,.34, -.43,1.19,.57, .13,-.18],
 [1.03,.04,.64,-.12,-.28,.37,.15,  -.46, .87,.26, -.89,.28,.1,   .02,-.04],
 [1.26,.05,.54,-.17,-.78,.66,.28,  -.54, .64,-.23,-2.52,-.16,0, -.08,.07],
 [1.36,.05,.51,-.19,-.88,.71,.31,  -.51, .59,-.32,-2.76,-.18,0, -.11,-.18],
 [1.44,-.04,.53,-.11,-.46,.62,.22,-.74, .61,-.04,-2.13,-.24,0, -.07,-.23],
 [1.5,-.11,.62,-.02, .11,.49,.12,  -.62, .74,.29, -1.16,-.28,0, -.04,-.22],
 [1.57,-.14,.71,.11,.65,.23,-.07,  -.32,1.07,.61,  .60,.79,.39,   0,-.21],
 [1.73,.0,.73, .1, 1.22,.28,-.27,   .38,1.33,.47, 1.64,.75,0,    .12,.16],
 [1.91,.03,.61, 0, 1.12,.35,-.22,   .49,1.11,.39, 1.99,.61,0,    .38,.13],
 [2.06,.0,.69,-.01,1.03,.19,-.13,   .46,1.16,.39, 2.02,.49,0,    .41,.04],
 [2.16,.0,.76,.04, .89,.05,-.04,    .32,1.17,.46, 1.43,-.04,0,   .42,.08],
 [2.24,.0,.78,.03, .62,.08, .03,    .11,1.14,.56, 1.09, .03,0,   .39,.14],
 [2.31,-.05,.71,.05,.04,.19,.14,   -.39, .83,.57,-.43,-.51,0,    .32,.17],
 [2.375,-.06,.72,0,-.52,.15,.17,   -.68, .76,.11,-1.54,-.36,0,   .26,.14],
 [2.44,-.05,.78,0, -.43,.09,.11,   -.65, .81,.02,-1.76,-.04,0,   .33,.05],
 [2.54,-.04,.84,0, -.32,.05,.06,   -.57, .89,.08,-1.49,-.12,0,   .41,.02],
 // Flick, release the back mount, circle the point and sit onto the left knee.
 [2.78,-.04,.815,0,-.37,.13,.042, -.577,1.019,.121,-1.29,.22,0, .23,.127],
 [3.02,-.025,.77,0,-.22,.091,-.04, -.65,1.296,.308,-.87,.46,0, .168,.181],
 [3.30,-.008,.778,.041, .036,.076,-.193, -.579,1.582,.356,.52,.153,0, .125,.194],
 [3.52, 0,.754,.054,.048,.093,-.278, -.548,1.703,.368,1.335,-.431,0, .023,.331],
 [3.67, 0,.739,.062,.023,.104,-.292, -.534,1.698,.367,1.518,-.612,0, .061,.401],
 [4.03, .01,.525,.061,.021,.147,-.238,-.32,1.655,.42,1.5,-.87,0, .054,.26],
 [4.22, .01,.513,.07,.042,.116,-.22,-.21,1.604,.44,1.5,-.96,0, .026,.15],
 [4.67, .004,.517,.066,.099,.11,-.166,-.10,1.584,.468,1.44,-1.13,0, .017,.062],
 [5.17, .004,.521,.056,.132,.118,-.156,0,1.51,.497,1.391,-1.41,0, -.048,.071],
 [5.37, .004,.521,.056,.121,.127,-.156,0,1.51,.497,1.391,-1.41,0, -.052,.091],
 [5.45, .004,.506,.078,.101,.196,-.143,0,1.42,.50,1.391,-1.41,0, -.042,.401],
 [5.55, .004,.507,.071,.098,.216,-.128,0,1.42,.50,1.391,-1.41,0, -.032,.516],
 [5.79, .005,.517,.072,.109,.182,-.115,0,1.42,.50,1.391,-1.41,0, -.039,.493]
];
const tideGuard=[
 [-.82, 0,.64,-.08, .17,.41,.08,  -.45,.78,.24,-1.41,-.18,0,    0,.21],
 [-.59,-.04,.51,-.11,.08,.86,-.12,-.66,.48,.16,-1.93,-.24,0, -.06,.85],
 [-.43,-.05,.47,-.12,-.09,1.22,-.19,-.56,.15,.35,-1.84,-.18,0,-.15,1.24],
 [-.28,-.04,.5,-.14,-.08,1.07,-.14,-.51,.18,.38,-1.72,-.13,0, -.1,.95],
 [-.12,-.04,.5,-.14,-.06,1.03,-.13,-.51,.19,.38,-1.64,-.13,0,-.08,.67],
 [0,  -.04,.5,-.14,-.09,.96,-.11,-.49,.20,.38,-1.59,-.13,0,-.11,.29],
 [.22,  0,.66,-.09,-.27,.37,.09,   -.48, .87,.21,-1.73,.22,0, 0,.14],
 [.39,  0,.83,0,   -.11,.09,.06,   -.35,1.09,.21, .57,.91,1, 0,.21],
 [.51,  0,.79,0,    .18,.07,.02,   -.25, .93,.31, .73,.67,1, 0,.29],
 [.59,  0,.74,-.08, .34,.04,-.1,   -.22, .91,.24, .67,.64,1, 0,.28],
 [.72,  0,.79,-.04, .18,.12,.03,   -.22, .96,.31, .72,.68,1, 0,.27],
 [.85, .04,.86,-.1,-.43,-.19,.19, -.57,1.36,.13,-.76,1.08,.1, .16,-.04],
 [1.0, .07,.86,-.16,-.05,-.23,.06,-.81,1.51,-.33,-1.95,.76,0, .21,-.12],
 [1.32,.05,.8,-.08, .31,-.11,-.04,-.79,1.22,-.29,-2.36,.41,0, .06,.15],
 [1.52, 0,.83,-.04, .32,-.04,-.06,-.73,1.09,-.13,-1.64,.27,0,0,.24],
 [1.57, 0,.83,-.04, .32,-.03,-.05,-.72,1.05,-.11,-1.57,.22,0,0,.24],
 [1.72,-.04,.87,-.11,-.46,-.35,-.23,-.72,1.39,-.46,-1.77,.56,0,.12,-.33],
 [1.91,-.04,.85,-.1,-.46,-.24,-.17,-.77,1.15,-.36,-1.89,.34,0,.27,-.11],
 [2.19,-.01,.81,-.04,-.38,.15,-.13,-.64, .92,-.09,-1.63,-.32,0,.26,.47],
 [2.47,.08,.53,0, -.21,.48,-.16,  -.48, .46,.12,-1.24,-.24,0,.16,.81],
 [2.62,.1,.48,.04,-.12,.67,-.15,  -.44, .28,.27,-1.02,-.12,0,.04,1.04],
 [2.81,.03,.5,-.08,.09,.47,.03,  -.51, .22,.33,-1.06,-.11,0,-.11,.81],
 // Duoqi catches his breath on his knees. The delayed shock starts at
 // the sternum, the wrists and chin following a fraction of a beat later.
 [3.22, .019,.481,-.072,.042,.361,.053,-.58,.343,.327,-1.085,-.16,0,-.14,.581],
 [4.10, .03,.521,-.061,.095,.223,.095,-.611,.462,.172,-1.25,-.198,0,-.256,.415],
 [5.05, .027,.488,-.05,.121,.318,.104,-.592,.354,.197,-1.24,-.168,0,-.28,.576],
 [5.45, .036,.499,-.054,.081,.272,.084,-.61,.387,.204,-1.303,-.175,0,-.282,.55],
 // Hold the knees down. The ribcage launches first, the head snaps
 // up a beat later and the blade arm opens into the frozen apex.
 [5.514, .021,.521,-.012,.166,-.023,.014,-.625,.411,.226,-1.317,-.224,0,-.197,.455],
 [5.584,-.032,.537,.029,.331,-.337,-.072,-.714,.601,.287,-1.284,-.201,0,-.113,-.258],
 [5.684,-.066,.542,.064,.442,-.492,-.118,-.73,.776,.356,-1.132,-.139,0,-.116,-.903],
 [5.81,-.072,.543,.075,.461,-.558,-.139,-.722,.895,.391,-.945,-.058,0,-.127,-1.096]
];
function tidePose(big,t,keys=big?tideGuard:tideCut){
 let i=0;
 while(i<keys.length-2&&t>keys[i+1][0])i++;
 const a=keys[i],b=keys[i+1],pre=keys[max(0,i-1)],post=keys[min(keys.length-1,i+2)];
 const d=b[0]-a[0],u=sat((t-a[0])/d),k=u*(1-u);
 // Shape-preserving Hermite tangents keep the wrist moving across impact
 // without overshooting on the brief held silhouettes either side.
 const v=[];
 for(let j=1;j<a.length;j++){
  const s=b[j]-a[j],m=s*(a[j]-pre[j])>0?(b[j]-pre[j])*d/(b[0]-pre[0]):0;
  const n=s*(post[j]-b[j])>0?(post[j]-a[j])*d/(post[0]-a[0]):0;
  v[j]=mix(a[j],b[j],smooth(u))+k*((1-u)*m-u*n);
 }
 return v;
}
// Noto, in the runner's facing frame. The sheath swings clear of the
// shoulder first. From tip contact onwards the two wrist targets and
// the length of exposed steel all come from this single sliding joint.
// t  mouth xyz         angle off vertical  fore tilt  collar grip  gap
const sayaGuide=[
 [.66, .118,1.196,-.207, .934,-.053, .491,1.415],
 [.88, .408,1.026,-.067,1.119,-.083, .297,1.415],
 [1.14,.637, .929, .209,1.155, .003, .133,1.415],
 [1.42,.625, .876, .44,  .958, .051, .146,1.415],
 [1.57,.526, .887, .451, .886, .079, .193,1.211],
 [1.84,.35, 1.019, .474, .674, .081, .274, .784],
 [2.08,.218,1.136, .499, .51,  .074, .307, .543],
 [2.52,.022,1.266, .534, .221, .065, .313, .312],
 [2.98,-.039,1.296,.572, .039, .056, .313, .241],
 [3.12,-.04,1.297, .572, .028, .053, .313, .24],
 [3.20,-.04,1.297, .606, .025, .052, .313, .149]
];
function guideSaya(m,n,right,left,edge){
 const {saya,body,pelvis}=m;
 // Resets, defeat, and the title all return to the very same mount.
 saya.position.copy(sayaMouth);
 saya.quaternion.setFromUnitVectors(up,sayaAxis);
 if(n<=.075)return;
 const g=tidePose(false,n,sayaGuide),reach=ease(.075,.382,n),take=ease(.394,.84,n);
 const align=ease(1.032,1.42,n);
 const local=pelvis.quaternion.clone().multiply(body.quaternion).invert();
 const mouth=V(g[1],g[2],g[3]).sub(pelvis.position).applyQuaternion(local);
 const guide=V(sin(g[4]),-cos(g[4]),g[5]).normalize().applyQuaternion(local);
 // Keep the cutting plane aligned with the hollow brass throat.
 const across=V(0,0,1).applyQuaternion(local);
 across.addScaledVector(guide,-across.dot(guide)).normalize();
 const frame=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(across,guide,V().crossVectors(across,guide)));
 saya.position.lerp(mouth,take);
 saya.quaternion.slerp(frame,take);
 const point=V(.079*(g[6]/1.273)**2,g[6],0).applyQuaternion(saya.quaternion).add(saya.position);
 left.lerp(point,reach);
 if(align){
  right.lerp(mouth.addScaledVector(guide,-g[7]),align);
  arcToward(edge,guide,align);
 }
 return {holding:ease(.153,.39,n),inset:sat((1.415-g[7])/1.219),align,lift:ease(1.65,2.75,n)};
}
// Feed a full-width blade through the collar. Scaling the whole length
// would make the curved kissaki curl around the outside of the lip.
function enterSaya(steel,guide){
 const a=steel.geometry.attributes.position;
 if(!guide?.align){
  if(steel.userData.entered){
   a.array.set(steel.userData.whole);
   a.needsUpdate=true;steel.userData.entered=false;
  }
  return;
 }
 steel.userData.entered=true;
 const whole=steel.userData.whole??=a.array.slice();
 const t=1-guide.inset,limit=.196+t*1.219+.008;
 steel.position.y=0;steel.scale.set(1,1,1);
 for(let i=0;i<whole.length;i+=3){
  const u=(whole[i+1]-.196)/1.219;
  a.array[i]=whole[i]-.083*u*max(t,u)*guide.align;
  a.array[i+1]=min(whole[i+1],limit);
 }
 a.needsUpdate=true;
}
// A drag is a cut across the blade plane, not an aim point. In the
// attacker's frame screen-right is -X. For the defender the sign flips.
function strokePose(m,big,pose,flow,dt){
 const held=m.slashHold;
 if(!flow&&!held)return 0;
 const clock=flow?.age??state.zan?.life??state.wallTime;
 if(!flow){
  const fade=1-ease(0,.185,clock-held.clock);
  if(fade<=0){m.slashHold=null;return 0}
  for(let j=1;j<pose.length;j++)pose[j]=mix(pose[j],held.prev[j],fade);
  return fade*held.weight;
 }
 const track=held?.flow===flow?held:(m.slashHold={flow,clock,from:clock,prev:pose.slice()});
 track.clock=clock;
 const stroke=flow.stroke;
 if(stroke&&stroke.serial!==track.serial){
  track.start=track.prev.slice();track.serial=stroke.serial;
 }
 const u=stroke?stroke.age/stroke.duration:0;
 const dx=stroke?.dx||0,dy=stroke?.dy||0;
 const ready=track.weight=max(ease(0,.344,clock-track.from+dt),stroke?ease(0,.21,u):0);
 const breath=sin(clock*3.68)*.012;
 if(big){
  const hit=ease(.482,.648,u)*(1-ease(.685,1.47,u));
  const sway=dx*hit,dip=dy*hit;
  const guard=[0,.149*sway,.767-.071*dip,-.017-.117*hit,
   .062+.473*sway,.227-.274*hit+.213*dip+breath,-.183*sway,
   -.639+.136*sway,.794+.17*hit-.209*dip,.091-.24*hit,
   -1.61+.48*sway,-.37+.46*hit,0,.348*sway,.18-.442*hit+.226*dip];
  for(let j=1;j<pose.length;j++)pose[j]=mix(pose[j],guard[j],ready);
 }else{
  const idle=[0,.02,.74,-.058,-.427,.286+breath,.071,-.46,1.03+breath,.299,-.922,.664,0,-.051,.016];
  const sweep=2*ease(.181,.819,u)-1,side=-dx*sweep,rise=-dy*sweep;
  const outer=sweep*sweep,arc=1.224*sweep;
  const x=.148*cos(arc)-dx*sin(arc),y=.238*cos(arc)-dy*sin(arc),z=.959*cos(arc);
  const cut=[0,.078*side,.731+.079*rise,.102-.14*outer,
   .228+.815*side-.203*rise,.268-.317*rise+.109*outer,-.184*side,
   -.127+.393*side-.058*outer,1.23+.422*rise,.585-.234*outer,
   atan2(x,z),atan2(y,hypot(x,z)),.71*(1-outer),.127*side,.028-.114*rise];
  const load=stroke?ease(0,.224,u):0,returning=ease(.782,1.477,u);
  for(let j=1;j<pose.length;j++){
   const v=stroke?mix(mix(track.start[j],cut[j],load),idle[j],returning):idle[j];
   pose[j]=mix(pose[j],v,ready);
  }
 }
 track.prev=pose.slice();
 return ready;
}
// The bind is driven by the shared point between the two blades. Shoulders
// take the initial load, then opposing waves of pressure run through the legs.
function crossedGuard(big,battle){
 const t=battle.age,s=battle.side||1,win=battle.success===true;
 const driven=win&&big,turn=win&&!big;
 const brace=ease(0,.16,t),impact=sin(brace*PI);
 const tension=ease(.125,.34,t)*(1-ease(.82,.94,t));
 const rock=(big?-1:1)*tension*(.58*sin(12.8*t)+.42*sin(24.6*t));
 const release=ease(.94,driven?1.132:1.069,t),settle=ease(1.126,1.24,t);
 const bias=release*(turn?1:driven?-1:-.42);
 const advance=.087*brace+.048*rock-.049*impact;
 const pitch=(big?.346:.253)+.077*rock+.091*impact+.203*bias;
 const pressure=.067*rock+.062*impact;
 const pose=[0,
  s*(.038+.046*rock-.106*bias),
  (big?.765:.706)-.081*impact-.044*rock+.061*settle+.046*(driven?release:0),
  advance+.115*bias,
  s*(.153+.079*rock+.521*bias),pitch,
  s*(-.113-.063*rock+.147*bias),
  s*(-.181-.028*rock+(driven?-.453:turn?.431:-.105)*release)-.019,
  (big?.936:1.063)-pressure+(driven?.449:turn?.194:-.117)*release,
  (big?.447:.504)+.058*rock-.047*impact+(turn?.226:driven?-.266:-.079)*release,
  s*(turn?1.148:driven?-1.319:-.674),driven?.986:turn?.88:.82,
  1-(driven?release:0),-.089*s*bias,
  (big?.241:-.092)+.022*rock+(driven?-.478:.107)*release];
 return {pose,release,impact,rock,turn,driven,settle};
}
// Use alternating projections to fit both grips on one rigid handle. Moving
// the front hand changes the bearing, so recompute it after each correction.
function gripAt(right,axis,at){
 const near=V(-.268,.493,.008),far=V(.268,.493,.008),back=V();
 for(let i=0;i<6;i++){
  right.sub(near).clampLength(0,.658).add(near);
  axis.subVectors(at,right).normalize();
  back.copy(right).addScaledVector(axis,-.161).sub(far);
  const span=back.length();
  if(span<=.659)return;
  right.addScaledVector(back,.657/span-1);
 }
 axis.subVectors(at,right).normalize();
}
// Save a planted ankle in world space. Torso twist and a short push
// no longer drag the boot sideways. A long lunge naturally releases it.
function plantFoot(e,flow,ankle,side,amount){
 const slot=side<0?'rear':'front';
 if(amount<=0){flow[slot]=null;return}
 const scale=e===b?1.225:1,hip=e.model.pelvis;
 const point=ankle.clone().applyQuaternion(hip.quaternion).add(hip.position);
 point.applyAxisAngle(up,e.yaw).multiplyScalar(scale);
 point.x+=e.x;point.z+=e.z;
 let planted=flow[slot];
 if(!planted){flow[slot]=point;return}
 const slip=hypot(point.x-planted.x,point.z-planted.z)/scale;
 if(slip>.374){flow[slot]=point;return}
 const offset=planted.clone().sub(point);
 offset.y=0;offset.applyAxisAngle(up,-e.yaw).applyQuaternion(hip.quaternion.clone().invert());
 ankle.addScaledVector(offset,amount*(1-ease(.194,.374,slip))/scale);
}
function animate(e,t,dt){
 const m=e.model,{rig,pelvis,body,head,limbs,sword,mat,blob}=m,big=e===b,scale=big?1.225:1;
 const cover=state.mode==='title'&&!big;
 const a=e.a,kind=a?.kind,motion=a?.motion,side=a?.side||e.bladeSide;
 const heavy=a?.weight===2,age=a?.age||0;
 const finish=motion==='finish',last=finish&&a.last,feint=motion==='feint',riposte=kind==='riposte',returnCut=kind==='returnCut';
 const finalCut=p.a?.kind==='finish'&&p.a.last||state.finish==='win'&&b.death>0;
 const noto=finalCut?notoTime():-10;
 const waiting=!finalCut&&!!state.zan;
 if(!finalCut)m.zanAge=waiting?clamp(state.zan.age,0,.82):0;
 const played=finalCut?p.a?.age||0:0;
 // Early input carries the current stance forward, but never shifts the
 // two timed contacts. The game clock may stop at the end of the wait.
 const prepared=m.zanAge||0;
 const time=waiting?prepared-.82:played-(prepared?.82-prepared:0)*(1-ease(0,.204,played));
 const bind=!waiting&&!finalCut&&state.bind;
 const lock=bind?crossedGuard(big,bind):null;
 const pose=lock?lock.pose:finalCut||waiting?tidePose(big,time):null;
 let manual=waiting?strokePose(m,big,pose,state.zan.flow,dt):0;
 if(finalCut&&m.slashHold&&played<.245){
  const carry=1-ease(0,.245,played);
  manual=carry*m.slashHold.weight;
  for(let j=1;j<pose.length;j++)pose[j]=mix(pose[j],m.slashHold.prev[j],carry);
 }else if(!waiting)m.slashHold=null;
 const staged=lock?ease(0,.108,bind.age)*(1-lock.settle):pose?max(manual,ease(0,big?.191:.112,prepared+played)):0;
 if(waiting){
  const breath=.011*sin((state.wallTime||t)*3.24+(big?1.1:0));
  pose[5]-=breath;pose[14]+=breath;pose[8]+=breath*(big?.27:1);
 }
 // Successive cuts earn a wider, faster chiburi. The extension and
 // trailing wrist turn come after the authored chest contact.
 const flourish=finalCut&&!big?ease(0,7,state.cuts||0):0;
 if(flourish&&time>2.055){
  const coil=flourish*ease(2.055,2.226,time)*(1-ease(2.234,2.307,time));
  const flick=flourish*ease(2.261,2.382,time)*(1-ease(2.392,2.653,time));
  const sweep=flourish*ease(2.42,2.717,time)*(1-ease(2.819,3.365,time));
  pose[1]-=.065*flick;pose[2]-=.052*flick;
  pose[4]+=.173*coil-.233*flick+.159*sweep;pose[6]+=.076*flick;
  pose[7]+=.095*coil-.097*flick+.128*sweep;
  pose[8]+=.146*coil-.039*flick+.158*sweep;
  pose[10]+=.288*coil-.24*flick+.722*sweep;
  pose[11]+=.186*coil+.133*flick+.731*sweep;
  pose[13]+=.128*flick-.162*sweep;pose[14]+=.161*sweep;
 }
 const binding=finalCut?ease(.39,.505,time)*(1-ease(.72,.836,time)):0;
 const unsheathe=big&&(a?.id==='iaido'||a?.id==='swift')&&motion==='draw';
 const draw=unsheathe?ease(0,.29,age)*(1-ease(a.hit-.173,a.hit-.043,age)):0;
 const leap=big&&e.backHop?ease(0,.113,.52-e.backHop)*ease(0,.088,e.backHop):0;
 const flow=handover(e,dt),clash=flow.clash;
 const lateral=big&&e.sidestep>0&&!a&&!e.stun&&!e.breakT&&!e.enter;
 // The path winds around the player, so its positive tangent is left
 // from the perspective of the fighter facing back towards the centre.
 const sweepTime=lateral?sat(1-e.sidestep/.56):0,leadSide=lateral?-(e.sideSign||1):1;
 const sidestep=ease(0,.21,sweepTime)*(1-ease(.62,1,sweepTime));
 const shiftWeight=leadSide*sidestep*cos(sweepTime*PI);
 const chase=riposte?ease(0,.099,age)*(1-ease(.19,.411,age)):0;
 const pivot=returnCut?ease(.016,.165,age)*(1-ease(.251,.507,age)):0;
 const bluff=feint?ease(.13,.322,age)*(1-ease(.38,.651,age)):0;
 const thrust=motion==='stab';
 const gather=(thrust||motion==='low')?ease(.05,.58,age)*(1-ease(a.hit-.23,a.hit,age)):0;
 const cut=thrust?ease(a.hit-.195,a.hit+.025,age):riposte?ease(a.hit-.082,a.hit+.086,age):a?ease(a.hit-(heavy?.146:.104),a.hit+(heavy?.146:.104),age):0;
 const wind=a?ease(0,min(a.hit*.6,feint?.183:heavy?.391:.257),age):0;
 const recover=a?ease(a.hit+.016,a.len,age):0;
 const strike=wind*(1-recover),commit=a?sin(PI*sat((age-a.hit+.192)/.518)):0;
 const dip=e.y>0?sat(e.y*2.18):0,hurt=sat(e.hurt/.28),brace=sat(e.stagger/.222);
 const dashTime=1-sat((e.evade||0)/.321);
 const dash=e.evade?ease(0,.157,dashTime)*(1-ease(.5,1,dashTime)):0;
 const dashSide=dash?sin(e.dashAngle-e.yaw):0,dashForward=dash?cos(e.dashAngle-e.yaw):0;
 const kneeling=!finalCut&&(e.breakT>0||big&&(waiting||p.a?.kind==='finish'&&!p.a.did));
 const dead=finalCut?0:smooth(sat(e.death/1.01)),foot=sat(e.roll/.29),land=sat(e.land/.19);
 const healAge=.30-(e.drink||0),heal=e.drink?ease(0,.062,healAge)*(1-ease(.181,.30,healAge)):0;
 const crush=ease(.075,.12,healAge),launch=motion==='vault',spin=motion==='low';
 const grip=!!(e.blockT||e.guard)&&!a&&!kneeling&&!e.stun&&!e.death;
 const velocity=e.evade||lateral?0:!!e.speed&&e.y<.05&&!kneeling&&!e.stun&&!e.death?min(1,e.speed/1.83):0;
 // A prompt counter must be able to pull out of the previous bind.
 const free=p.a&&!p.a.did?1-ease(.004,min(.069,p.a.hit*.55),p.a.age):1;
 const contact=state.contact,stop=pose?0:contact?ease(.008,.136,contact.t)*free:0;
 const spring=ease(big?.1:.26,.37,p.vaultT),pin=ease(.064,.285,p.roll),counter=max(pin,spring);
 const carry=flow.blend*(1-counter)*(1-dead)*(1-heal)*(1-dash)*(1-staged);
 const after=clash?ease(.01,.129,clash.age)*(1-ease(.183,clash.strong?.432:.292,clash.age))*(a?.did?1:1-wind)*(1-dash)*(1-heal):0;
 const turnBlade=clash?.defending&&clash.strong?after:0;
 const repelled=clash&&!clash.defending&&clash.strong?after:0;
 const absorb=clash?.defending&&!clash.strong?after:0;
 const from=clash?.side||1;
 // Absorb at the wrists first. A yielding guard then compresses the knees,
 // while a clean parry drives the front shoulder into the next opening.
 const stress=clash?(clash.heavy?1:.71)*(1-heal)*(1-dash)*(1-staged):0;
 const catchLoad=stress?stress*ease(0,.071,clash.age)*(1-ease(.077,.196,clash.age)):0;
 const give=catchLoad*(clash?.defending?clash.strong?.48:1:.31);
 const pushOff=stress*(turnBlade*.76-absorb*.46-repelled*.85);
 const rebound=stress*(repelled+.4*absorb);
 const rooted=!!a&&!pose&&!finish&&!counter&&!dash&&!dip&&!launch;
 const ready=rooted?ease(0,min(.18,.51*a.hit),age)*(1-recover):0;
 const drive=rooted?ease(a.hit-(heavy?.226:.142),a.hit-.026,age):0;
 const line=ready*(heavy?1:.68),load=line*(1-drive),fire=line*drive;
 const landing=rooted?ease(max(0,a.hit-(heavy?.271:.197)),a.hit-.04,age):0;
 const hipLead=line*side*(drive-cut)*(motion==='over'||thrust?.133:.563);
 const pulse=sin(t*2.832+(big?1.71:0));
 const elapsed=big?2.5-e.enter:0;
 const recoil=big&&e.enter?ease(0,.147,elapsed)*(1-ease(.194,.784,elapsed)):0;
 const transitioning=big&&e.enter?ease(.24,.77,elapsed)*(1-ease(1.04,1.77,elapsed)):0;
 const salute=big&&e.enter?ease(.91,1.56,elapsed)*(1-ease(1.94,2.5,elapsed)):0;
 const bendGoal=e.crouch&&!e.run&&!e.air&&!a?1:0;
 m.bend=damp(m.bend,bendGoal,15.4,dt);
 m.move=damp(m.move,velocity,17.08,dt);
 m.guard=damp(m.guard,+grip,grip?31:21,dt);
 m.kneel=damp(m.kneel,+kneeling,14.2,dt);
 m.charge=damp(m.charge,max(sat(e.charge*4.5),kind==='quickdraw'?1-cut:0),17.9,dt);
 const bend=m.bend,guard=m.guard,knee=m.kneel,charge=m.charge;
 m.pace=damp(m.pace||0,e.run?1:0,14.6,dt);
 const speed=m.pace,walk=m.move;
 e.walkCycle+=dt*e.speed*(speed?2.22:3.031);
 const gait=sin(e.walkCycle)*walk,bob=sin(e.walkCycle)**2*walk;
 const crouched=spin||motion==='draw'||motion==='stab';
 const step=commit*(finish?.016:crouched?.33:.206)+.114*chase;
 let h=.922-.324*bend-.068*bob-.061*guard-.116*charge-.276*dash+.012*pulse-.379*knee-.135*land
     -.076*brace-.125*step-.066*foot-.126*strike*(crouched?1:.53)-dead*.606-.228*transitioning-(big?.089*counter:.08*pin)
     -.087*bluff-.064*heal-.052*stop-.06*recoil-(spin?.103:.026)*gather;
 h-=.14*sidestep+.075*absorb+.052*chase+.038*turnBlade+.09*pivot;
 if(big)h=mix(h,.43,spring);
 if(big&&pin)h=mix(h,.583,pin);
 if(finish&&!last)h=mix(h,.622+.21*ease(.341,.537,age)-.138*ease(.579,.813,age),strike);
 h-=.114*draw+.122*leap;
 h-=.069*load+.041*fire+.088*give+.044*rebound;
 // Restoring leg extension at rest avoids walking in a perpetual squat.
 const relaxed=1-max(bend,knee,dash,dead,walk,dip,strike,guard,charge,staged,counter,brace);
 h+=(big?.055:.034)*relaxed;
 if(dead)h=mix(h,.21,dead);
 const shift=sin(e.dir-e.yaw),fwd=cos(e.dir-e.yaw),flank=side*strike;
 let twist=flank*mix(.788,-.98,cut);
 if(spin)twist=flank*mix(1.23,-1.43,cut);
 if(motion==='over'||launch)twist=.115*strike;
 if(motion==='draw')twist=flank*mix(1.18,-1.28,cut);
 if(thrust)twist=flank*mix(.63,-.45,cut);
 if(finish)twist=last?pose[4]:strike*mix(-.92,1.237,cut);
 if(draw)twist=mix(twist,-.768,draw);
 if(leap)twist=mix(twist,.68,leap);
 if(feint)twist-=side*bluff*1.31;
 if(heal)twist-=heal*(.478-.28*crush);
 twist+=.36*shiftWeight+from*(.51*turnBlade-.31*repelled-.146*absorb);
 if(riposte)twist+=strike*(.312-.62*cut);
 if(returnCut)twist=flank*mix(1.49,-1.851,cut);
 if(stop)twist=mix(twist,contact.side*(big?.23:-.18),stop);
 const low=spin?.367:motion==='draw'?.168:motion==='stab'?.212:0;
 rig.position.set(e.x,e.y,e.z);rig.rotation.y=e.yaw;
 pelvis.position.set(gait*.043+.071*flank+.108*dash*dashSide,h,step-.127*gather-.103*brace-.167*knee+.057*foot+.07*bluff-.147*recoil);
 pelvis.position.x+=.121*shiftWeight-.145*pivot*side;
 pelvis.position.z+=.115*turnBlade-.076*absorb-.064*repelled;
 if(big&&spring)pelvis.position.z=mix(pelvis.position.z,-.23,spring);
 pelvis.rotation.set(-dead*1.72,twist*.356+.23*brace,-.064*gait*shift+.088*brace-dash*.072*dashSide+dead*.105);
 pelvis.position.z+=.081*fire-.064*load-.069*give+.096*pushOff;
 pelvis.position.x+=side*(.053*load-.069*fire)+from*(.027*give-.051*rebound);
 pelvis.rotation.y-=hipLead+.17*from*pushOff;
 const chop=motion==='over'||launch?mix(-.327,.681,cut):0;
 body.rotation.set(.104+.47*bend+.183*speed+.131*walk+(.379+.343*dashForward)*dash+.03*pulse+.077*guard+.235*charge
   +.666*knee+.33*land-.443*hurt+.26*dip+.156*commit+(low+chop)*strike-.271*brace+.437*transitioning+.25*bluff-.152*salute-.188*recoil,
   -.169*gait+twist*.68-.177*guard+.391*charge+brace*.58+(big?.16:.113)*(1-strike)+.17*transitioning-.34*salute,
   gait*.069+.12*hurt-.343*dash*dashSide+flank*(spin?.221:.086)-.085*guard+.222*brace+.165*knee-.26*recoil);
 body.rotation.x+=.167*sidestep+.107*turnBlade-.092*repelled+.124*chase;
 body.rotation.z-=.236*shiftWeight+.13*turnBlade*from+.183*pivot*side;
 body.rotation.x+=.132*draw-.21*leap;
 body.rotation.z+=.139*draw-.153*leap;
 body.rotation.x+=.086*give+.137*pushOff+fire*(thrust?.156:.074)-.043*load;
 body.rotation.y+=.34*hipLead+from*(.093*give-.102*pushOff);
 body.rotation.z+=from*(.127*rebound+.067*give)+side*(.072*load-.089*fire);
 if(carry){
  pelvis.position.lerp(flow.start.hip,carry);h=pelvis.position.y;
  blendAngles(pelvis.rotation,flow.start.waist,carry);
  blendAngles(body.rotation,flow.start.chest,carry);
 }
 if(big&&counter>0){
  body.rotation.x=mix(body.rotation.x,.61+.162*pin,counter);
  body.rotation.z+=counter*.234;
  body.rotation.x=mix(body.rotation.x,.396,spring);
  body.rotation.z=mix(body.rotation.z,-.098,spring);
  body.rotation.y=mix(body.rotation.y,.165,spring);
 }
 const offered=big&&!finalCut&&p.a?.kind==='finish'?ease(0,.263,p.a.age)*(1-ease(p.a.hit,p.a.hit+.185,p.a.age)):0;
 if(offered){
  // As the finisher closes, the defeated opponent looks up. Keep room
  // in front of the cuirass for both the sword hilt and the camera.
  pelvis.position.z=mix(pelvis.position.z,-.218,offered);
  pelvis.position.y=mix(pelvis.position.y,.504,offered);
  body.rotation.x=mix(body.rotation.x,.217,offered);
  body.rotation.y*=1-offered;
  body.rotation.z=mix(body.rotation.z,.046,offered);
 }
 if(staged){
  pelvis.position.lerp(V(pose[1],pose[2],pose[3]),staged);
  h=pelvis.position.y;
  twist=mix(twist,pose[4],staged);
  blendAngles(pelvis.rotation,V(0,pose[4]*.38,0),staged);
  blendAngles(body.rotation,V(pose[5],pose[4]*.62,pose[6]),staged);
 }
 head.rotation.set(-body.rotation.x*.691+.076+.216*hurt+.369*knee+.153*heal+.32*transitioning-.16*salute,-body.rotation.y*.797-.26*pelvis.rotation.y+.039*sin(t*1.3)+.264*heal,-.034*gait-.17*recoil);
 if(staged){
  const gaze=new T.Quaternion().setFromEuler(new T.Euler(pose[14],pose[13],pose[6]*.41,'YXZ'));
  const local=pelvis.quaternion.clone().multiply(body.quaternion).invert().multiply(gaze);
  head.quaternion.slerp(local,staged);
 }
 if(offered)head.rotation.x=mix(head.rotation.x,-.246,offered);
 if(big)head.position.y=.826+(e.phase?.039*(1-spring)*ease(0,.24,elapsed):0);
 if(big&&e.enter){
  const reveal=ease(.382,.81,elapsed)*(1-ease(2.13,2.5,elapsed));
  const lift=ease(.694,1.194,elapsed);
  head.rotation.x=mix(head.rotation.x,-body.rotation.x+mix(.37,-.013,lift),reveal);
  head.rotation.y=mix(head.rotation.y,-body.rotation.y+mix(-.21,.025,lift),reveal);
  head.rotation.z=mix(head.rotation.z,-body.rotation.z-.034*(1-lift),reveal);
 }
 if(cover){
  body.rotation.y=-.145+.041*sin(t*.62);
  head.rotation.y=.324+.066*sin(.473*t);
  head.rotation.x=.041+.032*sin(.761*t);
 }
 mat.emissive.setHex(e.flash?0x9e3514:stop>.1?(big?0x47221b:0x45301a):big&&e.phase?0x15080b:0x000000);
 blob.position.set(e.x,.035,e.z);blob.rotation.z=e.yaw;
 blob.scale.set((big?2.16:1.659)*(1+dip*.44),1.199+dip*.433,1);
 const hips=V(.16,0,0);
 const plant=sin(PI*dashTime)*dash,lead=dashSide<0?-1:1;
 const lunge=a?ease(max(0,a.hit-.243),a.hit+.023,age)*(1-ease(a.hit+.064,a.len,age)):0;
 for(const {s,thigh,calf,foot:boot} of limbs){
  const stepPhase=gait*s,reach=(.349+.116*speed-.13*bend)*stepPhase;
  const lift=max(0,cos(e.walkCycle)*s);
  const toe=lift*lift*walk*(.134+.143*speed);
  const drawFoot=flank*s*.132;
  let x=(.192+.079*bend+.08*dash+.045*strike+.035*knee-.061*walk)*s+reach*shift*.64;
  let y=.111-h+toe+dip*(s<0?.357:.13)+.39*foot*(s<0?1:0);
  let z=reach*fwd+(.208-(big?.041:0)*relaxed)*s*(1-walk)+drawFoot+dip*.211*s-.261*charge*s+.108*s*guard;
  z+=lunge*(s<0?-.366:.158)*(1-pivot)-.065*bluff;
  z+=s*(.105*turnBlade+.11*repelled+.064*absorb+.128*chase);
  if(returnCut){
   const leading=s===-side;
   x+=s*pivot*(leading?.254:.097);
   z=mix(z,leading?.418:-.327,pivot);
   if(leading)y+=.136*sin(PI*sat(age/.163));
  }
  if(lateral){
   const leading=s===leadSide;
   const lift=sin(PI*sat(leading?sweepTime/.51:(sweepTime-.49)/.51));
   x+=s*.175*sidestep-.118*shiftWeight;
   z-=.093*s*sidestep;
   y+=lift*.132;
  }
  if(draw){z+=.179*s*draw;x+=.051*s*draw}
  if(ready){
   // The leading foot lands just ahead of the moving edge. The rear foot
   // unweights after the cut so the fighter can square up again.
   const lift=s>0?sin(landing*PI):sin(PI*recover);
   y+=lift*line*(s>0?.134:.084);
   z+=s>0?.084*fire:-.075*load;
   x+=s*.051*line;
  }
  if(clash){
   if(s<0)y+=.112*rebound;
   z+=s*(.081*give+.082*rebound);x+=s*.051*give;
  }
  if(leap){z+=.266*s*leap;y+=leap*(s<0?.17:.047)}
  if(dash){
   x+=s*(.26*abs(dashSide)*dash);
   z+=dash*s*lead*dashForward*.312;
   y+=plant*(s===lead?.056:.231);
  }
  if(s===-1)z+=foot*.476;
  if(!big&&s===1){z-=.46*spring;y+=.22*spring}
  if(knee)z=mix(z,s===1?.46:-.318,knee);
  if(big&&spring)z=mix(z,s===1?.483:-.318,spring);
  if(dead){y=mix(y,-.807,dead);z=mix(z,-.226,dead)}
  hips.x=s*.12;
  const ankle=V(x,y,z);ankle.applyAxisAngle(up,-pelvis.rotation.y*.697);
  if(carry&&!dip){
   const prior=flow.start.feet[s<0?0:1];
   ankle.x=mix(ankle.x,prior.x,carry);ankle.z=mix(ankle.z,prior.z,carry);
  }
  // Solve against the floor after banking the hips, so the supporting
  // foot never follows the shoulder lean through the stone.
  if(!dead){
   const bank=pelvis.rotation.z;
   ankle.y=(y-ankle.x*sin(bank))/cos(bank);
  }
  if(staged){
   const front=s>0,buckle=big?ease(front?2.29:2.18,front?2.68:2.59,time):0;
   let fx=s*.246,fz=s*.283,lift=0;
   if(lock){
    const lunge=ease(0,.178,bind.age),step=ease(.968,1.2,bind.age);
    fx+=s*.055*lunge;fz+=s*(front?.132:.086)*lunge;
    lift=front?.082*sin(lunge*PI):.042*lock.impact;
    if(front===lock.turn){
     fz+=(lock.turn?.107:-.132)*step;lift+=.094*sin(step*PI);
    }
   }else if(big){
    const recoil=ease(.706,.973,time);
    fz-=front?.072*recoil:.202*recoil;
    lift=front?0:.146*sin(recoil*PI);
    const brace=(1-ease(.014,.315,time))*(1-manual);
    fz=mix(fz,front?.451:-.494,brace);
    fx+=brace*(front?.081:-.037);
    lift+=front?.054*sin(PI*brace):.051*brace;
    fz=mix(fz,-.478,buckle);
    lift+=buckle*(front?.166:.212)+(front?.115*sin(buckle*PI):0);
    fx+=.078*buckle*s;
   }else{
    const stride=ease(.028,.301,time),plant=ease(1.298,1.617,time);
    const run=sat((time-1.57)/.49),swing=run*PI*3.5;
    const sprint=ease(0,.209,run)*ease(1,.77,run);
    fz=s*mix(.356,.414,stride)-s*.771*plant;
    lift=.141*(front?sin(stride*PI):sin(plant*PI));
    fz=mix(fz,-s*.433*cos(swing),sprint);
    lift+=.276*sprint*max(0,-s*sin(swing));
    fx+=s*(.104*(1-sprint)*ease(.75,1.28,time)+.068*(1-stride));
    const turn=ease(2.268,2.545,time);
    fz+=s*.125*turn;fx-=s*.063*turn;lift+=front?.07*sin(PI*turn):0;
    // Keep the right foot planted while the left heel rolls up onto
    // its toe. Set the pelvis over the knee rather than sliding both feet.
    const settle=front?ease(.93,1.77,noto):ease(.481,.826,noto);
    fx=mix(fx,front?.192:-.132,settle);
    fz=mix(fz,front?-.428:.366,settle);
    lift+=front?.149*settle:.104*sin(settle*PI);
   }
   const target=V(fx,.111+lift,fz).sub(pelvis.position).applyQuaternion(pelvis.quaternion.clone().invert());
   ankle.lerp(target,staged);
  }
  if(!big&&s===-1&&counter&&p.footMark){
   const planted=pelvis.worldToLocal(p.footMark.clone());
   planted.y+=.101;planted.z-=.067;
   ankle.lerp(planted,counter);
  }
  const grounded=!pose&&!dead&&!counter&&!finish&&!lateral&&!dip&&!dash&&!heal&&!draw&&knee<.05&&walk<.1&&!leap;
  const support=grounded?max(s>0?ready*landing:ready*(1-recover),s>0?stress*(1-ease(.204,.396,clash?.age||0)):give):0;
  if(grounded&&s>0&&clash&&!clash.defending&&clash.strong&&clash.age<.206){
   // A deflected lunge cannot slide back flat-footed. Lift the toe while
   // recapturing the forward foot, using its actual point of contact.
   const returnStep=ease(.004,.206,clash.age);
   const back=pelvis.worldToLocal(clash.lead.clone());
   ankle.x=mix(back.x,ankle.x,returnStep);ankle.z=mix(back.z,ankle.z,returnStep);
   ankle.y+=.134*sin(PI*returnStep);
   flow.front=null;
  }else plantFoot(e,flow,ankle,s,support);
  if(!dead&&!(s===-1&&counter&&!big)){
   const planar=hypot(ankle.x-hips.x,ankle.z);
   const maxReach=sqrt(max(.001,.91**2-ankle.y**2));
   if(planar>maxReach){
    ankle.x=hips.x+(ankle.x-hips.x)*maxReach/planar;
    ankle.z*=maxReach/planar;
   }
  }
  const toeOut=(s>0?.092:.338)*(1-.72*walk)+.158*bend;
  const bearing=s*toeOut-.71*pelvis.rotation.y;
  const kneePole=V(s*(.139+.125*bend-.073*walk),0,1).applyAxisAngle(up,bearing*.71);
  if(big&&noto>0)kneePole.lerp(V(s*.094,-.63,.45),ease(.03,.56,noto));
  if(s>0&&!big&&noto>0)kneePole.lerp(V(.086,-.63,.45),ease(.89,1.78,noto));
  if(s<0&&!big&&noto>0)kneePole.lerp(V(.076,0,1),ease(.57,1.7,noto));
  solveLimb(thigh,calf,boot,hips,ankle,.462,.465,kneePole);
  boot.rotation.set((toe*(1.25-.98*stepPhase*fwd)+.453*dip-.26*foot)*(s===-1&&!big?1-counter:1),bearing,-pelvis.rotation.z*(1-dead));
  if(s<0)boot.rotation.x+=.214*fire+.246*rebound;
  boot.rotation.y+=s*(.178*fire+.117*give);
  if(staged){
   const heel=lock?0:big?(s<0?(1-ease(.014,.315,time))*(1-manual):0)+1.17*ease(2.29,2.68,time):s>0?1.53*ease(.93,1.77,noto):0;
   boot.rotation.x=mix(boot.rotation.x,-.041+.825*heel,staged);
   boot.rotation.y=mix(boot.rotation.y,.214*s-pelvis.rotation.y,staged);
  }
 }
 // A compact two-handed middle guard. The general carries his longer
 // blade in a low single-hand guard, leaving his left hand at the sash.
 const right=big?V(-.36,-.012+.01*pulse,.335):V(-.059,.146+.011*pulse,.484);
 const left=V(.344,.075+.012*pulse,.273);
 const edge=(big?V(-.468,-.236+.014*pulse,.846):V(-.198,.311+.018*pulse,.93)).normalize();
 const moving=max(walk,bend);
 if(moving){
  if(big){
   right.lerp(V(-.382,.096+.049*gait,.252+.168*gait),moving);
   left.lerp(V(.308,.143+.046*abs(gait),.212-.214*gait),moving);
   arcToward(edge,V(-.571,-.215+.077*gait,.788).normalize(),moving);
  }else{
   const trail=max(speed,bend);
   right.lerp(V(-.304-.094*trail,.074+.048*trail+.041*gait,.32-.107*trail+.131*gait),moving);
   left.lerp(V(.341,.126+.107*trail+.105*abs(gait),.223+.137*bend-.289*gait),moving);
   arcToward(edge,V(-.523,-.189+.041*gait,.878).normalize(),moving);
   arcToward(edge,V(-.673,.091+.237*bend,.73).normalize(),moving*trail);
  }
 }
 right.lerp(V(.012,.411,.443),guard);
 left.lerp(V(.123,.283,.35),guard);
 arcToward(edge,V(.666,.687,.327).normalize(),guard);
 if(charge>.001){
  // Reach around the outside of the head, then settle the guard
  // against the same socket that is used to build the scabbard.
  const arc=sin(PI*charge);
  right.lerp(sayaMouth.clone().addScaledVector(sayaAxis,-.188),charge);
  right.x-=.296*arc;right.y+=.156*arc;
  arcToward(edge,sayaAxis,charge);
  left.lerp(V(.264,.34,.333),charge);
 }
 right.lerp(V(-.555,.24,-.129),dip*(1-strike));left.lerp(V(.553,.304,.015),dip*(1-strike));
 edge.lerp(V(-.788,-.313,-.636),dip*(1-strike));
 let hands=big?guard:mix(1-moving,1,guard)*(1-charge)*(1-dip);
 if(lateral){
  right.lerp(V(-.288,.39,.353),sidestep);
  edge.lerp(V(.823*leadSide,.392,.298),sidestep);
  hands=mix(hands,1,sidestep);
 }
 if(dash){
  right.lerp(V(-.533,.136,-.21),dash);
  left.lerp(V(.297,.466,.421),dash);
  edge.lerp(V(-.471,.016,-.93),dash);
  hands*=1-dash;
 }
 if(heal){
  right.lerp(V(-.448,.197,-.114),heal);
  edge.lerp(V(-.781,-.312,-.61),heal);
  left.lerp(V(.53-.147*crush,.518+.124*crush,.337-.074*crush),heal);
  hands*=1-heal;
 }
 if(a&&!last){
  let hand,axis;
  const z=sin(PI*cut),q=side*mix(-1.792,1.864,cut);
  if(motion==='over'||launch){
   hand=V(-.069,mix(.938,.104,cut),.206+z*.339);
   axis=V(-.079,cos(mix(-.74,2.38,cut)),sin(mix(-.74,2.38,cut)));
  }else if(motion==='stab'){
   // Draw the hilt back beside the head, then drive the shoulder and point together.
   hand=V(mix(-.472,-.106,cut),mix(.533,.326,cut),mix(-.176,.672,cut));
   axis=V(.051,.035,1);
  }else if(finish){
   // Rising lateral cut through the antler on the first execution.
   hand=V(mix(-.526,.213,cut),mix(.073,.818,cut),.176+.287*z);
   axis=V(sin(q),.308+.092*cut,cos(q));
  }else if(feint){
   hand=V(side*mix(-.366,.254,cut),mix(.809,.086,cut),.102+.354*z);
   axis=V(sin(q),.825-1.64*cut,cos(q));
   hand.lerp(V(-side*.101,.366,.48),bluff);
   axis.lerp(V(-side*.527,-.188,.831),bluff);
  }else if(riposte){
   // Lift from the outside hip into a short rising diagonal, driving
   // the point past the shoulder before folding back into the guard.
   hand=V(mix(-.427,.155,cut),.158+.536*cut,.103+.449*z);
   axis=V(sin(q),mix(-.43,.826,cut),cos(q));
  }else if(returnCut){
   const across=side*mix(-2.09,2.263,cut);
   hand=V(side*mix(-.398,.263,cut),.289+.123*z,.1+.521*z);
   axis=V(sin(across),.114-.16*cut,cos(across));
  }else if(motion==='draw'){
   hand=V(side*mix(-.39,.324,cut),.295+.183*z,.22+.26*z);axis=V(sin(q),.163,cos(q));
  }else{
   hand=V(side*mix(-.437,.329,cut),spin?.041:motion==='side'?.411:mix(.76,.15,cut),.176+.337*z);
   const highGuard=big&&motion==='side'?1-ease(0,.52,cut):0;
   const arc=q-side*highGuard*.69;
   axis=V(sin(arc),spin?-.137:motion==='side'?.026+.53*highGuard:.762-1.55*cut,cos(arc));
  }
  const u=strike*(1-charge);
  right.lerp(hand,u);arcToward(edge,axis.normalize(),u);
  const longGrip=motion==='over'||launch||thrust;
  hands=mix(hands,longGrip?1:ease(.108,.334,cut)*(1-ease(.71,.958,cut)),u);
  left.lerp(V(.354,.239+.114*z,.13-.249*cut),u);
 }
 right.lerp(V(-.327,.071,.358),knee);edge.lerp(V(-.51,-.018,.877),knee);
 right.lerp(V(-.462,.516,.074),brace);edge.lerp(V(-.57,.64,.264),brace);
 if(hurt&&!counter&&!e.enter&&!dead){
  right.lerp(V(-.573,.361,-.124),hurt);
  left.lerp(V(.522,.443,.168),hurt);
  edge.lerp(V(-.883,.277,-.334),hurt);hands*=1-hurt;
 }
 right.lerp(V(-.567,.263,-.091),recoil);edge.lerp(V(-.877,.387,-.27),recoil);
 right.lerp(V(-.269,.347,.405),transitioning);edge.lerp(V(-.163,-.424,.906),transitioning);
 left.lerp(V(.267,.622,.243),transitioning);
 right.lerp(V(-.223,.819,.275),salute);edge.lerp(V(-.228,.964,.115),salute);
 left.lerp(V(.499,.195,-.136),salute);
 hands*=1-max(recoil,salute,transitioning);
 if(counter&&p.footMark){
  if(big){
   right.lerp(V(-.181,-.099,.384),pin);
   edge.lerp(body.worldToLocal(p.footMark.clone()).sub(right).normalize(),pin);
   left.lerp(V(.41,.031,.35),counter);
   hands*=1-counter;
  }else{
   right.lerp(V(-.469,.51,-.156),counter);
   edge.lerp(V(-.62,.48,-.419),counter);
   left.lerp(V(.419,.29,.408),counter);hands*=1-counter;
   left.lerp(V(.689,.537,.034),spring);
   edge.lerp(V(-.922,.213,-.357),spring);
  }
 }
 if(after){
  // A block folds in towards the ribs. A deflection punches the hilt
  // through the bind and sends the other blade out above the shoulder.
  right.lerp(V(-.143,.326,.336),absorb);
  arcToward(edge,V(.59*from,.706,.405).normalize(),absorb);
  right.lerp(V(-.116-.19*from,.533,.481),turnBlade);
  arcToward(edge,V(.813*from,.42,.405).normalize(),turnBlade);
  right.lerp(V(-.353,.759,-.046),repelled);
  left.lerp(V(.53,.289,.061),repelled);
  arcToward(edge,V(-.598*from,.81,-.241).normalize(),repelled);
  hands=mix(hands,1,turnBlade+absorb)*(1-repelled);
 }
 if(draw){
  // Lead the draw from a held, low hip guard. The long and short versions
  // have different pauses but the same visible release before the strike.
  const coil=ease(a.hit-.571,a.hit-.216,age);
  right.lerp(V(.154-.099*coil,.175-.058*coil,.35),draw);
  left.lerp(V(.374,.099,.201),draw);
  arcToward(edge,V(.898,-.18,-.534).normalize(),draw);
  hands*=1-draw;
 }
 if(leap){
  right.lerp(V(-.39,.66,.297),leap);
  left.lerp(V(.56,.16,-.2),leap);
  arcToward(edge,V(.74,.53,.42).normalize(),leap);
  hands*=1-leap;
 }
 if(staged){
  const rot=pelvis.quaternion.clone().multiply(body.quaternion).invert();
  const local=v=>v.sub(pelvis.position).applyQuaternion(rot);
  right.lerp(local(V(pose[7],pose[8],pose[9])),staged);
  const bearing=V(sin(pose[10])*cos(pose[11]),sin(pose[11]),cos(pose[10]));
  arcToward(edge,bearing.applyQuaternion(rot),staged);
  hands=mix(hands,pose[12],staged);
  const freeHand=big?V(.536,1.044,.218):V(.526,.974,.163);
  if(big){
   freeHand.lerp(V(.415,.093,.554),ease(-.819,-.422,time)*(1-ease(-.028,.234,time)));
   freeHand.lerp(V(.64,.851,-.491),ease(.746,.955,time)*(1-ease(1.631,2.16,time)));
   freeHand.lerp(V(.108,1.101,.229),ease(1.91,2.173,time));
   freeHand.lerp(V(.237,.534,.472),ease(2.213,2.54,time));
   freeHand.lerp(V(.118,.96,.282),ease(2.756,3.862,time));
   freeHand.lerp(V(.612,.862,.354),ease(5.513,5.78,time));
  }else{
   freeHand.lerp(V(.095,1.056,.664),ease(-.721,-.126,time)*(1-ease(.03,.341,time)));
   freeHand.lerp(V(.236,.949,.54),ease(.882,1.166,time)*(1-ease(1.334,1.57,time)));
   freeHand.lerp(V(.5,.735,-.523),ease(1.535,1.784,time)*(1-ease(2.02,2.35,time)));
   freeHand.lerp(V(.30,.858,.136),ease(2.19,2.498,time));
   if(flourish)freeHand.lerp(V(.476,.792,-.189),flourish*ease(2.24,2.388,time)*(1-ease(2.407,2.702,time)));
  }
  if(lock)freeHand.set(.522,.88,.151);
  if(manual)freeHand.lerp(big?V(.44,.947,.119):V(.417,.831,.138),manual);
  left.lerp(local(freeHand),staged);
 }
 if(cover){
  right.set(-.215,.202+.025*pulse,.36);
  edge.set(-.05,-.084+.024*sin(.76*t),.98);
  left.set(.321,-.064,.108);
  hands=0;
 }
 // Hit height follows the move, never the evading opponent. The low
 // blade stays parallel to the floor while the shoulders roll through.
 const closeIn=a?ease(.094,.004,abs(age-a.hit)):0;
 const shoulder=V(-.268,.493,.008);
 if(dead){
  right.lerp(V(-.653,.102,.014),dead);
  left.lerp(V(.46,-.027,.057),dead);
  edge.lerp(V(-.887,-.47,0),dead);
  hands*=1-dead;
 }
 if(carry)right.lerp(flow.start.wrists[0],carry);
 if(lock&&bind.age<.11){
  const local=V(pose[7],pose[8],pose[9]).sub(pelvis.position);
  local.applyQuaternion(pelvis.quaternion.clone().multiply(body.quaternion).invert());
  right.lerp(local,1-staged);
 }
 let crossing;
 if(stop){
  const sign=contact.side,defence=clash?.defending;
  crossing=body.worldToLocal(contact.point.clone());
  const pos=defence?V(-.063-.24*sign,.362,.295):V(-.062+.229*sign,.525,.163);
  pos.y-=.072*give;pos.z+=.082*pushOff-.067*give;
  pos.x-=sign*(.074*give+.067*pushOff);
  if(defence&&clash.strong){pos.z+=.079;pos.y+=.075}
  // The edge can align with the spark immediately without teleporting
  // the grip to a new pose. Take the impact from the last solved wrist.
  if(clash&&flow.start)pos.lerp(flow.start.wrists[0],1-ease(0,.087,clash.age));
  // Keep contact between the guard and tip at both ends of attack range.
  const reach=pos.sub(crossing).clampLength(.37,big?2.066:1.326);
  right.lerp(reach.add(crossing),stop);hands=mix(hands,1,stop);
 }
 if(!lock&&!stop)outsideTunic(right,-1);
 right.sub(shoulder).clampLength(.202,.657).add(shoulder);
 if(a&&!counter&&!last&&!waiting){
  const aim=motion==='stab'?strike:closeIn;
  if(aim){
   const y=spin?.337:motion==='stab'?1.178:a.wave?.206:launch?.895:1.325;
   const z=finish?clamp(dist(p,b),1,1.39):clamp(dist(p,b),1.442,2.93);
   const local=V(0,(y-e.y)/scale,z/scale);
   if(thrust){
    // Keep the telegraph clear of the defender until the actual extension.
    local.lerp(V(-1.8/scale,2.29/scale,2.74/scale),1-ease(a.hit-.198,a.hit-.032,age));
   }
   if(finish)local.copy(rig.worldToLocal(b.model.head.localToWorld(V(-.1968,.2391,.1366))));
   rig.localToWorld(local);body.worldToLocal(local);
   edge.lerp(local.sub(right).normalize(),aim);
  }
 }
 // Keep both shoulders within reach of the tsuka. If the left hand
 // cannot reach at full extension, open it instead of stretching the arm.
 if(edge.lengthSq()<.00001)edge.set(0,0,1);
 edge.normalize();
 if(carry)arcToward(edge,flow.start.axis,carry);
 // Limit wrist speed as the guard changes sides. Leave the cutting arc,
 // exact bind and special interactions on their own authored timelines.
 if(flow.axis&&!counter&&!pose&&!finish&&!kneeling&&!e.enter&&!dead&&!heal&&!dash&&
    (!a||age<a.hit-.175||age>a.hit+.16)){
  const angle=edge.angleTo(flow.axis),step=(big?13.5:16.5)*dt;
  if(angle>step)arcToward(edge,flow.axis,1-step/angle);
 }
 if(crossing)arcToward(edge,crossing.sub(right).normalize(),stop);
 if(lock&&lock.release<1){
  const at=body.worldToLocal(bind.point.clone()),meet=right.clone(),axis=V();
  gripAt(meet,axis,at);
  right.lerp(meet,1-lock.release);arcToward(edge,axis,1-lock.release);
 }
 if(binding){
  const at=contact?.kind==='bind'?contact.point.clone():V(mix(p.x,b.x,.475),1.54,mix(p.z,b.z,.475));
  arcToward(edge,body.worldToLocal(at).sub(right).normalize(),binding);
 }
 if(last){
  const aim=ease(1.492,1.568,time)*(1-ease(1.579,1.652,time));
  if(aim){
   const chest=b.model.body.localToWorld(V(0,.436,.23));
   arcToward(edge,body.worldToLocal(chest).sub(right).normalize(),aim);
  }
 }
 const stored=big?0:ease(.39,.93,charge);
 clearFloor(body,right,edge,big?2.23:1.419-1.219*stored,dead,spin?strike:0);
 const handle=right.clone().addScaledVector(edge,-.161);
 shoulder.x=.268;
 if(!lock&&!stop)outsideTunic(left,1);
 const grasp=hands*(1-knee)*(1-ease(.656,.81,handle.distanceTo(shoulder)));
 left.lerp(handle,grasp);
 if(carry)left.lerp(flow.start.wrists[1],carry*(1-stop));
 if(lock)left.lerp(handle,1-lock.release);
 // Regripping is a reach, not a teleport. In a bind both palms still
 // reach the authored contact on the exact gameplay frame.
 if(limbs[1].elbowSet&&!lock&&!staged&&!cover&&!heal&&!counter&&!dead){
  const previous=limbs[1].fist.position;
  left.sub(previous).clampLength(0,dt*(a?6.1:4.7)).add(previous);
 }
 left.sub(shoulder).clampLength(lock?0:.185,.66).add(shoulder);
 const guide=!big&&guideSaya(m,noto,right,left,edge);
 const sheathed=guide?guide.inset:stored;
 flow.axis=edge;
 carrySword(m,right,left,edge,limbs[0].elbowSet?dt:null,guide);
 if(guide?.align){
  // Only roll the steel into the slot. The two bearing vectors do not
  // coincide until tip contact, and the fist must stay on the grip.
  const q=m.saya.quaternion;
  const around=new T.Quaternion().setFromUnitVectors(up.clone().applyQuaternion(q),edge);
  sword.quaternion.slerp(around.multiply(q),guide.align);
 }
 sword.scale.y=big?1.136:1;
 if(!big){
  const steel=sword.userData.steel;
  steel.visible=sheathed<.999;
  steel.scale.set(1-.48*sheathed,max(.001,1-sheathed),1);
  steel.position.y=.196*sheathed;
  enterSaya(steel,guide);
 }
 if(big){
  breakHorn(m,e,elapsed);
  sword.userData.surge.visible=!!e.phase&&!bladeWindow(a)&&!e.death;
 }else gauntlet(m,heal,crush,e.medAt||healAge>=.12);
 dressHands(m,heal,crush);
 if(guide?.holding)limbs[1].flex(mix(.82,.139,guide.holding));
 if(!big)mat.userData.mend.value=p.hurt?0:sat(p.mend*1.8);
 if(m.glow)m.glow.material.opacity=e.charge>=.621?.84+.13*sin(28*t):charge*.36;
 for(const [j,q] of m.plume.entries()){
  q.rotation.set(-.094-.157*walk-.11*strike-.14*sin(4*t+j*.57)-.074*e.y,.058*sin(4*t+j*.49)+.22*twist,.071*sin(j+3*t));
 }
 for(const {t:q,s,i} of m.tassets){
  q.rotation.set(.31*gait*s+.146*dip+.017*sin(t*6+i),-.127*twist,s*(.017+.125*walk+.21*dip+.047*commit));
 }
 // As the general folds, let the silk spill onto the paving instead of
 // carrying the normal upright wind animation around with the torso.
 const settle=big&&finalCut?.29*ease(2.935,3.526,time):0;
 streamScarves(m,t,max(walk,speed),strike,twist,settle,cover);
 rig.updateMatrixWorld(true);
}

// Recorded one-shots are decoded on the first gesture. Keep steel centered and spatialize movement.
const audioBus=(()=>{
 let ctx,bus,limiter,decoded,example=0;
 const clips={},playing=new Set(),lastPlayed={};let errors=0;
 function wake(){
  if(!window.AudioContext)return;
  if(!ctx){
   ctx=new AudioContext({latencyHint:'interactive'});
   bus=ctx.createGain();bus.gain.value=state.mute?0:.83;
   limiter=ctx.createDynamicsCompressor();
   limiter.threshold.value=-8;limiter.ratio.value=5;limiter.knee.value=6;
   limiter.attack.value=.003;limiter.release.value=.131;bus.connect(limiter);limiter.connect(ctx.destination);
   decoded=Promise.all(Object.entries(SOUNDS).map(async ([k,data])=>{
    const bytes=Uint8Array.from(atob(data),c=>c.charCodeAt(0));
    try{clips[k]=await ctx.decodeAudioData(bytes.buffer)}catch{errors++}
   }));
  }
  if(ctx.state==='suspended')ctx.resume().catch(()=>{});
 }
 function play(name,level=1,rate=1,user=null,preview=false){
  if(!ctx||!clips[name]||state.mute||!preview&&state.mode==='pause')return;
  const t=ctx.currentTime;
  if(t-(lastPlayed[name]??-1)<.026)return;
  lastPlayed[name]=t;
  let v=ctx.createGain(),src=ctx.createBufferSource(),pan=ctx.createStereoPanner();
  src.buffer=clips[name];src.playbackRate.value=rate;
  const d=user?dist(p,user):0;
  v.gain.value=level/(1+.092*max(0,d-3));
  if(d>.1)pan.pan.value=clamp(((user.x-p.x)*cos(cam.eye)+(user.z-p.z)*sin(cam.eye))*.128,-.67,.67);
  src.connect(v);v.connect(pan);pan.connect(bus);playing.add(src);
  src.onended=()=>playing.delete(src);src.start(t);return src;
 }
 function stop(){for(const src of playing)src.stop();playing.clear()}
 function mute(){state.mute=!state.mute;if(bus)bus.gain.setTargetAtTime(state.mute?0:.83,ctx.currentTime,.014)}
 async function preview(key){
  wake();await decoded;
  if(!ctx||state.mode!=='pause'||state.mute)return;
  if(key==='fracture')return play(key,.88,1.08,null,true);
  const rotation=key==='perfect'?example++%3:0;
  const [clip,level,rate]=strikeSample(key==='heavy'?'perfect':key,key==='heavy',rotation,0,true);
  return play(clip,level,rate,null,true);
 }
 return {wake,play,stop,mute,preview,clips,get errors(){return errors}};
})();
const sound=audioBus.play;
function strikeSample(kind,heavy,index,row,preview=false){
 const pitch=(a,b)=>preview?(a+b)*.5:rand(a,b);
 if(kind==='block')return ['dull',.46,pitch(.89,1)];
 if(kind==='boss')return ['turn',.77,pitch(.883,.933)];
 const chain=min(4,max(0,row-1));
 return [heavy?'perfect':['steelA','steelB','steelC'][index],(heavy?1.2:1.045)+chain*.044,pitch(.982,1.007)+chain*.029];
}
function steelSound(kind,heavy){
 sound(...strikeSample(kind,heavy,(state.parries+2)%3,state.row));
}

// Positions are on the courtyard plane. The animation and hit tests share a move clock.
const held=new Set(),press=new Set(),has=(...keys)=>keys.some(k=>held.has(k)),tap=(...keys)=>keys.some(k=>press.has(k));
const state={mode:'play',mute:false},cam={},waves=[];
let p,b;
// Each exchange has a readable lift, then the blade and sound cue share one clock.
const beats={
 // label, motion, time to edge, follow through, damage, pressure, reach, forward travel, side, weight
 feint:['虚月','feint',1.44,.438,14,30,3.09,2.02,-1,2],
 rake:['掠水','side',0.84,.244,8,16,2.81,1.5,1,1],
 turn:['回锋','side',0.84,.246,7,14,2.86,1.21,-1,1],
 quick:['追刃','cut',0.84,.18,6,13,2.73,1.12,1,1],
 crush:['沉岳','over',1.18,.532,16,34,3.16,2.19,1,2],
 answer:['震返','cut',0.94,.261,10,22,2.95,1.49,-1,1],
 draw:['拔浪','draw',1.12,.317,12,25,3.19,4.15,-1,2],
 iaido:['迟拔','draw',1.52,.492,14,33,3.29,3.88,-1,2],
 swift:['返斩','draw',1.18,.375,12,27,3.11,4.71,1,2],
 stab:['穿云','stab',1.16,.435,17,37,3.18,5.15,1,2],
 low:['断足','low',1.18,.386,14,28,3.28,1.08,-1,2],
 vault:['撼潮','vault',1.36,.617,17,37,3.44,6.44,1,2],
 backswing:['折返','side',0.84,.239,9,16,2.94,1.58,-1,1],
 storm:['潮生','over',1.32,.623,17,36,3.3,2.15,1,2],
};
const combos={
 bind:['拼刀','crush'],
 lure:['藏锋','iaido'],
 swallow:['燕返','swift','turn'],
 surge:['怒潮','storm','rake','turn','crush'],
 guillotine:['摧城','crush','feint','low'],
 undertow:['暗流','feint','backswing','low'],
 pair:['合击','rake','turn'],
 exchange:['迎刃','answer','turn'],
 skirt:['擦身','rake'],
 wave:['潮汐','storm'],
 stab:['穿云','stab'],
 low:['断足','low'],
 open:['试刀','rake','turn'],
 cut:['断潮三叠','rake','turn','crush'],
 riposte:['振刀','answer','turn'],
 breakGuard:['破军','rake','crush','low'],
 pierce:['潜流','turn','stab'],
 pursuit:['逐影','draw','backswing'],
 float:['伏波','low'],
 leap:['踏浪','vault','low'],
 tempest:['潮汐','storm'],
 torrent:['惊涛','draw','backswing','stab'],
 final:['断潮','rake','turn','low','storm']
};
const stats={slash:[.136,.32,16,13,2.45],second:[.16,.34,19,16,2.51],third:[.238,.5,28,24,2.75],
 heavy:[.287,.57,32,29,2.81],quickdraw:[.159,.52,47,39,3.09],riposte:[.137,.413,37,33,3.24],
 returnCut:[.178,.51,42,22,3.42],fall:[.149,.397,24,21,2.73],chase:[.143,.357,22,17,2.69],shadow:[.199,.58,53,49,4.23]};
function resetDuel(){
 resetFracture(b.model);state.bind=null;state.bindWins=0;
 audioBus.stop();resetFX();clearInk();held.clear();press.clear();waves.length=0;
 Object.assign(state,{mode:'play',rehearsal:false,zan:null,seal:0,cuts:0,started:false,t:0,wallTime:0,fade:0,freeze:0,slow:0,flash:0,shake:0,hit:0,clang:0,
  text:'',seconds:0,priority:0,lock:true,startedAt:0,hitsTaken:0,parries:0,row:0,best:0,counters:0,blocks:0,turns:0,breaks:0,brokenLamps:0,
  drill:"",attempts:0,dodges:0,evadeCuts:0,surfs:0,flanks:0,timing:null,lastHit:null,feedback:"",coach:0,intro:0,finish:0,delay:0,contact:null,clash:null,phaseT:0,score:0,round:0,responded:0,stomps:0,openings:0,finalBlow:0});
 Object.assign(cam,{yaw:0,eye:0,pitch:.175,angle:.158,offset:.93,zoom:4.58,length:4.58,rise:0,viewSide:0,manual:0,cin:0,pinShot:null});
 for(const unit of [p,b]){
  const boss=unit===b;
  Object.assign(unit,{x:boss?.12:-.8,z:boss?-2.66:4.24,yaw:boss?0:PI,y:0,vy:0,hp:boss?258:100,maxHp:boss?258:100,
   stance:0,cap:boss?290:100,postWait:0,breakT:0,guard:false,flash:0,stun:0,stagger:0,blockT:0,inv:0,impact:0,deflect:0,
   a:null,run:false,speed:0,dir:boss?0:PI,phase:0,hurt:0,crouch:false,walkCycle:0,jumps:0,stepT:0,air:false,land:0,
   driftX:0,driftZ:0,turn:0,evade:0,roll:0,death:0,charge:0,bladeSide:1,pose:null,poseAge:0});
  const m=unit.model;m.rig.visible=true;m.flow=null;m.guard=0;m.move=0;m.bend=0;m.bank=0;m.kneel=0;m.charge=0;
 }
 Object.assign(p,{parry:0,guardSpam:0,repeats:0,surge:0,smokeCD:0,shade:0,evadeCD:0,jumpGate:0,
   combo:0,comboT:0,chain:0,focus:0,hits:0,hitT:0,heal:2,checkSwing:false,drink:0,medAt:0,mend:0,bufR:0,stepIn:0,skirt:0,returnWindow:0,returnSide:1,stompQueued:0,punish:0,perfect:false,
   bufJ:0,bufL:0,bufE:0,bufK:0,bufZ:0,bufF:0,bufD:0,release:false,stomp:0,vaultT:0,footMark:null,parrySide:1});
 Object.assign(b,{cd:.66,seq:[],title:'',move:'',step:0,serial:0,blocks:0,lastGuard:0,ready:0,backHop:0,retreat:0,exposed:0,
   nextImpact:0,chaseHeal:0,guardTime:0,waiting:0,chainPerfect:0,aggro:false,cycle:0,landings:0,pattern:0,replies:0,enter:0,burstCD:0,lastPlan:'',lungeCD:0,armor:0,sidestep:0,sideSign:1,route:null});
 for(const light of beacons)light.up=true;
 $('panel').hidden=true;document.body.classList.remove('dead');
}
function say(message,time=.66,priority=1){
 if(state.seconds>.055&&priority<state.priority)return;
 state.seconds=time;state.priority=priority;state.text=message;
}
function pauseHit(amount=.052,force=.04){
 state.freeze=max(state.freeze,amount);state.shake=max(state.shake,force);
}
function gain(v){p.focus=min(100,p.focus+v)}
function push(e,angle,force){e.driftX+=force*sin(angle);e.driftZ+=force*cos(angle)}
function spread(e,x,z){
 const d=hypot(x,z)||.01,r=min(d,RADIUS);
 e.x=x*r/d;e.z=z*r/d;
}
const lampAt=(e,margin=0)=>beacons.find(l=>l.up&&dist(l,e)<.92+margin);
function move(e,dx,dz,smash=false){
 const n=max(1,Math.ceil(hypot(dx,dz)/.135));
 for(let k=0;k<n;k++){
  spread(e,e.x+dx/n,e.z+dz/n);
  const obstacle=lampAt(e,e===b?.132:0);
  if(!obstacle||e===p&&p.y>1.8)continue;
  if(smash&&e===b){shatter(obstacle);return}
  const a=yawTo(obstacle,e),r=e===b?1.052:.921;
  spread(e,obstacle.x+sin(a)*r,obstacle.z+cos(a)*r);
 }
}
function shatter(obstacle){
 obstacle.up=false;state.brokenLamps++;
 flashAt(obstacle,1.31,0xff9137,38,1.64);
 sound('fracture',.84,.76);pauseHit(.111,.087);
 vulnerable(1.68);b.stun=1.08;b.hurt=.47;b.driftX=b.driftZ=0;
 p.punish=1.34;say('撞灯失衡',1.02,3);state.slow=.32;addPost(b,59);
}
function travel(e,a,l,crash=false){move(e,sin(a)*l,cos(a)*l,crash)}
function lineFree(u,v,clearance=.55){
 const dx=v.x-u.x,dz=v.z-u.z,l=dx*dx+dz*dz||1;
 return !beacons.some(t=>{
  if(!t.up)return false;
  const f=sat(((t.x-u.x)*dx+(t.z-u.z)*dz)/l);
  return hypot(u.x+f*dx-t.x,u.z+f*dz-t.z)<clearance;
 });
}
function spaceUnits(){
 if(p.evade>0||p.vaultT>.146||p.a?.kind==='finish'||b.death>0||p.y>1.54||b.y>1.47)return;
 const gap=1.325-dist(p,b),a=yawTo(p,b);
 if(gap>0){
  travel(b,a,gap*.42);travel(p,a+PI,gap*.69);
 }
}
function timer(e,keys,dt){for(const k of keys)e[k]=max(0,e[k]-dt)}
const common=['postWait','stun','blockT','stagger','inv','impact','flash','hurt','deflect','land','turn','stepT','roll'];
function maintain(e,dt){
 timer(e,common,dt);
 if(e.breakT>0){
  e.breakT=max(0,e.breakT-dt);
  if(!e.breakT){e.stance=e.cap*(e===p?.25:.52);e.postWait=.63;if(e===b){b.cd=.61;b.exposed=0;b.retreat=.3}}
 }else if(!e.a&&!e.stun&&!e.postWait&&e.y<=0){
  const rate=e===p?(e.guard?44:19):(e.phase?12:10);
  e.stance=max(0,e.stance-dt*rate*(.12+.88*e.hp/e.maxHp));
 }
 if(abs(e.driftX)+abs(e.driftZ)>.02){
  move(e,e.driftX*dt,e.driftZ*dt);e.driftX*=Math.exp(-10.7*dt);e.driftZ*=Math.exp(-10.7*dt);
 }
 if(e.pose)e.poseAge+=dt;
}
function stopAction(e){
 e.a=null;e.guard=false;e.charge=0;e.speed=0;e.run=false;e.blockT=0;
 if(e===p){e.parry=0;e.drink=0;e.bufR=0;e.bufZ=0;e.bufE=0;e.stepIn=0;e.returnWindow=0;e.skirt=0;e.stompQueued=0;e.bufL=0;e.bufJ=0;e.bufK=0;e.comboT=0;e.bufD=0}
 else{b.backHop=0;b.route=null;b.sidestep=0;b.seq=[];b.ready=0;b.nextImpact=0;b.blocks=0;b.retreat=0;b.y=0;b.enter=0}
}
function vulnerable(t){
 stopAction(b);b.exposed=t;b.cd=t+.114;b.stagger=.278;
}
function addPost(e,v){
 if(e.breakT||state.finish||p.a?.kind==='finish')return;
 e.postWait=e===p?1:2.08;
 e.stance=clamp(e.stance+v,0,e.cap);
 if(state.drill){if(e.stance>=e.cap)e.stance=0;return}
 if(e.stance<e.cap)return;
 stopAction(e);e.breakT=e===b?3.85:1.035;e.stun=0;e.stagger=0;
 flashAt(e,1.16,0xff7a27,35,1.36);pauseHit(.109,.073);state.slow=.28;
 if(e===b){
  b.hp=max(1,b.hp);state.breaks++;b.inv=0;b.exposed=0;p.punish=0;
  if(p.a?.did)p.a=null;
  sound('fracture',.88,1.08);say('破势',.78,4);
 }else{
  sound('knock',.91,.74);state.row=0;state.hit=.54;
  say('架势崩溃',.94,4);
 }
}
function registerHit(){
 p.hits=p.hitT>0?p.hits+1:1;p.hitT=1.86;state.score++;
}
function slamWave(){
 const wave={x:b.x+sin(b.yaw)*1.34,z:b.z+cos(b.yaw)*1.34,age:0,r:.33,max:12.4,hit:false};
 waves.push(wave);waveFX(wave);
 flashAt(wave,.1,0x74d9ff,25,1.72);sound('thunder',.79,1.15);state.shake=.084;
}
function recordTiming(a,result,tip=''){
 if(!state.drill)return;
 const r=a?.reaction;
 if(r){
  const ms=Math.round(abs(r.after)*1000);
  if(!tip)tip=(r.after<0?'亮刀前 ':'亮刀后 ')+ms+' 毫秒';
 }else if(!tip)tip='等待下一次刀光';
 state.timing={result,tip};
}
function feedback(text,seconds=1.18){
 state.feedback=text;state.coach=seconds;
}
function hurtPlayer(damage,post,angle,src=b.a){
 if(p.inv>0||p.a?.kind==='finish'||state.finish)return;
 if(!state.drill){
  const id=src?.id||'storm',lesson=forms.includes(b.move)&&b.move!=='leap'?'forms':id==='storm'?'wave':id==='stab'||id==='low'?(b.move==='leap'?'leap':id):id==='vault'?'leap':id==='answer'?'exchange':'pair';
  state.lastHit={id,lesson,early:b.a?.early||false,spam:p.repeats>=2&&p.guardSpam>0};
  p.hp=max(0,p.hp-damage);state.hitsTaken++;
 }
 stopAction(p);
 p.hurt=.32;p.stun=.179;p.inv=.86;p.crouch=false;p.punish=0;p.flash=.127;p.hitT=0;
 push(p,angle,damage>.18*100?5.7:3.31);
 state.hit=.62;state.row=0;flashAt(p,1.21,0xe96a2e,17,.95);
 sound('hit',.72,.754);pauseHit(.058,.068);
 if(!p.hp){
  state.finish='loss';state.delay=1.18;p.death=.001;state.slow=.42;stopAction(b);return;
 }
 addPost(p,post);
}
function updateWaves(dt){
 for(let i=waves.length-1;i>=0;i--){
  const w=waves[i];
  w.age+=dt;w.r=.33+max(0,w.age-.19)*9.25;
  if(!w.hit&&w.age>.19&&dist(p,w)<=w.r+.18){
   w.hit=true;
   if(state.drill==='wave'||state.drill==='forms'){
    state.attempts++;recordTiming(null,p.y>.294?'越浪成功':'未跳过',p.y>.294?'空中可接下劈':'等浪头接近再跳');
   }
   if(p.y>.294){w.cleared=true;gain(12);state.surfs++;say('越浪',.55);p.punish=.7}
   else if(!p.shade&&!p.inv&&!state.finish){
     if(b.move==='surge'&&b.a?.wave)b.seq=[];
     hurtPlayer(11,13,yawTo(w,p),null);
    }
  }
  if(w.r>w.max)waves.splice(i,1);
 }
}
// The backstep is chosen before the draw. It cannot turn or grow if chased.
const HOP_TIME=.52;
function setRetreat(){
 const axis=yawTo(p,b),limit=clamp(4.25-dist(p,b),.64,2.14);
 let stride=0;
 for(let i=1;i<=14;i++){
  const sample=finishMark(b,axis,limit*i/14);
  if(hypot(sample.x,sample.z)>RADIUS-.12||lampAt(sample,.19))break;
  stride=limit*i/14;
 }
 if(stride<.49)return; // A cornered general has to draw from a standstill.
 b.hopAxis=axis;b.hopReach=stride;b.backHop=HOP_TIME;b.ready=1;b.cd=.055;
 b.driftX=b.driftZ=0;b.speed=0;skid(b.x,b.z,sin(axis),cos(axis));
 sound('wind',.34,1.31,b);
}
function backstep(dt){
 const before=1-b.backHop/HOP_TIME;
 b.backHop=max(0,b.backHop-dt);
 const u=1-b.backHop/HOP_TIME;
 travel(b,b.hopAxis,b.hopReach*(smooth(u)-smooth(before)));
 b.y=.329*sin(PI*u);b.dir=b.hopAxis;
 if(!b.backHop){b.y=0;b.cd=.065;skid(b.x,b.z,sin(b.hopAxis),cos(b.hopAxis),true);sound('land',.31,1.04,b)}
}
const forms=['cut','swallow','leap','lure','surge'];
function trainingPlan(){
 return state.drill==='forms'?forms[b.pattern++%forms.length]:state.drill;
}
function plan(key){
 const [name,...moves]=combos[key];
 // The landing stance is chosen before take-off, independent of the player's input.
 if(key==='leap'&&(b.phase||state.drill==='leap'||state.drill==='forms')){
  const even=b.landings++%2===0;
  if(state.drill?!even:even)moves[1]='stab';
 }
 b.seq=moves;b.nextImpact=0;b.title=name;b.move=key;b.step=0;b.chainPerfect=0;b.lastPlan=key;b.blocks=0;
 b.exposed=0;b.ready=0;b.stagger=0;b.guard=false;
 if(key==='swallow')setRetreat();
}
function beginBeat(){
 const id=b.seq.shift(),[name,motion,span,rec,dmg,load,reach,advance,side,weight]=beats[id];
 // Follow-up impacts are spaced from the last contact, including the freeze.
 // A parry and an ordinary block should lead into the same next beat.
 const hit=b.nextImpact?max(span-.052,b.nextImpact-state.wallTime):span;
 b.nextImpact=0;
 const danger=motion==='stab'||motion==='low';
 const angle=yawTo(b,p),d=dist(b,p);
 const leap=motion==='vault';
 const tar=min(advance,max(.13,d-(motion==='stab'?1.45:leap?1.61:1.815)));
 b.step++;b.serial++;b.yaw=angle;b.speed=0;b.guard=false;b.stun=0;b.retreat=0;b.blockT=0;
 b.a={name,id,kind:'boss',motion,age:0,hit,len:hit+rec,side,weight,reach,dmg,load,advance,tar,danger,leap,passed:0,
  wind:0,did:false,commit:leap?.41:danger?.59:id==='crush'?.57:.68,sent:false,track:angle,wave:id==='storm'};
 b.dir=angle;b.bladeSide=side;
 if(danger||weight===2)sound('draw',.32,danger?.91:.675,b);
 if(leap)sound('wind',.22,1.13,b);
}
// Signal and input timing are both measured relative to the same moment of impact.
const DANGER_LEAD=1.02,GUARD_WINDOW=.44,THRUST_WINDOW=.50,SWEEP_WINDOW=.56,WAVE_WINDOW=.445;
function attackCue(a){
 return a.wave?WAVE_WINDOW:a.motion==='low'?SWEEP_WINDOW:a.motion==='stab'?THRUST_WINDOW:GUARD_WINDOW;
}
function bladeWindow(a){
 if(!a||a.did||state.finish)return false;
 return a.hit-a.age<=attackCue(a);
}
function choosePlan(d){
 b.cycle++;
 if(state.drill)return trainingPlan();
 if(b.cycle===1)return b.phase?'tempest':d>5.2?'pursuit':'open';
 if(b.chaseHeal&&d>3.15){b.chaseHeal=0;return b.phase?'torrent':'pursuit'}
 if(d>5.36)return b.lastPlan==='leap'?'pursuit':'leap';
 if(b.guardTime>1.1&&b.lastPlan!=='breakGuard'){
  b.guardTime=0;
  return 'breakGuard';
 }
 if(p.charge>.32&&b.lastPlan!=='pierce')return 'pierce';
 const moves=b.phase?['leap','surge','swallow','undertow','leap','cut','lure','torrent','guillotine']:['leap','pierce','cut','swallow','lure','float','breakGuard','pursuit'];
 let key=moves[b.pattern++%moves.length];if(key===b.lastPlan)key=moves[b.pattern++%moves.length];
 return key;
}
// When the player keeps attacking into a guard, vary the reply and the defence it asks for.
function counterPlan(){
 if(state.drill)return trainingPlan();
 if(b.phase&&b.cycle===0){b.cycle++;return 'tempest'}
 const replies=b.phase?['leap','surge','swallow','undertow','leap','lure','guillotine']:['riposte','leap','swallow','pierce','float','lure','cut'];
 let pick=replies[b.replies++%replies.length];
 if(pick===b.lastPlan)pick=replies[b.replies++%replies.length];
 return pick;
}
function finishBeat(result){
 const a=b.a;
 if(!a)return;
 b.pose=a;b.poseAge=0;
 b.a=null;b.y=0;
 const clean=result==='perfect',blocked=result==='block';
 if(clean){b.chainPerfect++;b.stagger=a.weight===2?.31:.18}
 else b.chainPerfect=0;
 // Two deflections knock him out of a longer string. When a hit connects,
 // he has to reset his stance as well, leaving room for the player to recover.
 if(b.chainPerfect>=2||result==='hit')b.seq=[];
 if(b.seq.length){
  if(clean||blocked){
   const next=beats[b.seq[0]];
   const rest=next[9]===2?.356:.24;
   b.nextImpact=state.wallTime+next[2]+rest;
   b.cd=rest-(clean?(a.weight===2?.154:.082):.028);
  }else b.cd=a.wave?.68:.26;
  // A jumping counter on the wave can interrupt the follow-up.
  if(a.wave){b.exposed=.66;b.stagger=.29}
  b.ready=1;
  if(clean)say(['low','stab'].includes(b.seq[0])?'弹开 · 看变招':'弹开 · 再接一刀',.63,2);
  return;
 }
 if(clean){
  b.exposed=1.6;p.punish=1.54;b.cd=1.87;b.stagger=.6;state.openings++;
  say(b.chainPerfect>=2?'连弹 · 破绽':'弹开 · 破绽',.84,2);
 }else{
  b.exposed=result==='miss'?1.04:blocked?.79:.43;
  b.cd=result==='hit'?1.36:b.exposed+.48;
  if(blocked)say('挡住 · 可反击',.57,2);
 }
 b.retreat=0;b.blocks=0;b.ready=0;
}
function footCounter(){
 if(!b.a)return;
 recordTiming(b.a,'踏刃');
 if(!b.a.counted)state.attempts++;
 p.a=null;p.stun=0;p.evade=0;p.inv=.485;p.yaw=yawTo(p,b);p.evadeCD=.28;p.roll=.371;p.punish=1.51;
 p.bufD=0;p.stepIn=0;p.bufJ=p.bufK=p.bufZ=p.parry=0;p.charge=0;p.crouch=false;p.guard=false;
 travel(p,p.yaw,max(0,dist(p,b)-1.51));b.yaw=yawTo(b,p);
 vulnerable(1.57);b.stun=.78;b.stagger=.46;
 // A step counter saves the streak without counting as a blade deflection.
 state.counters++;
 feedback('踏刃成功 · 立即还击');
 gain(21);registerHit();
 footImpact(false);state.slow=.255;say('踏刃',.69,3);addPost(b,62);
 if(state.lock&&!reducedMotion&&!b.breakT){
  cam.pinShot={start:state.wallTime,axis:p.yaw,mark:p.footMark.clone()};
 }
}
function connectBeat(a){
 const d=dist(b,p),arc=cos(yawTo(b,p)-b.yaw),low=a.motion==='low',stab=a.motion==='stab';
 const facing=cos(yawTo(p,b)-p.yaw)>-.24;
 if(a.wave){slamWave();return}
 if(a.leap||a.id==='crush'){sound('knock',.44,.79,b);groundHit(b,b.yaw)}
 const onLine=d<=a.reach&&arc>=(low?-.63:stab?.74:a.motion==='over'?.57:.012)&&lineFree(p,b);
 // A missed lunge can still strike a stone lamp with the last part of the blade.
 if(a.weight===2&&(!onLine||p.evade&&cos(p.dashAngle-yawTo(p,b))<.56)){
  const lamp=beacons.find(l=>l.up&&dist(l,b)<a.reach+.45&&cos(yawTo(b,l)-b.yaw)>.82&&abs(sin(yawTo(b,l)-b.yaw))*dist(l,b)<.869);
  if(lamp){shatter(lamp);return}
 }
 // Test the threatened position at dodge start. A well-timed lateral step
 // often leaves the strike volume entirely, which is exactly what earns the cut.
 if(!a.danger&&p.skirt===b.serial&&p.evade>0&&!p.perfect&&d<4.96&&lineFree(p,b)){
  if(!a.counted){a.counted=true;state.attempts++}
  p.perfect=true;state.dodges++;recordTiming(a,'侧闪成功');gain(12);p.skirt=0;p.stepIn=0;
  b.pose=a;b.poseAge=0;vulnerable(1.14);
  b.stagger=.37;p.yaw=yawTo(p,b);p.evade=min(p.evade,.071);
  p.inv=.22;p.returnWindow=p.punish=1.08;p.checkSwing=true;
  state.slow=.202;state.coach=0;
  skid(p.x,p.z,sin(p.dashAngle),cos(p.dashAngle),true);
  sound('wind',.54,1.27,p);say('擦身 · 回斩',.65,2);return;
 }
 if(!onLine)return;
 if(!a.counted){a.counted=true;state.attempts++}
 if(stab&&p.evade>0&&p.stepIn===b.serial){footCounter();return}
 if(low&&p.y>.313){
  recordTiming(a,'跃过横劈');gain(14);p.stomp=.54;registerHit();b.chainPerfect++;say('跃避',.47);
  if(p.stompQueued===b.serial&&canStomp())jump();
  p.stompQueued=0;return;
 }
 if(p.evade>0&&!low&&!p.perfect){
  p.perfect=true;state.slow=.174;gain(13);say('闪身',.42);p.punish=.644;return;
 }
 if(p.shade>0||p.a?.kind==='finish'||p.inv>0||p.y>(low?.365:stab?1.34:2.28))return;
 if(facing&&p.guard&&p.parry>0&&!low){
  p.parry=0;p.stance=max(0,p.stance-6);p.postWait=.18;p.inv=.105;p.deflect=.237;p.parrySide=a.side;
  state.coach=0;state.parries++;recordTiming(a,'精准弹刀');state.row++;state.best=max(state.best,state.row);gain(12+a.weight*3);registerHit();
  contact('perfect',a.weight===2,a.side,1.55);
  push(b,b.yaw+PI,a.weight===2?4.16:1.47);push(p,b.yaw,a.weight===2?1.99:.64);
  say(state.row>1?'连弹  '+state.row:'弹刀',.405);
  finishBeat('perfect');
  if(stab&&!b.breakT)say('弹开突刺 · 破绽',.74,2);
  addPost(b,(a.weight===2?34:23)+min(6,state.row*1.2));return;
 }
 state.row=0;
 if(facing&&p.guard&&!a.danger){
  recordTiming(a,'普通格挡',a.early?'举刀过早，亮刀再按':'每刀松开后再点一次');
  feedback('普通格挡 · 刀光亮起再点一次',.72);
  contact('block',false,a.side,1.41);p.blockT=.164;p.inv=.121;state.blocks++;
  push(p,b.yaw,a.weight===2?5.22:2.59);gain(2);a.blocked=true;
  addPost(p,a.load);
  finishBeat('block');return;
 }
 feedback(low?'下段横劈 · 绯光亮起按空格':stab?(a.early||p.guard?'突刺穿透格挡 · 红光时再点一次':'突刺 · 红光时点右键或 Shift'):a.early?'举刀太早 · 等刀光再点右键':'没接住 · 闪金光就点右键',1.37);
 recordTiming(a,'未接住',low?'等绯光再跳':p.repeats>=2&&p.guardSpam?'连续点按过快':a.early?'举刀过早，亮刀再按':stab?'亮红光再踏刃或弹刀':'亮金光时点一次右键');
 a.landed=true;hurtPlayer(a.dmg,a.load*.38,b.yaw);
 if(b.a)finishBeat('hit');
}
function progressBeat(dt){
 const a=b.a;a.age+=dt;const t=a.age/a.hit;
 if(t<a.commit&&p.shade<=0){
  b.yaw=turn(b.yaw,yawTo(b,p),14.39,dt);
  a.tar=min(a.advance,max(.06,dist(b,p)+a.passed-(a.leap?1.58:1.732)));
 }
 let u=['swift','iaido'].includes(a.id)?smooth(sat(1-(a.hit-a.age-.032)/.368)):a.leap?smooth(sat((t-.117)/.838)):smooth(sat((t-(a.motion==='stab'?.696:.517))/(a.motion==='stab'?.279:.472)));
 let l=max(0,u*a.tar-a.passed);
 if(l>0&&t<1){
  a.passed+=l;travel(b,b.yaw,l,a.leap||['draw','stab','over'].includes(a.motion));if(!b.a)return;
 }
 b.speed=0;
 if(a.leap)b.y=sin(PI*sat((t-.128)/.854))*2.667;
 if(!a.did&&a.motion==='stab'&&p.stepIn===b.serial&&p.evade>0&&a.hit-a.age<.14&&dist(b,p)<2.16&&lineFree(b,p)&&cos(yawTo(b,p)-b.yaw)>.69){
  footCounter();return;
 }
 if(!a.sent&&bladeWindow(a)){
  a.sent=true;
  const pitch=a.motion==='stab'?1.39:a.motion==='low'?.55:a.weight===2?.754:1.06;
  sound('slash',a.weight===2?.62:.47,pitch,b);
 }
 if(!a.did&&a.age>=a.hit){
  a.did=true;connectBeat(a);if(!b.a)return;
 }
 if(a.age>=a.len)finishBeat(a.landed?'hit':a.blocked?'block':'miss');
}
// Commit to an arc around the spot where the blades met. It is sampled once so
// dodging away cannot drag Duoqi across the courtyard or around a stone lamp.
const SIDE_TIME=.56;
function flankPosition(r,t){
 const angle=r.from+r.arc*t,rad=r.radius+.34*t;
 return {x:r.x+sin(angle)*rad,z:r.z+cos(angle)*rad};
}
function tryFlank(){
 const d=dist(p,b);
 if(d>3.75||!lineFree(p,b)||p.shade||p.breakT)return false;
 const prefer=state.flanks%2?1:-1;
 for(const side of [prefer,-prefer]){
  const route={x:p.x,z:p.z,radius:d,from:yawTo(p,b),arc:side*min(.91,2.09/d),stride:0};
  let ok=true;
  for(let k=1;k<=9;k++){
   const next=flankPosition(route,k/9);
   if(lampAt(next,.2)||hypot(next.x,next.z)>RADIUS-.16||!lineFree(p,next)){ok=false;break}
  }
  if(!ok)continue;
  state.flanks++;b.route=route;b.sideSign=side;b.sidestep=SIDE_TIME;
  b.ready=1;b.cd=0;b.driftX=b.driftZ=0;
  return true;
 }
 return false;
}
function advanceFlank(dt){
 const r=b.route;
 b.sidestep=max(0,b.sidestep-dt);
 const u=sat(1-b.sidestep/SIDE_TIME),t=smooth(sat((u-.14)/.8));
 const next=flankPosition(r,t),dx=next.x-b.x,dz=next.z-b.z;
 b.dir=atan2(dx,dz);b.speed=min(7.9,hypot(dx,dz)/dt);
 move(b,dx,dz);b.yaw=turn(b.yaw,yawTo(b,p),23,dt);
 if(u>.18+r.stride*.32&&r.stride<3){
  if(!r.stride)sound('wind',.29,1.13,b);
  skid(b.x,b.z,sin(b.dir),cos(b.dir));r.stride++;
 }
 if(!b.sidestep){b.route=null;b.speed=0;b.cd=.068}
}
function bossBrain(dt){
 if(state.intro>0){b.speed=0;b.guard=true;b.yaw=yawTo(b,p);return}
 b.guardTime=p.guard&&!p.parry?min(2,b.guardTime+dt):max(0,b.guardTime-dt*2.2);
 if(b.breakT||b.stun||p.a?.kind==='finish')return;
 if(b.a){progressBeat(dt);return}
 const d=dist(b,p),theta=yawTo(b,p);
 b.speed=0;b.yaw=turn(b.yaw,theta,11.7,dt);
 if(b.route){advanceFlank(dt);return}
 if(b.backHop){backstep(dt);return}
 if(p.shade>0){b.guard=false;return}
 if(b.ready){
  if(!b.cd){beginBeat();b.a.returning=true}
  return;
 }
 b.guard=!b.exposed&&!b.stagger&&!b.enter;
 if(b.exposed>0||b.enter>0)return;
 // In the exchange lesson, the player always takes the initiative.
 if(state.drill==='exchange'){
  if(d>2.45){b.dir=theta+(lineFree(b,p)?0:1.14);b.speed=2.77;travel(b,b.dir,b.speed*dt)}
  return;
 }
 if(b.chaseHeal&&d>3.15&&lineFree(b,p)&&!state.drill)b.cd=min(b.cd,.24);
 if(!b.cd&&state.drill&&d>2.71){
  b.dir=theta+(lineFree(b,p)?0:1.3);b.speed=3.53;travel(b,b.dir,dt*b.speed);return;
 }
 if(!b.cd&&(b.chaseHeal&&d>3.15||d<3.51||d>5.21||b.waiting>.51)){
  b.waiting=0;plan(choosePlan(d));
  if(b.backHop)return;
  if(!state.drill&&['pierce','undertow'].includes(b.move)&&tryFlank())return;
  beginBeat();return;
 }
 if(b.cd<=0)b.waiting+=dt;
 const step=d>3.08?1:0,back=b.retreat>0||d<1.514;
 let angle=theta+(back?PI+(b.cycle%2?.67:-.67):step?0:b.cycle%2?1.57:-1.57);
 const pace=back?3.2:step?3.67:.914;
 if(b.cd>.03&&b.stagger<=0&&!b.blockT||step&&!b.cd){
  if(!lineFree(b,p))angle+=1.37;
  b.dir=angle;b.speed=pace;travel(b,angle,dt*pace);
 }
}

// The last posture break opens an untimed, explicit input gate. Keep
// environmental motion ticking at a different rate from the kneeling pose.
// Only the second deathblow has a run-through, kneeling return and ink hold.
// Absolute contact times keep the sword, pose, cut to red and sound in sync.
const FINAL_HIT=1.57,NOTO_START=2.25,NOTO_CLOSE=3.20,INK_HOLD=.36,SEAL_DURATION=2.85;
const SNAP_AT=NOTO_START+NOTO_CLOSE,HOLD_AT=SNAP_AT+INK_HOLD;
function notoTime(){return p.a?.last?p.a.age-NOTO_START:-10}
function inkTime(){return p.a?.last?min(INK_HOLD,p.a.age-SNAP_AT):-10}
function readyToExecute(){
 return b.breakT>0&&!p.air&&!p.breakT&&!p.stun&&p.a?.kind!=='finish'&&dist(p,b)<=3.52&&lineFree(p,b);
}
function canFinish(){
 if(!b.phase)return readyToExecute();
 return !!state.zan&&state.zan.age>=.28&&!state.zan.armed&&!state.zan.flow;
}
function downbeat(){
 const axis=yawTo(p,b);
 state.zan={age:0,life:0,armed:false,grip:0,axis,
   px:p.x,pz:p.z,move:clamp(dist(p,b)-2.53,-1.4,1.17),
   eye:camera.position.clone(),focus:camera.getWorldDirection(V()).multiplyScalar(max(2,dist(camera.position,p))).add(camera.position),lens:camera.fov};
 for(const e of [p,b]){
  stopAction(e);e.driftX=e.driftZ=e.stagger=e.impact=e.deflect=e.hurt=e.blockT=e.land=e.flash=0;e.pose=null;
 }
 p.evade=p.vaultT=p.roll=p.stomp=p.shade=p.mend=p.crouch=p.punish=0;
 p.yaw=axis;b.yaw=axis+PI;state.lock=true;
 state.contact=null;state.clang=state.seconds=state.coach=state.shake=state.hit=state.slow=0;
 waves.length=0;press.clear();
}
// Mouse travel is measured in CSS pixels. A flick commits one cut; a
// reversal can buffer the next one. Holding a button never swings for you.
const BLADE_TIME=3.6;
function enterBlade(z){
 z.flow={age:0,duration:BLADE_TIME,stroke:null,serial:0,hits:0,
  mx:0,my:0,dx:1,dy:0,travel:0,lastMove:-1,buffer:null,stop:0,
  x:p.x,z:p.z,edges:[],frozen:false,hitT:-1};
 state.contact=null;state.clang=0;
 sound('wind',.72,.71);sound('draw',.66,1.18);
}
function traceBlade(mx,my){
 const f=state.zan?.flow;
 if(!f||state.mode!=='play'||!isFinite(mx+my)||f.age>f.duration-.211||!(mx||my))return;
 const len=hypot(mx,my),nx=mx/len,ny=my/len;
 if(f.age-f.lastMove>.106||f.mx*nx+f.my*ny<0){f.mx=0;f.my=0}
 f.lastMove=f.age;f.mx+=mx;f.my+=my;
 const amount=hypot(f.mx,f.my);
 if(amount<2.6)return;
 f.dx=f.mx/amount;f.dy=f.my/amount;
 const threshold=clamp(innerHeight*.026,13,27);
 if(amount<threshold)return;
 const a=f.stroke,angle=a?f.dx*a.dx+f.dy*a.dy:-1;
 // Combine high-frequency samples belonging to the same stroke.
 if(!a||angle<.58||a.age>.29){
  f.buffer={dx:f.dx,dy:f.dy,age:f.age};
 }
 f.mx=f.my=0;
}
function bladeHit(f,a){
 a.hit=true;f.hits++;state.cuts=f.hits;f.stop=.034;f.hitT=f.age;
 shearArmor(b.model,a,f.hits);
 if(f.hits===2||f.hits===5||f.hits===8)sound('fracture',.46,.81+.05*f.hits);
 const pt=b.model.body.localToWorld(V(0,.393,.227));
 f.edges.push({point:pt,time:f.age,dx:a.dx,dy:a.dy});
 const v=V(a.dx,-a.dy,0).applyQuaternion(camera.quaternion);
 for(let i=0;i<31;i++){
  const m=particles[cursor++%particles.length],dir=v.clone().multiplyScalar(i%4===0?-1:1)
   .add(V(rand(-.33,.33),rand(-.29,.29),rand(-.31,.31))).normalize();
  m.position.copy(pt).addScaledVector(dir,rand(.011,.326));
  m.material.color.setHex(i%4===0?0x85f4ff:i%2?0xffb443:0xfff1ba);
  m.material.opacity=1;m.userData={v:dir.clone().multiplyScalar(rand(3,11)),len:rand(.16,.51),age:0,r:rand(.078,.296)};
  m.scale.set(.015,.014,.103);m.quaternion.setFromUnitVectors(dirZ,dir);m.visible=true;
 }
 shockLight.position.copy(pt);shockLight.color.setHex(0x7aceff);shockLight.intensity=12;
 sound(['steelA','steelC','steelB'][(f.hits-1)%3],.78,.96+min(7,f.hits)*.038);
 sound('hit',.55,rand(.798,1.01));
}
function advanceBlade(z,dt){
 const f=z.flow;
 f.age+=dt;
 const goal=finishMark(b,z.axis,-1.664),rat=ease(.0,.374,f.age);
 move(p,mix(f.x,goal.x,rat)-p.x,mix(f.z,goal.z,rat)-p.z);
 f.stop=max(0,f.stop-dt);
 if(f.buffer&&f.age>.225&&(!f.stroke||f.stroke.age>.238)&&f.age<f.duration-.191){
  const {dx,dy}=f.buffer;
  f.stroke={dx,dy,age:0,duration:.34,serial:++f.serial,hit:false};
  f.buffer=null;sound('slash',.54,rand(1.21,1.49));
 }
 if(f.stroke&&!f.stop){
  const a=f.stroke;a.age+=dt;
  if(!a.hit&&a.age>=.17)bladeHit(f,a);
 }
 advanceFX(dt*(f.stop?.08:.71));
 press.clear();
 if(f.age>=f.duration){
  state.zan=null;startFinish();
  p.a.eye=camera.position.clone();p.a.look=camera.getWorldDirection(V()).multiplyScalar(3.05).add(camera.position);p.a.lens=camera.fov;
  sound('wind',.69,1.33);
 }
}
function holdZan(dt){
 const z=state.zan;
 z.life+=dt;z.age=min(.82,z.life);
 if(z.flow){advanceBlade(z,dt);return}
 if(z.age>=.223&&!z.landed){
  z.landed=true;sound('kneel',1.29,.9);ring(b,.052,1.96,.46,0xf6be7a);
  skid(b.x,b.z,sin(z.axis),cos(z.axis));
 }
 const d=z.move*ease(.02,.76,z.age);
 move(p,z.px+sin(z.axis)*d-p.x,z.pz+cos(z.axis)*d-p.z);
 if(z.age>=.28&&!z.armed){
  z.grip=has('ControlLeft','ControlRight')?min(.108,(z.grip||0)+dt):0;
  if(z.grip>=.108)z.armed=true;
 }
 press.clear();advanceFX(.132*dt);
 if(z.armed&&z.age>=.82)enterBlade(z);
}
// Reserve the entire run-through, including the space behind the general.
// Near the rim, redirect the approach before contact rather than clipping the exit.
function finishMark(base,axis,forward,right=0){
 return {x:base.x+sin(axis)*forward+cos(axis)*right,z:base.z+cos(axis)*forward-sin(axis)*right};
}
function finishPath(a,t){
 return finishMark(a.mark,a.axis,mix(-1.32,1.92,smooth(t))+.51*ease(.37,1,t),a.passSide*.9*smooth(sat(t*2.66)));
}
function assignFinishLane(a){
 a.from={x:p.x,z:p.z};a.guard={x:b.x,z:b.z};
 const facing=yawTo(p,b);
 let cost=Infinity,choice;
 // Pick the nearest open patch. Prefer a short push back into the arena
 // to a big change of facing. This search only runs on the killing blow.
 for(let radius=0;radius<=4.8;radius+=.4){
  if(radius>cost)break;
  const n=radius?16:1;
  for(let k=0;k<n;k++){
   const mark=finishMark(b,facing+TAU*k/n,radius);
   if(hypot(mark.x,mark.z)>RADIUS-.24||lampAt(mark,.19)||!lineFree(b,mark,.9))continue;
   for(const swing of [0,-.31,.31,-.58,.58,-.86,.86,-1.11,1.11,-1.32,1.32]){
    const axis=facing+swing,score=radius+abs(swing)*1.54;
    if(score>=cost)continue;
    const lane={axis,mark,passSide:-1};
    // The reset to the crossing stance must also clear a lamp and
    // keep the two torsos apart, especially along a diagonal at the rim.
    const start=finishPath(lane,0);
    if(!lineFree(p,start,.90)||hypot(p.x-b.x+start.x-mark.x,p.z-b.z+start.z-mark.z)<1.82)continue;
    let good=true;
    for(let i=0;i<=20;i++){
     const point=finishPath(lane,i*.05);
     if(hypot(point.x,point.z)>RADIUS-.12||lampAt(point,.08)){good=false;break}
    }
    if(good){cost=score;choice=lane}
   }
  }
 }
 Object.assign(a,choice||{axis:facing,mark:finishMark(b,facing,-2.24),passSide:-1});
}
function advanceFinal(a){
 const t=a.age,u=smooth(sat(t/.4));
 const to=finishPath(a,sat((t-a.hit)/.49));
 p.x=mix(a.from.x,to.x,u);p.z=mix(a.from.z,to.z,u);
 b.x=mix(a.guard.x,a.mark.x,u);b.z=mix(a.guard.z,a.mark.z,u);
 p.yaw=a.axis;b.yaw=a.axis+PI;
 if(t>=.51&&!a.bind){a.bind=true;contact('bind',true,0,1.54)}
 if(t>=1.15&&!a.pull){a.pull=true;sound('wind',.55,.73,p)}
 if(t>=1.36&&!a.sliced){a.sliced=true;sound('cleave',1.14,1.02)}
 if(t>=1.69&&!a.pass){a.pass=true;skid(p.x,p.z,sin(a.axis),cos(a.axis),true)}
 if(t>=2.02&&!a.plant){
  a.plant=true;skid(p.x,p.z,sin(a.axis),cos(a.axis),true);sound('land',.66,.79,p);
 }
 if(t>=2.28&&!a.flick){a.flick=true;sound('slash',.53,1.36)}
 const n=notoTime();
 if(n>=.82&&!a.kneel){a.kneel=true;sound('land',.44,.71,p)}
 if(n>=1.42&&!a.slide){a.slide=true;sound('draw',.43,.67,p)}
 if(n>=1.78&&!a.touch){a.touch=true;sound('land',.29,.586,p)}
 if(t>=SNAP_AT&&!a.sheath){
  a.sheath=true;sound('steelB',.94,1.23,p);sound('knock',.86,.79);
 }
 if(a.sheath)b.death=max(.001,inkTime());
}
function startFinish(){
 stopAction(p);stopAction(b);b.breakT=0;p.punish=0;p.shade=0;p.evade=0;p.inv=2;p.crouch=false;p.roll=p.vaultT=0;
 state.contact=null;state.clang=0;p.driftX=p.driftZ=b.driftX=b.driftZ=0;
 const last=!!b.phase;
 p.a={kind:'finish',last,motion:'finish',age:0,hit:last?FINAL_HIT:.502,len:last?HOLD_AT:1.238,side:last?-1:1,weight:2};
 p.yaw=yawTo(p,b);b.yaw=yawTo(b,p);b.inv=1.4;
 if(last){assignFinishLane(p.a);advanceFinal(p.a)}
 b.stun=1.66;b.stagger=.35;state.lock=true;state.slow=.12;state.seconds=0;
 waves.length=0;sound('draw',.63,.896);
}
function sever(){
 const last=b.phase===1;
 gain(25);p.hp=min(100,p.hp+19);p.stance=0;state.slow=last?.426:.384;state.flash=last?.344:.33;
 const hitAt=last?b.model.body.localToWorld(V(0,.436,.23)):b.model.head.localToWorld(V(-.265,.314,.196));
 pauseHit(last?.141:.113,last?.1:.082);finishImpact(hitAt,last);
 sound('finish',.99,last?.794:.922);sound('perfect',.82,last?.885:1.05);
 state.finalBlow++;
 if(last){
  b.hp=0;state.finish='win';state.delay=HOLD_AT-p.a.age+SEAL_DURATION;
  sound('knock',.87,.68);return;
 }
 b.phase=1;b.cycle=0;b.pattern=0;b.replies=0;b.armor=1;b.maxHp=322;b.hp=322;b.stance=0;b.cap=359;
 b.enter=2.5;b.stun=1.21;b.cd=2.72;b.inv=2.5;state.round=1;state.phaseT=2.5;
 state.row=0;b.hurt=.43;b.flash=.258;
 push(b,p.yaw,17.9);push(p,p.yaw+PI,7.73);
 say('贰之阵 · 涨潮',1.633,5);sound('thunder',.61,.78);
}
function heroStrike(kind,angle){
 const [hit,len,dmg,post,reach]=stats[kind];
 const side=kind==='returnCut'?p.returnSide:kind==='second'||kind==='heavy'||kind==='chase'?-1:1;
 const weight=['third','heavy','quickdraw','riposte','returnCut','shadow','fall'].includes(kind)?2:1;
 const motion=({slash:'cut',second:'side',third:'over',heavy:'over',riposte:'draw',returnCut:'side',fall:'over',quickdraw:'draw',chase:'side',shadow:'side'})[kind];
 const fast=['quickdraw','shadow','riposte','returnCut'].includes(kind);
 const reachTo=kind==='shadow'?8.9:kind==='quickdraw'?6.34:(kind==='riposte'||kind==='returnCut')?5.83:4.65;
 const follow=dist(p,b)<reachTo&&lineFree(p,b);
 Object.assign(p,{guard:false,run:false,crouch:false,charge:0,bufJ:0,bufL:0,parry:0,release:false,speed:0,bladeSide:side,stomp:0});
 p.yaw=follow?yawTo(p,b):angle;
 p.a={kind,side,weight,motion,age:0,hit,len,dmg,post,reach,did:false,follow,rate:fast?kind==='shadow'?32:23:9.5};
 if(kind==='shadow'){
  p.focus=0;p.inv=.74;state.slow=.16;state.flash=.27;
  sound('wind',.422,1.55);say('镜斩',.57,3);
 }
 if(kind==='returnCut'){
  p.returnWindow=p.punish=0;p.inv=.32;say('回身斩',.56,3);
 }
 if(kind==='riposte'){p.punish=0;p.inv=.245;say('回刃',.44,2);state.responded++}
 if(kind==='quickdraw'){sound('draw',.479,1.396);p.inv=.144;say('居合',.45)}
 if(kind==='fall'){p.vy=-13.91}
 if(kind==='chase')p.vy=max(p.vy,1.373);
 p.combo=kind==='slash'?1:kind==='second'?2:0;p.comboT=.759;
}
function playerImpact(a){
 if(a.kind==='finish'){sever();return}
 if(b.breakT||b.inv||b.y>p.y+1.44||p.y>b.y+1.94||dist(p,b)>a.reach||!lineFree(p,b)||cos(yawTo(p,b)-p.yaw)<-.055)return;
 const special=a.kind==='shadow',chop=a.kind==='quickdraw',riposte=a.kind==='riposte'||a.kind==='returnCut';
 if(a.kind==='returnCut'){state.evadeCuts++;if(state.drill&&state.timing)state.timing.result='回身斩命中'}
 const guarded=cos(b.yaw-yawTo(b,p))>.064&&!b.stun&&!b.exposed&&!b.stagger&&!p.shade&&!riposte&&!special;
 const charging=b.a&&!b.a.did&&(b.a.returning||b.a.danger||b.a.wave||b.a.leap||bladeWindow(b.a));
 // He can be forced back onto defence before a normal swing commits.
 // A deliberate heavy hit can interrupt his lift, but not a lit blade.
 if(guarded&&b.a&&!b.a.did&&!charging&&a.weight===2&&!state.drill){
  vulnerable(.78);b.stun=.36;p.punish=.77;say('截断 · 追击',.54,2);
 }
 if(guarded&&(b.route||b.backHop)&&!chop){
  contact('block',false,a.side,1.44);b.blockT=.14;addPost(b,6);return;
 }
 if(guarded&&!b.exposed&&(b.guard||b.ready||!b.a||!charging&&!b.a.did)&&!chop){
  if(b.a&&!charging){
   b.a=null;b.ready=0;b.seq=[];b.nextImpact=0;b.guard=true;
  }
  const returnHit=b.blocks>=1||b.ready;
  b.yaw=yawTo(b,p);b.blockT=.272;b.lastGuard=.95;
  if(returnHit){
   contact('boss',true,a.side,1.532);state.turns++;p.stagger=.26;p.checkSwing=true;p.combo=0;p.comboT=0;p.bufJ=0;
   push(p,b.yaw,3.817);say('振刀 · 转守',.502,2);addPost(p,12);
   if(!b.ready&&!b.a){
    plan(counterPlan());b.ready=1;b.cd=.29;
    if(['exchange','riposte','pierce','cut'].includes(b.move))tryFlank();
   }
   feedback('多奇弹开了你的刀 · 转守',.79);
   b.blocks=0;
  }else{
   b.blocks++;b.cd=max(b.cd,.624);
   say('多奇架刀',.36);contact('block',false,a.side,1.37);push(b,p.yaw,1.15);gain(5);
   addPost(b,a.post+(a.weight===2?6:3));
  }
  registerHit();return;
 }
 // A late hit during a committed attack chips vitality without cancelling the incoming blade.
 const armored=charging&&!riposte&&!special;
 const damage=Math.round(a.dmg*(armored?.52:1));
 if(!state.drill)b.hp=max(1,b.hp-damage);
 b.flash=.085;b.hurt=armored?.09:.211;b.blocks=0;
 if(!special)gain(10);
 if(a.kind==='fall'&&b.move==='surge'&&waves.some(w=>w.cleared)&&(b.ready||b.a?.wave&&b.a.did)){
  vulnerable(1.12);b.stun=.55;p.punish=1.08;state.openings++;
  if(state.drill&&state.timing)state.timing.result='下劈截浪';
  say('截浪 · 追击',.66,3);
 }else if(riposte||special){
  vulnerable(riposte?.846:.75);b.stun=riposte?.39:.31;
 }else if(!armored&&b.exposed>.13&&!b.a){
  // Reward a follow-up, then let Duoqi meet the next slash with his guard.
  b.exposed=min(b.exposed,.22);b.cd=max(b.cd,.55);b.stagger=.187;
 }
 if(!armored)push(b,p.yaw,a.weight===2?4.43:2.13);
 flashAt(b,1.04+b.y,special?0x97faff:0xff8a28,special?45:17,special?1.67:1.04);
 pauseHit(a.weight===2?.07:.048,a.weight===2?.059:.033);
 sound(special?'finish':'hit',special?.79:.55,a.weight===2?.822:1.04);
 if(special)mirrorFlash();
 registerHit();addPost(b,b.hp===1?b.cap:a.post*(armored?.69:1));
}
function advanceHeroAttack(dt){
 const a=p.a;a.age+=dt;
 if(!a.did){
  if(a.last)advanceFinal(a);
  else if(a.kind==='finish'){
   p.yaw=yawTo(p,b);b.yaw=yawTo(b,p);
   travel(p,p.yaw,clamp(dist(p,b)-1.32,-3*dt,11*dt));
  }else if(a.follow&&lineFree(p,b)){
   p.yaw=turn(p.yaw,yawTo(p,b),29,dt);
   travel(p,p.yaw,clamp(dist(p,b)-1.66,0,dt*a.rate));
  }else travel(p,p.yaw,dt*(a.kind==='quickdraw'?13:1.76));
  if(!a.sent&&a.age>=a.hit-.108){a.sent=true;sound('slash',a.weight===2?.531:.399,a.weight===2?.791:rand(1.046,1.2))}
  if(a.age>=a.hit){a.did=true;playerImpact(a)}
 }
 if(a.age>=a.len){p.pose=a;p.poseAge=0;p.a=null}
}
function canStomp(){
 return p.stomp>0&&p.jumps===1&&p.air&&dist(b,p)<3.36&&!b.breakT&&lineFree(p,b);
}
function jump(){
 const stomp=canStomp(),sweep=b.a;
 // Queue an early second tap for this particular sweep, never a later swing.
 if(p.air&&!stomp&&sweep?.motion==='low'&&bladeWindow(sweep)&&p.jumps===1&&dist(b,p)<4.1){
  p.stompQueued=b.serial;p.bufZ=0;return;
 }
 if(p.air&&p.jumps>=2){p.bufZ=0;return}
 if(stomp){
  state.stomps++;if(state.drill&&state.timing)state.timing.result='踩头成功';state.coach=0;p.stomp=0;vulnerable(1.48);b.stun=.61;b.stagger=.52;p.punish=1.68;
  p.yaw=yawTo(p,b);p.vaultT=.375;p.inv=.329;
  travel(p,p.yaw,max(0,dist(p,b)-.695));
  p.y=1.43;b.yaw=yawTo(b,p);
  push(p,p.yaw+PI,8.67);push(b,p.yaw,4.91);footImpact(true);
  gain(13);say('踩头',.64,3);addPost(b,58);
 }
 p.jumps=p.air?2:1;p.air=true;p.jumpGate=.117;p.vy=stomp?5.85:p.jumps===2?7.69:8.9;
 p.guard=false;p.charge=0;p.bufL=0;p.bufZ=0;p.crouch=false;
 // A held ground combo cannot consume a rising jump or the rebound off a stomp.
 p.bufJ=0;p.bufK=0;p.parry=0;
 sound(p.jumps===2?'draw':'step',.244,p.jumps===2?1.74:1.05);
 flashAt(p,p.y+.06,0xb6dbed,6,.48);
}
function patchUp(){
 const gained=min(42,100-p.hp);
 p.medAt=1;p.heal--;p.hp+=gained;p.stance=max(0,p.stance-24);p.mend=.84;
 // The opponent reacts to the visible burst, not a key press.
 if(dist(p,b)>3.15&&lineFree(b,p))b.chaseHeal=1.06;
 healingBurst();
 sound('step',.42,1.75);sound('wind',.39,1.41);say('回春丸  +'+gained,.63);
}
// A heavy response uses the same physical blade cue as the parry. Low
// cuts, thrusts, jumps and shock waves keep their own counters.
function canBind(a){
 return a&&!a.did&&(a.id==='crush'||a.id==='iaido'||a.id==='draw'||a.id==='swift')
  &&!p.air&&!p.evade&&!p.stagger&&!p.shade&&!p.drink&&!b.breakT
  &&(!p.a||p.a.did)&&dist(p,b)<3.32&&cos(yawTo(b,p)-b.yaw)>.53&&lineFree(b,p);
}
function beginBind(){
 const a=b.a,axis=yawTo(p,b),side=a.side;
 stopAction(p);stopAction(b);
 for(const e of [p,b])Object.assign(e,{pose:null,impact:0,stagger:0,hurt:0,deflect:0,driftX:0,driftZ:0,crouch:false});
 p.yaw=axis;b.yaw=axis+PI;p.bufF=p.punish=0;p.checkSwing=true;
 state.contact=null;state.slow=state.coach=state.seconds=0;
 state.bind={age:0,axis,side,duration:1.24,success:null,
  point:V((p.x+b.x)*.5,1.45,(p.z+b.z)*.5),distance:dist(p,b),next:.13};
 state.attempts++;state.lock=true;
 sound('steelC',.99,.76);sound('knock',.65,.9);
 flashAt(state.bind.point,1.45,0xffab37,17,.78);
 pauseHit(.047,.032);
}
function advanceBind(dt){
 const a=state.bind,last=a.age;
 a.age+=dt;
 const hit=tap('Mouse2','KeyK');
 if(hit&&a.age<.38)a.early=true;
 if(a.success===null&&a.age>=.38){
  if(last<.38){
   sound('steelA',.63,1.21);
   flashAt(a.point,a.point.y,0xffd585,10,.95);
  }
  if(hit||a.age>=.94){
   a.success=hit&&last<.94;
   a.age=.94;
   const won=a.success;
   sound(won?'perfect':'dull',.9,won?.93:.79);
   bladeBurst(a.point,a.axis,won?35:9,won?1.09:.6,a.side);
   flashAt(a.point,a.point.y,won?0xffbe4a:0xf38143,16,1);
   pauseHit(won?.076:.036,won?.059:.031);
  }
 }
 const correction=dist(p,b)-mix(a.distance,1.59,ease(0,.19,a.age));
 travel(p,a.axis,.43*correction);travel(b,a.axis+PI,.57*correction);
 a.point.set((p.x+b.x)*.5,1.45+.033*sin(a.age*13)+.009*sin(a.age*65),(p.z+b.z)*.5);
 if(a.success===null&&a.age>=a.next){
  bladeBurst(a.point,a.axis,3,.28,a.side);a.next=a.age+.085;
 }
 if(a.age<a.duration)return;
 state.bind=null;p.checkSwing=true;
 if(a.success){
  state.bindWins++;gain(23);registerHit();
  p.stance=max(0,p.stance-18);p.punish=1.19;b.stun=.51;vulnerable(1.23);
  p.deflect=.162;push(b,p.yaw,4.67);
  say('拨刀 · 追击',.6,3);recordTiming(null,'拼刀胜出','左键回刃追击');
  addPost(b,57);
 }else{
  b.cd=.86;p.stagger=.165;
  push(p,b.yaw,3.8);push(b,p.yaw,2);
  recordTiming(null,'双方退开',a.early?'按早了，交刃闪光再按一次':'交刃闪光后点右键');
  say('退开',.47);
 }
}
function playerInput(dt){
 const x=+has('KeyD')-has('KeyA'),z=+has('KeyW')-has('KeyS'),dir=hypot(x,z);
 const theta=PI-cam.yaw-(dir?atan2(x,z):0),aim=yawTo(p,b);
 const view=state.lock?aim:dir?theta:p.yaw;
 const sprint=has('ShiftLeft','ShiftRight');
 const guard=has('Mouse2','KeyK');
 p.speed=0;p.run=false;
 if(tap('Tab','Mouse1')){state.lock=!state.lock;cam.manual=.7}
 if(tap('KeyV')){cam.yaw=PI-p.yaw;cam.manual=.53}
 if(!has('KeyJ','Mouse0')||tap('KeyJ','Mouse0')||(!b.ready&&!b.a&&!p.stagger&&!p.evade))p.checkSwing=false;
 if(tap('KeyJ','Mouse0')){
  if(b.breakT)p.bufE=.29;
  else p.bufJ=p.skirt&&p.evade?max(.22,p.evade+.07):.22;
 }
 if(tap('KeyK','Mouse2')){
  p.bufK=.203;
  if(b.a&&!b.a.did)b.a.early=!bladeWindow(b.a);
 }
 if(b.a&&!b.a.did){
  const a=b.a;
  const input=tap('Space')&&!p.air?'jump':tap('ShiftLeft','ShiftRight')?'step':tap('KeyK','Mouse2')?'guard':null;
  if(input&&state.drill)a.reaction={after:(attackCue(a)-(a.hit-a.age))/practiceTempo};
 }
 if(tap('KeyL')&&bladeWindow(b.a)&&canBind(b.a)){
  beginBind();return;
 }
 if(tap('KeyL'))p.bufL=.297;
 if(tap('KeyE'))p.bufE=.286;
 if(tap('Space'))p.bufZ=.185;
 // A press on the impact frame must outlive the .179 s hit reaction.
 if(tap('KeyR')&&!p.drink)p.bufR=.238;
 if(tap('KeyF'))p.bufF=.24;
 if(state.lock&&tap('ShiftLeft','ShiftRight'))p.bufD=.141;
 if(tap('KeyC')&&!p.air&&p.a?.kind!=='finish'&&!b.enter)p.crouch=!p.crouch;
 if(p.a?.kind==='finish'){advanceHeroAttack(dt);return}
 if(b.enter>0)return;
 if(p.breakT&&p.breakT<.72&&p.bufD){
  p.breakT=0;p.stance=28;p.evadeCD=0;p.stun=0;say('受身',.52,4);
 }
 if(p.breakT||p.stun||p.roll>.28||p.vaultT>.262)return;
 if(p.bufE&&canFinish()){startFinish();return}
 if(p.drink){
  if(p.drink<=.18&&!p.medAt)patchUp();
  return;
 }
 if(tap('KeyQ')&&!p.smokeCD&&!p.air){
  stopAction(p);p.shade=1.04;p.smokeCD=14;p.inv=.565;p.crouch=true;
  p.stagger=0;smokeCloud();sound('wind',.429,.813);say('烟遁',.58);
 }
 if(p.evade>0){
  if(p.stepIn&&p.stepIn===b.serial){
   p.dashAngle=aim;
   travel(p,aim,clamp(dist(p,b)-1.56,0,dt*9.55));
  }else{
   const span=p.skirt?p.dashSpan:.321;
   travel(p,p.dashAngle,dt*.321/span*(4.348+8.55*p.evade/span));
  }
  p.speed=7.76;return;
 }
 if(p.bufD&&state.lock&&!p.air&&!p.evadeCD){
  const a=b.a;
  const catchThrust=a?.motion==='stab'&&bladeWindow(a)&&lineFree(b,p)
   &&dist(p,b)<=a.reach+max(0,a.tar-a.passed)+1.56&&cos(yawTo(b,p)-b.yaw)>.69;
  stopAction(p);p.evade=catchThrust?max(.32,a.hit-a.age+.025):.321;p.evadeCD=.533;p.perfect=false;
  p.stepIn=catchThrust?b.serial:0;
  p.dashAngle=catchThrust?aim:dir?theta:aim+PI;p.yaw=aim;
  if(!b.exposed)p.punish=0;
  const lateral=sin(p.dashAngle-aim);
  if(a&&!a.danger&&!a.wave&&bladeWindow(a)&&abs(lateral)>.59
    &&lineFree(p,b)&&dist(p,b)<a.reach+max(0,a.tar-a.passed)+.19&&cos(yawTo(b,p)-b.yaw)>.39){
   p.skirt=b.serial;p.returnSide=Math.sign(lateral);
   p.dashSpan=p.evade=max(p.evade,a.hit-a.age+.012);
  }
  p.crouch=false;sound('wind',.216,1.961);return;
 }
 if(p.bufR&&!p.air&&!p.stagger&&(!p.a||p.a.did)){
  p.bufR=0;
  if(!p.heal)say('回春丸已用尽',.56);
  else if(p.hp===100)say('生命已满',.47);
  else{
   stopAction(p);p.crouch=false;p.drink=.30;p.medAt=0;
   return;
  }
 }
 if(p.a){
  const a=p.a;
  const guardCancel=!p.air&&(p.bufK||guard&&!a.fromGuard&&a.kind!=='riposte'&&a.kind!=='returnCut');
  if(guardCancel||p.bufZ&&!p.air||a.did&&a.age>a.hit+.083&&p.bufJ&&p.punish){
   p.a=null;
  }else{advanceHeroAttack(dt);return}
 }
 if(p.bufZ&&!p.jumpGate)jump();
 if(p.bufF&&p.focus>=100&&!b.breakT&&dist(b,p)<8.65&&!p.air){
  p.bufF=0;heroStrike('shadow',aim);return;
 }
 // Let a fresh attack cash in the opening even while the guard is held.
 if(p.bufJ&&(p.punish||b.exposed&&!b.a)&&!p.bufK&&!p.air&&!b.breakT&&!p.stagger){
  const kind=p.returnWindow?'returnCut':p.punish?'riposte':p.combo===1&&p.comboT?'second':'slash';
  heroStrike(kind,aim);p.a.fromGuard=guard;return;
 }
 // Don't drop a timed guard because the player queued their answer a few frames early.
 const pending=p.parry>0&&p.guard&&b.a&&!b.a.did&&bladeWindow(b.a);
 if((guard||p.bufK>0||pending)&&!p.air){
  if(!p.guard||p.bufK>0){
   const span=b.a?.motion==='stab'?THRUST_WINDOW:GUARD_WINDOW;
   if(p.bufK){
    p.repeats=p.guardSpam>0?p.repeats+1:0;
    // Give a second tap a chance to correct an early input. A continuous stream
    // of clicks can hold a guard but does not keep renewing the perfect window.
    if(p.repeats<2)p.parry=max(p.parry,span+.019);
    // Even a late first parry and an immediate second flash are ~0.64 s apart.
    // Keep that beat intact while filtering uninterrupted half-second mashing.
    p.guardSpam=.56;
   }
   p.bufK=0;
   if(!bladeWindow(b.a)||b.a.hit-b.a.age>.21)p.bufJ=0;
   p.bufL=0;p.charge=0;
   if(state.lock||dist(p,b)<4.38)p.yaw=aim;
  }
  p.guard=true;p.crouch=false;
 }else if(!p.parry||p.bufJ||p.bufL||p.air)p.guard=false;
 if(!p.guard&&!p.stagger&&!b.breakT){
  if(p.charge||p.bufL){
   if(p.air){heroStrike('fall',aim);return}
   if(has('KeyL')){
    const before=p.charge;p.charge=min(1,p.charge+dt);p.crouch=false;
    if(before<.155&&p.charge>=.155)sound('draw',.322,.89);
    if(before<.621&&p.charge>=.621){flashAt(p,.99,0xffcf62,12,.52);sound('steelB',.209,1.32)}
   }else{heroStrike(p.charge>=.621?'quickdraw':'heavy',view);return}
  }else if((p.bufJ||!p.checkSwing&&has('KeyJ','Mouse0'))&&(!p.air||p.bufJ&&!p.chain)){
   const kind=p.air?'chase':p.returnWindow?'returnCut':p.punish?'riposte':!p.comboT||!p.combo?'slash':p.combo===1?'second':'third';
   if(p.air)p.chain=1;
   heroStrike(kind,view);return;
  }
 }
 if(b.breakT&&p.charge)p.charge=0;
 p.run=!!(sprint&&dir&&!p.guard&&!p.charge&&!p.air);
 if(p.run)p.crouch=false;
 const pace=p.guard?1.97:p.charge?1.42:p.run?6.976:p.air?4.52:p.crouch?2.23:4.172;
 p.yaw=turn(p.yaw,state.lock&&!p.run||p.guard&&dist(p,b)<4?aim:dir?theta:p.yaw,21.7,dt);
 p.dir=theta;
 if(dir){p.speed=pace;travel(p,theta,dt*pace)}
}
function vertical(dt){
 if(!p.air)return;
 p.vy-=24.22*dt;p.y+=dt*p.vy;
 if(p.y<=0){
  p.y=p.vy=p.chain=p.jumps=p.stomp=p.stompQueued=0;p.air=false;p.land=.19;
  move(p,0,0);sound('land',.292,.915);
  flashAt(p,.074,0xcbab85,7,.5);
 }
}
function footstep(e){
 if(e.stepT||e.y>.04||e.speed<1||e.a||e.stun||e.evade||e.breakT)return;
 e.stepT=e.run?.206:e===p?.275:.339;
 sound('step',e===b?.251:e.crouch?.063:e.run?.225:.143,e===b?.837:rand(.952,1.067),e);
}
const inputTimers=['parry','guardSpam','surge','smokeCD','shade','evadeCD','evade','jumpGate','comboT','hitT','drink','mend','bufR','punish','bufJ','bufK','bufE','bufZ','bufD','bufL','bufF','stomp','vaultT','returnWindow'];
const aiTimers=['cd','retreat','chaseHeal','waitingCD','exposed','lastGuard','enter','burstCD','lungeCD'];
function simulate(dt){
 if(state.mode!=='play')return;
 if(!state.started&&(held.size||press.size)){state.started=true;state.lock=true}
 timer(state,['slow','freeze','seconds','hit','clang','flash','phaseT','coach'],dt);
 state.wallTime+=dt;
 if(state.started&&!state.finish&&!state.intro&&!state.zan&&!p.a?.last)state.t+=dt;
 if(state.freeze)return;
 if(!state.finish&&b.phase&&!state.zan&&readyToExecute())downbeat();
 if(state.zan){holdZan(dt);return}
 if(state.bind){advanceBind(dt);advanceFX(dt);press.clear();return}
 dt*=state.slow>0?.36:1;
 state.shake*=Math.exp(-12.4*dt);
 if(state.contact){state.contact.t-=dt;if(state.contact.t<=0)state.contact=null}
 if(state.finish){
  state.delay-=dt;
  if(state.finish==='win'&&p.a?.last){
   // Hold the real rigs and the camera at the same instant at every frame rate.
   if(!state.seal){
    p.a.age=min(HOLD_AT,p.a.age+dt);
    advanceFinal(p.a);
    if(p.a.age>=HOLD_AT){
     sound('seal',1.26,.976);
     state.seal=max(.0001,SEAL_DURATION-state.delay);
    }
   }else state.seal+=dt;
  }else{
   for(const e of [p,b]){
    if(e.death)e.death+=dt;
    if(e.a)e.a.age=min(e.a.len,e.a.age+dt);
   }
  }
  if(!state.seal)for(const e of [p,b])timer(e,['flash','hurt','stagger'],dt);
  if(state.delay<=0)openPanel(state.finish);
 }else if(state.started){
  for(const e of [b,p])maintain(e,dt);
  timer(p,inputTimers,dt);timer(b,aiTimers,dt);
  if(!b.lastGuard)b.blocks=0;
  if(state.intro>0){
   if(press.size){state.intro=0;b.cd=.82}
   else state.intro=max(0,state.intro-dt);
  }
  playerInput(dt);
  if(state.bind){press.clear();return}
  vertical(dt);
  if(!state.finish){
   bossBrain(dt);spaceUnits();updateWaves(dt);
   footstep(p);footstep(b);
  }
 }
 advanceFX(dt);
 press.clear();
}

const particles=[],dust=[],trails=new Map(),rings=[];
function clearInk(){canvas.style.filter='';const ink=$('ink');if(ink)ink.hidden=true}
const sparkGeo=new T.OctahedronGeometry(1),shockLight=putLight(0,1,0,0xff7c1a,0,6);
const dirZ=V(0,0,1),fx=group(scene);
let cursor=0;
for(let i=0;i<186;i++){
 const m=new T.Mesh(sparkGeo,new T.MeshBasicMaterial({fog:false,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
 m.visible=false;m.renderOrder=7;fx.add(m);particles.push(m);
}
for(let i=0;i<25;i++){
 const m=mesh(fx,stone,new T.MeshLambertMaterial({color:0x82acbb,flatShading:true,depthWrite:false,transparent:true}),0,0,0);
 m.visible=false;m.castShadow=false;dust.push(m);
}
for(let i=0;i<12;i++){
 const m=new T.Mesh(new T.RingGeometry(.975,1,100),new T.MeshBasicMaterial({transparent:true,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending}));
 m.rotation.x=-PI/2;m.visible=false;m.renderOrder=4;fx.add(m);rings.push(m);
}
function ring(e,y,r,len,color,sweep=null){
 const m=rings.find(v=>!v.visible)||rings[0];
 m.position.set(e.x,y,e.z);m.material.color.setHex(color);m.visible=true;
 m.userData={age:0,r,len,sweep};m.scale.setScalar(.02);
}
function flashAt(e,y,color,n,force){
 for(let i=0;i<n;i++){
  const m=particles[cursor++%particles.length];
  const a=rand(-PI,PI),speed=rand(1.21,5.14)*force;
  const v=V(sin(a)*speed,rand(-1.63,3.98)*force,cos(a)*speed);
  m.position.set(e.x+rand(-.073,.073),y+rand(-.07,.07),e.z+rand(-.073,.073));
  m.material.color.setHex(i%4?color:0xffefcb);
  m.material.opacity=1;m.userData={v,len:rand(.14,.492),age:0,r:rand(.066,.175)*force};
  m.scale.set(.017,.017,.035);m.quaternion.setFromUnitVectors(dirZ,v.clone().normalize());m.visible=true;
 }
 if(n>=10){
  shockLight.position.set(e.x,y,e.z);shockLight.color.setHex(color);shockLight.intensity=5.73*force;
 }
}
// Trace the cut with two tapered fans of hot filings in the plane of the blade.
function bladeBurst(point,axis,count,force,side){
 const across=V(cos(axis)*side,.61,-sin(axis)*side).normalize();
 for(let i=0;i<count;i++){
  const m=particles[cursor++%particles.length];
  const dir=across.clone().multiplyScalar(i%5===0?-1:1);
  dir.add(V(rand(-.23,.23),rand(-.35,.35),rand(-.23,.23))).normalize();
  const v=dir.clone().multiplyScalar(rand(3.6,10.7)*force);
  m.position.copy(point).addScaledVector(dir,rand(.07,.49));
  m.material.color.setHex(i%3===0?0xfff4dc:i%2?0xffa43b:0xff6d1a);
  m.material.opacity=1;m.userData={v,len:rand(.192,.628),age:0,r:rand(.103,.462)*force};
  m.scale.set(.014,.014,.155);m.quaternion.setFromUnitVectors(dirZ,dir);m.visible=true;
 }
}
function finishImpact(point,last){
 flashAt(point,point.y,last?0xff9131:0xffb750,last?42:27,last?1.46:1.18);
 bladeBurst(point,p.yaw,last?57:37,last?1.29:.94,last?-1:1);
 ring(b,.055,last?4.83:3.12,.39,0xffc477);
 if(last)ring(b,.049,3.08,.51,0xe3fbff);
}
function contact(kind,heavy,side,height){
 if(kind==='bind'){
  const point=V(mix(p.x,b.x,.475),height,mix(p.z,b.z,.475));
  state.contact={point,kind,heavy,t:.22,side,bossTurn:false,low:false};
  flashAt(point,height,0xffa849,24,.876);bladeBurst(point,p.yaw,19,.72,1);
  sound('steelC',1.02,.974);pauseHit(.076,.054);return;
 }
 const perfect=kind==='perfect',strong=kind!=='block';
 const point=V(mix(p.x,b.x,.475),height,mix(p.z,b.z,.475));
 state.contact={point,kind,heavy,t:strong?.217:.154,side,bossTurn:kind==='boss',low:height<.5};
 steelSound(kind,heavy);
 if(strong){
  state.clang=heavy?.297:.211;state.clash={point,perfect,heavy};
  if(perfect)state.slow=heavy?.184:.091;
 }
 const power=perfect?heavy?1.694:1.279:strong?1.156:.622;
 const c=perfect?0xffac2d:strong?0xff5123:0xe3c383;
 flashAt(point,height,c,perfect?heavy?71:50:strong?32:11,power);
 pauseHit(perfect?heavy?.098:.064:strong?.058:.028,perfect?heavy?.092:.054:strong?.05:.029);
 if(perfect&&(heavy||state.row>1))bladeBurst(point,p.yaw,heavy?23:12,heavy?.93:.65,side||1);
 if(perfect&&heavy)ring(point,.083,2.362,.273,0xffb952);
}
// A short trail of kicked-up water makes the lateral step readable even in rain.
function skid(x,z,dx,dz,bright=false){
 const shade=bright?0xffedba:0x9dddec;
 ring({x,z},.042,bright?.68:.38,.246,shade);
 for(let i=0;i<7;i++){
  const m=particles[cursor++%particles.length],drift=rand(.5,2.6);
  const v=V(-dx*drift+rand(-.84,.84),rand(.62,1.71),-dz*drift+rand(-.84,.84));
  m.visible=true;m.userData={age:0,len:rand(.093,.215),v,r:rand(.022,.078)};
  m.position.set(x+rand(-.122,.122),.045,z+rand(-.122,.122));
  m.material.color.setHex(shade);m.material.opacity=.85;
  m.scale.set(.014,.014,.042);m.quaternion.setFromUnitVectors(dirZ,v.clone().normalize());
 }
}
function footImpact(high){
 // Anchor the heel and sparks to the same world point for both kinds of counter.
 const dx=sin(p.yaw),dz=cos(p.yaw),reach=high?.486:.534;
 const point=V(p.x+dx*reach-dz*.168,high?1.724:.168,p.z+dz*reach+dx*.168);
 p.footMark=point;state.contact=null;
 state.clash={point,perfect:true,heavy:!high};state.clang=high?.183:.237;
 sound('knock',high?.78:.88,high?1.082:.808);
 if(!high)sound('steelC',.948,.893);
 else sound('wind',.33,1.67);
 flashAt(point,point.y,high?0xffb756:0xffba43,high?24:46,high?.938:1.345);
 ring(point,point.y+.04,high?.97:1.811,high?.18:.265,0xffcb6c);
 pauseHit(high?.074:.099,high?.051:.071);
}
function smokeCloud(){
 for(let m of dust){
  const a=rand(0,TAU),v=rand(1.5,3.9);
  m.visible=true;m.material.opacity=.18;
  m.position.set(p.x,rand(.29,1.67),p.z);
  m.userData={v:V(sin(a)*v,rand(.36,1.73),cos(a)*v),age:0,r:rand(.54,1.294)};
 }
}
function mirrorFlash(){
 ring(p,.47,4.89,.33,0x8feeff);ring(p,1.13,3.38,.25,0x90ecff);
 ring(p,1.95,2.24,.3,0xffffffff);
}
function groundHit(e,theta){
 let center={x:e.x+sin(theta)*2.168,z:e.z+cos(theta)*2.168};
 flashAt(center,.086,0xff7c26,18,1);
 ring(center,.057,2.25,.222,0xff993d);
}
// Rolling low-poly crest. The bright edge follows the same radius as the collision test.
function makeFoam(){
 const N=144,g=new T.BufferGeometry(),indices=[],colors=[];
 const pos=new T.BufferAttribute(new Float32Array(N*12),3);
 for(let j=0;j<N;j++){
  const a=j*4,b=(j+1)%N*4;
  for(let k=0;k<3;k++)indices.push(a+k,b+k,a+k+1,b+k,b+k+1,a+k+1);
  colors.push(.01,.12,.2,0,.01,.47,.67,.37,.46,.96,1,.83,.01,.14,.27,0);
 }
 g.setIndex(indices);g.setAttribute('position',pos);g.setAttribute('color',new T.Float32BufferAttribute(colors,4));
 const m=new T.Mesh(g,new T.MeshBasicMaterial({transparent:true,vertexColors:true,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending}));
 fx.add(m);m.visible=false;m.frustumCulled=false;
 return (w)=>{
  m.visible=!!w;if(!w)return;
  m.position.set(w.x,0,w.z);m.material.opacity=sat((w.max-w.r)/2.6);
  const r=w.r,amp=sat(r*.88);
  for(let j=0;j<N;j++){
   const t=j*TAU/N,x=sin(t),z=cos(t);
   const h=amp*(.295+.06*sin(13*t-w.age*12)+.073*sin(t*47+w.age*9)+.057*sin(j*7));
   const s=sin(t*17+7*w.age)*.046;
   pos.setXYZ(j*4,x*max(.01,r-1.1),.017,z*max(.01,r-1.1));
   pos.setXYZ(j*4+1,x*max(.012,r-.37),h*.55,z*max(.012,r-.37));
   pos.setXYZ(j*4+2,x*(r+s),.046+h,z*(r+s));
   pos.setXYZ(j*4+3,x*(r+.212),.04,z*(r+.212));
  }
  pos.needsUpdate=true;
 };
}
const foam=makeFoam();
function waveFX(w){
 for(let j=0;j<3;j++){
  ring(w,.06+j*.089,1,2,0x97ecff,w);
 }
}
function newTrail(){
 const geo=new T.BufferGeometry(),idx=[];
 const pos=new T.BufferAttribute(new Float32Array(3*3*24),3),rgb=new T.BufferAttribute(new Float32Array(4*3*24),4);
 for(let i=0;i<23;i++)for(let j=0;j<2;j++){
  const k=i*3+j;idx.push(k,k+1,k+4,k,k+4,k+3);
 }
 geo.setIndex(idx);geo.setAttribute('position',pos);geo.setAttribute('color',rgb);
 const m=new T.Mesh(geo,new T.MeshBasicMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,vertexColors:true,blending:T.AdditiveBlending}));
 fx.add(m);m.frustumCulled=false;m.visible=false;m.renderOrder=5;
 return {m,geo,pos,rgb,samples:[]};
}
function swordTrail(e,dt){
 if(!trails.has(e))trails.set(e,newTrail());
 const {m,geo,pos,rgb,samples}=trails.get(e),a=e.a;
 for(const f of samples)f.t+=dt;
 while(samples.length&&samples.at(-1).t>.151)samples.pop();
 const swipe=e===p&&state.zan?.flow?.stroke;
 const moving=swipe&&swipe.age>.079&&swipe.age<.29;
 if((moving||a&&a.motion!=='stab'&&a.age>a.hit-.129&&a.age<a.hit+.142)&&!state.contact&&dt>0){
  const sw=e.model.sword,tip=sw.localToWorld(V(.089,e===b?1.59:1.414,0)),base=sw.localToWorld(V(.021,.457,0));
  const source=moving?swipe:a;
  if(samples.length&&samples[0].a!==source)samples.length=0;
  const old=samples[0];
  if(!old||old.tip.distanceTo(tip)>.033){
   samples.unshift({tip,base,t:0,a:source});if(samples.length>24)samples.pop();
  }
 }
 if(samples.length<2){m.visible=false;return}
 m.visible=true;geo.setDrawRange(0,12*(samples.length-1));
 const shade=col(e===b?(samples[0].a.motion==='low'?0xff4281:e.phase?0x70deff:0xffb649):samples[0].a.weight===2?0x83f1ff:0xcceaff);
 for(let i=0;i<samples.length;i++){
  const f=samples[i],alpha=pow(sat(1-f.t/.151),1.4);
  for(let j=0;j<3;j++){
   const k=i*3+j,point=f.base.clone().lerp(f.tip,j===0?0:j===1?.92:1);
   pos.setXYZ(k,point.x,point.y,point.z);rgb.setXYZW(k,shade.r,shade.g,shade.b,alpha*[0,.273,.889][j]);
  }
 }
 pos.needsUpdate=rgb.needsUpdate=true;
}
function advanceFX(dt){
 for(const m of particles)if(m.visible){
  const q=m.userData;q.age+=dt;
  m.position.addScaledVector(q.v,dt);q.v.y-=10.08*dt;
  const u=sat(1-q.age/q.len);
  m.material.opacity=pow(u,.46);m.scale.set(.016,.016,q.r*u);
  m.quaternion.setFromUnitVectors(dirZ,q.v.clone().normalize());
  if(!u||m.position.y<.015)m.visible=false;
 }
 for(const m of dust)if(m.visible){
  const d=m.userData;d.age+=dt;m.position.addScaledVector(d.v,dt);
  m.scale.setScalar(d.r*(1-Math.exp(-12*d.age)));
  m.material.opacity=.235*sat((1.36-d.age)*1.75);
  if(d.age>1.36)m.visible=false;
 }
 for(const m of rings)if(m.visible){
  const q=m.userData;q.age+=dt;
  if(q.sweep){
   if(!waves.includes(q.sweep)){m.visible=false;continue}
   m.scale.setScalar(q.sweep.r+m.position.y*.37);
   m.material.opacity=.87*sat((q.sweep.max-q.sweep.r)/3);
  }else{
   const u=q.age/q.len;
   m.scale.setScalar(q.r*pow(u,.747));m.material.opacity=.68*sat(1-u);
   if(u>=1)m.visible=false;
  }
 }
 foam(waves[0]);
 shockLight.intensity*=Math.exp(-dt*19);
}
// A glint follows the actual blade through the wind-up and vanishes at impact.
// The blade changes colour, and the streak shape distinguishes thrust and sweep.
function setupCombatLights(){
 const signal=b.model.signal=group(b.model.sword);
 const glass=new T.MeshBasicMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,fog:false});
 strut(signal,glass,V(.005,.195,0),V(.035,.897,0),.042,.048);
 strut(signal,glass,V(.035,.897,0),V(.097,1.59,0),.048,.027);
 const beads=[];
 for(let i=0;i<6;i++)beads.push(aura(signal,.006+.003*i*i,.31+i*.233,0,.63,.68,0xffae2c,.48));
 const star=group(signal),flare=aura(star,0,0,0,1.15,1.15,0xffae2c);
 const rays=[aura(star,0,0,0,2.34,.073,0xffe5b9),aura(star,0,0,0,.094,1.21,0xffe0c8)];
 const core=aura(star,0,0,0,.383,.383,0xfffcde);
 for(const m of [flare,core,...rays]){m.material.depthTest=false;m.renderOrder=10}
 signal.userData={glass,beads,star,flare,rays,core};signal.visible=false;
 const veil=p.model.veil=group(fx);
 const mist=aura(veil,0,1.04,0,2.01,3.29,0x4fff9a);
 mist.material.depthTest=false;
 const leaf=new T.OctahedronGeometry(1);
 const wisps=Array.from({length:37},(_,i)=>{
  const m=new T.Mesh(leaf,new T.MeshBasicMaterial({color:i%5?0x8effbe:0xfff6c4,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
  m.renderOrder=6;veil.add(m);return m;
 });
 const curls=[];
 for(let j=0;j<2;j++){
  const n=36,g=new T.BufferGeometry(),idx=[],colors=[],v=new T.BufferAttribute(new Float32Array((n+1)*6),3);
  for(let i=0;i<=n;i++){
   const t=i/n,k=i*2;
   if(i<n)idx.push(k,k+1,k+2,k+2,k+1,k+3);
   colors.push(.035,.72,.28,0,.49,1,.66,sin(t*PI)*.95);
  }
  g.setAttribute('position',v);g.setAttribute('color',new T.Float32BufferAttribute(colors,4));g.setIndex(idx);
  const m=new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
  m.frustumCulled=false;m.renderOrder=5;veil.add(m);curls.push({v,m});
 }
 veil.userData={mist,wisps,curls};veil.visible=false;
}
function healingBurst(){
 const hand=p.model.palm?.getWorldPosition(V())||V(p.x,1.26,p.z);
 flashAt(hand,hand.y,0x81ffaf,24,.68);
 ring(p,.032,1.32,.43,0x7dffb2);
 ring(p,.067,.96,.47,0xf5ffb9);
}
function combatLights(){
 const signal=b.model.signal,a=b.a;
 signal.visible=bladeWindow(a);
 if(signal.visible){
  const {beads,glass,star,flare,rays,core}=signal.userData;
  const low=a.motion==='low',stab=a.motion==='stab',span=attackCue(a);
  const u=sat(1-(a.hit-a.age)/span),pulse=.89+.26*pow(1-u,3)+.12*u;
  const hue=a.wave?0x72deff:low?0xff287c:stab?0xff2909:0xffab16;
  glass.color.setHex(hue);glass.opacity=.975;
  for(const m of beads){m.material.color.setHex(hue);m.material.opacity=.65*pulse}
  const at=stab?1.5-1.11*ease(.54,.90,u):low?.85+.46*u:.45+.99*smooth(sat(u*1.12));
  star.position.set(.007+.039*at*at,at,0);
  star.scale.setScalar(pulse*(a.weight===2?1.17:1));
  const shape=low?1.68:1;
  flare.scale.set(1.15*shape,1.15/shape,1);
  flare.material.color.setHex(hue);flare.material.opacity=.97;
  core.material.opacity=1;rays[0].material.opacity=rays[1].material.opacity=.99;
  rays[0].scale.set(low?2.92:stab?.76:1.93,low?.124:.069,1);
  rays[1].scale.set(stab?.13:.082,stab?2.05:low?.45:1.16,1);
  for(const r of rays){r.material.rotation=low||stab?0:-.27;r.material.color.setHex(a.danger?hue:0xffffcf)}
 }
 const veil=p.model.veil;
 veil.visible=p.mend>0&&!p.death;
 if(!veil.visible)return;
 const u=1-p.mend/.84,k=sat((1-u)*2.38),{mist,wisps,curls}=veil.userData;
 veil.position.set(p.x,p.y,p.z);
 mist.material.opacity=k*(.22+.56*pow(1-u,4));
 for(let i=0;i<wisps.length;i++){
  const m=wisps[i],t=(i*.618+u*.89)%1,angle=i*2.4+u*(i%2?3.1:-2.2);
  const r=.27+.43*sin(PI*t)+.075*sin(i);
  m.position.set(sin(angle)*r,t*2.48,cos(angle)*r);
  m.scale.set(.022,.048+.067*(1-t),.022);m.rotation.set(.28,angle,.14+sin(i)*.55);
  m.material.opacity=k*sin(t*PI);
 }
 curls.forEach(({m,v},j)=>{
  for(let i=0;i<=36;i++){
   const t=i/36,angle=j*PI+t*5+u*8.2;
   const y=.05+(2.34*u-.48+t*.94),r=.42+sin(PI*sat(y/2.38))*.24;
   v.setXYZ(i*2,sin(angle)*r,max(.03,y-.17),cos(angle)*r);
   v.setXYZ(i*2+1,sin(angle)*r,max(.03,y),cos(angle)*r);
  }
  m.material.opacity=.87*k;v.needsUpdate=true;
 });
}
function resetFX(){
 b.model.signal.visible=p.model.veil.visible=false;
 for(const m of [...particles,...dust,...rings])m.visible=false;
 for(const q of trails.values()){q.samples.length=0;q.m.visible=false}
 foam(null);shockLight.intensity=0;
}

// The spray uses the wound at the instant of sheathing as its origin.
// The same phase always gives the same woodcut, including during a hold.
const drawInkBlood=(()=>{
 let seed=12839;
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const signed=()=>random()*2-1;
 const soft=x=>x<=0?0:x>=1?1:x*x*(3-2*x);
 // Launch delay, pulse duration, outward and upward velocity, half-width,
 // sideways kick, number of fragments. Distances are in standing heights.
 const jets=[
  [0,.53,1.56,3.03,.052,.07,180],
  [.03,.36,1.13,3.06,.028,-.13,111],
  [.06,.29,1.96,2.59,.023,.18,103],
  [.01,.26,.72,3.26,.011,-.12,75],
  [.025,.24,2.25,2.23,.009,.12,71],
  [.013,.22,1.21,3.6,.005,.12,54],
  [.065,.24,.5,2.66,.006,-.05,53],
  [.04,.25,1.26,2.28,.018,.27,60],
  [.12,.22,1.78,1.55,.008,.1,64],
  [.13,.26,.66,2.45,.007,-.13,53],
  [.17,.21,1.1,1.53,.008,.12,48],
  [.21,.26,.81,.97,.006,.09,41]
 ];
 const drops=[];
 // Keep the serration and the droplets attached to moving parcels instead
 // of changing the random seed every frame.
 const plumes=jets.map(([delay,life,vx,vy,w,kick,n],j)=>{
  const strips=[],count=Math.ceil(32+life*108);
  function parcel(u){
   const pressure=1-.4*u*u;
   const wave=Math.sin(8*u+j*1.33)*.045+Math.sin(18*u-j*1.8)*.017;
   return {start:delay+life*u,dx:(vx+kick*Math.sin(4.6*u)+wave)*pressure,dy:vy*pressure-wave};
  }
  for(let i=0;i<=count;i++){
   const u=i/count,q=parcel(u),r=w*(.22+.78*soft(u*6))*(1-soft((u-.49)*1.96))*
    (.86+.21*Math.sin(24*u+j*1.8)+.15*Math.cos(41*u+j*.8));
   q.left=r*(.79+.58*random());q.right=r*(.74+.69*random());
   q.tear=.21+.096*Math.sin(u*18+j)+.06*signed();
   strips.push(q);
  }
  for(let i=0;i<n;i++){
   const u=random()**1.24,q=parcel(u);
   const dispersion=.11+.91*random()**2;
   q.dx=Math.max(.21,q.dx+signed()*dispersion);
   q.dy+=signed()*dispersion;
   q.size=.001+(.0076+w*.126)*random()**4;
   q.streak=(.0016+random()**4*.047)*(.5+Math.min(1,q.size*139));
   q.floor=.026*signed();
   drops.push(q);
  }
  return strips;
 });
 // An initial fine mist crosses the edge of the broad brush strokes.
 for(let i=0;i<391;i++){
  const angle=.17+random()*1.34,speed=1.1+random()*3.74;
  drops.push({start:random()**2*.19,dx:speed*Math.cos(angle),dy:speed*Math.sin(angle),
   floor:.041*signed(),size:.001+.0104*random()**6,streak:.001+random()**6*.049});
 }
 return function drawInkBlood(ctx,t,x,y,groundY,height,dir=1){
  if(t<0||height<1)return;
  const a=.036+.47*t+.28*t*t+.174*(1-Math.exp(-11*t));
  const gravity=6.4,floorY=(groundY-y)/height;
  const scaleY=Math.max(.46,Math.min(1.12,y/height*.948));
  const scaleX=Math.max(.46,Math.min(1.18,(dir>0?ctx.canvas.width-x:x)/height*1.14));
  ctx.save();
  ctx.translate(x,y);
  ctx.scale(dir*height,height);
  ctx.fillStyle='#090508';
  const coast=d=>d/(1+.28*d);
  for(const strip of plumes){
   if(a<=strip[0].start||a>strip[strip.length-1].start+.58)continue;
   let last=0;
   ctx.beginPath();
   for(let i=0;i<strip.length;i++){
    const q=strip[i],d=a-q.start;
    last=i;
    if(d<=0){q.x=q.y=q.width=0;ctx.lineTo(0,0);break}
    q.x=q.dx*coast(d)*scaleX;q.y=(gravity*.5*d-q.dy)*d*scaleY;
    q.width=soft(d*25)*(1-soft((d-q.tear)*5.3));
    ctx.lineTo(q.x+q.width*q.right,q.y+q.width*q.right*.47);
   }
   for(let i=last;i>=0;i--){
    const q=strip[i];
    ctx.lineTo(q.x-q.width*q.left,q.y-q.width*q.left*.47);
   }
   ctx.fill();
  }
  // Sharp comet tails resolve into round drops as velocity falls.
  ctx.beginPath();
  let batch=0; // Limit winding intersections on software Canvas renderers.
  for(const p of drops){
   const d=a-p.start;if(d<=0)continue;
   if(++batch===17){ctx.fill();ctx.beginPath();batch=1}
   const xx=p.dx*scaleX,yy=p.dy*scaleY,g=gravity*scaleY;
   const land=floorY+p.floor;
   const py=(g*.5*d-yy)*d;
   const r=p.size;
   if(py>=land){
    if(r<.0075)continue;
    const hit=(yy+Math.sqrt(yy*yy+2*g*land))/g;
    const bounce=Math.max(0,1-(d-hit)*8);
    const px=xx*coast(hit)+r*(1-bounce)*2;
    ctx.moveTo(px+r*2.5,land);
    ctx.ellipse(px,land,r*2.5,r*(.32+bounce),0,0,Math.PI*2);
    continue;
   }
   const px=xx*coast(d),vx=xx/(1+.28*d)**2,vy=d*g-yy;
   const v=Math.sqrt(vx*vx+vy*vy)||1;
   const len=Math.min(.8*d,p.streak/(1+d*3));
   const nx=-vy*r/v,ny=vx*r/v;
   ctx.moveTo(px+nx,py+ny);
   ctx.lineTo(px-vx*len,py-vy*len);
   ctx.lineTo(px-nx,py-ny);
   ctx.arc(px,py,r,Math.atan2(-ny,-nx),Math.atan2(ny,nx));
   ctx.closePath();
  }
  ctx.fill();
  ctx.restore();
 };
})();

// In the last beat only the two current animated rigs are printed. No
// stand-ins, portraits, light sprites or already detached armour are drawn.
const blackCut=new T.MeshBasicMaterial({color:0x090508,side:T.DoubleSide,fog:false,toneMapped:false});
let redSilk;
function prepareVermilion(){
 if(redSilk)return;
 const page=document.createElement('canvas'),w=1280,h=720;
 page.width=w;page.height=h;
 const ctx=page.getContext('2d'),field=ctx.createImageData(w,h),data=field.data;
 let seed=32571;
 const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 // Warm cinnabar with a slight tooth, darker toward the edges.
 for(let j=0,k=0;j<h;j++){
  const y=j/h-.46,bias=(rnd()-.5)*1.8;
  for(let i=0;i<w;i++,k+=4){
   const x=i/w-.49,v=1-1.04*x*x-1.81*y*y;
   const grain=(rnd()+rnd()-1)*17+bias;
   data[k]=113+124*v+grain;data[k+1]=2+26*v+grain*.56;
   data[k+2]=14+13*v+grain*.45;data[k+3]=255;
  }
 }
 ctx.putImageData(field,0,0);
 redSilk=new T.CanvasTexture(page);redSilk.colorSpace=T.SRGBColorSpace;
 redSilk.generateMipmaps=false;redSilk.minFilter=T.LinearFilter;
}
function renderVermilion(){
 prepareVermilion();
 const paper=scene.background,solids=[];
 const hidden=[];
 const hide=o=>{if(o.visible){hidden.push(o);o.visible=false}};
 for(const root of scene.children){
  if(root===p.model.rig||root===b.model.rig){
   // The preceding arena shadow pass can mark the skeleton as already
   // uploaded. Flush the actual cut pose on the first unlit render too.
   root.updateMatrixWorld(true);
   (root===p.model.rig?p:b).model.suit.skeleton.update();
   root.traverseVisible(o=>{
    if(o.isSprite||o.isPoints||o.isLine||o.material?.map===haloTex)hide(o);
    else if(o.isMesh){solids.push([o,o.material]);o.material=blackCut}
   });
  }else hide(root);
 }
 try{
  scene.background=redSilk;
  renderer.render(scene,camera);
 }finally{
  for(const item of hidden)item.visible=true;
  for(const [obj,mat] of solids)obj.material=mat;
  scene.background=paper;
 }
}
// A low broken dry-brush impression grounds the feet without bringing
// the arena floor, horizon or rain through into the silhouette.
function inkFloor(c,x,y,span,d){
 c.save();c.translate(x,y);c.scale(span,span);
 let seed=6622;
 const r=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 c.fillStyle='#090508';
 for(let k=0;k<69;k++){
  const u=(r()+r()-1),yy=u*.037+.008;
  const a=(.43+r()*.52)*(1-.59*abs(u)),b=(.51+r()*.64)*(1-.58*abs(u));
  const w=.00055+.0078*r()*(1-abs(u));
  const tilt=(r()-.45)*.017;
  c.beginPath();c.moveTo(-a*d,yy+tilt);
  c.quadraticCurveTo(.012,yy-w,b*d,yy-tilt);
  c.quadraticCurveTo(.023,yy+w*2,-a*d,yy+tilt);
  c.fill();
 }
 for(let k=0;k<90;k++){
  const i=(r()*2-1)*1.28;
  c.fillRect(i,(r()-.45)*.076-.008*i,.002+.087*r()**4,.0016+.0032*r()**3);
 }
 c.restore();
}
function printLastCut(c,w,h,t){
 const project=v=>{
  v.project(camera);
  return [(1+v.x)*w*.5,(1-v.y)*h*.5];
 };
 const [px,py]=project(V(p.x,0,p.z)),[bx,by]=project(V(b.x,0,b.z));
 const height=by-project(V(b.x,2.425,b.z))[1];
 inkFloor(c,px,py,height*.422,-1);
 inkFloor(c,bx,by,height*.393,1);
 const [x,y]=project(b.model.body.localToWorld(V(0,.482,.18)));
 drawInkBlood(c,t,x+.029*height,y,by,height,1);
}
// Catch a thin, cool reflection at the guard just before it clicks home.
function guardGlimmer(c,w,h,n){
 if(reducedMotion)return;
 const light=ease(2.82,3.12,n);
 const tip=p.model.sword.localToWorld(V(.062,.136,0)).project(camera);
 const x=(1+tip.x)*w*.5,y=(1-tip.y)*h*.5;
 c.save();c.translate(x,y);c.rotate(-.076);
 c.scale(h,h);c.globalCompositeOperation='lighter';
 const g=c.createRadialGradient(0,0,0,0,0,.064);
 g.addColorStop(0,'#e8fcff');g.addColorStop(.15,'#79b4ed83');g.addColorStop(1,'#5d94e000');
 c.globalAlpha=light*.66;c.fillStyle=g;c.fillRect(-.07,-.07,.14,.14);
 c.fillStyle='#e4fbff';c.globalAlpha=.88*light;
 for(let i=0;i<2;i++){
  const a=(i?.024:.108)*light;
  c.beginPath();c.moveTo(-a,0);c.lineTo(0,-.0023);c.lineTo(a,0);c.lineTo(0,.0023);c.fill();
  c.rotate(PI/2);
 }
 c.restore();
}

// Original brush lettering. Each triplet is a point and the pressure there.
// A broad wet central stroke splits into individual dry hairs at the tips.
const inkGlyphs={
 斬:[
 [93,277,2,147,289,54,313,243,48,473,184,66,507,196,4],
 [140,366,5,177,390,61,191,516,47,205,600,7],
 [171,390,9,341,330,47,454,309,63,484,315,46,446,408,57,410,526,3],
 [195,474,2,295,441,36,424,412,18],
 [184,566,3,296,535,52,415,505,44,444,504,1],
 [47,737,2,134,728,83,332,635,52,502,572,6],
 [251,83,3,318,126,101,319,261,70,306,553,71,292,802,83,273,964,1],
 [916,55,1,845,134,105,696,212,58,554,251,4],
 [541,198,1,594,265,88,576,499,64,487,736,54,343,906,1],
 [531,482,1,595,485,68,817,405,62,934,406,82,996,433,2],
 [713,464,18,771,503,90,764,726,86,750,884,92,729,992,2]],
 忍:[
 [164,173,1,267,180,95,560,121,69,759,104,83,817,149,66,797,217,84,697,439,106,641,492,67,526,370,1],
 [476,128,12,504,198,91,413,333,72,246,466,57,64,537,1],
 [220,228,5,341,264,54,490,323,80,541,377,9],
 [136,632,1,139,694,48,88,814,80,60,831,2],
 [304,555,1,348,624,87,319,781,82,367,862,93,533,886,92,725,864,91,791,826,66,735,671,2],
 [421,500,1,545,567,73,583,626,89,539,655,5],
 [720,527,4,845,583,51,908,658,110,912,723,4]],
 杀:[
 [663,36,4,711,94,102,561,232,99,335,366,56,51,470,2],
 [221,113,2,391,155,62,689,291,82,818,384,98,862,441,3],
 [96,579,3,191,590,95,543,510,71,821,475,83,940,501,8],
 [436,359,4,509,397,90,506,591,85,496,879,109,456,948,38,305,803,3],
 [319,637,3,308,701,84,208,775,81,40,854,1],
 [629,591,3,772,659,61,876,753,103,905,822,9]],
 slash:[[18,759,1,173,747,105,439,571,182,807,329,114,994,178,1]],
 wash:[[106,897,2,257,727,304,520,487,356,753,224,275,934,61,2]]
};
const inkCache={};
function lettering(id,shade){
 const key=id+shade;
 if(inkCache[key])return inkCache[key];
 const page=document.createElement('canvas');page.width=page.height=1100;
 const c=page.getContext('2d');c.translate(50,50);
 let seed=8937;
 const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 const grad=c.createLinearGradient(210,18,634,960);
 const colors=shade==='ivory'?['#fffbeb','#fff6dc','#ffdfae']:shade==='red'?['#ff7843','#f63119','#ad100a']:shade==='coal'?['#05050b','#050409','#090307']:['#fff7d9','#ffeab6','#e8ab6d'];
 colors.forEach((v,i)=>grad.addColorStop(i*.5,v));
 c.fillStyle=c.strokeStyle=grad;
 for(const ink of inkGlyphs[id]){
  const path=[],n=ink.length/3;
  for(let j=0;j<n-1;j++){
   const k=3*j,steps=1+Math.ceil(hypot(ink[k+3]-ink[k],ink[k+4]-ink[k+1])/4.2);
   for(let i=0;i<=steps;i++){
    if(j&&i===0)continue;
    const u=i/steps,pt=[];
    for(let h=0;h<3;h++){
     const a=ink[max(0,k-3)+h],b=ink[k+h],d=ink[k+3+h],e=ink[min(3*n-3,k+6)+h];
     pt[h]=mix(b,d,smooth(u))+.5*u*(1-u)*((d-a)*(1-u)-(e-b)*u);
    }
    path.push(pt);
   }
  }
  path.forEach((p,i)=>{
   const a=path[max(i-1,0)],b=path[min(i+1,path.length-1)],d=atan2(b[1]-a[1],b[0]-a[0]);
   p.push(-sin(d),cos(d));p[2]*=.93+rnd()*.16;
  });
  const trace=(i,f)=>{const [x,y,r,dx,dy]=path[i];c.lineTo(x+dx*f*r,y+dy*f*r)};
  c.globalAlpha=1;c.beginPath();
  for(let i=0;i<path.length;i++)trace(i,.467+rnd()*.079);
  for(let i=path.length-1;i>=0;i--)trace(i,-.451-rnd()*.105);
  c.closePath();c.fill();
  for(let j=0;j<107;j++){
   const from=floor(rnd()*path.length*.84),to=min(path.length,from+3+floor(path.length*rnd()*.84));
   const split=j<49,sign=rnd()<.5?-1:1,edge=sign*(split?.34+.19*rnd():.42+.209*rnd());
   c.globalCompositeOperation=split?'destination-out':'source-over';
   c.lineWidth=.31+rnd()*(split?2.2:3.8);
   c.globalAlpha=split?.12+.75*rnd():.28+.71*rnd();
   c.beginPath();
   for(let i=from;i<to;i++)trace(i,edge+.03*sin(i*.086+j)+.031*rnd());
   c.stroke();
  }
  c.globalCompositeOperation='source-over';
  for(let i=0;i<62;i++){
   const [x,y,r]=path[floor(rnd()*path.length)];
   const a=rnd()*TAU,d=r*(.3+rnd()**3*1.22);
   c.globalAlpha=.29+.71*rnd();c.beginPath();
   c.arc(x+d*cos(a),y+d*sin(a),.4+5*rnd()**4,0,TAU);c.fill();
  }
 }
 return inkCache[key]=page;
}
function prepareInk(){
 lettering('斬','red');lettering('忍','ivory');lettering('杀','ivory');
 lettering('slash','red');lettering('wash','coal');
}
// The ink is drawn in screen space with the same clock as the camera.
// Directional blade guide. Both it and the real cut cross the same
// projected point on the chest. The tip points in the direction of travel.
function drawBladeMode(c,f,w,h){
 const age=f.age,fade=ease(0,.335,age)*(1-ease(f.duration-.14,f.duration,age));
 const unit=min(h,w/1.32),r=unit*.188;
 const at=b.model.body.localToWorld(V(0,.393,.227)).project(camera);
 const x=(1+at.x)*w*.5,y=(1-at.y)*h*.5;
 const wash=c.createRadialGradient(x,y,h*.113,x,y,max(w*.62,h*.68));
 wash.addColorStop(0,'rgba(5,20,36,0)');wash.addColorStop(1,'rgba(0,12,28,.79)');
 c.save();c.globalAlpha=fade;c.fillStyle=wash;c.fillRect(0,0,w,h);
 c.translate(x,y);
 const color='#98f9ff';
 c.lineWidth=1.36;c.strokeStyle='rgba(210,248,255,.4)';
 for(let i=0;i<4;i++){const a=PI*(.25+i*.5);c.beginPath();c.arc(0,0,r,a-.186,a+.186);c.stroke()}
 c.rotate(atan2(f.dy,f.dx));
 c.strokeStyle=color;c.lineWidth=1.45;
 c.beginPath();c.moveTo(-r*1.29,0);c.lineTo(-r*.22,0);c.moveTo(r*.22,0);c.lineTo(r*1.29,0);c.stroke();
 c.beginPath();c.moveTo(r*1.13,-r*.055);c.lineTo(r*1.32,0);c.lineTo(r*1.13,r*.055);
 c.fillStyle='#b9fdff';c.fill();
 c.rotate(.785);c.strokeStyle='#ffcc81';c.lineWidth=1.8;
 c.strokeRect(-.035*r,-.035*r,.07*r,.07*r);c.restore();
 for(const edge of f.edges){
  const d=age-edge.time;if(d>.52)continue;
  const center=edge.point.clone().project(camera);
  c.save();c.translate((1+center.x)*w*.5,(1-center.y)*h*.5);
  c.rotate(atan2(edge.dy,edge.dx));
  c.globalCompositeOperation='lighter';
  const q=(1-d/.52)**1.6;
  const span=h*(.37+.26*ease(0,.113,d));
  for(const [s,v,tint] of [[.023,.25,'#148eff'],[.009,.67,'#56eaff'],[.004,1,'#fffefa']]){
   c.fillStyle=tint;c.globalAlpha=fade*q*v;
   c.beginPath();c.moveTo(-span*.77,0);c.lineTo(0,-s*h*q);c.lineTo(span,0);c.lineTo(0,s*h*q);c.fill();
  }
  c.restore();
 }
 c.save();c.translate(w*.5,h*.154);c.scale(unit/850,unit/850);c.globalAlpha=fade;
 c.shadowColor='#02090f';c.shadowBlur=7;
 const left=max(0,f.duration-f.age),ratio=left/f.duration;
 c.textAlign='center';c.textBaseline='middle';c.fillStyle='#ffebc2';
 c.font='700 24px STKaiti, KaiTi, serif';c.fillText('斩 模 式',-56,0);
 c.font='italic 700 28px Georgia';c.fillStyle='#befaff';c.fillText(left.toFixed(1)+' s',54,-1);
 c.fillStyle='#101a22';c.fillRect(-187,23,374,5);
 c.fillStyle=left<1?'#ff9e70':'#98efff';c.fillRect(-187*ratio,23,374*ratio,5);
 c.restore();
 c.save();c.globalAlpha=fade;c.shadowBlur=8;c.shadowColor='#030711';c.fillStyle='#fff2ce';
 c.font='600 '+unit*.029+'px STKaiti,KaiTi,serif';c.textAlign='center';
 c.fillText(f.hits?'划动鼠标　·　连续出刀':'向任意方向划动鼠标',w*.5,h*.858);
 if(f.hits){
  c.translate(.851*w,.382*h);const k=1+(reducedMotion?0:.27*(1-ease(0,.18,f.age-f.hitT)));
  c.scale(k,k);c.fillStyle='#fff6d8';c.font='italic 700 '+unit*.092+'px Georgia';c.fillText(String(f.hits),0,0);
  c.font='700 '+unit*.032+'px STKaiti,KaiTi,serif';c.fillStyle='#ffc680';c.fillText('连 斩',0,unit*.046);
  const plates=b.model.fracture.parts;
  c.fillStyle='#f7e5c8';c.font='600 '+unit*.019+'px "Microsoft YaHei",sans-serif';
  c.fillText('破甲  '+plates.filter(q=>q.broken).length+' / '+plates.length,0,unit*.087);
 }
 c.restore();
}
function paintInk(){
 const el=$('ink'),z=state.zan,a=p.a?.last?p.a:null,end=state.seal;
 const cut=a&&a.age>=1.545&&a.age<1.79;
 const red=inkTime()>=0,glint=!red&&notoTime()>2.82;
 if(a&&a.age>2.3&&!redSilk)prepareVermilion();
 const report=state.mode==='win'&&red;
 if(!report&&(state.mode!=='play'||!(z||cut||glint||red))){
  if(!el.hidden)clearInk();
  return;
 }
 const w=canvas.width,h=canvas.height,m=w*.5,l=h*.5;
 if(el.width!==w||el.height!==h){el.width=w;el.height=h}
 el.hidden=false;
 const c=el.getContext('2d');c.clearRect(0,0,w,h);
 function stamp(id,tint,x,y,s,r,alpha=1,shadow=0,ratio=1){
  if(alpha<.002)return;c.save();c.globalAlpha=sat(alpha);c.translate(x,y);c.rotate(r);
  if(shadow){c.shadowBlur=shadow;c.shadowColor='#050100ec';c.shadowOffsetY=h*.009}
  c.drawImage(lettering(id,tint),-s*ratio*.5,-s*.5,s*ratio,s);c.restore();
 }
 function dim(k,base){
  const glow=c.createRadialGradient(m,l,.08*h,m,l,max(w*.63,h*.73));
  glow.addColorStop(0,'rgba(6,4,10,'+base+')');glow.addColorStop(1,'rgba(1,1,6,.96)');
  c.globalAlpha=k;c.fillStyle=glow;c.fillRect(0,0,w,h);c.globalAlpha=1;
 }
 function flecks(t,opacity){
  c.fillStyle='#ffd784';
  for(let i=0;i<68;i++){
   const x=m+sin(i*14.8+.12*t)*(.16+i%13*.042)*h,y=h*((i*.3571-t*.069*(1+i%4)+10)%1);
   c.globalAlpha=opacity*(.56+.35*sin(i*t*.132+i));
   c.fillRect(x,y,h*(.001+.00062*(i%5)),h*.0021);
  }
  c.globalAlpha=1;
 }
 let grade=0;
 if(z?.flow){
  el.setAttribute('aria-label','斩模式 · 向任意方向划动鼠标');
  drawBladeMode(c,z.flow,w,h);
 }else if(z){
  const t=z.life;
  const fade=ease(.17,.29,t);
  grade=ease(.03,.38,t);
  dim(grade,.28);flecks(t,grade);
  const grow=reducedMotion?0:.49*(1-ease(.172,.385,t));
  const size=min(h*.479,w*.45)*(1+grow),y=h*.458;
  stamp('wash','coal',m,y,size*1.31,.18,fade*.859,0,1.27);
  stamp('斬','red',m,y,size,-.05,fade,h*.023);
  if(t>.23){
   el.setAttribute('aria-label','斬 · 按住 Ctrl 进入斩模式');
   const prompt=ease(.23,.52,t),unit=Math.min(h*.026,w*.036);
   c.save();c.translate(m,h*.781);c.scale(unit*.01,unit*.01);
   c.strokeStyle='#ffe5b0';c.fillStyle='#fff0cb';
   c.globalAlpha=prompt*(reducedMotion?1:.91+.09*sin(4.5*t));c.lineWidth=4;
   c.shadowColor='#000';c.shadowBlur=6;
   c.textAlign='center';c.textBaseline='middle';c.font='bold 86px STKaiti,KaiTi,serif';
   c.fillText('按住',-392,0);c.fillText('进入斩模式',247,0);
   c.beginPath();c.roundRect(-265,-66,240,121,12);c.stroke();
   c.fillStyle='#ff5428';c.fillRect(-265,48,240*sat(z.grip/.108),9);
   c.fillStyle='#fff4d7';c.font='bold 82px Georgia';c.fillText('Ctrl',-145,-1);
   c.lineWidth=3;for(const f of [-1,1]){c.beginPath();c.moveTo(555*f,0);c.lineTo(724*f,0);c.stroke()}
   c.restore();
  }
 }else if(cut&&!reducedMotion){
  const t=a.age,k=ease(1.545,1.571,t)*(1-ease(1.578,1.696,t));
  grade=k*.82;dim(.23*k,.14);
  // A single tapered glint follows the rising cut through the impact stop.
  const ray=c.createLinearGradient(0,-h*.06,0,h*.06);
  ['#f9480000','#ff7d1733','#ffefd1','#ff843c25','#fe430000'].forEach((s,i)=>ray.addColorStop(i*.25,s));
  c.translate(m,l);c.rotate(-.493);c.scale(1,.61);c.globalAlpha=k*.84;
  c.fillStyle=ray;c.fillRect(-w,-h*.06,w*2,h*.12);
  c.globalAlpha=k;c.fillStyle='#fff5d2';c.beginPath();c.moveTo(-h,0);c.lineTo(0,-.004*h);c.lineTo(h,0);c.lineTo(0,.004*h);c.fill();
  c.resetTransform();c.globalAlpha=1;
 }else if(red){
  const dusk=report?1:ease(SEAL_DURATION-.63,SEAL_DURATION,end);
  $('shade').style.setProperty('--dusk',dusk.toFixed(4));
  el.setAttribute('aria-label',report?'忍杀定格':end?'忍杀':'纳刀');
  printLastCut(c,w,h,inkTime());
  if(end){
   // The duel is held at peak spray. Only the seals strike, then hold.
   const sz=min(.335*h,w*.282);
   for(let i=0;i<2;i++){
    const q=end-i*.156,opacity=ease(0,.071,q)*(1-ease(.05,.88,dusk));
    if(!opacity)continue;
    const size=sz*(1+(reducedMotion?0:.39*(1-ease(0,.139,q))));
    const x=m-.108*sz+(i?-.019:.021)*sz,y=l+(i?1:-1)*sz*.46,angle=i?-.074:-.025;
    stamp(i?'杀':'忍','coal',x+h*.004,y+h*.009,size*1.02,angle,opacity*.92);
    stamp(i?'杀':'忍','ivory',x,y,size,angle,opacity);
   }
  }
 }else if(glint){
  el.setAttribute('aria-label','纳刀');
  guardGlimmer(c,w,h,notoTime());
 }
 const filter=grade>.001?'saturate('+Math.max(.04,1-.94*grade).toFixed(2)+') contrast('+(1+.24*grade).toFixed(2)+')':'';
 if(canvas.style.filter!==filter)canvas.style.filter=filter;
}

// All offsets stay on the original attack axis. After passing Duoqi the
// vector from one fighter to the other flips, but the camera must not.
function hangingBlade(z,eye,target){
 const f=V(sin(z.axis),0,cos(z.axis)),side=V(-cos(z.axis),0,sin(z.axis));
 const center=V(mix(p.x,b.x,.5),1.18,mix(p.z,b.z,.5));
 const settle=ease(.0,.73,z.age),drift=1-Math.exp(-.324*max(0,z.life-.58));
 const angle=1.26+.16*settle+(reducedMotion?0:.136*drift);
 const span=(3.96-.41*settle-.18*drift)*max(1,1.59/camera.aspect);
 const at=center.clone().addScaledVector(side,sin(angle)*span).addScaledVector(f,-cos(angle)*span);
 at.y=1.09-.37*settle;
 const w=reducedMotion?1:ease(0,.608,z.age);
 target.copy(z.focus).lerp(center,w);eye.copy(z.eye).lerp(at,w);
 camera.fov=mix(z.lens,44.1,w);
 if(z.flow){
  const a=z.flow,k=ease(0,reducedMotion?.01:.34,a.age);
  const reach=3.14*max(1,1.42/camera.aspect);
  const pivot=V(b.x,1.448,b.z).addScaledVector(f,-.19).addScaledVector(side,-.205);
  const aim=pivot.clone().addScaledVector(f,-.914*reach).addScaledVector(side,.407*reach);
  aim.y=1.67;
  const hit=a.stroke?.hit&&!reducedMotion?Math.exp(-20*(a.age-a.hitT)):0;
  if(hit>.006){pivot.addScaledVector(side,a.stroke.dx*.064*hit);pivot.y-=a.stroke.dy*.067*hit}
  eye.lerp(aim,k);target.lerp(pivot,k);camera.fov=mix(camera.fov,47.74+hit*1.5,k);
  camera.updateProjectionMatrix();return reducedMotion?0:-.036*(1-k)+hit*.012;
 }
 camera.updateProjectionMatrix();
 return reducedMotion?0:-.036*settle;
}
function lastCut(a,eye,target){
 const t=a.age,yaw=a.axis??p.yaw;
 const forward=V(sin(yaw),0,cos(yaw)),right=V(-cos(yaw),0,sin(yaw));
 const enter=ease(.01,.307,t),narrow=max(1,1.25/camera.aspect);
 let lens,roll;
 if(t<1.756){
  const bind=ease(.34,.506,t),release=ease(.53,.76,t);
  const impact=bind-release,draw=ease(.716,1.364,t),strike=ease(1.359,1.572,t);
  const thrust=ease(1.573,1.775,t);
  const angle=1.12+.251*enter+.106*bind+.368*draw+.198*strike;
  const center=V(mix(p.x,b.x,.5),1.342+.189*bind-.079*draw+.012*strike,mix(p.z,b.z,.5));
  const span=(3.78-.73*enter-.282*impact-.217*draw+.363*strike+.44*thrust)*narrow;
  const pos=center.clone().addScaledVector(right,sin(angle)*span).addScaledVector(forward,-cos(angle)*span);
  pos.y=1.18+.162*impact-.648*draw+.349*strike+.162*thrust;
  if(a.eye){eye.copy(a.eye);target.copy(a.look)}
  eye.lerp(pos,enter);target.lerp(center,enter);
  lens=mix(a.lens||camera.fov,46.9-2.41*impact-.77*draw+1.14*strike,enter);
  roll=.025*enter-.047*impact-.077*draw+.099*strike;
  // The instant the blades separate, cut in under the guard. Return to
  // both silhouettes before the katana crosses the body.
  const gaze=ease(.69,.875,t)*(1-ease(1.2,1.412,t));
  if(gaze>0){
   const head=p.model.head.localToWorld(V(0,.12,.093));
   const frame=head.clone().addScaledVector(forward,.22);
   frame.y-=.15;
   const close=frame.clone().addScaledVector(forward,.96*narrow).addScaledVector(right,.86*narrow);
   close.y=head.y-.159;
   eye.lerp(close,gaze);target.lerp(frame,gaze);lens=mix(lens,38.9,gaze);roll-=gaze*.084;
  }
  const jolt=ease(1.493,1.575,t)*(1-ease(1.575,1.74,t));
  eye.addScaledVector(right,-.36*jolt);roll+=jolt*.065;lens-=jolt*2.1;
 }else{
  // Cut to the far side as the body clears the blade. Track the hero's
  // face on screen-left, leaving the other side free for the collapse.
  const pass=ease(1.756,2.065,t),settle=ease(2.04,2.54,t);
  const end=ease(.28,1.441,b.death);
  const angle=.182+.25*pass+.049*settle+.036*end;
  const span=(3.33-.762*pass-.222*settle+.184*end)*narrow;
  const side=.427+.121*pass;
  target.set(p.x,1.319+.028*pass-.021*settle-.038*end,p.z)
   .addScaledVector(right,-cos(angle)*side).addScaledVector(forward,-sin(angle)*side);
  eye.copy(target).addScaledVector(right,-sin(angle)*span).addScaledVector(forward,cos(angle)*span);
  eye.y=1.053+.201*pass+.14*settle-.098*end;
  lens=48-4.63*pass-.64*settle;
  roll=-.039*(1-pass);
 }
 camera.fov=lens;camera.updateProjectionMatrix();
 return roll;
}
// Follow the left side of the katana. As the guard reaches the mouth
// of the scabbard the view cuts to a wider two-shot on the same axis.
function notoShot(eye,target){
 const n=notoTime(),red=inkTime()>=0;
 if(n<0||reducedMotion&&!red)return;
 const f=V(sin(p.yaw),0,cos(p.yaw)),side=V(f.z,0,-f.x);
 const center=V((p.x+b.x)/2,1.115,(p.z+b.z)/2);
 const w=red?1:ease(.035,.86,n);
 if(w<=0)return;
 const near=ease(1.83,2.89,n),drift=ease(.02,2.93,n);
 const angle=red?1.226:.742+.472*drift;
 const at=V(p.x,.961-.056*drift,p.z)
  .addScaledVector(f,.025+.23*near).addScaledVector(side,.076);
 at.y+=.401*near;
 // All dimensions are in world units. Limit ultrawide and portrait crops
 // independently so the kneeling shin and the tip of the hilt stay in shot.
 const h=red?max(3.22,5.46/camera.aspect):mix(max(2.84,3.24/camera.aspect),max(1.259,1.69/camera.aspect),near);
 const lens=red?36:40-7.4*near;
 const span=h*.5/Math.tan(lens*PI/360);
 if(red)at.copy(center);
 const from=at.clone().addScaledVector(f,cos(angle)*span).addScaledVector(side,sin(angle)*span);
 from.y=at.y-(red?.345:.48-.386*near);
 target.lerp(at,w);eye.lerp(from,w);
 camera.fov=mix(camera.fov,lens,w);camera.updateProjectionMatrix();
}
// Ride the existing hit stop into a view along the pinned blade. The lock
// camera keeps tracking underneath, so a buffered counter can take over.
function pinCamera(shot,eye,target){
 const t=state.wallTime-shot.start;
 if(reducedMotion||!state.lock||state.finish||state.zan||state.bind||b.breakT||b.enter||p.a?.kind==='finish'||t>=.90){
  cam.pinShot=null;return 0;
 }
 // On the freeze frame speed still belongs to the incoming dodge.
 if(shot.exit===undefined&&(p.a||(!state.freeze&&p.speed)||p.air||p.evade||p.guard||p.drink||p.crouch||p.charge||p.stun||b.a)){
  shot.exit=t;
 }
 const release=shot.exit===undefined?1:1-ease(shot.exit,shot.exit+.168,t);
 if(release===0){cam.pinShot=null;return 0}
 const w=ease(0,.192,t)*(1-ease(.35,.90,t))*release;
 const sweep=ease(.14,.60,t),rise=ease(.225,.484,t);
 const axis=shot.axis,forward=V(sin(axis),0,cos(axis)),side=V(-cos(axis),0,sin(axis));
 // Never cross the axis, even if the two fighters turn during the dodge.
 if(shot.sign===undefined)shot.sign=side.dot(eye.clone().sub(shot.mark))<0?-1:1;
 const aim=shot.mark.clone().addScaledVector(forward,.145+.063*rise);
 aim.y+=.521+.396*rise;
 const span=(1.82+1.04*rise)*max(1,1.37/camera.aspect);
 const at=aim.clone().addScaledVector(side,shot.sign*span)
  .addScaledVector(forward,(-.29+.48*sweep)*span);
 at.y=.218+.38*rise;
 eye.lerp(at,w);target.lerp(aim,w);
 return -.026*w*shot.sign;
}
function reposition(dt){
 const r=cam,d=dist(p,b),lock=state.lock,theta=PI-yawTo(p,b);
 const dx=+has('ArrowRight')-has('ArrowLeft'),dy=+has('ArrowDown')-has('ArrowUp');
 r.manual=max(0,r.manual-dt);
 if(!lock&&dx){r.yaw+=dx*dt*2.54;r.manual=1.55}
 if(dy){r.pitch=clamp(r.pitch+dy*dt*1.583,-.15,.9);r.manual=1.55}
 if(lock)r.yaw=turn(r.yaw,theta,13,dt);
 const close=smooth(sat((7.67-d)/5.55));
 r.cin=damp(r.cin,p.a?.kind==='finish'?1:0,7,dt);
 // Keep both combatants on their own side during close strafes. At range
 // reduce the shoulder angle to retain depth rather than pulling back.
 const shoulder=atan2(2.21,max(1.09,d-.64));
 r.viewSide=damp(r.viewSide,lock?shoulder+.176*r.cin:0,8,dt);
 const follow=r.yaw-r.viewSide;
 if(lock){
  const aim=theta-clamp(diff(theta,follow),shoulder*.82,min(1.37,shoulder*1.22));
  // Dashing through a target may reverse its bearing in one frame.
  const sweep=dt*(10+max(0,d-2)*3);
  r.eye+=clamp(diff(aim,r.eye),-sweep,sweep);
 }else r.eye=follow;
 if(!r.manual&&lock)r.pitch=damp(r.pitch,.139+.132*close,3,dt);
 const separation=d*sin(theta-r.eye);
 const offsetTarget=lock?clamp(separation*.534,.52,1.136):.735;
 r.offset=damp(r.offset,offsetTarget,11,dt);
 const apex=lock&&b.a?.leap?2.667*sin(PI*sat(((b.a.age+.126)/b.a.hit-.128)/.854)):0;
 const lift=lock?max(b.y,apex):0;
 const high=lock&&b.a?.motion==='over'&&!b.a.did;
 const anticipation=high?smooth(sat(b.a.age*3.8))*.32:0;
 r.rise=damp(r.rise,lock?.454*p.y+.391*lift+anticipation:p.y,13,dt);
 const side=V(cos(r.eye),0,sin(r.eye)),forward=V(sin(r.eye),0,-cos(r.eye));
 const offset=lock?min(r.offset,separation*.62):min(1,camera.aspect/1.51)*r.offset;
 const target=V(p.x,1.357+r.rise+.09*close-.098*p.model.bend-.218*r.cin,p.z).addScaledVector(side,offset);
 const pitch=r.pitch-.029*lift+.031*p.y;
 const back=forward.clone().multiplyScalar(-cos(pitch));back.y=sin(pitch);
 const reach=clamp(r.zoom+close*.343+.872*lift+.475*p.y+anticipation*1.69+min(2.4,max(0,d-7)*.24)-.67*r.cin,2.81,8.77);
 // Constrain both feet, both heads and the real blade cue to the camera
 // frustum. These are lower bounds only, so ordinary shots keep their zoom.
 const cue=b.model.signal.visible?b.model.signal.userData.star.getWorldPosition(V()):null;
 let needed=0;
 if(lock&&!state.intro&&!b.enter&&r.cin<.015){
  const half=Math.tan(57.7*PI/360),scale=camera.aspect*half,sp=sin(pitch),cp=cos(pitch);
  function fit(x,y,z,limitX,limitY){
   const dx=x-target.x,dy=y-target.y,dz=z-target.z;
   const lateral=dx*side.x+dz*side.z,depth=dx*forward.x+dz*forward.z;
   const height=dy*cp+depth*sp;
   needed=max(needed,max(abs(lateral)/(scale*limitX),abs(height)/(half*limitY))-depth*cp+dy*sp);
  }
  for(const e of [p,b]){
   fit(e.x,e.y,e.z,.73,.752);
   fit(e.x,e.y+(e===b?2.51:2.09),e.z,.73,.75);
  }
  if(cue)fit(cue.x,cue.y,cue.z,.881,.73);
 }
 r.length=max(needed,damp(r.length,reach,reach>r.length?10.8:5.4,dt));
 const focus=target.clone().addScaledVector(back,r.length);
 if(!reducedMotion&&state.shake>.002){
  const k=state.shake;target.x+=rand(-k,k);target.y+=rand(-k,k);target.z+=rand(-k,k);
 }
 const fov=57.7+3.36*p.run+2.1*r.rise-3.75*r.cin-(state.clang>0?.857:0);
 const reveal=!reducedMotion&&b.enter>0&&!state.finish&&p.a?.kind!=='finish';
 camera.fov=reveal?39:r.revealing?fov:damp(camera.fov,fov,15.22,dt);r.revealing=reveal;camera.updateProjectionMatrix();
 let roll=0;
 camera.position.copy(focus);
 if(r.pinShot)roll=pinCamera(r.pinShot,camera.position,target);
 // The opening exchanges play over the duel. Any action cuts immediately back to the normal camera.
 if(reveal){
  const head=b.model.head,front=V(0,0,1).applyQuaternion(head.getWorldQuaternion(new T.Quaternion()));
  const look=atan2(front.x,front.z)+.13,span=1.39+.135*sat(b.enter/1.76);
  target.copy(head.localToWorld(V(0,-.055,.14)));
  camera.position.copy(target).add(V(sin(look)*span,.09,cos(look)*span));
  for(const l of beacons)if(l.up&&dist(l,camera.position)<1.5)l.g.visible=false;
 }else if(!reducedMotion&&state.intro>0){
  const speaker=state.intro>1.17?b:p;
  const fromBoss=speaker===b,age=fromBoss?3.28-state.intro:1.17-state.intro;
  const look=yawTo(speaker,fromBoss?p:b)+(fromBoss?-.74:.67);
  const span=(fromBoss?3.28:2.42)-.21*age;
  camera.position.set(speaker.x+sin(look)*span,fromBoss?1.38:1.66,speaker.z+cos(look)*span);
  target.set(speaker.x+(fromBoss?-.19:.17),fromBoss?1.65:1.48,speaker.z);
 }else if(state.bind&&!reducedMotion){
  const a=state.bind,blend=ease(0,.31,a.age)*(1-ease(.91,a.duration,a.age));
  const angle=a.axis-PI+.99,span=3.06*max(1,1.42/camera.aspect);
  const spot=a.point.clone().add(V(sin(angle)*span,-.14,cos(angle)*span));
  if(!beacons.some(l=>l.up&&dist(l,spot)<1.2)){
   target.lerp(a.point,blend);camera.position.lerp(spot,blend);
   roll=-.046*blend;
  }
 }else if(state.zan){
  roll=hangingBlade(state.zan,camera.position,target);
 }else if(p.a?.kind==='finish'&&p.a.last){
  if(!reducedMotion)roll=lastCut(p.a,camera.position,target);
  else{
   // A single static side view covers the entire pass without a lens change.
   const {axis=p.yaw,mark=b,from=p,guard=b}=p.a;
   target.set(mark.x+.18*sin(axis),1.28,mark.z+.18*cos(axis));
   // Include the original stance when the finishing lane starts at the rim.
   let span=5.23*max(1,1.36/camera.aspect);
   for(const e of [from,guard]){
    const x=e.x-target.x,z=e.z-target.z;
    const depth=z*sin(axis)-x*cos(axis),side=x*sin(axis)+z*cos(axis);
    span=max(span,depth+max(3.73,(abs(side)+.7)*2.43/camera.aspect));
   }
   camera.position.copy(target).add(V(-cos(axis),.177,sin(axis)).multiplyScalar(span));
   camera.fov=57.7;camera.updateProjectionMatrix();
  }
  notoShot(camera.position,target);
 }else if(!reducedMotion&&p.a?.kind==='finish'){
  const a=p.a,cut=ease(0,.3,a.age)*ease(0,.45,a.len-a.age),angle=yawTo(p,b)+PI;
  const sweep=angle-1.18-.19*a.age;
  const mid=V((p.x+b.x)/2,1.36,(p.z+b.z)/2);
  const span=3.86+max(0,d-1.32)*.85;
  const pos=mid.clone().add(V(sin(sweep)*span,-.36+.49*a.age,cos(sweep)*span));
  if(!beacons.some(l=>l.up&&dist(l,pos)<1.23)){
   target.lerp(mid,cut);camera.position.lerp(pos,cut);
  }
 }
 // Test the actual sight lines after camera cuts; a lamp left or right
 // of the centre ray can still hide a fighter or the glowing blade.
 const eye=camera.position;
 function blocked(l,x,y,z){
  const dx=x-eye.x,dz=z-eye.z;
  const t=((l.x-eye.x)*dx+(l.z-eye.z)*dz)/max(.001,dx*dx+dz*dz);
  if(t<0||t>.98||mix(eye.y,y,t)>2.61)return false;
  return hypot(l.x-eye.x-t*dx,l.z-eye.z-t*dz)<.78+.21*t;
 }
 for(const l of beacons){
  if(!l.up)continue;
  const behind=blocked(l,p.x,p.y+.78,p.z)||lock&&blocked(l,b.x,b.y+.79,b.z)||
   cue&&blocked(l,cue.x,cue.y,cue.z)||hypot(l.x-eye.x,l.z-eye.z)<.86||
   (state.zan||p.a?.kind==='finish')&&(blocked(l,(p.x+b.x)*.5,1.53,(p.z+b.z)*.5)||hypot(l.x-eye.x,l.z-eye.z)<1.33);
  if(behind)l.g.visible=false;
 }
 camera.lookAt(target);if(roll)camera.rotateZ(roll);camera.updateMatrixWorld();
}
const clock=t=>[floor(t/60),floor(t)%60].map(n=>String(n).padStart(2,'0')).join(':');
function anchor(id,v,low=.015){
 const el=$(id),q=v.clone().project(camera);
 el.hidden=q.z>=1||q.z<0||abs(q.x)>1.06||abs(q.y)>1.1;
 el.style.left=50*(q.x+1)+'%';el.style.top=100*max(low,(1-q.y)*.5)+'%';
 return el;
}
function paintHUD(){
 const s=state,a=b.a,open=canFinish(),defenseless=b.breakT>0,finishing=!!s.zan||p.a?.kind==='finish';
 const warn=a&&!a.did&&!s.finish&&!finishing;
 const wave=waves.some(w=>!w.hit&&w.r<dist(p,w)+.25);
 function fill(id,v,hot=false){
  const x=$(id);x.style.transform='scaleX('+sat(v)+')';x.classList.toggle('hot',hot&&v>.76);
 }
 fill('bossHp',b.hp/b.maxHp);fill('bossLoss',b.hp/b.maxHp);fill('bossPost',b.stance/b.cap,true);
 fill('hpBar',p.hp/100);fill('hpLoss',p.hp/100);fill('post',p.stance/p.cap,true);fill('blue',p.focus/100);
 $('clock').textContent=clock(s.t);$('hp').textContent=p.hp;
 const lesson={bind:'拼刀',forms:'五式',pair:'双刀',stab:'突刺',low:'下段',leap:'变招',exchange:'攻防',skirt:'侧闪',wave:'潮浪'}[s.drill];
 const success=s.drill==='bind'?s.bindWins:s.drill==='skirt'?s.evadeCuts:s.drill==='wave'?s.surfs:s.drill==='pair'?s.parries:s.parries+s.counters+s.stomps+s.dodges+(s.drill==='forms'?s.surfs:0);
 const timing=$('timing');timing.hidden=!lesson||!s.timing||!!s.finish;
 if(!timing.hidden){
  timing.querySelector('span').textContent=s.timing.result;
  timing.querySelector('em').textContent=s.timing.tip;
 }
 $('phase').classList.toggle('training',!!lesson);
 $('phase').textContent=lesson?(s.drill==='forms'&&b.title?b.title:lesson+'对练')+(practiceTempo<1?' · 75%':'')+'　成功 '+success+' / '+s.attempts+'　T 挑战多奇':b.phase?'贰 之 阵':'壹 之 阵';
 const lit=bladeWindow(a);
 const danger=warn&&a.danger&&a.hit-a.age<=DANGER_LEAD;
 $('danger').hidden=!danger;
 $('danger').classList.toggle('lit',!!danger&&lit);
 document.querySelectorAll('.medallion').forEach((m,i)=>m.classList.toggle('spent',s.finalBlow>i));
 document.querySelectorAll('.medicine i').forEach((m,i)=>m.classList.toggle('spent',p.heal<=i));
 document.querySelector('.medicine').classList.toggle('active',p.mend>0);
 $('smoke').className='seal'+(p.smokeCD>0?' dry':'');
 $('cool').textContent=p.smokeCD>0?Math.ceil(p.smokeCD):'';
 $('ult').className='seal'+(p.focus>=100?' charged':' dry');
 $('fill').textContent=p.focus>=100?'':floor(p.focus)+'%';
 $('poiseText').textContent=p.breakT?'架势崩溃':p.stance>74?'架势不稳':'架势';
 $('action').textContent=p.breakT?'失衡':p.shade?'烟遁':p.charge?'蓄力':p.drink?'捏丸':p.vaultT?'踩头':p.roll?'踏刃':p.air?'腾空':p.evade?'闪避':p.deflect?'弹刀':p.guard?'格挡':p.a?.kind==='returnCut'?'回身斩':p.a?'出刀':p.run?'奔跑':p.crouch?'蹲伏':'持刀';
 $('damage').style.opacity=s.hit+max(0,.24-p.hp*.008);
 $('bloom').style.opacity=s.flash;
 if((s.lock||open)&&!finishing&&!s.finish){
  const dot=anchor('lock',V(b.x,b.y+(defenseless?1.043:1.509),b.z));
  dot.classList.toggle('red',open);
 }else $('lock').hidden=true;
 if(s.clang>0&&s.clash&&!s.zan){
  const item=s.clash,el=anchor('collision',item.point);
  el.style.transform='translate(-50%,-50%) scale('+(1.72-s.clang*3.997)+')';
  el.style.opacity=sat(s.clang*5.17);el.classList.toggle('red',!item.perfect);
 }else $('collision').hidden=true;
 $('chain').hidden=!(s.row>1&&p.hitT>0);
 $('chain').firstChild.textContent=s.row;
 $('alert').style.opacity=sat(s.seconds*4);
 $('alert').textContent=s.seconds?s.text:'';
 const coach=s.coach>0&&!s.seconds&&!lit;
 $('call').classList.toggle('coach',coach);
 $('call').textContent=coach?s.feedback:warn&&b.title&&!s.seconds&&!a.danger&&!a.wave&&(a.weight===2||b.move==='cut'&&b.step===1)?'— '+b.title+' · '+a.name+' —':'';
 const opening=s.intro>0,transition=b.enter>0&&!s.finish;
 const cinema=opening||finishing||transition;
 $('hud').classList.toggle('cinema',cinema);
 $('hud').classList.toggle('vermilion',inkTime()>=0);
 paintInk();
 const line=opening?(s.intro>1.17?'<b>多奇</b>那场大火里……竟然还有活口。':'<b>猫忍</b>拔刀吧。'):transition&&!finishing?'<b>多奇</b>看来，当年就该亲手解决你。':'';
 if($('sceneLine').dataset.key!==line){$('sceneLine').innerHTML=line;$('sceneLine').dataset.key=line}
 let h='',gold=false;
 if(!cinema&&!s.finish){
  if(s.bind){
   const a=s.bind;gold=a.age>=.38;
   h=a.success===null?(gold?'<kbd>右键 / K</kbd> 拨刀':'拼刀　·　等交刃处闪光'):a.success?'拨开　·　准备回刃':'退开';
  }else if(defenseless){h=b.phase?'靠近多奇　·　按住 <kbd>Ctrl</kbd> 进入斩模式':open?'<kbd>左键 / J</kbd> 忍杀':'靠近红点　<kbd>左键 / J</kbd> 忍杀';gold=true}
  else if(p.breakT)h=p.breakT<.72?'<kbd>Shift</kbd> 受身':'架势崩溃';
  else if(canStomp()){h='<kbd>空格</kbd> 再按一次 · 踩头';gold=true}
  else if(p.returnWindow>0&&!p.a&&!p.air){h='<kbd>左键 / J</kbd> 回身斩';gold=true}
  else if(wave||warn&&a.wave)h='<b class="waveCue">潮浪</b>　'+(wave||lit?'<kbd>空格</kbd> 跳过浪头':'等浪头接近再跳');
  else if(warn&&a.danger){
   const low=a.motion==='low';
   h=low?'<b class="lowEdge">下段横劈</b>　'+(lit?'<kbd>空格</kbd> 起跳 · 再按踩头':'等绯光再起跳'):
    '<b>突刺</b>　'+(lit?'':'等红光　')+(s.lock?'<kbd>Shift</kbd> 踏刃　或　':'')+'<kbd>右键 / K</kbd> 弹刀';
   gold=lit;
  }
  else if(p.punish>.03&&!p.a&&!p.breakT&&!p.stun&&!p.air){h='<kbd>左键 / J</kbd> 回刃追击';gold=true}
  else if(p.air&&p.punish>.03)h='<kbd>L</kbd> 下劈';
  else if(p.charge>.11)h=p.charge>=.621?'松开 <kbd>L</kbd> 居合':'居合　'+floor(100*p.charge/.621)+'%';
  else if(warn&&s.drill==='skirt'){
   h=!s.lock?'<kbd>Tab</kbd> 锁定多奇':lit?'<kbd>A / D</kbd> + <kbd>Shift</kbd> 侧闪':'等金光 · 准备侧闪';gold=lit;
  }
  else if(warn&&canBind(a)&&(!s.drill||s.drill==='bind')){
   gold=lit;
   h=(lit?'':'等金光　')+'<kbd>L</kbd> 拼刀'+(s.drill?'':'　或　<kbd>右键 / K</kbd> 弹刀');
  }
  else if(warn){
   const beat=['壹','贰','叁','肆'][b.step-1]||'壹';
   h='<span class="beat">'+beat+'</span>'+(lit?'<b class="goldEdge">弹刀</b>　<kbd>右键 / K</kbd>':'<span class="wait">等刀刃闪金光</span>');
   gold=lit;
  }
  else if(b.backHop)h='燕返 · 等他拔刀';
  else if(b.route)h='多奇侧移 · 等他出刀';
  else if(b.ready)h=b.step?'看下一刀':'多奇还手 · 准备接刀';
  else if(b.exposed>.2&&!p.a&&!p.air&&!p.stun&&!b.stun){h='<kbd>左键 / J</kbd> 追击';gold=true}
  else if(s.drill==='bind'&&!p.a)h='等重刀闪金光　·　<kbd>L</kbd> 拼刀';
  else if(s.drill==='exchange'&&!b.a&&!p.a)h=b.blocks?'<kbd>左键 / J</kbd> 再攻一刀':'<kbd>左键 / J</kbd> 先攻两刀';
  else if(s.drill==='skirt'&&!p.a)h='等金光 · <kbd>A / D</kbd> + <kbd>Shift</kbd> 侧闪';
  else if(p.focus>=100&&dist(p,b)<8.65&&!p.a&&!warn)h='<kbd>F</kbd> 镜斩';
  else if(p.hp<49&&p.heal&&!warn&&!p.drink&&!p.mend)h='<kbd>R</kbd> 捏碎回春丸';
 }
 if($('hint').dataset.key!==h){$('hint').innerHTML=h;$('hint').dataset.key=h}
 $('hint').classList.toggle('gold',gold);
}

// The title uses the same arena and rigs, without advancing either combatant.
const reducedMotion=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let still=0,leanX=0,leanY=0,mouseAimX=0,mouseAimY=0;
const score=(()=>{
 const track=$('bgm'),theme=$('theme'),slider=$('musicLevel'),out=$('musicOut');
 let level=42,lastLevel=42,duck=1,current=null;
 function update(){
  slider.value=level;out.textContent=level+'%';
  track.muted=theme.muted=state.mute||!level;
  theme.volume=level*.01;
  track.volume=level*.01*duck;
 }
 function volume(v){
  level=clamp(Math.round(v),0,100);if(level)lastLevel=level;
  update();
  try{localStorage.setItem('kagami-tide-volume',String(level))}catch{}
 }
 function ensure(){
  if(!current||!current.paused||document.hidden)return;
  const selected=current;
  selected.play().catch(e=>{
   if(current!==selected||e.name==='AbortError')return;
   if(e.name==='NotAllowedError'){
    if(selected===theme&&theme.paused&&!theme.muted)$('themeHint').hidden=false;
   }else console.warn('配乐加载失败',e);
  });
 }
 theme.addEventListener('playing',()=>{$('themeHint').hidden=true});
 function select(next,rewind){
  $('themeHint').hidden=true;
  if(current&&current!==next)current.pause();
  current=next;
  if(rewind){current.currentTime=0;duck=1}
  update();ensure();
 }
 function menu(){select(theme,true)}
 function start(rewind=false){select(track,rewind)}
 function pause(){current?.pause();current=null}
 function tick(dt){
  const low=state.clang>0||state.flash>.1;
  const n=notoTime();
  const levelTarget=state.zan?.146:state.seal?.117:n>=0?.41-.358*ease(1.12,2.99,n):
   p.a?.last?(p.a.age<.76?.52:p.a.age<FINAL_HIT?.28:.46):low?.495:1;
  duck=damp(duck,levelTarget,low?49:7.36,dt);
  if(abs(track.volume-level*.01*duck)>.001)track.volume=level*.01*duck;
 }
 try{
  const v=localStorage.getItem('kagami-tide-volume');
  if(v!==null&&Number.isFinite(+v))volume(+v);
 }catch{}
 slider.oninput=()=>volume(+slider.value);
 document.addEventListener('visibilitychange',()=>{
  if(document.hidden)current?.pause();else ensure();
 });
 window.addEventListener('focus',ensure);
 update();
 return {start,pause,menu,tick,update,ensure,toggle:()=>volume(level?0:lastLevel)};
})();
// A layer of rain between the swordsman and the shrine. Keep the rain in
// world space so the camera shift and the silhouette both occlude it.
let coverArt;
function makeCoverArt(){
 const props=group(scene),geo=new T.BufferGeometry(),points=[],seeds=[];
 const phase={value:0};
 // Do not advance the random sequence used by the duel.
 const sample=i=>{const x=sin(12.9898*i)*43758.545;return x-floor(x)};
 for(let i=0;i<480;i++){
  const x=sample(4*i+1)*12-6,z=sample(4*i+2)*8-5;
  for(let end=0;end<2;end++){
   points.push(x,sample(4*i+3),z);
   seeds.push(end,1.48+1.08*sample(4*i+4));
  }
 }
 geo.setAttribute('position',new T.Float32BufferAttribute(points,3));
 geo.setAttribute('drop',new T.Float32BufferAttribute(seeds,2));
 const rain=new T.LineSegments(geo,new T.ShaderMaterial({
  uniforms:{phase},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  vertexShader:`
   uniform float phase;attribute vec2 drop;varying float light;
   void main(){
    float y=fract(position.y-phase*drop.y)*5.7+drop.x*drop.y*.088;
    vec3 at=vec3(position.x-y*.213,y,position.z+y*.044);
    vec4 p=viewMatrix*vec4(at,1.);
    light=mix(.195,.012,drop.x)*smoothstep(0.,.26,y)*smoothstep(2.,4.6,-p.z);
    gl_Position=projectionMatrix*p;
   }`,
  fragmentShader:'varying float light;void main(){gl_FragColor=vec4(.53,.78,1.,light);}'
 }));
 rain.frustumCulled=false;props.add(rain);
 const glint=group(p.model.sword);
 const spark=aura(glint,0,0,0,.29,.29,0x88ccff);
 const sliver=aura(glint,0,0,0,.42,.018,0xf2fcff);
 const core=aura(glint,0,0,0,.046,.046,0xffffff);
 for(const m of [spark,sliver,core])m.material.depthTest=false;
 // The cold reflection is limited to grazing facets of the armour and
 // hair. Keep the skin texture and the duel's healing material untouched.
 const trim=[],rim=p.model.mat.clone();
 p.model.rig.traverse(part=>{if(part.material===p.model.mat)trim.push(part)});
 rim.onBeforeCompile=shader=>{
  shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
   float grazing=pow(1.-clamp(abs(dot(normal,normalize(vViewPosition))),0.,1.),3.);
   float moonEdge=max(0.,dot(normal,vec3(-.83,.56,0.)));
   outgoingLight+=grazing*(vec3(.007,.018,.037)+vec3(.16,.31,.5)*moonEdge);
   #include <opaque_fragment>`);
 };
 rim.customProgramCacheKey=()=>'tide-cover';
 return {props,phase,glint,spark,sliver,core,trim,rim,axis:V()};
}
function showTitle(){
 resetDuel();state.mode='title';score.menu();still=leanX=leanY=mouseAimX=mouseAimY=0;
 $('hud').hidden=true;$('title').hidden=false;$('curtain').hidden=true;
 releaseMouse();
 p.z=3.6;
 const enemy=b.model;
 enemy.rig.visible=enemy.blob.visible=enemy.flyingMask.visible=enemy.crestChip.visible=false;
 coverArt??=makeCoverArt();
 for(const part of coverArt.trim)part.material=coverArt.rim;
 coverArt.props.visible=coverArt.glint.visible=true;
 rainPhase.value=0;titleMoon.value=1;
 if(document.activeElement instanceof HTMLElement)document.activeElement.blur();
 titleFrame(.05);
}
function titleFrame(dt){
 if(!reducedMotion)still+=dt;
 const t=still,aspect=camera.aspect;
 leanX=damp(leanX,reducedMotion?0:mouseAimX,4.5,dt);
 leanY=damp(leanY,reducedMotion?0:mouseAimY,4.5,dt);
 const pulse=sin(t*.346),x=pulse*.024+.075*leanX;
 const tall=aspect<.89,depth=tall?2.69:2.235;
 const fov=(tall?57:45.4+max(0,1.46-aspect)*13)+.46*sin(t*.319);
 const offset=tall?.19:mix(.543,.459,sat((aspect-1.05)/.75));
 p.x=(tall?.506:.084)+depth*Math.tan(fov*PI/360)*aspect*offset;
 p.yaw=tall?-.867:-.985;
 animate(p,t,reducedMotion?0:dt);
 const m=p.model,{phase,glint,sliver,spark,core}=coverArt;
 phase.value=t;
 // The cover pose aims the blade and both wrists before the reflection.
 const u=.46+.44*sin(.8*t-.79),shine=.55+.43*cos(.78*t);
 glint.position.set(.023+.04*u*u,.335+.792*u,.012);
 sliver.material.rotation=.24;sliver.material.opacity=shine;
 core.material.opacity=shine;spark.material.opacity=.64*shine;
 // Title gusts share the same physical length as combat cloth.
 m.rig.updateMatrixWorld(true);
 camera.fov=fov;camera.updateProjectionMatrix();
 camera.position.set(x,(tall?.89:1.184)+.044*leanY+.012*sin(t*.293),p.z+depth+.035*pulse);
 camera.lookAt(tall?.312:.011,(tall?1.05:1.455)+.009*leanY,p.z);
 camera.updateMatrixWorld();
 scenery(t,0,dt);
 shockLight.color.setHex(0x94cdff);shockLight.position.set(p.x-.44,2.34,p.z-.43);
 shockLight.intensity=7.2+.48*pulse;
 renderer.render(scene,camera);
}
function startRound(drill=''){
 const opening=state.mode==='title';
 for(const part of coverArt.trim)part.material=p.model.mat;
 coverArt.props.visible=coverArt.glint.visible=false;
 b.model.blob.visible=true;
 titleMoon.value=0;resetDuel();state.started=true;
 state.intro=opening?3.28:0;b.cd=opening?3.6:1.245;
 if(drill){
  state.drill=drill;p.x=b.x=0;p.z=1.18;b.z=-1.18;b.cd=1;
 }
 $('title').hidden=true;$('hud').hidden=false;
 takeMouse();audioBus.wake();score.start(true);
 camera.fov=57.7;camera.updateProjectionMatrix();
 step(.001);draw();last=performance.now();
 if(opening&&!reducedMotion){
  const layer=$('curtain');layer.hidden=false;
  layer.animate([{opacity:.92},{opacity:0}],{duration:387,easing:'ease-out'}).onfinish=()=>layer.hidden=true;
 }
}
function titleEvents(){
 $('title').addEventListener('click',()=>{if(state.mode==='title')startRound()});
 // An explicit gesture can unlock the title track without starting the duel.
 $('title').addEventListener('mousedown',e=>{
  if(e.button===2&&state.mode==='title'){e.preventDefault();score.ensure()}
 });
 $('title').addEventListener('pointermove',e=>{
  mouseAimX=e.clientX/innerWidth-.5;mouseAimY=e.clientY/innerHeight-.5;
 });
 $('title').addEventListener('contextmenu',e=>e.preventDefault());
 $('toTitle').onclick=showTitle;
}

// Pause-only turntable. No combat ticks, cloned skeletons or mutable duel
// objects are used here. The canvas returns to the same DOM position on exit.
function setupGallery(){
 const launcher=$('gallery'),modal=document.createElement('dialog');
 modal.id='armory';modal.setAttribute('aria-labelledby','armoryTitle');
 modal.innerHTML=`
 <div class="silkFrame" aria-hidden="true"></div>
 <div class="armoryHead"><div id="armoryTitle"><svg><use href="#sea"/></svg>观武</div>
 <button type="button" class="armoryExit">返回暂停 <kbd>Esc</kbd></button></div>
 <div class="armoryLegend" aria-live="polite"><small></small><strong></strong><span></span></div>
 <div class="armoryActions">
  <div aria-label="选择角色" role="group"><button data-figure="0">猫忍</button><button data-figure="1">多奇</button></div>
  <div class="armoryHelp">拖动旋转　·　滚轮缩放</div>
  <div aria-label="取景" role="group"><button data-range="0">全身</button><button data-range="1">近景</button><button data-reset>归位</button></div>
 </div>`;
 document.body.appendChild(modal);
 const find=s=>modal.querySelector(s);
 const back=find('.armoryExit'),parent=canvas.parentNode,anchor=canvas.nextSibling;
 let studio,models,lens,light,deck,raf,now=0,t=0,selected=0,yaw=0,pitch=0,zoom=0,target=0,drag=null;
 function assemble(){
  studio=new T.Scene();lens=new T.PerspectiveCamera(31,1,.035,60);
  const savedSeed=seed;
  try{
   models=['hero','boss'].map(role=>{
    const m=character(role);
    // The detached pieces are created in world space by character().
    for(const part of [m.blob,m.crestChip,m.flyingMask])part?.removeFromParent();
    studio.add(m.rig);
    installSuit(m);
    if(m.hero){m.pellet.visible=false}
    else{fitFracture(m);m.sword.userData.surge.visible=false}
    return m;
   });
  }finally{seed=savedSeed}
  const backdrop=makeTexture(1024,768,ctx=>{
   const g=ctx.createRadialGradient(595,293,12,595,293,560);
   g.addColorStop(0,'#526479');g.addColorStop(.37,'#2c3d50');
   g.addColorStop(.77,'#101a28');g.addColorStop(1,'#070b12');
   ctx.fillStyle=g;ctx.fillRect(0,0,1024,768);
   for(let j=1;j<15000;j++){
    ctx.fillStyle='rgba(220,230,245,.044)';
    ctx.fillRect((j*187.518)%1024,(j*j*9.39)%768,1,1);
   }
  });
  backdrop.colorSpace=T.SRGBColorSpace;studio.background=backdrop;
  studio.add(new T.HemisphereLight(0xd3e8ff,0x99816e,1.37));
  function lamp(color,power,x,y,z){
   const l=new T.DirectionalLight(color,power);l.position.set(x,y,z);studio.add(l);return l;
  }
  lamp(0xffe1c3,2.75,3,4,4);lamp(0x95c9ff,3.6,-4,2,-2);
  light=lamp(0xffab61,3,1,1,-3);
  deck=group(studio);
  tube(deck,0x151b27,0,-.054,0,1.57,1.5,.104,96);
  tube(deck,0x91704a,0,-.061,0,1.57,1.57,.013,96);
  for(const r of [1.19,1.25,1.55])mesh(deck,new T.RingGeometry(r,r+.006,96),0xa58351,0,0,0,1,1,1,-PI/2);
  for(let i=0;i<64;i++){
   const a=i*PI/32;
   box(deck,i%8?0x705843:0xcc9b5d,1.22*sin(a),0,1.22*cos(a),i%8?.007:.025,.004,i%8?.031:.094,0,a);
  }
  spot(deck,0,.005,0,2.36,1.83,0x02040a,.96);
 }
 function pose(m){
  const big=m.boss;
  m.rig.rotation.y=yaw;
  showcaseStance(m,big,t);
  for(const [j,q] of m.plume.entries())q.rotation.x=-.1+.073*sin(t*2+j*.47);
  streamScarves(m,t);
 }
 function render(time){
  if(!modal.open)return;
  const dt=clamp((time-now)*.001,0,.043);now=time;
  if(!reducedMotion)t+=dt;
  zoom=reducedMotion?target:damp(zoom,target,12.8,dt);
  const m=models[selected],big=m.boss,aspect=innerWidth/innerHeight;
  pose(m);
  const fit=max(1,.91/aspect),k=min(1,zoom);
  const distance=(big?6.59:5.2)*pow(big?.343:.302,zoom)*fit;
  const y=mix(big?1.319:1.027,big?2.209:1.779,k);
  const a=max(mix(.107,.01,k)+pitch,Math.asin(clamp((.145-y)/distance,-1,1)));
  lens.aspect=aspect;
  lens.setViewOffset(innerWidth,innerHeight,aspect<.86?0:-innerWidth*.083,0,innerWidth,innerHeight);
  lens.position.set(0,y+sin(a)*distance,cos(a)*distance);lens.lookAt(0,y,0);
  renderer.render(studio,lens);
  raf=requestAnimationFrame(render);
 }
 function describe(){
  models.forEach((m,i)=>m.rig.visible=i===selected);
  light.color.setHex(selected?0xff8e49:0xffb777);
  const text=selected?['贰　/　断潮台','多奇','鬼面　·　赤漆胴丸']:['壹　/　断潮台','猫忍','赤巾　·　夜行衣'];
  ['small','strong','span'].forEach((el,i)=>find('.armoryLegend '+el).textContent=text[i]);
  for(const btn of modal.querySelectorAll('[data-figure]'))btn.setAttribute('aria-pressed',String(+btn.dataset.figure===selected));
  for(const btn of modal.querySelectorAll('[data-range]'))btn.setAttribute('aria-pressed',String(+btn.dataset.range===(target>=.55?1:0)));
 }
 function reset(){yaw=-.358;pitch=0;target=0;describe()}
 function leave(){
  cancelAnimationFrame(raf);drag=null;
  parent.insertBefore(canvas,anchor);modal.close();
  renderer.render(scene,camera);launcher.focus({preventScroll:true});
 }
 launcher.onclick=()=>{
  if(state.mode!=='pause'||modal.open)return;
  if(!studio)assemble();
  modal.prepend(canvas);modal.showModal();back.focus({preventScroll:true});
  selected=0;zoom=0;reset();now=performance.now();render(now);
 };
 back.onclick=leave;
 modal.oncancel=e=>{e.preventDefault();leave()};
 find('[data-reset]').onclick=reset;
 for(const btn of modal.querySelectorAll('[data-figure]'))btn.onclick=()=>{selected=+btn.dataset.figure;describe()};
 for(const btn of modal.querySelectorAll('[data-range]'))btn.onclick=()=>{target=+btn.dataset.range;pitch=0;describe()};
 // Capture shortcuts before handleInput so a held key cannot restart the duel.
 window.addEventListener('keydown',e=>{
  if(!modal.open)return;
  e.stopImmediatePropagation();
  if(e.code==='Tab'||e.code==='Space'||e.code==='Enter'||e.ctrlKey||e.metaKey)return;
  e.preventDefault();
  if(e.code==='Escape'||e.code==='KeyP'){if(!e.repeat)leave();return}
  if(e.code==='ArrowLeft'||e.code==='ArrowRight')yaw+=e.code==='ArrowLeft'?-.13:.13;
  if(e.code==='ArrowUp'||e.code==='ArrowDown')target=clamp(target+(e.code==='ArrowUp'?.1:-.1),0,1.28);
  if(e.code==='Digit1'||e.code==='Digit2')selected=e.code==='Digit1'?0:1;
  describe();
 },true);
 canvas.addEventListener('pointerdown',e=>{
  if(!modal.open||e.button||drag)return;
  e.preventDefault();canvas.setPointerCapture(e.pointerId);
  drag={id:e.pointerId,x:e.clientX,y:e.clientY};
 });
 canvas.addEventListener('pointermove',e=>{
  if(!drag||drag.id!==e.pointerId)return;
  yaw+=(e.clientX-drag.x)*.009;
  pitch=clamp(pitch+(e.clientY-drag.y)*.004,-.29,.48);
  drag.x=e.clientX;drag.y=e.clientY;
 });
 canvas.addEventListener('lostpointercapture',()=>{drag=null});
 modal.addEventListener('wheel',e=>{
  e.preventDefault();target=clamp(target-clamp(e.deltaY*(e.deltaMode?15:1)*.0016,-.22,.22),0,1.28);describe();
 },{passive:false});
}

let last=0,worldTime=0,scenery,practiceTempo=1;
function reviewBlow(hit){
 if(!hit)return '';
 const tips={
  low:'等绯光亮起按空格，空中再按一次踩头。',
  stab:'长按挡不住突刺。红光亮起再点右键，或按 Shift 踏刃。',
  storm:'看地面的浪头，等它接近脚边再起跳。',
  vault:'空中跳劈可以弹开。等金光出现，再点右键。',
  swift:'后跃是燕返的起手。等他再度逼近、刀锋闪金光时接刀。',
  iaido:'收刀时先别格挡。等金光一亮，再接这一刀。',
  crush:'重劈会在头顶停顿一下，看到金光再接。',
  answer:'多奇振开第二刀后先停手，转身接住他的还击。'
 };
 const fallback=hit.spam?'连点过快。松开右键，每道金光只接一次。':hit.early?'这次防御早了。等金光出现再点一次。':'等刀锋闪金光再按右键，连弹两刀后用左键反击。';
 return '最后一击 · '+beats[hit.id][0]+'　'+(tips[hit.id]||fallback);
}
const captured=()=>document.pointerLockElement===canvas;
// Pointer Lock completes asynchronously. A late grant must never trap
// the cursor over a menu, nor may an old unlock pause a new round.
let releasingMouse=false,requestingMouse=false;
const wantsMouse=()=>state.started&&state.mode==='play'&&!document.hidden;
function releaseMouse(){
 $('mouseHint').hidden=true;
 canvas.classList.remove('inDuel');
 if(captured()&&!releasingMouse){
  // A quick pause can see the grant before its change event. Both
  // queued events then report null, so settle the request right here.
  requestingMouse=false;
  releasingMouse=true;
  document.exitPointerLock();
 }
}
function mouseDenied(){
 if(!requestingMouse)return;
 requestingMouse=false;
 if(!wantsMouse()||captured()||state.finish)return;
 canvas.classList.remove('inDuel');
 const hint=$('mouseHint');
 hint.textContent=canvas.requestPointerLock?'鼠标未锁定，点击画面重试':'请在电脑版浏览器中打开以锁定鼠标';
 hint.hidden=false;
}
function takeMouse(){
 if(!wantsMouse()||state.finish)return;
 canvas.classList.add('inDuel');
 $('mouseHint').hidden=true;
 if(captured()||requestingMouse||releasingMouse)return;
 requestingMouse=true;
 if(!canvas.requestPointerLock){mouseDenied();return}
 try{canvas.requestPointerLock()?.catch(mouseDenied)}catch{mouseDenied()}
}
function mouseChanged(){
 if(captured()){
  requestingMouse=false;
  if(!wantsMouse()){releaseMouse();return}
  $('mouseHint').hidden=true;
  canvas.classList.add('inDuel');
  return;
 }
 const scripted=releasingMouse;
 releasingMouse=false;
 if(!wantsMouse()||state.finish)return;
 if(scripted)takeMouse();
 else if(!requestingMouse)openPanel('pause');
}
// A perfect result requires a clean duel. Healing cannot erase a hit.
function duelGrade(s){
 const clean=s.hitsTaken===0,fast=s.t<=80,strong=s.parries>=4,chain=s.best>=2;
 if(clean&&fast&&strong&&chain)return 'S';
 const merits=Number(fast)+Number(strong)+Number(chain)+Number(s.hitsTaken<=2);
 return clean||merits===4?'A':merits>=2?'B':'C';
}
function showRating(){
 const stamp=$('resultGrade'),grade=duelGrade(state);
 stamp.dataset.grade=grade;
 stamp.querySelector('strong').textContent=grade;
 const wound=state.hitsTaken?'受击 '+state.hitsTaken+' 次':'无伤';
 stamp.querySelector('b').textContent=({S:'断潮无痕',A:'破浪',B:'斩流',C:'渡海'})[grade]+'　·　'+wound;
 stamp.querySelector('small').textContent=grade==='S'?'八十秒内破两阵，弹刀与连弹均达成。':'S 评价需无伤、80 秒内取胜、弹刀 4 次且连弹 2 次';
}
function openPanel(mode){
 if(state.mode!=='play')return;
 $('panel').dataset.mode=mode;
 state.mode=mode;score.pause();held.clear();press.clear();audioBus.stop();
 releaseMouse();
 const pause=mode==='pause',won=mode==='win',practice=won&&state.rehearsal;
 $('guide').hidden=$('resume').hidden=!pause;
 $('report').hidden=pause;$('advice').hidden=mode!=='loss';
 $('resultGrade').hidden=!won||practice;if(won&&!practice)showRating();
 $('reveal').hidden=!won||practice;
 $('studyCut').textContent=practice?'再练一次':'终斩演练';$('drills').hidden=won;
 $('retry').textContent=state.drill||state.rehearsal?'挑战多奇　T':'再战　T';
 $('heading').textContent=pause?(state.drill?'对练暂停':'对决暂停'):practice?'演练完成':won?'多奇败阵':'落败';
 $('report').innerHTML=[['用时',clock(state.t)],['弹刀',state.parries],['最高连弹',state.best],['踩头',state.stomps],['踏刃',state.counters],['回刃',state.responded],['忍杀',state.finalBlow],['回身斩',state.evadeCuts],['撞灯',state.brokenLamps],['拼刀',state.bindWins],['终斩',state.cuts],['破甲',b.model.fracture.parts.filter(q=>q.broken).length]].map(([k,n])=>'<div><b>'+n+'</b>'+k+'</div>').join('');
 if(practice)$('report').innerHTML='<div><b>'+BLADE_TIME+' 秒</b>斩模式</div><div><b>'+state.cuts+'</b>有效斩击</div><div><b>'+b.model.fracture.parts.filter(q=>q.broken).length+'</b>破甲片数</div>';
 $('advice').textContent=mode==='loss'?reviewBlow(state.lastHit):'';
 const pick=pause?state.drill:state.lastHit?.lesson;
 for(const button of document.querySelectorAll('[data-drill]'))button.classList.toggle('pick',button.dataset.drill===pick);
 $('panel').hidden=false;$('panel').scrollTop=0;
}
function resume(){
 if(state.mode!=='pause')return;
 $('panel').hidden=true;state.mode='play';held.clear();press.clear();
 takeMouse();audioBus.stop();score.start();last=performance.now();
}
function toggleAudio(){
 audioBus.wake();audioBus.mute();score.update();score.ensure();
 $('audio').textContent=state.mute?'开启声音':'关闭声音';
 for(const button of document.querySelectorAll('[data-sample]'))button.disabled=state.mute;
}
function toggleHints(){
 state.noHints=!state.noHints;
 $('aids').textContent=state.noHints?'开启招式提示':'关闭招式提示';
 $('hud').classList.toggle('noHints',state.noHints);
}
let rainGeometry,quality='fine';
const videoLevels={lean:[.79,1190,0,.34],normal:[1.16,1600,1024,.68],fine:[1.6,2070,2048,1]};
function setGraphics(level){
 const [ratio,cap,shadows,rain]=videoLevels[level];
 quality=level;
 actorResolution(level);
 renderer.setPixelRatio(min(devicePixelRatio,ratio,cap/innerWidth));
 renderer.setSize(innerWidth,innerHeight,false);
 camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();
 if(shadows&&moonlight.shadow.mapSize.x!==shadows){
  moonlight.shadow.map?.dispose();moonlight.shadow.map=null;
  moonlight.shadow.mapSize.set(shadows,shadows);
 }
 renderer.shadowMap.enabled=!!shadows;moonlight.castShadow=!!shadows;
 rainGeometry.setDrawRange(0,2*floor(rain*rainGeometry.attributes.position.count/2));
 for(const button of document.querySelectorAll('[data-gfx]'))button.setAttribute('aria-pressed',String(level===button.dataset.gfx));
}
function initGraphics(){
 try{
  const val=localStorage.getItem('tide-quality');
  if(Object.hasOwn(videoLevels,val))quality=val;
 }catch{}
 setGraphics(quality);
 for(const button of document.querySelectorAll('[data-gfx]'))button.onclick=()=>{
  setGraphics(button.dataset.gfx);renderer.render(scene,camera);
  try{localStorage.setItem('tide-quality',quality)}catch{}
 };
}
function handleInput(){
 titleEvents();initGraphics();setupGallery();
 const keys='KeyW KeyS KeyA KeyD ArrowLeft ArrowRight ArrowUp ArrowDown KeyB KeyP Escape KeyR KeyT KeyI KeyK KeyJ KeyL Space KeyC KeyV KeyM KeyG KeyF KeyQ KeyE Tab ShiftLeft ShiftRight'.split(' ');
 window.addEventListener('keydown',e=>{
  if(e.metaKey||e.altKey||e.isComposing)return;
  if(e.code==='ControlLeft'||e.code==='ControlRight'){
   if(state.mode==='play'&&!state.finish){
    held.add(e.code);
    if(state.zan){
     e.preventDefault();
     if(!captured()&&!e.repeat)takeMouse();
    }
   }
   return;
  }
  if(e.ctrlKey&&(!state.zan||state.mode!=='play'))return;
  if(state.zan&&state.mode==='play'&&!['Escape','KeyP','KeyM','KeyG'].includes(e.code)){
   if(keys.includes(e.code))e.preventDefault();
   return;
  }
  if(state.mode==='title'){
   if(!e.repeat){e.preventDefault();startRound()}
   return;
  }
  if(!keys.includes(e.code))return;
  if(state.mode==='pause'&&e.target===$('musicLevel')&&e.code.startsWith('Arrow'))return;
  e.preventDefault();if(e.repeat)return;
  const k=e.code;audioBus.wake();
  if(k==='KeyB'){
   score.toggle();score.ensure();
   if(state.mode==='play')say($('musicLevel').value==='0'?'配乐关闭':'配乐开启',.59);
   return;
  }
  score.ensure();
  if(k==='KeyM'){
   toggleAudio();say(state.mute?'静音':'音效开启',.6);return;
  }
  if(k==='KeyI'){toggleHints();return}
  if(k==='KeyG'){if(document.fullscreenElement)document.exitFullscreen();else document.documentElement.requestFullscreen?.().catch(()=>{});return}
  if(k==='KeyT'&&state.drill){startRound();return}
  if(state.mode!=='play'){
   if(k==='KeyT')startRound()
   else if(k==='Escape'||k==='KeyP')resume();
   return;
  }
  if(state.finish){if(k==='KeyT')startRound();return}
  if(k==='Escape'||k==='KeyP'){openPanel('pause');return}
  held.add(k);press.add(k);
 });
 window.addEventListener('keyup',e=>held.delete(e.code));
 canvas.addEventListener('contextmenu',e=>e.preventDefault());
 canvas.addEventListener('mousedown',e=>{
  if(state.mode!=='play'||state.finish)return;
  audioBus.wake();score.ensure();e.preventDefault();
  if(!captured()&&e.button<=2)takeMouse();
  if(e.button>2||state.zan)return;
  const k='Mouse'+e.button;held.add(k);press.add(k);
 });
 window.addEventListener('mouseup',e=>held.delete('Mouse'+e.button));
 document.addEventListener('mousemove',e=>{
  if(state.mode!=='play'||state.finish)return;
  if(state.zan){traceBlade(e.movementX,e.movementY);return}
  if(!captured())return;
  if(!state.lock)cam.yaw+=clamp(e.movementX,-178,178)*.00337;
  if(e.movementY){cam.pitch=clamp(cam.pitch+clamp(e.movementY,-93,93)*.00267,-.11,.852);cam.manual=2.42}
 });
 canvas.addEventListener('wheel',e=>{if(state.mode==='play'&&!state.zan)cam.zoom=clamp(cam.zoom+Math.sign(e.deltaY)*.391,3.32,6.21);e.preventDefault()},{passive:false});
 document.addEventListener('pointerlockchange',mouseChanged);
 document.addEventListener('pointerlockerror',mouseDenied);
 function loseFocus(){
  held.clear();press.clear();
  if(state.started&&!state.finish)openPanel('pause');
  else releaseMouse();
 }
 window.addEventListener('blur',loseFocus);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)loseFocus()});
 $('pause').onclick=()=>{if(!state.finish)openPanel('pause')};
 $('retry').onclick=()=>startRound();
 $('studyCut').onclick=()=>{
  startRound();state.rehearsal=true;state.finalBlow=1;state.round=1;
  p.x=b.x=0;p.z=2.53;b.z=0;b.phase=1;b.maxHp=322;b.hp=34;b.cap=359;
  b.cd=3;rainPhase.value=1;
  addPost(b,b.cap);step(.001);draw();
 };
 for(const button of document.querySelectorAll('[data-drill]'))button.onclick=()=>startRound(button.dataset.drill);
 for(const button of document.querySelectorAll('[data-speed]'))button.onclick=()=>{
  practiceTempo=Number(button.dataset.speed);
  for(const option of document.querySelectorAll('[data-speed]'))option.setAttribute('aria-pressed',String(option===button));
 };
 $('resume').onclick=resume;
 $('audio').onclick=toggleAudio;$('aids').onclick=toggleHints;
 for(const button of document.querySelectorAll('[data-sample]')){
  button.onclick=async()=>{
   const src=await audioBus.preview(button.dataset.sample);
   if(!src)return;
   button.playback=src;
   button.classList.add('playing');
   src.addEventListener('ended',()=>{if(button.playback===src)button.classList.remove('playing')});
  };
 }
 window.addEventListener('resize',()=>{
  setGraphics(quality);
  if(state.seal)reposition(0);
  if(state.mode==='title')titleFrame(0);
  else if(!$('armory')?.open)draw();
 });
}
function step(dt){
 if(state.mode!=='play')return;
 // Slow practice stretches the entire exchange, including movement, cues and input windows.
 if(state.drill)dt*=practiceTempo;
 const n=Math.ceil(dt*119.998);
 for(let k=0;k<n;k++)simulate(dt/n);
 // From the crest of the spray until results only the two brush stamps move.
 if(state.seal&&p.a?.framed)return;
 if(state.seal)p.a.framed=true;
 const elapsed=state.freeze?0:state.zan?.flow?dt*.088:state.zan?dt*.132:state.seal?dt*.21:state.slow?dt*.36:dt;
 worldTime+=elapsed;
 for(const e of [p,b]){animate(e,worldTime,state.zan?dt:elapsed);swordTrail(e,state.zan?.flow?dt:elapsed)}
 updateFracture(b.model,dt);
 combatLights();scenery(worldTime,b.phase,state.zan||state.seal?elapsed:dt);reposition(dt);
}
function draw(){
 paintHUD();
 if(inkTime()>=0)renderVermilion();
 else renderer.render(scene,camera);
}
function frame(now){
 const dt=clamp((now-last)*.001,.001,.067);last=now;
 if(state.mode==='play'){step(dt);score.tick(dt);draw()}
 else if(state.mode==='title'&&!document.hidden&&!reducedMotion)titleFrame(dt);
 requestAnimationFrame(frame);
}
async function main(){
 scenery=makeArena();
 p={model:character('hero')};b={model:character('boss')};
 installSuit(p.model);installSuit(b.model);fitFracture(b.model);
 setupCombatLights();prepareInk();
 await Promise.all([duoqiReady,...actorReady]);
 try{actorResolution(localStorage.getItem('tide-quality')||'fine')}catch{actorResolution('fine')}
 renderPortrait(p.model);
 handleInput();showTitle();document.body.dataset.live=1;
 last=performance.now();
 requestAnimationFrame(frame);
}
main().catch(e=>{console.error(e);$('fault').hidden=false});

})();