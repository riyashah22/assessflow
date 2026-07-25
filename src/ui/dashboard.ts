export function renderDashboard(): string {
  return String.raw`<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="description" content="Orchestrate candidate assessments with durable workflows.">
  <title>AssessFlow · Assessment Operations</title>
  <style>
    :root { color-scheme:dark; --ink:#f7f8fb; --muted:#a7adbb; --panel:#151927e8; --line:#ffffff17; --cyan:#67e8f9; --violet:#a78bfa; --danger:#fb7185; font-family:Inter,ui-sans-serif,system-ui,sans-serif }
    *{box-sizing:border-box} body{margin:0;min-height:100vh;color:var(--ink);background:radial-gradient(circle at 12% 8%,#0e749044,transparent 30rem),radial-gradient(circle at 90% 0,#7c3aed3b,transparent 34rem),#080b13}
    button,input,textarea,select{font:inherit} button:focus-visible,input:focus-visible,textarea:focus-visible,select:focus-visible{outline:3px solid #67e8f955;outline-offset:2px}
    .shell{width:min(1200px,calc(100% - 32px));margin:auto;padding:28px 0 56px} header{display:flex;justify-content:space-between;align-items:center;margin-bottom:42px}.brand{display:flex;align-items:center;gap:12px;font-weight:800}.mark{display:grid;place-items:center;width:40px;height:40px;border-radius:13px;color:#06141a;background:linear-gradient(135deg,var(--cyan),#c4b5fd);box-shadow:0 0 32px #67e8f933}.live{font-size:13px;color:var(--cyan)}
    .hero{display:grid;grid-template-columns:1.4fr .6fr;gap:28px;align-items:end;margin-bottom:28px}h1{font-size:clamp(42px,7vw,76px);line-height:.98;letter-spacing:-.06em;margin:0;max-width:800px}.gradient{color:transparent;background:linear-gradient(90deg,var(--cyan),#ddd6fe);background-clip:text}.lede{color:var(--muted);font-size:17px;line-height:1.65;max-width:700px}.stat{justify-self:end;color:var(--muted);border-left:1px solid var(--line);padding:18px 20px}.stat strong{display:block;color:var(--ink);font-size:30px;margin-top:5px}
    .grid{display:grid;grid-template-columns:390px 1fr;gap:20px;align-items:start}.panel{background:var(--panel);border:1px solid var(--line);border-radius:22px;box-shadow:0 24px 80px #0005;backdrop-filter:blur(16px)}.controls{padding:22px;position:sticky;top:18px}h2{font-size:18px;margin:0 0 6px}.caption{color:var(--muted);font-size:13px;line-height:1.5;margin:0 0 18px}label{display:block;color:#d0d5df;font-size:11px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;margin:14px 0 7px}input,textarea,select{width:100%;color:var(--ink);background:#05081099;border:1px solid var(--line);border-radius:11px;padding:11px 12px}textarea{min-height:88px;resize:vertical;line-height:1.45}.row{display:grid;grid-template-columns:1fr 1fr;gap:10px}.actions{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:18px}
    button{border:0;border-radius:11px;padding:11px 14px;cursor:pointer;background:var(--cyan);color:#051217;font-weight:800;transition:.15s}button:hover{transform:translateY(-1px);filter:brightness(1.06)}button.secondary{color:var(--ink);background:#ffffff12;border:1px solid var(--line)}button.ghost{padding:7px 9px;font-size:11px;color:var(--muted);background:transparent;border:1px solid var(--line)}
    .stream{overflow:hidden}.stream-head{padding:21px 22px;border-bottom:1px solid var(--line);display:flex;justify-content:space-between;align-items:center}.assessment{padding:20px 22px;border-bottom:1px solid var(--line);display:grid;grid-template-columns:1fr auto;gap:16px}.assessment:last-child{border:0}.title{display:flex;align-items:center;gap:9px;font-weight:750}.status{padding:5px 8px;border-radius:99px;font-size:10px;letter-spacing:.05em;color:var(--cyan);background:#67e8f91a}.status.COMPLETED{color:#86efac;background:#86efac18}.status.EXPIRED,.status.FAILED,.status.CANCELLED{color:var(--danger);background:#fb718519}.meta{color:var(--muted);font-size:12px;margin-top:8px;font-family:ui-monospace,monospace;overflow-wrap:anywhere}.job-actions{display:flex;gap:6px;align-items:center;flex-wrap:wrap;justify-content:flex-end}.empty{text-align:center;color:var(--muted);padding:74px 22px}.toast{position:fixed;right:22px;bottom:22px;max-width:390px;padding:13px 16px;border-radius:12px;background:#f8fafc;color:#111827;box-shadow:0 18px 60px #0009;opacity:0;transform:translateY(12px);pointer-events:none;transition:.2s}.toast.show{opacity:1;transform:none}
    @media(max-width:850px){.hero,.grid{grid-template-columns:1fr}.stat{justify-self:start;border:0;padding-left:0}.controls{position:static}}@media(max-width:520px){.shell{width:calc(100% - 20px)}.row,.actions{grid-template-columns:1fr}.assessment{grid-template-columns:1fr}.job-actions{justify-content:flex-start}}
  </style>
</head>
<body>
<main class="shell">
  <header><div class="brand"><span class="mark">A</span> AssessFlow</div><div class="live">● Orchestrator online</div></header>
  <section class="hero">
    <div><h1>Candidate assessments, <span class="gradient">reliably managed.</span></h1><p class="lede">A simple TypeScript application that uses Temporal for the assessment flow, PostgreSQL for storage, and Hasura for GraphQL access.</p></div>
    <div class="stat">Assessments in view<strong id="count">0</strong></div>
  </section>
  <section class="grid">
    <form class="panel controls" id="launcher">
      <h2>Send an assessment</h2><p class="caption">Add one candidate per line. AssessFlow starts a separate Temporal workflow and email notification for each person.</p>
      <label for="candidates">Candidates — name, email</label>
      <textarea id="candidates" required>Ada Lovelace, ada@example.com
Grace Hopper, grace@example.com
Alan Turing, alan@example.com</textarea>
      <div class="actions" style="grid-template-columns:1fr"><button type="submit">Create & notify candidates</button></div>
    </form>
    <section class="panel stream" aria-live="polite">
      <div class="stream-head"><div><h2>Candidate pipeline</h2><p class="caption" style="margin:4px 0 0">Live durable workflow states, newest first.</p></div><button class="ghost" id="refresh">Refresh</button></div>
      <div id="assessments"><div class="empty">Send the first assessment invitation.</div></div>
    </section>
  </section>
</main>
<div class="toast" id="toast" role="status"></div>
<script>
  const ids=["candidates","assessments","count","toast"];
  const el=Object.fromEntries(ids.map(id=>[id,document.getElementById(id)]));
  const headers=()=>({"x-api-key":"local-development-key","x-organization-id":"00000000-0000-4000-8000-000000000001","x-actor-id":"reviewer-1"});
  const notice=message=>{el.toast.textContent=message;el.toast.classList.add("show");setTimeout(()=>el.toast.classList.remove("show"),3000)};
  async function request(path,options={}){const h={...headers(),...(options.headers||{})};if(options.body)h["content-type"]="application/json";const response=await fetch(path,{...options,headers:h});const body=await response.json();if(!response.ok)throw new Error(body.error||"Request failed");return body}
  const questions=["Explain how you would design an idempotent API.","How do durable workflows differ from background jobs?"];
  const candidates=()=>el.candidates.value.split("\n").filter(Boolean).map(line=>{const comma=line.lastIndexOf(",");if(comma<1)throw new Error("Use: Candidate name, email@example.com");return{name:line.slice(0,comma).trim(),email:line.slice(comma+1).trim()}});
  async function action(item,type){
    let body;
    if(type==="submit") body={answers:item.input.questions.map((question,index)=>index===0?"I would use a client idempotency key, a unique database constraint, and return the stored response for retries.":"Temporal persists event history and replays workflow code, while a basic queue does not preserve orchestration state."),submittedAt:new Date().toISOString()};
    if(type==="review") body={decision:"APPROVED",feedback:"Strong structured answers and sound engineering judgment."};
    await request("/api/assessments/"+item.id+"/"+type,{method:"POST",...(body?{body:JSON.stringify(body)}:{})});notice(type==="submit"?"Candidate submission received.":type==="review"?"Reviewer approval sent.":"Assessment cancelled.");setTimeout(load,500)
  }
  async function load(){try{const page=await request("/api/assessments");el.count.textContent=page.items.length;el.assessments.replaceChildren();if(!page.items.length){const empty=document.createElement("div");empty.className="empty";empty.textContent="No assessments yet.";el.assessments.append(empty);return}page.items.forEach(item=>{const card=document.createElement("article");card.className="assessment";const content=document.createElement("div");const title=document.createElement("div");title.className="title";title.textContent=item.input.candidateName+" · "+item.input.role+" ";const badge=document.createElement("span");badge.className="status "+item.status;badge.textContent=item.status.replaceAll("_"," ");title.append(badge);const meta=document.createElement("div");meta.className="meta";meta.textContent=item.input.candidateEmail+" · "+item.id;content.append(title,meta);const actions=document.createElement("div");actions.className="job-actions";[["submit","Simulate submit"],["review","Approve"],["cancel","Cancel"]].forEach(([type,label])=>{const button=document.createElement("button");button.className="ghost";button.textContent=label;button.onclick=()=>action(item,type).catch(error=>notice(error.message));actions.append(button)});card.append(content,actions);el.assessments.append(card)})}catch(error){notice(error.message)}}
  document.getElementById("launcher").onsubmit=async event=>{event.preventDefault();try{const result=await request("/api/assessments/bulk",{method:"POST",body:JSON.stringify({templateId:"00000000-0000-4000-8000-000000000002",candidates:candidates(),submissionDeadline:new Date(Date.now()+7*86400000).toISOString()})});notice(result.count+" candidate workflows started.");await load()}catch(error){notice(error.message)}};
  document.getElementById("refresh").onclick=load;load();setInterval(load,5000);
</script>
</body></html>`;
}
