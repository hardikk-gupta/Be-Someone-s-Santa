// Stable slot identifiers match the existing D1 tree (0 through 119).
export function branchSlots(){
 const n=120;
 return Array.from({length:n},(_,i)=>{
  const y=.85+5*(1-Math.sqrt(1-(i+.5)/n*.985)), a=i*2.39996322972865332;
  const r=(2.35*Math.pow(Math.max(0,1-(y-.62)/(6.45-.62)),.92)+.07)*.99;
  return {id:'s'+String(i).padStart(3,'0'),a,pos:{x:Math.sin(a)*r,y:y-.1,z:Math.cos(a)*r}};
 });
}
