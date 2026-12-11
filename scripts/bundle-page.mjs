import { readdir, readFile, writeFile, mkdir } from "node:fs/promises";
import { join, relative, sep } from "node:path";

const ROOT = process.cwd();
const OUT = join(ROOT, "dist", "moreigga-cave-source.html");

const SKIP_DIRS = new Set(["node_modules", ".next", ".git", "dist", ".vercel"]);
const SKIP_FILES = new Set([".env", "package-lock.json", "next-env.d.ts", ".eslintcache"]);

const ORDER = [
  "package.json",
  "tsconfig.json",
  "next.config.ts",
  "vercel.json",
  ".gitignore",
  ".env.example",
  "README.md",
];

async function walk(dir, acc = []) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (SKIP_DIRS.has(entry.name)) continue;
      await walk(full, acc);
    } else {
      if (SKIP_FILES.has(entry.name)) continue;
      if (entry.name.endsWith(".tsbuildinfo")) continue;
      acc.push(full);
    }
  }
  return acc;
}

const rel = (f) => relative(ROOT, f).split(sep).join("/");
const files = (await walk(ROOT)).filter((f) => rel(f) !== "scripts/bundle.mjs" && rel(f) !== "scripts/bundle-page.mjs");

files.sort((a, b) => {
  const ia = ORDER.indexOf(rel(a));
  const ib = ORDER.indexOf(rel(b));
  if (ia !== -1 || ib !== -1) return (ia === -1 ? 999 : ia) - (ib === -1 ? 999 : ib);
  return rel(a).localeCompare(rel(b));
});

const data = [];
for (const f of files) {
  data.push({ path: rel(f), code: (await readFile(f, "utf8")).replace(/\r\n/g, "\n").replace(/\s+$/, "") });
}

const payload = JSON.stringify(data).replace(/<\/script/gi, "<\\/script");

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Moreigga Cave — source</title>
<style>
  :root{
    --bg:#04060b; --panel:rgba(12,18,29,.72); --line:rgba(126,176,255,.14);
    --text:#e8eef8; --muted:#93a6c1; --dim:#5f7391; --neon:#46ffa8; --blue:#43a9ff;
    --mono:ui-monospace,"Cascadia Code","SFMono-Regular",Consolas,monospace;
  }
  *{box-sizing:border-box}
  body{margin:0;background:var(--bg);color:var(--text);font:14px/1.6 ui-sans-serif,system-ui,"Segoe UI",sans-serif}
  body::before{content:"";position:fixed;inset:0;pointer-events:none;z-index:0;
    background:radial-gradient(60% 45% at 78% 0%,rgba(43,96,255,.18),transparent 60%),
               radial-gradient(45% 40% at 8% 20%,rgba(70,255,168,.07),transparent 65%),
               radial-gradient(50% 50% at 90% 90%,rgba(140,96,255,.12),transparent 65%)}
  header{position:sticky;top:0;z-index:5;display:flex;gap:14px;align-items:center;
    padding:14px 20px;border-bottom:1px solid var(--line);
    background:rgba(5,8,14,.86);backdrop-filter:blur(14px)}
  .brand{font-family:var(--mono);letter-spacing:.2em;font-size:12px;color:#cfe0f7;white-space:nowrap}
  .brand b{color:var(--neon);font-weight:500}
  .meta{color:var(--dim);font-size:11.5px;white-space:nowrap}
  .grow{flex:1}
  input{flex:0 1 240px;min-width:120px;padding:8px 11px;border-radius:8px;border:1px solid var(--line);
    background:rgba(4,8,14,.8);color:var(--text);outline:none;font-size:12.5px}
  input:focus{border-color:rgba(70,255,168,.45)}
  button{padding:8px 14px;border-radius:8px;border:1px solid rgba(70,255,168,.4);cursor:pointer;
    background:linear-gradient(180deg,rgba(70,255,168,.2),rgba(18,217,126,.1));color:#eafff4;
    font-size:12.5px;white-space:nowrap}
  button.ghost{background:transparent;border-color:var(--line);color:var(--muted)}
  button:hover{filter:brightness(1.15)}
  .wrap{position:relative;z-index:1;display:grid;grid-template-columns:270px minmax(0,1fr);gap:0}
  aside{position:sticky;top:57px;height:calc(100vh - 57px);overflow:auto;padding:14px 10px 40px;
    border-right:1px solid var(--line);background:rgba(7,11,18,.55)}
  aside a{display:block;padding:6px 10px;border-radius:6px;color:var(--muted);text-decoration:none;
    font-family:var(--mono);font-size:11.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  aside a:hover{background:rgba(120,170,255,.07);color:var(--text)}
  main{min-width:0;padding:18px 22px 80px}
  section{margin:0 0 22px;border:1px solid var(--line);border-radius:12px;overflow:hidden;
    background:linear-gradient(160deg,rgba(16,24,38,.66),rgba(7,11,18,.72))}
  .head{display:flex;align-items:center;gap:10px;padding:9px 14px;border-bottom:1px solid var(--line)}
  .path{font-family:var(--mono);font-size:12px;color:#bfe9d4;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .lines{color:var(--dim);font-size:10.5px;white-space:nowrap}
  .head .grow{flex:1}
  pre{margin:0;padding:14px;overflow:auto;font-family:var(--mono);font-size:11.8px;line-height:1.55;
    color:#d7e4f5;tab-size:2}
  .toast{position:fixed;right:18px;bottom:18px;z-index:20;padding:10px 14px;border-radius:9px;
    border:1px solid rgba(70,255,168,.4);background:rgba(6,14,10,.95);color:#d6ffe9;font-size:12.5px;
    opacity:0;transform:translateY(8px);transition:.2s;pointer-events:none}
  .toast.show{opacity:1;transform:none}
  @media (max-width:820px){.wrap{grid-template-columns:1fr}aside{display:none}.meta{display:none}}
</style>
</head>
<body>
<header>
  <div class="brand">MOREIGGA <b>CAVE</b> · SOURCE</div>
  <div class="meta" id="meta"></div>
  <div class="grow"></div>
  <input id="filter" placeholder="Filter files…" autocomplete="off">
  <button id="copyAll">Copy entire source</button>
  <button class="ghost" id="copyTree">Copy file tree</button>
</header>
<div class="wrap">
  <aside id="toc"></aside>
  <main id="content"></main>
</div>
<div class="toast" id="toast"></div>
<script>
const FILES = ${payload};
const toc = document.getElementById('toc');
const content = document.getElementById('content');

function slug(p){return 'f-'+p.replace(/[^a-zA-Z0-9]+/g,'-')}

FILES.forEach((f,i)=>{
  const a=document.createElement('a');
  a.href='#'+slug(f.path);a.textContent=f.path;a.title=f.path;
  toc.appendChild(a);

  const sec=document.createElement('section');
  sec.id=slug(f.path);
  const head=document.createElement('div');head.className='head';
  const path=document.createElement('div');path.className='path';path.textContent=f.path;
  const lines=document.createElement('div');lines.className='lines';lines.textContent=f.code.split('\\n').length+' lines';
  const grow=document.createElement('div');grow.className='grow';
  const btn=document.createElement('button');btn.className='ghost';btn.textContent='Copy file';
  btn.onclick=()=>copy('=== '+f.path+' ===\\n'+f.code,'Copied '+f.path);
  head.append(path,lines,grow,btn);
  const pre=document.createElement('pre');pre.textContent=f.code;
  sec.append(head,pre);content.appendChild(sec);
});

const totalLines=FILES.reduce((n,f)=>n+f.code.split('\\n').length,0);
document.getElementById('meta').textContent=FILES.length+' files · '+totalLines.toLocaleString()+' lines';

let toastTimer;
function toast(msg){
  const t=document.getElementById('toast');t.textContent=msg;t.classList.add('show');
  clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.classList.remove('show'),1800);
}
async function copy(text,msg){
  try{
    await navigator.clipboard.writeText(text);
    toast(msg||('Copied '+text.length.toLocaleString()+' characters'));
  }catch(e){
    const ta=document.createElement('textarea');ta.value=text;document.body.appendChild(ta);
    ta.select();document.execCommand('copy');ta.remove();
    toast(msg||'Copied');
  }
}
document.getElementById('copyAll').onclick=()=>{
  copy(FILES.map(f=>'=== '+f.path+' ===\\n'+f.code).join('\\n\\n'),'Copied all '+FILES.length+' files');
};
document.getElementById('copyTree').onclick=()=>{
  copy(FILES.map(f=>f.path).join('\\n'),'File tree copied');
};
document.getElementById('filter').oninput=(e)=>{
  const q=e.target.value.toLowerCase();
  FILES.forEach((f,i)=>{
    const show=f.path.toLowerCase().includes(q)||f.code.toLowerCase().includes(q);
    content.children[i].style.display=show?'':'none';
    toc.children[i].style.display=show?'':'none';
  });
};
</script>
</body>
</html>
`;

await mkdir(join(ROOT, "dist"), { recursive: true });
await writeFile(OUT, html, "utf8");
console.log(`Wrote ${relative(ROOT, OUT)} — ${files.length} files`);
