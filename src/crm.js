// Client Manager additions: a "Form" column, a filter and a separate pipeline column for the new-client 50% off form.
// The Client Manager itself is Adnan's /admin/admin.js. These are exact-text edits; if any one of them no longer matches, the original file is served untouched.
const E=[
 ["const teamName = (email)","const isOffer = (r) => /^50% off new client/i.test(r.service || '') || (r.page || '') === '/new-client-offer';\n  const formName = (r) => (isOffer(r) ? 'New client 50% off' : (S.cfg.formTypes[r.formType] || r.formType || ''));\n  const formBadge = (r) => `<span class=\"badge${isOffer(r) ? ' b-offer' : ''}\">${esc(formName(r))}</span>`;\n  const teamName = (email)"],
 ["rf: { q: '', status: '',","rf: { q: '', form: '', status: '',"],
 ["    if (f.status) list = list.filter((r) => r.status === f.status);","    if (f.form) list = list.filter((r) => (f.form === 'offer' ? isOffer(r) : !isOffer(r) && r.formType === f.form));\n    if (f.status) list = list.filter((r) => r.status === f.status);"],
 ["const x = (a[k] || '')","const x = (k === 'form' ? formName(a) : a[k] || '')"],
 ["y = (b[k] || '')","y = (k === 'form' ? formName(b) : b[k] || '')"],
 ["          <select class=\"sel\" data-c=\"rf\" data-k=\"status\" aria-label=\"Filter by stage\">","          <select class=\"sel\" data-c=\"rf\" data-k=\"form\" aria-label=\"Filter by form\">${opts([['offer', 'New client 50% off'], ['full', S.cfg.formTypes.full], ['quick', S.cfg.formTypes.quick], ['message', S.cfg.formTypes.message], ['consent', 'Signed consent form'], ['manual', S.cfg.formTypes.manual]], f.form, 'All forms')}</select>\n          <select class=\"sel\" data-c=\"rf\" data-k=\"status\" aria-label=\"Filter by stage\">"],
 ["${th('fullName', 'Client')}${th('service', 'Service')}","${th('fullName', 'Client')}${th('form', 'Form')}${th('service', 'Service')}"],
 ["            <td data-l=\"Service\">${esc(r.service)}${r.formType === 'message' ? ' <span class=\"badge\">Message</span>' : ''}</td>","            <td data-l=\"Form\">${formBadge(r)}</td>\n            <td data-l=\"Service\">${esc(r.service)}</td>"],
 ["<div class=\"pipe\">${S.cfg.stages.map((st) => {\n          const list = recs.filter((r) => r.status === st)","<div class=\"pipe\">${['offer'].concat(S.cfg.stages).map((col) => {\n          const offer = col === 'offer', st = offer ? S.cfg.stages[0] : col;\n          const list = recs.filter((r) => r.status === st && (st !== S.cfg.stages[0] || isOffer(r) === offer))"],
 ["aria-label=\"${esc(st)}\"><div class=\"lane__h\">${esc(st)} <span","aria-label=\"${offer ? 'New client 50% off' : esc(st)}\"${offer ? ' data-offer' : ''}><div class=\"lane__h\">${offer ? 'New client 50% off' : esc(st)} <span"],
 ["            ${S.cfg.confirmedStages.includes(st) ? '<p class=\"lane__conf\">","            ${offer ? '<p class=\"small mute\">New requests from the offer form. New clients only; they must mention the offer when they come in.</p>' : ''}${S.cfg.confirmedStages.includes(st) ? '<p class=\"lane__conf\">"],
 ["data-id=\"${esc(r.id)}\">${esc(r.fullName)}</a>\n              <small>${esc(r.service)}","data-id=\"${esc(r.id)}\">${esc(r.fullName)}</a>${isOffer(r) ? formBadge(r) : ''}\n              <small>${esc(r.service)}"],
 ["<span class=\"badge\">${esc(c.formTypes[r.formType] || r.formType)}</span>","${formBadge(r)}"],
 ["<dt>Form</dt><dd>${esc(c.formTypes[r.formType] || '')}</dd>","<dt>Form</dt><dd>${esc(formName(r))}</dd>"],
 ["const cols = ['id', 'submittedAt', 'formType',","const cols = ['id', 'submittedAt', 'form', 'formType',"],
 ["cols.map((k) => cell(r[k])).join(',')","cols.map((k) => cell(k === 'form' ? formName(r) : r[k])).join(',')"],
 // signed consent forms (crm/apps-script: saveConsent_)
 ["const confirmed = (r) => S.cfg.confirmedStages.includes(r.status);","const confirmed = (r) => S.cfg.confirmedStages.includes(r.status) && !(r.formType === 'consent' && r.status === 'Completed');"],
 ["const kindBadge = (r) => (confirmed(r) ?","const kindBadge = (r) => (r.formType === 'consent' && !confirmed(r) ? '' : confirmed(r) ?"],
 [": 'This is a request. It becomes",": r.formType === 'consent' ? 'Signed a consent form on the website. Nothing to answer.' : 'This is a request. It becomes"],
 ["        <form class=\"panel stack\" data-recform novalidate>","        ${(j.consents || []).length ? `<section class=\"panel\"><h2>Signed forms</h2>${j.consents.map((x) => `<div class=\"signed\"><b>${esc(x.title)}</b><small>Signed by ${esc(x.fullName)} · ${esc(fmt(x.signedAt))}</small>${x.signature ? `<img src=\"${esc(x.signature)}\" alt=\"Signature of ${esc(x.fullName)}\" width=\"600\" height=\"160\">` : '<small>The signature picture could not be loaded.</small>'}${x.agreed.length ? `<details><summary>What they agreed to</summary><ul>${x.agreed.map((a) => `<li>${esc(a)}</li>`).join('')}</ul></details>` : ''}</div>`).join('')}</section>` : ''}\n        <form class=\"panel stack\" data-recform novalidate>"],
 // sample data only (demo mode)
 ["service: kind === 'message' ? 'General message' : pick(svc),","service: kind === 'message' ? 'General message' : i % 7 === 4 ? '50% off new client: Eyebrow threading' : pick(svc),"],
];
export function crmJs(s){
  let o=s;
  for(const [a,b] of E){ if(o.split(a).length!==2)return {ok:false,miss:a,js:s}; o=o.replace(a,()=>b); }
  return {ok:true,js:o};
}
export const crmCss='\n.b-offer{background:var(--pink);color:var(--ink)}\n.lane[data-offer]{background:var(--blush);box-shadow:inset 0 3px 0 var(--pink)}\n.card .b-offer{justify-self:start;align-self:flex-start}\n.signed{display:grid;gap:6px}.signed+.signed{margin-top:16px;padding-top:16px;border-top:1px solid var(--line)}.signed small{color:var(--mute)}.signed img{width:100%;max-width:420px;height:auto;background:#fff;border:1px solid var(--line)}.signed ul{padding-left:18px;margin:8px 0 0;font-size:14px}\n';
