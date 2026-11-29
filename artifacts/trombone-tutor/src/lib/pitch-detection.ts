export function autoCorrelate(buffer:Float32Array,sampleRate:number) {
  const size=buffer.length,centered=buffer.slice();let mean=0;
  for(let i=0;i<size;i++)mean+=centered[i];mean/=size;
  let energy=0;for(let i=0;i<size;i++){centered[i]-=mean;energy+=centered[i]*centered[i]}
  const rms=Math.sqrt(energy/size);if(rms<0.004)return -1;
  let r1=0,r2=size-1;const threshold=Math.max(0.0005,rms*.25);
  for(let i=0;i<size/2;i++){if(Math.abs(centered[i])<threshold){r1=i;break}}
  for(let i=1;i<size/2;i++){if(Math.abs(centered[size-i])<threshold){r2=size-i;break}}
  const trimmed=centered.slice(r1,r2),n=trimmed.length;
  const minLag=Math.max(2,Math.floor(sampleRate/1200)),maxLag=Math.min(n-2,Math.ceil(sampleRate/35));
  if(maxLag<=minLag)return -1;
  const corr=new Float32Array(maxLag+1);
  for(let lag=0;lag<=maxLag;lag++){let sum=0;for(let i=0;i<n-lag;i++)sum+=trimmed[i]*trimmed[i+lag];corr[lag]=sum}
  let d=minLag;while(d+1<=maxLag&&corr[d]>corr[d+1])d++;
  let max=-1,maxpos=-1;for(let i=d;i<=maxLag;i++){if(corr[i]>max){max=corr[i];maxpos=i}}
  let t=maxpos;if(t>0&&t<maxLag){const a=corr[t-1],b=corr[t],c=corr[t+1];t+=.5*(a-c)/(a-2*b+c)}
  const frequency=t>0?sampleRate/t:-1;return frequency>=35&&frequency<=1200?frequency:-1;
}
