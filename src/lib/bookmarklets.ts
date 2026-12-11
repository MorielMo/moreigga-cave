/** Bookmarklet source. Runs in the page the operator is already looking at. */

export function captureScript(base: string): string {
  const b = JSON.stringify(base);
  return [
    "(function(){",
    "var B=" + b + ";",
    "var t=document.title||'Untitled study';",
    "var u=location.href;",
    "var host=location.hostname.replace(/^www\\./,'').split('.')[0];",
    "var w=window.open(B+'/capture?platform='+encodeURIComponent(host)+'&title='+encodeURIComponent(t)+'&url='+encodeURIComponent(u),'mccapture','width=560,height=820,menubar=no,toolbar=no');",
    "if(!w){alert('Allow pop-ups for this site to use the capture tool.');}",
    "})();",
  ].join("");
}

export function prefillScript(base: string, token: string): string {
  const b = JSON.stringify(base);
  const tk = JSON.stringify(token);
  return [
    "(async function(){",
    "var B=" + b + ",T=" + tk + ";",
    "function set(el,v){",
    "if(!el||v===null||v===undefined||v==='')return false;",
    "if(el.tagName==='SELECT'){",
    "var want=String(v).toLowerCase();",
    "var opt=Array.prototype.slice.call(el.options).filter(function(o){return o.text.trim().toLowerCase()===want;})[0];",
    "if(!opt){opt=Array.prototype.slice.call(el.options).filter(function(o){return o.text.toLowerCase().indexOf(want)>-1;})[0];}",
    "if(!opt)return false;el.value=opt.value;",
    "}else{",
    "var d=Object.getOwnPropertyDescriptor(el.constructor.prototype,'value');",
    "if(d&&d.set){d.set.call(el,String(v));}else{el.value=String(v);}",
    "}",
    "el.dispatchEvent(new Event('input',{bubbles:true}));",
    "el.dispatchEvent(new Event('change',{bubbles:true}));",
    "el.style.outline='1px solid rgba(70,255,168,.75)';",
    "setTimeout(function(){el.style.outline='';},900);",
    "return true;",
    "}",
    "try{",
    "var res=await fetch(B+'/api/profile/public?token='+encodeURIComponent(T),{cache:'no-store'});",
    "if(!res.ok)throw new Error('profile '+res.status);",
    "var p=(await res.json()).profile;",
    "var map=[",
    "[/e[\\s_-]*mail/i,p.email],[/first[\\s_-]*name|given[\\s_-]*name/i,p.firstName],[/last[\\s_-]*name|surname|family[\\s_-]*name/i,p.lastName],[/full[\\s_-]*name|^name$|your[\\s_-]*name/i,p.fullName],[/phone|mobile/i,p.phone],[/zip|postal/i,p.zip],[/city|town/i,p.city],[/state|province|region/i,p.state],[/age|how[\\s_-]*old|birth[\\s_-]*year/i,p.age],[/income|earn/i,p.householdIncome],[/job[\\s_-]*title|occupation|position/i,p.jobTitle],[/industry|sector/i,p.industry],[/education|degree/i,p.education],[/employ|work[\\s_-]*status|job[\\s_-]*status/i,p.employment],[/gender|sex\\b/i,p.gender],[/ethnic|race/i,p.ethnicity],[/marital|relationship/i,p.maritalStatus],[/children|kids/i,p.children],[/home[\\s_-]*owner|own[\\s_-]*or[\\s_-]*rent|rent[\\s_-]*or[\\s_-]*own/i,p.homeowner],[/country/i,p.country]",
    "];",
    "var fields=Array.prototype.slice.call(document.querySelectorAll('input,select,textarea')).filter(function(el){",
    "var t=(el.type||'').toLowerCase();",
    "return !el.disabled&&!el.readOnly&&['hidden','submit','button','file','password','image','reset'].indexOf(t)===-1;",
    "});",
    "var filled=0;",
    "fields.forEach(function(el){",
    "var sig=[el.name,el.id,el.placeholder,el.getAttribute('aria-label'),el.getAttribute('autocomplete'),el.labels?Array.prototype.map.call(el.labels,function(l){return l.textContent;}).join(' '):''].filter(Boolean).join(' ');",
    "if(!sig)return;",
    "for(var i=0;i<map.length;i++){",
    "if(map[i][1]&&map[i][0].test(sig)){if(set(el,map[i][1])){filled++;}break;}",
    "}",
    "});",
    "alert('Moreigga prefill · '+filled+' field(s) filled from the cave profile.\\nReview the answers before submitting.');",
    "}catch(e){alert('Prefill failed: '+e.message);}",
    "})();",
  ].join("");
}
