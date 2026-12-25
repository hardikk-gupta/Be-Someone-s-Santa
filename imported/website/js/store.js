import {SHAPES,FINISHES,COLORS,tidy} from './data.js';
const has=(list,id)=>list.some(x=>x.id===id);
const slotId=n=>'s'+String(n).padStart(3,'0');
const num=s=>Number(s.slice(1));
async function api(path,body){const r=await fetch(path,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{cache:'no-store'});const v=await r.json();if(!r.ok)throw Object.assign(new Error(v.error||'Request failed'),{code:r.status===409?'full':r.status===429?'busy':'network'});return v;}
const convert=o=>({slot:slotId(o.slot),key:o.id,shape:o.shape,color:o.color,finish:o.finish,name:tidy(o.name,24),at:o.at||0,hidden:!!o.hidden});
export const store={
 mode:'loading',items:[],canModerate:false,_cb:()=>{},_loading:false,
 async refresh(){if(this._loading)return;this._loading=true;try{const v=await api('/api/tree');this.items=v.ornaments.filter(o=>has(SHAPES,o.shape)&&has(FINISHES,o.finish)&&has(COLORS,o.color)).map(convert);this.mode='shared';this._cb(this.items,this.mode);}catch{this.mode='readonly';this._cb(this.items,this.mode);}finally{this._loading=false;}},
 async open(cb){this._cb=cb;await this.refresh();setInterval(()=>{if(!document.hidden)this.refresh()},12000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)this.refresh()});},
 async hang(o,slots){if(this.mode!=='shared')throw{code:'network'};if(!slots.length)throw{code:'full'};const v=await api('/api/ornaments',{requestId:o.key,name:o.name,shape:o.shape,finish:o.finish,color:o.color,slot:num(slots[0]),slots:slots.map(num)});const item=convert(v.ornament);this.items=this.items.filter(x=>x.slot!==item.slot);this.items.push(item);this._cb(this.items,this.mode);return {slot:item.slot,saved:true};},
 async report(key){await api('/api/report',{id:key});this.items=this.items.map(x=>x.key===key?{...x,hidden:true,name:'Name hidden'}:x);this._cb(this.items,this.mode);await this.refresh();},
 async remove(){throw new Error('Not available');}
};
