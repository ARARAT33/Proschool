export type PluginStep = { op: string; value?: string; find?: string; replace?: string; width?: number };
export type LocalPlugin = { id: string; name: string; category: string; description: string; version: number; inputLabel?: string; steps: PluginStep[] };
export const SAFE_PLUGIN_OPERATIONS = ['trim','normalize-newlines','remove-empty-lines','uppercase','lowercase','title-case','slugify','dedupe-lines','sort-lines','word-report','extract-urls','extract-emails','markdown-toc','extract-markdown-links','json-pretty','json-minify','json-keys','json-flatten','csv-to-json','json-to-csv','base64-encode','base64-decode','url-encode','url-decode','html-escape','strip-html','reverse','unique-words','number-lines','markdown-checklist','query-to-json','json-to-query','sha256','wrap-80'] as const;

function parseCsv(text: string): string[][] {
  const rows: string[][]=[]; let row:string[]=[]; let cell=''; let quoted=false;
  for(let i=0;i<text.length;i++){const ch=text[i]; if(ch==='"'&&quoted&&text[i+1]==='"'){cell+='"';i++;} else if(ch==='"') quoted=!quoted; else if(ch===','&&!quoted){row.push(cell);cell='';} else if((ch==='\n'||ch==='\r')&&!quoted){if(ch==='\r'&&text[i+1]==='\n')i++;row.push(cell);cell='';if(row.some(Boolean))rows.push(row);row=[];} else cell+=ch;}
  row.push(cell);if(row.some(Boolean))rows.push(row);return rows;
}
function b64Encode(s:string){const bytes=new TextEncoder().encode(s);let bin='';for(let i=0;i<bytes.length;i+=0x8000)bin+=String.fromCharCode(...bytes.subarray(i,i+0x8000));return btoa(bin);}
function b64Decode(s:string){const bin=atob(s.replace(/\s+/g,''));return new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(bin,c=>c.charCodeAt(0)));}
export async function runLocalPlugin(plugin:LocalPlugin,input:string):Promise<string>{
 if(!plugin||!Array.isArray(plugin.steps)||plugin.steps.length<1||plugin.steps.length>12)throw new Error('Invalid plugin manifest: expected 1–12 steps.');
 let value=String(input??'');
 for(const step of plugin.steps){
  if(!SAFE_PLUGIN_OPERATIONS.includes(step.op as (typeof SAFE_PLUGIN_OPERATIONS)[number]))throw new Error('Blocked plugin operation: '+step.op);
  switch(step.op){
   case 'trim':value=value.trim();break;
   case 'normalize-newlines':value=value.replace(/\r\n?/g,'\n');break;
   case 'remove-empty-lines':value=value.split(/\r?\n/).filter(x=>x.trim()).join('\n');break;
   case 'uppercase':value=value.toLocaleUpperCase();break;
   case 'lowercase':value=value.toLocaleLowerCase();break;
   case 'title-case':value=value.toLocaleLowerCase().replace(/(^|[\s-])([\p{L}\p{N}])/gu,(_,a,b)=>a+b.toLocaleUpperCase());break;
   case 'slugify':value=value.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase().trim().replace(/[^\p{L}\p{N}]+/gu,'-').replace(/^-|-$/g,'');break;
   case 'dedupe-lines':{const seen=new Set<string>();value=value.split(/\r?\n/).filter(x=>{const k=x.trim();if(!k||seen.has(k))return false;seen.add(k);return true;}).join('\n');break;}
   case 'sort-lines':value=value.split(/\r?\n/).sort((a,b)=>a.localeCompare(b,undefined,{sensitivity:'base'})).join('\n');break;
   case 'word-report':{const words=value.trim().match(/[\p{L}\p{N}_'-]+/gu)??[];value=JSON.stringify({characters:value.length,words:words.length,lines:value?value.split(/\r?\n/).length:0,estimatedReadingMinutes:Math.max(1,Math.ceil(words.length/220))},null,2);break;}
   case 'extract-urls':value=[...new Set(value.match(/https?:\/\/[^\s<>"')\]]+/gi)??[])].join('\n');break;
   case 'extract-emails':value=[...new Set(value.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi)??[])].join('\n');break;
   case 'markdown-toc':value=value.split(/\r?\n/).filter(x=>/^#{1,6}\s+/.test(x)).map(x=>{const n=x.match(/^#+/)?.[0].length??1;const t=x.replace(/^#+\s+/,'').trim();return '  '.repeat(n-1)+'- ['+t+'](#'+t.toLowerCase().replace(/[^\p{L}\p{N}\s-]/gu,'').replace(/\s+/g,'-')+')';}).join('\n');break;
   case 'extract-markdown-links':value=[...value.matchAll(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g)].map(m=>m[1]+' — '+m[2]).join('\n');break;
   case 'json-pretty':value=JSON.stringify(JSON.parse(value),null,2);break;
   case 'json-minify':value=JSON.stringify(JSON.parse(value));break;
   case 'json-keys':{const x=JSON.parse(value);if(!x||typeof x!=='object'||Array.isArray(x))throw new Error('Expected a JSON object.');value=Object.keys(x).join('\n');break;}
   case 'json-flatten':{const input=JSON.parse(value);const out:Record<string,unknown>={};const walk=(v:unknown,prefix:string)=>{if(v&&typeof v==='object'&&!Array.isArray(v)){for(const [k,child] of Object.entries(v as Record<string,unknown>))walk(child,prefix?prefix+'.'+k:k);}else out[prefix||'$']=v;};walk(input,'');value=JSON.stringify(out,null,2);break;}
   case 'json-to-csv':{const rows=JSON.parse(value);if(!Array.isArray(rows)||!rows.every((row:any)=>row&&typeof row==='object'&&!Array.isArray(row)))throw new Error('Expected a JSON array of objects.');const headers=[...new Set(rows.flatMap((row:Record<string,unknown>)=>Object.keys(row)))];const quote=(v:unknown)=>{const text=typeof v==='string'?v:JSON.stringify(v??'');return /[",\r\n]/.test(text)?'"'+text.replace(/"/g,'""')+'"':text;};value=[headers.map(quote).join(','),...rows.map((row:Record<string,unknown>)=>headers.map(h=>quote(row[h])).join(','))].join('\n');break;}
   case 'csv-to-json':{const rows=parseCsv(value);const heads=rows.shift()??[];value=JSON.stringify(rows.map(row=>Object.fromEntries(heads.map((h,i)=>[h,row[i]??'']))),null,2);break;}
   case 'base64-encode':value=b64Encode(value);break;
   case 'base64-decode':value=b64Decode(value);break;
   case 'url-encode':value=encodeURIComponent(value);break;
   case 'url-decode':value=decodeURIComponent(value.replace(/\+/g,'%20'));break;
   case 'html-escape':value=value.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');break;
   case 'strip-html':value=value.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,' ').replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi,' ').replace(/<[^>]+>/g,' ').replace(/&nbsp;/g,' ').replace(/\s+/g,' ').trim();break;
   case 'reverse':value=Array.from(value).reverse().join('');break;
   case 'unique-words':value=[...new Set(value.toLocaleLowerCase().match(/[\p{L}\p{N}_'-]+/gu)??[])].sort((a,b)=>a.localeCompare(b)).join('\n');break;
   case 'number-lines':value=value.split(/\r?\n/).map((x,i)=>x.trim()?String(i+1)+'. '+x:'').join('\n');break;
   case 'markdown-checklist':value=value.split(/\r?\n/).filter(x=>x.trim()).map(x=>'- [ ] '+x.trim()).join('\n');break;
   case 'query-to-json':{const p=new URLSearchParams(value.replace(/^\?/,''));const o:Record<string,string|string[]>={};p.forEach((v,k)=>{if(k in o)o[k]=Array.isArray(o[k])?[...(o[k] as string[]),v]:[o[k] as string,v];else o[k]=v;});value=JSON.stringify(o,null,2);break;}
   case 'json-to-query':{const o=JSON.parse(value);if(!o||typeof o!=='object'||Array.isArray(o))throw new Error('Expected a flat JSON object.');const p=new URLSearchParams();for(const [k,v] of Object.entries(o))p.set(k,typeof v==='string'?v:JSON.stringify(v));value=p.toString();break;}
   case 'sha256':{const d=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value));value=Array.from(new Uint8Array(d),b=>b.toString(16).padStart(2,'0')).join('');break;}
   case 'wrap-80':{const w=Math.max(20,Math.min(200,Number(step.width)||80));value=value.split(/\r?\n/).map(line=>{const out:string[]=[];let cur='';for(const word of line.split(/\s+/).filter(Boolean)){if(cur&&cur.length+word.length+1>w){out.push(cur);cur=word;}else cur+=(cur?' ':'')+word;}if(cur)out.push(cur);return out.join('\n');}).join('\n');break;}
   default:throw new Error('Unsupported plugin operation: '+step.op);
  }
 }
 return value;
}
