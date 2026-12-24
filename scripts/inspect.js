/* Read the visible slide after it has painted. No network, file writes or input.
   Alpha extents are hints for transparent 2D canvases only. For WebGL or opaque
   backgrounds, pass projected object points to fitProjectedBounds separately. */
function inspectSlide(stage=document.querySelector("[data-sc-deck],#deck")){
 const visible=e=>{let {left:x,top:y,width:w,height:h}=e.getBoundingClientRect();if(w<1||h<1||x+w<0||y+h<0||x>=innerWidth||y>=innerHeight)return false
 for(let t=e;t;t=t.parentElement){let s=getComputedStyle(t);if(s.display==='none'||s.visibility==='hidden'||Number(s.opacity)<0.05)return false}
 return true}
 const css=e=>e?.id?'#'+e.id:e?.className||e?.tagName||'outside'
 let issues=[],models=[],hits=[],w=innerWidth,h=innerHeight
 if(stage){
  const r=stage.getBoundingClientRect()
  if(r.height<1||Math.abs(r.width/r.height-16/9)>.02)issues.push(['deck-aspect',r.width,r.height])
  if(r.left < -1 || r.top < -1 || r.right>w+1 || r.bottom>h+1)issues.push(['deck-overflow',r.left,r.top,r.right,r.bottom])
 }
 for(let el of document.querySelectorAll('button,input,select,[role="button"],[onclick]')){
  if(!visible(el)||el.disabled)continue
  let a=el.getBoundingClientRect(),bad=[]
  for(let s of [.25,.5,.75])for(let t of [.25,.5,.75]){
   let b=document.elementFromPoint(a.x+a.width*s,a.y+a.height*t)
   if(!b||!el.contains(b))bad.push([s,t,css(b)])
  }
  let code=[css(el),(el.innerText||el.title||'').trim().slice(0,20),bad]
  if(bad.length)issues.push(['hit',...code])
  hits.push(code)
 }
 for(let c of document.querySelectorAll('canvas')){
  if(!visible(c))continue
  let a=c.getBoundingClientRect(),b=c.parentElement.getBoundingClientRect(),stat={id:css(c),bounds:[a.width,a.height,b.width,b.height].map(Math.round)}
  if(Math.round(a.width)===300&&Math.round(a.height)===150&&(b.width>=400||b.height>=225))issues.push(['default-canvas',css(c)])
  let x=c.getContext('2d')
  if(x&&c.width>1&&c.height>1)try{
   let W=c.width,H=c.height,d=x.getImageData(0,0,W,H).data
   const theme=document.documentElement.dataset.palette||document.body.dataset.palette
   if(slidecraftThemes[theme])stat.color=inspectMaterial({data:d,width:W,height:H},theme)
   let L=W,R=-1,T=H,B=-1,count=0
   for(let y=0;y<H;y++)for(let i=0;i<W;i++){if(d[4*(y*W+i)+3]>=160){L=Math.min(i,L);R=Math.max(i,R);T=Math.min(T,y);B=Math.max(B,y);count++}}
   let pc=n=>+(n*100).toFixed(1);stat.cover=pc(count/(W*H))
   if(R<0)issues.push(['empty-or-translucent',css(c)])
   if(R>=0&&stat.cover<94){stat.span=[pc((R-L+1)/W),pc((B-T+1)/H)];stat.margins=[pc(L/W),pc(T/H),pc((W-R-1)/W),pc((H-B-1)/H)]
   if(Math.min(...stat.margins)<1)issues.push(['near-edge',css(c),stat.margins])
   if(Math.max(...stat.span)<32)issues.push(['small',css(c),stat.span])
   }
  }catch(e){stat.unknown='unreadable'}
  models.push(stat)
 }
 const root=getComputedStyle(document.documentElement.dataset.palette?document.documentElement:document.body)
 const palette=document.documentElement.dataset.palette||document.body.dataset.palette
 const expected=slidecraftThemes[palette]
 if(!expected)issues.push(['unknown-palette',palette])
 const roles=Object.fromEntries(Object.keys(expected||{}).map(key=>[key,root.getPropertyValue('--'+key).trim()]))
 for(const [k,v] of Object.entries(expected||{}))if(roles[k].toUpperCase().replace(/\s+/g,' ')!==v)issues.push(['role',k,v,roles[k]])
 return {w,h,issues,models,controls:hits.length,palette,roles}
}

/* Each projected [x,y] is in the same CSS coordinates as the safe drawing area.
   Aggregate the same subject over poses before fitting, excluding its shadow. */
function fitProjectedBounds(points,rect,pad=0.05){
 if(!Array.isArray(points)||!points.length||!rect||![rect.x,rect.y,rect.width,rect.height,pad].every(Number.isFinite)||Math.min(rect.width,rect.height)<=0||pad<0||pad>=.5)throw Error('Missing projection or invalid viewport')
 let L=Infinity,T=Infinity,R=-Infinity,B=-Infinity
 for(const [x,y] of points){
  if(!Number.isFinite(x)||!Number.isFinite(y))throw Error('Invalid projection')
  L=Math.min(L,x);T=Math.min(T,y);R=Math.max(R,x);B=Math.max(B,y)
 }
 if(R<=L||B<=T)throw Error('No projected area')
 const m=pad*Math.min(rect.width,rect.height),k=Math.min((rect.width-2*m)/(R-L),(rect.height-2*m)/(B-T))
 const gap=[L-rect.x,T-rect.y,rect.x+rect.width-R,rect.y+rect.height-B]
 return {gap,inside:Math.min(...gap)+1e-7>=m,scale:k,tx:rect.x+rect.width/2-k*(L+R)/2,ty:rect.y+rect.height/2-k*(T+B)/2}
}

/* Reference values are generated from themes.css. Use only on artwork
   (no controls, captions or background). Flags are review prompts, not grades. */
const slidecraftThemes={"P01":{"base":"#283B71","on-base":"#FFFFFF","paper":"#FFFFFF","ink":"#283B71","signal":"#C8E440","on-signal":"#283B71","accent":"#F69CB0","material":"#C8E440","swatches":"#283B71 #F69CB0 #C8E440"},"P02":{"base":"#EFC9C3","on-base":"#1E1B26","paper":"#FFFFFF","ink":"#1E1B26","signal":"#1E1B26","on-signal":"#FFFFFF","accent":"#D8DF3A","material":"#1E1B26","swatches":"#EFC9C3 #D8DF3A #1E1B26"},"P03":{"base":"#075748","on-base":"#FFFFFF","paper":"#FFFFFF","ink":"#075748","signal":"#FFCE86","on-signal":"#075748","accent":"#86ECD0","material":"#FFCE86","swatches":"#075748 #86ECD0 #FFCE86"},"P04":{"base":"#D2E2F2","on-base":"#0D2B4E","paper":"#FFFFFF","ink":"#0D2B4E","signal":"#0D2B4E","on-signal":"#FFFFFF","accent":"#FF7A1A","material":"#FF7A1A","swatches":"#D2E2F2 #FF7A1A #0D2B4E"},"P05":{"base":"#DDD6FF","on-base":"#292052","paper":"#FFFFFF","ink":"#292052","signal":"#6946CF","on-signal":"#FFFFFF","accent":"#292052","material":"#6946CF","swatches":"#DDD6FF #6946CF #292052"},"P06":{"base":"#8C3A3A","on-base":"#FFFFFF","paper":"#F0CD9E","ink":"#8C3A3A","signal":"#F0CD9E","on-signal":"#8C3A3A","accent":"#1B8A8C","material":"#F0CD9E","swatches":"#8C3A3A #1B8A8C #F0CD9E"},"P07":{"base":"#FFD45C","on-base":"#1D2944","paper":"#FFFFFF","ink":"#1D2944","signal":"#1D2944","on-signal":"#FFFFFF","accent":"#2857C8","material":"#2857C8","swatches":"#FFD45C #2857C8 #1D2944"},"P08":{"base":"#0B1F3A","on-base":"#FFFFFF","paper":"#FFFFFF","ink":"#0B1F3A","signal":"#7FD8E8","on-signal":"#0B1F3A","accent":"#E08150","material":"#E08150","swatches":"#0B1F3A #E08150 #7FD8E8"},"P09":{"base":"#14264D","on-base":"#F4F7FB","paper":"#F4F7FB","ink":"#14264D","signal":"#22D3EE","on-signal":"#14264D","accent":"#FB923C","material":"#FB923C","swatches":"#14264D #FB923C #22D3EE #F4F7FB"},"P10":{"base":"#F5EEDF","on-base":"#28454D","paper":"#F5EEDF","ink":"#28454D","signal":"#28454D","on-signal":"#F5EEDF","accent":"#C04A36","material":"#D5762A","swatches":"#F5EEDF #D5762A #C04A36 #28454D"},"P11":{"base":"#22304D","on-base":"#E7C887","paper":"#FFFFFF","ink":"#22304D","signal":"#43D3B6","on-signal":"#22304D","accent":"#8F74D4","material":"#8F74D4","swatches":"#22304D #8F74D4 #43D3B6 #E7C887"},"P12":{"base":"#D8DDE2","on-base":"#0D2F4A","paper":"#FFFFFF","ink":"#0D2F4A","signal":"#0D2F4A","on-signal":"#D8DDE2","accent":"#D82A44","material":"#E3C084","swatches":"#D8DDE2 #E3C084 #D82A44 #0D2F4A"}}
function inspectMaterial(image,palette,threshold=3){
 const roles=slidecraftThemes[palette]
 if(!roles)throw Error('Select a SlideCraft P number')
 const hex=[...new Set([roles.base,roles.material,roles.signal,roles.accent,roles['on-base']])]
 const target=hex.map(s=>[1,3,5].map(i=>parseInt(s.slice(i,i+2),16)))
 const data=image.data
 if(!data||!image.width||!image.height||data.length!==image.width*image.height*4)throw Error('Pass RGBA ImageData')
 const tally=hex.map(()=>0)
 let total=0
 for(let i=0;i<data.length;i+=4){
  if(data[i+3]<160)continue
  total++
  let best=-1,dist=42*42
  for(let j=0;j<hex.length;j++){
   const c=target[j],d=(c[0]-data[i])**2+(c[1]-data[i+1])**2+(c[2]-data[i+2])**2
   if(d<=dist){best=j;dist=d}
  }
  if(best>=0)tally[best]++
 }
 const share=i=>total?100*tally[i]/total:0
 const nearPct=Object.fromEntries(hex.map((s,i)=>[s,+share(i).toFixed(3)]))
 const notes=[]
 if(total===0)notes.push('no-pixels')
 else{
  if(total>0.94*image.width*image.height)notes.push('check-background-mask')
  if(share(hex.indexOf(roles.material))<threshold)notes.push('weak-material')
  if(tally.filter((_,i)=>share(i)>=1).length<2)notes.push('check-secondary-surface')
 }
 return {material:roles.material,total,nearPct,notes}
}
