// Run from repo root with Node and ImageMagick. Bake once, no runtime splat maps.
const {execFileSync}=require('node:child_process');
const {props}=require('../../assets/env/layout.json');
const read=file=>execFileSync('convert',[file,'-depth','8','rgb:-'],{maxBuffer:64e6});
const terrain=read('assets/env/terrain_core.webp'), atlas=read('tools/dusk/atlas.webp');
const W=5632, H=2560, scale=32;
const clamp=x=>Math.max(0,Math.min(1,x)), mix=(a,b,f)=>a+(b-a)*f;
const smooth=x=>clamp(x)**2*(3-2*clamp(x));
const hash=(x,y)=>((Math.imul(x,1597334677)^Math.imul(y,3812015801))>>>0)/4294967296;
function noise(x,y){
  const i=Math.floor(x), j=Math.floor(y), u=smooth(x-i), v=smooth(y-j);
  return mix(mix(hash(i,j),hash(i+1,j),u),mix(hash(i,j+1),hash(i+1,j+1),u),v);
}
function tile(n,x,y,size){
  const mirror=t=>Math.floor(Math.abs(((t/size+100)%2)-1)*616)+5;
  return 3*((mirror(y)+(n>>1)*627)*1254+mirror(x)+(n%2)*627);
}
// Soft directional shade under static props, with leaf litter around roots.
const shade=new Float32Array(W*H), litter=new Float32Array(W*H);
function dab(map,x,y,r,depth){
  for(let v=Math.max(0,Math.floor((y+8-r)*scale));v<Math.min(H,(y+8+r)*scale);v++)
    for(let u=Math.max(0,Math.floor((x+8-r)*scale));u<Math.min(W,(x+8+r)*scale);u++){
      const f=1-((u/scale-8-x)**2+(v/scale-8-y)**2)/(r*r);
      if(f>0)map[v*W+u]=Math.max(map[v*W+u],depth*smooth(f));
    }
}
for(const [name,list] of Object.entries(props)){
  const tree=/^(tree|pine)/.test(name), wall=/^k(tower|wall)/.test(name);
  if(!tree&&!wall&&!/^(rock|bush|ruin|boulder|stump)/.test(name))continue;
  for(const [x,y,, ,s] of list){
    if(x>60||y>58)continue;
    const r=(tree?2.5:wall?2:1.1)*s;
    dab(shade,x,y,r,.55);
    if(tree||wall)dab(shade,x-1.6*s,y-1.1*s,1.35*r,.46);
    if(tree)dab(litter,x,y,1.6*r,.88);
  }
}
for(const x of [29,38])for(const y of [14,50])dab(shade,x,y,3,.44);
dab(shade,6,32,5,.52);
for(let j=0;j<H;j++)for(let i=0;i<68*scale;i++){
  const x=i/scale-8,y=j/scale-8,k=j*W+i;
  const blend=smooth((58-x)/10)*smooth((61-y)/6)*smooth((y+3)/5)*smooth((x+6)/5);
  if(!blend)continue;
  const a=noise(x*.25,y*.25),b=noise(x*.94,y*.94),c=noise(x*4,y*4);
  const edge=1.3*(a-.5)+.84*(b-.5)+.34*(c-.5);
  const north=Math.min(y,64-y);
  const t=clamp(((x-20)*5-(north-27)*13)/194);
  const dist=Math.min(Math.hypot(x-20-5*t,north-27+13*t),x>=25?Math.abs(north-14-Math.max(0,x-40)*.125):100);
  const road=smooth((4.9-dist+edge)/1.7);
  const dx=Math.abs(x-12)-10.3,dy=Math.abs(y-32)-10;
  const courtyard=smooth((3.45-Math.hypot(Math.max(0,dx),Math.max(0,dy))+.48*edge)/.65);
  const grass=tile(0,x+edge*.32,y+edge*.16,9), dirt=tile(1,x+edge*.4,y,12);
  const stone=tile(2,x+.17*a,y+.13*a,12), leaves=tile(3,x+.44*b,y+.55*a,6);
  const gravel=tile(1,.8*x-.6*y+edge*.31,.6*x+.8*y,8.3);
  const seam=Math.min(Math.abs(x%12-6),Math.abs(y%12-6));
  const scatter=smooth((a+.32*b-.28)/.67)*smooth((dist+1)/3);
  const forest=Math.max(litter[k],.66*smooth((.41-a+.15*b)/.35));
  const light=(.85+.21*a+.08*b+.13*noise(x/9,y/9));
  for(let ch=0;ch<3;ch++){
    const meadow=mix(atlas[grass+ch],atlas[leaves+ch],forest)*[.84,.99,1.24][ch];
    const path=mix(atlas[dirt+ch],atlas[gravel+ch],mix(.82,scatter,smooth((6-seam)/2)))*[.87,.99,1.26][ch];
    const paving=atlas[stone+ch]*[.72,.83,1.04][ch];
    const rgb=mix(mix(meadow,path,road),paving,courtyard);
    const out=rgb*light*(1-shade[k]*[1,.91,.64][ch])+[2,5,12][ch];
    terrain[3*k+ch]=Math.min(255,mix(terrain[3*k+ch],out,blend));
  }
}
execFileSync('convert',['-size',W+'x'+H,'-depth','8','rgb:-','-quality','91',process.argv[2] || 'assets/env/dusk.webp'],{input:terrain});
