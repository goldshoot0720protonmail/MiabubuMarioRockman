const fs=require('fs');
const RATE=16000,HOP=256,N=512,SCALE=9;
const parts=fs.readFileSync(process.argv[2]);
function readWav(b){
  let o=12,fmt=null,data=null;
  while(o<b.length){const id=b.toString('ascii',o,o+4);const sz=b.readUInt32LE(o+4);
    if(id==='fmt '){fmt={ch:b.readUInt16LE(o+10),rate:b.readUInt32LE(o+12),bits:b.readUInt16LE(o+22)};}
    if(id==='data'){data=b.slice(o+8,o+8+sz);}
    o+=8+sz+(sz%2);}
  const n=data.length/(fmt.bits/8/fmt.ch);const x=new Float32Array(n);
  for(let i=0;i<n;i++){x[i]=fmt.bits===16?data.readInt16LE(i*(fmt.bits/8)*fmt.ch)/32768:data.readFloatLE(i*4);}
  return {rate:fmt.rate,x};
}
const {rate:srcRate,x:s0}=readWav(parts);
if(srcRate!==16000) throw new Error('need 16k');
const L=s0.length;
const F=Math.floor(L/HOP)+1;
const buf=new Float64Array(F*HOP+N);
for(let i=0;i<L;i++)buf[i]=s0[i];
// pre-emphasis (correct order)
let prev=buf[0];
for(let i=1;i<L;i++){const cur=buf[i];buf[i]=cur-0.92*prev;prev=cur;}
const win=Float64Array.from({length:N},(_,j)=>Math.sin(Math.PI*(j+0.5)/N));
const COEF=new Float64Array(HOP*N);
const kk=Float64Array.from({length:HOP},(_,k)=>Math.PI*(k+0.5)/N);
for(let k=0;k<HOP;k++){const w=kk[k];for(let j=0;j<N;j++)COEF[k*N+j]=Math.cos(w*(j+0.5+N/2));}
const coeffs=[];
for(let t=0;t<F;t++){
  const c=new Float64Array(HOP);
  for(let k=0;k<HOP;k++){const off=k*N;let s=0;for(let j=0;j<N;j++)s+=buf[t*HOP+j]*COEF[off+j];c[k]=s;}
  coeffs.push(c);
}
// per-frame rms & gmax
const frms=[];
let gmax=-200;
for(let t=0;t<F;t++){
  let e=0;for(let j=0;j<N;j++){const w=win[j]*buf[t*HOP+j];e+=w*w;}
  const r=Math.sqrt(e/N);frms.push(r);
  if(t<F-1&&r>0)gmax=Math.max(gmax,20*Math.log10(r));
}
const segs=[];const rowsAll=[];const g16=[];
const REF=0;const ROUTE=0; // coefficient magnitude at peak frames
for(let t=0;t<F;t++){
  const r=frms[t];
  const db=r>1e-7?-Math.max(0,Math.min(70,Math.round((gmax-20*Math.log10(r))))):-200;
  g16.push(db);
  const amp=Math.pow(10,(db+REF+ROUTE)/20);
  const unit=Math.pow(10,(-10+db-2.5)/20);
  const q=new Int8Array(HOP);
  for(let k=0;k<HOP;k++){ const v=coeffs[t][k]/unit; if(Math.abs(v)<0.5){q[k]=0;continue;} q[k]=Math.max(-9,Math.min(9,Math.sign(v)*Math.round(Math.pow(Math.abs(v)/SCALE,1/1.3)*SCALE))); }
  const keep=[];for(let k=0;k<HOP;k++)if(q[k])keep.push(k);

  let bins='';
  let runs=[];let use=[];let budget=28,dropped=0;
  if(keep.length){
    runs=[];let st=keep[0],pv=keep[0];
    for(const k of keep.slice(1)){ if(k-pv<=4){pv=k;} else {runs.push([st,pv]);st=k;pv=k;} }
    runs.push([st,pv]);
    runs.sort((a,b)=>(b[1]-b[0])-(a[1]-a[0]));
    use=[];budget=28;dropped=0;
    for(const run of runs){use.push(run);}
    const limits=[0,HOP/16,HOP/4,HOP/2,HOP];
    for(let bi=0;bi<4;bi++){
      for(const run of use){
        let a=Math.max(run[0],limits[bi]);const b=Math.min(run[1],limits[bi+1]-1);
        let guard=0;while(a<=b){const nn=Math.min(16,b-a+1);bins+=a+':'+Array.from(q.slice(a,a+nn)).join(',')+' ';a+=nn;if(++guard>40)break;}
      }
    }
  }
  rowsAll.push({t,bins:bins.trim(),g:db,q:Array.from(q)}); if(t<3)console.log("R",t,"keep",keep.length,"runs",runs.length,"used",use.length,"drop",dropped,"budget",budget);
}
for(let t=0;t<F;t+=16)segs.push({start:t,rows:rowsAll.slice(t,Math.min(t+16,F))});
fs.writeFileSync('parts.json',JSON.stringify({L,F,segs,rate:RATE,hop:HOP,gmax}));
console.log("F",F,"L",L,"gmax",gmax.toFixed(2),"empty",rowsAll.filter(r=>!r.bins.length).length,"of",F);console.log(JSON.stringify(rowsAll.slice(0,2)));
