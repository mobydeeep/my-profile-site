// 하늘: 시선 방향으로 그리는 하늘빛과 높은 구름, 멀고 가까운 뭉게구름, 땅에 지나가는 구름 그림자
// 이어 붙여도 자국이 없는 구름결 무늬
function cloudNoise(){const N=256,d=new Uint8Array(N*N*4),v=(x,y,p,s)=>{const i=Math.floor(x),j=Math.floor(y),f=x-i,g=y-j,u=f*f*(3-2*f),w=g*g*(3-2*g),h_=(a,b)=>hash((a%p+p)%p,(b%p+p)%p,s);return lerp(lerp(h_(i,j),h_(i+1,j),u),lerp(h_(i,j+1),h_(i+1,j+1),u),w)};
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){let a=0,b=0,q=.5,t=0;for(let o=0;o<5;o++){const p=4<<o;a+=v(x/N*p,y/N*p,p,o+1)*q;t+=q;q*=.5}q=.5;for(let o=0;o<4;o++){const p=8<<o;b+=v(x/N*p,y/N*p,p,o+21)*q;q*=.5}const k=(y*N+x)*4;d[k]=clamp((a/t-.18)*1.56,0,1)*255;d[k+1]=clamp(b/.94,0,1)*255;d[k+3]=255}
  // B: 물속에 비치는 빛 그물
  const C=9,cx=[...Array(C*C)].map((_,i)=>[hash(i,71),hash(i,72)]);for(let y=0;y<N;y++)for(let x=0;x<N;x++){const u=x/N*C,w=y/N*C,i=u|0,j=w|0;let f1=9,f2=9;for(let a=-1;a<2;a++)for(let b=-1;b<2;b++){const q=cx[((j+b+C)%C)*C+(i+a+C)%C],l=Math.hypot(i+a+.15+q[0]*.7-u,j+b+.15+q[1]*.7-w);if(l<f1){f2=f1;f1=l}else if(l<f2)f2=l}d[(y*N+x)*4+2]=Math.pow(1-clamp((f2-f1)/.42,0,1),2.2)*255}
  const t=new THREE.DataTexture(d,N,N);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;return t}
// 뭉게구름 네 가지: 동그란 뭉치를 쌓아 두께와 빛을 계산해 둡니다 (R 빛, G 두께, A 모양)
function cloudAtlas(){const W_=512,H_=256,D_=new Uint8Array(W_*2*H_*2*4),blur=(a,r)=>{const t=new Float32Array(a.length);for(let y=0;y<H_;y++){let s=0;for(let x=-r;x<=r;x++)s+=a[y*W_+clamp(x,0,W_-1)];for(let x=0;x<W_;x++){t[y*W_+x]=s/(2*r+1);s+=a[y*W_+Math.min(W_-1,x+r+1)]-a[y*W_+Math.max(0,x-r)]}}for(let x=0;x<W_;x++){let s=0;for(let y=-r;y<=r;y++)s+=t[clamp(y,0,H_-1)*W_+x];for(let y=0;y<H_;y++){a[y*W_+x]=s/(2*r+1);s+=t[Math.min(H_-1,y+r+1)*W_+x]-t[Math.max(0,y-r)*W_+x]}}return a};
  for(let n=0;n<4;n++){const r=rng(700+n*31),z=new Float32Array(W_*H_),m=new Float32Array(W_*H_),y0=206,half=[205,170,215,140][n],bumps=[...Array([4,3,5,2][n])].map((_,i,a)=>[(i+.5)/a.length*1.7-.85+(r()-.5)*.3,.3+r()*.45,.2+r()*.16]);{const q=bumps[(r()*bumps.length)|0];q[1]=1.12;q[2]=.3+r()*.1}
    const env=u=>{let h=0;for(const[c,a,w]of bumps)h=Math.max(h,a*Math.exp(-(((u-c)/w)**2)));return h*150*Math.sqrt(Math.max(0,1-u*u))+12*(1-u*u)},puff=(cx,cy,R_,zc)=>{for(let y=Math.max(0,cy-R_|0);y<Math.min(H_,cy+R_+1);y++)for(let x=Math.max(0,cx-R_|0);x<Math.min(W_,cx+R_+1);x++){const q=R_*R_-(x-cx)**2-(y-cy)**2;if(q<=0)continue;const k=y*W_+x,t=zc+Math.sqrt(q);m[k]=1;if(t>z[k])z[k]=t}};
    for(let i=0;i<26;i++){const u=r()*1.9-.95,h_=env(u),R_=Math.max(13,h_*(.42+r()*.16));puff(256+u*half,y0-h_*.42,R_,r()*8)}
    for(let i=0;i<46;i++){const u=r()*1.9-.95,h_=env(u),f=.3+r()*.6,R_=(15+r()*24)*Math.min(1.1,.45+h_/110);puff(256+u*half+(r()-.5)*16,y0-h_*f,R_,14+r()*40)}
    for(let i=0;i<110;i++){const u=r()*2-1,h_=env(u),R_=7+r()*11*Math.min(1,.4+h_/110);puff(256+u*half*1.02,y0-h_*(.55+r()*.45)+2,R_,24+r()*30)}
    const zb=blur(blur(z.slice(),2),1),zf=blur(blur(z.slice(),13),13),mb=blur(blur(m.slice(),3),2),mt=blur(m.slice(),20);let ox=(n%2)*W_,oy=(n>>1)*H_;
    for(let y=0;y<H_;y++)for(let x=0;x<W_;x++){const k=y*W_+x,gx=zb[y*W_+Math.min(W_-1,x+1)]-zb[y*W_+Math.max(0,x-1)],gy=zb[Math.min(H_-1,y+1)*W_+x]-zb[Math.max(0,y-1)*W_+x],l=1/Math.hypot(gx,gy,2.2),nl=(gx*.42+gy*.78+2.2*.46)*l,hf=clamp((y0-y)/150,0,1),ao=clamp(.5+(zb[k]-zf[k])/34,0,1),f=noise(x*.055,y*.055+n*40)*.6+noise(x*.13,y*.13)*.4,base=smooth(y0+14,y0-9,y+Math.sin(x*.05+n)*3+(f-.5)*18),a=smooth(.3,.72,mb[k]+(f-.5)*.34)*base,q=((H_*2-1-(oy+y))*W_*2+ox+x)*4;
      D_[q]=clamp(.46*(nl*.5+.5)+.42*smooth(0,.8,hf)+.34*ao-.16,0,1)*255;D_[q+1]=clamp(mt[k]*1.3+smooth(y0-60,y0,y)*.6,0,1)*255;D_[q+3]=a*255}}
  const t=new THREE.DataTexture(D_,W_*2,H_*2);t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=2;t.needsUpdate=true;return t}
const SkyU={uCam:{value:new THREE.Matrix3()},uTan:{value:new THREE.Vector2(1,.5)},uSun:{value:new THREE.Vector3(0,1,0)},uSc:{value:new THREE.Color('#fff')},uLit:{value:new THREE.Color('#fff')},uSh:{value:new THREE.Color('#b9cfe6')},uTc:{value:0},uCn:{value:null},uAt:{value:null}};
// 뭉게구름: 가까운 것은 크고 또렷하게, 먼 것은 작고 흐리게. 카메라가 움직이면 거리만큼 다르게 밀려납니다
function cloudMesh(){if(!SkyU.uAt.value)SkyU.uAt.value=cloudAtlas();const L=[],r=rng(4242),far=260;
  for(let i=0;i<22;i++)L.push([(i+r()*.8)/22*2*far-far,16+r()*16,-(195+r()*55)*(i%2?1:-1),78+r()*60,.35+r()*.25,r(),.75]);
  for(let i=0;i<36;i++)L.push([r()*2*far-far,34+r()*30,(r()*2-1)*180,46+r()*46,.6+r()*.4,r(),.95]);
  for(let i=0;i<14;i++)L.push([r()*2*far-far,27+r()*14,(i%2?1:-1)*(30+r()*70),24+r()*18,1+r()*.5,r(),1]);
  const g=memo('cldg',()=>{const q=new THREE.InstancedBufferGeometry(),p=new THREE.PlaneGeometry(1,.5);q.index=p.index;q.setAttribute('position',p.attributes.position);q.setAttribute('uv',p.attributes.uv);q.setAttribute('aP',new THREE.InstancedBufferAttribute(new Float32Array(L.flatMap(l=>[l[0],l[1],l[2],l[3]])),4));q.setAttribute('aQ',new THREE.InstancedBufferAttribute(new Float32Array(L.flatMap((l,i)=>[l[4],l[5],l[6],(i*7+(i>>2))%8])),4));q.instanceCount=L.length;return q});
  const mt=memo('cldm',()=>new THREE.ShaderMaterial({depthTest:false,depthWrite:false,transparent:false,blending:THREE.CustomBlending,blendSrc:THREE.SrcAlphaFactor,blendDst:THREE.OneMinusSrcAlphaFactor,uniforms:{...SkyU,b:W.sky.uniforms.b,uCl:W.sky.uniforms.uCl,uUp:W.sky.uniforms.uUp,uNight:U.uNight},
    vertexShader:`attribute vec4 aP,aQ;uniform float uTc,uCl,uUp;varying vec2 vU;varying float vA,vHz;varying vec3 vD;
void main(){float R=${far}.;vec3 c=aP.xyz;c.x=mod(c.x+uTc*aQ.x*.55+R,2.*R)-R;float s=aP.w*(.75+.5*uCl);vec4 m=viewMatrix*vec4(c,1.);m.xy+=position.xy*vec2(s*(.88+.3*fract(aQ.y*7.3)),s);gl_Position=projectionMatrix*m;gl_Position.z=gl_Position.w*.9;
vec3 d=c-cameraPosition;float h=length(d.xz),e=atan(d.y,h);vD=normalize(d);vHz=smoothstep(45.,270.,h);float on=uCl<=.01?0.:uCl*1.05+.12;on*=1.-.45*uUp;vA=smoothstep(R,R*.86,abs(c.x))*smoothstep(1.2,.85,e)*smoothstep(on+.05,on-.09,aQ.y)*aQ.z;
float k=mod(aQ.w,4.);vec2 q=uv;if(aQ.w>3.5)q.x=1.-q.x;vU=(q+vec2(mod(k,2.),1.-floor(k/2.)))*.5;}`,
    fragmentShader:`uniform sampler2D uAt;uniform vec3 uLit,uSh,uSc,uSun,b;uniform float uNight;varying vec2 vU;varying float vA,vHz;varying vec3 vD;
void main(){vec4 s=texture2D(uAt,vU);if(s.a*vA<.01)discard;float l=smoothstep(.22,.84,s.r);vec3 c=mix(uSh,uLit,l);float g=max(dot(vD,uSun),0.);c+=uSc*(pow(g,9.)*(1.-s.g)*.3+pow(g,30.)*.2)*(1.-uNight*.6);c=mix(c,mix(b,uSh,.42),vHz*.5);gl_FragColor=vec4(c,s.a*vA*(1.-vHz*.18));
#include <colorspace_fragment>
}`}));
  const m=new THREE.Mesh(g,mt);m.frustumCulled=false;m.renderOrder=-9;m.userData.keep=true;return m}
// 시간마다 구름의 밝은 쪽과 그늘 쪽 색
const CLC=[['#fff2de','#a9a6cc'],['#ffffff','#7fa6d2'],['#ffd3a2','#8f6c9c'],['#8ea2dc','#202b60']];
function skyFrame(c){const e=CAM.matrixWorld;SkyU.uCam.value.setFromMatrix4(e);const t=Math.tan(CAM.fov*Math.PI/360);SkyU.uTan.value.set(t*CAM.aspect,t);SkyU.uTc.value=Date.now()/1000%864e3;SkyU.uSun.value.copy(c.d).normalize();SkyU.uSc.value.copy(c.s);SkyU.uLit.value.copy(c.cA);SkyU.uSh.value.copy(c.cB)}
