'use strict';

// Local-only, deterministic rules. Do not add fetches, previews, or navigation here.
const $ = (selector) => document.querySelector(selector);
const messageInput = $('#message-input');
const urlInput = $('#url-input');
let mode = 'message';

const makeRule = (id, title, severity, weight, why, advice, test) => ({id,title,severity,weight,why,advice,test});
const messageRules = [
  makeRule('urgency','Urgent or threatening language','medium',16,'Pressure to act immediately can stop you from checking whether a message is real.','Pause. Contact the organisation using a number or app you already trust.',t=>/\b(act now|immediately|urgent|today|within \d+ hours?|limited time|expires? today|last chance|right away|tonight)\b/i.test(t)),
  makeRule('threat','Threat of account or service closure','high',27,'Threats to block an account, disconnect a service, or take action today are often used to make people panic.','Do not use the message link. Check your account through its official app or a known contact number.',t=>/\b(block(?:ed)?|suspend(?:ed)?|disconnect(?:ed)?|deactivat(?:ed|ion)|shut ?off|account.{0,25}(?:close|terminate)|legal action)\b/i.test(t)),
  makeRule('prize','Unexpected prize or reward','high',24,'Unexpected prizes often lead to requests for fees or personal details before anything can be claimed.','Treat unexpected winnings with caution. Never pay a fee or share private details to claim a prize.',t=>/\b(won|winner|winning|prize|lottery|reward|giveaway|claim your|selected as a lucky)\b/i.test(t)),
  makeRule('large_money','Unusually large or guaranteed money promise','medium',17,'A large, easy, or guaranteed return can be bait to get you to pay or share information.','Verify the offer independently and do not send money to unlock a promised return.',t=>/(?:₹|\b(?:rs\.?|inr|usd|\$)\s?)[\d,]+|\b(guaranteed (?:income|profit|return)|double your money|easy money|earn \d+%)/i.test(t)),
  makeRule('job_offer','Job or internship offer worth checking','low',9,'Scammers sometimes impersonate recruiters or use attractive offers to build trust before asking for money.','Check the vacancy on the company’s official careers page and verify the recruiter independently.',t=>/\b(internship|intern|job offer|recruit(?:er|ment)|hiring|selected for (?:the )?(?:job|position|role)|employment offer)\b/i.test(t)),
  makeRule('fee','Upfront job or registration fee','high',34,'Legitimate hiring should not require you to pay to secure a job, interview, or internship.','Do not pay. Contact the organisation using contact details from its official website.',t=>/\b(registration|application|processing|training|security|seat confirmation|joining)\s+(?:fee|fees|charge|deposit)\b|\bpay\s+(?:₹|rs\.?\s?\d|\$?\d)|\bfee\s+(?:to confirm|to secure|to get|for the job|for selection)\b/i.test(t)),
  makeRule('otp','Request to share an OTP or verification code','critical',45,'A one-time code can let someone sign in, approve a payment, or take over an account.','Never share an OTP or verification code, even with someone claiming to be support.',t=>/\b(?:share|send|tell|provide|reply with|enter|forward)\b.{0,45}\b(?:otp|one[- ]time (?:password|code)|verification code|security code)\b|\b(?:otp|one[- ]time (?:password|code)|verification code)\b.{0,35}\b(?:share|send|tell|provide|reply|forward)\b/i.test(t)),
  makeRule('password','Request for a password or login credentials','critical',43,'A password gives access to your account. Real support should not ask you to send it in a message.','Do not send passwords. If you already did, change it through the official service and enable extra sign-in protection.',t=>/\b(?:send|share|provide|reply with|confirm|verify)\b.{0,35}\b(?:password|passcode|login details|credentials|pin number)\b|\b(?:password|login details|credentials)\b.{0,30}\b(?:send|share|reply|provide)\b/i.test(t)),
  makeRule('banking','Request for banking or card details','high',34,'Banking details can be used to access funds or make unauthorised purchases.','Do not share card numbers, CVV, bank login details, or account information in response to a message.',t=>/\b(?:bank details|card details|cvv|security code|full card number|account number|upi pin|debit card|credit card)\b/i.test(t)),
  makeRule('payment','Pressure to make a payment','medium',18,'A payment request combined with pressure or an unexpected claim deserves independent verification.','Verify the bill or request through the official app or website you enter yourself.',t=>/\b(pay|payment|transfer|send money|deposit|wire funds|scan (?:this )?qr|upi)\b/i.test(t)),
  makeRule('impersonation','Authority or organisation name used to create pressure','low',8,'Scammers may pretend to represent a bank, government office, delivery company, or utility. A name alone does not verify who sent it.','Use a contact method from the organisation’s official website, not the message.',t=>/\b(bank|government|govt|police|tax department|income tax|electricity board|customs|courier|parcel|delivery|\bkyc\b|support team)\b/i.test(t)),
  makeRule('shortener','Shortened link detected','medium',19,'A short link hides the destination, so you cannot tell from the message where it leads.','Avoid opening it. Ask for the full address and verify through a trusted channel.',t=>/\b(?:https?:\/\/)?(?:bit\.ly|tinyurl\.com|t\.co|goo\.gl|is\.gd|cutt\.ly|rebrand\.ly|ow\.ly|buff\.ly|shorturl\.at)\/\S+/i.test(t)),
  makeRule('contact','Unusual contact details or personal email','low',8,'Personal email addresses, messaging-only contacts, or unfamiliar numbers may be hard to verify for an official offer.','Find the organisation’s contact details independently and check whether they match.',t=>/\b(?:gmail\.com|yahoo\.com|outlook\.com|hotmail\.com|telegram|whatsapp only|contact on whatsapp|dm me)\b/i.test(t)),
  makeRule('poor_language','Unusual wording or repeated punctuation','low',5,'Odd phrasing or excessive punctuation can be a clue, but legitimate messages can contain mistakes too.','Use this as one clue among others. Verify the sender and request before taking action.',t=>/(?:!!!+|\?\?\?+|\bdear (?:valued )?customer\b.{0,35}\bkindly\b|\bcongratulations dear\b)/i.test(t))
];

const shorteners = new Set(['bit.ly','tinyurl.com','t.co','goo.gl','is.gd','cutt.ly','rebrand.ly','ow.ly','buff.ly','shorturl.at','rb.gy','lnkd.in']);
const knownBrands = ['google','microsoft','apple','amazon','paypal','facebook','instagram','whatsapp','netflix','linkedin','sbi','hdfc','icici','axisbank','paytm','phonepe','gov.in'];
const riskyTlds = new Set(['zip','mov','top','xyz','click','work','country','gq','tk','ml','cf','rest','fit','support']);
function editDistance(a,b){const row=Array.from({length:b.length+1},(_,i)=>i);for(let i=1;i<=a.length;i++){let diagonal=row[0];row[0]=i;for(let j=1;j<=b.length;j++){const above=row[j];row[j]=Math.min(row[j]+1,row[j-1]+1,diagonal+(a[i-1]===b[j-1]?0:1));diagonal=above;}}return row[b.length];}
function parseAddress(raw) {
  const trimmed = raw.trim();
  // Parse a local string only. Never resolve, fetch, preview, or navigate to it.
  const normalized = /^[a-z][a-z\d+.-]*:\/\//i.test(trimmed) ? trimmed : `http://${trimmed}`;
  const match = normalized.match(/^[a-z][a-z\d+.-]*:\/\/([^/?#]*)(?:([^?#]*))?(?:\?([^#]*))?/i);
  if (!match) return null;
  const authority = match[1];
  const at = authority.lastIndexOf('@');
  const hostPort = (at >= 0 ? authority.slice(at + 1) : authority).toLowerCase();
  const host = hostPort.startsWith('[') ? hostPort.match(/^\[([^\]]+)\]/)?.[1] || '' : hostPort.replace(/:\d+$/, '');
  return {trimmed, authority, host, path:match[2]||'', query:match[3]||'', scheme:(normalized.match(/^([a-z][a-z\d+.-]*):/i)||[])[1]?.toLowerCase()||''};
}
function urlFindings(raw) {
  const p = parseAddress(raw);
  if (!p || !p.host) return {valid:false,findings:[]};
  const f=[]; const add=(...args)=>f.push(makeRule(...args));
  const ipv4=/^(?:\d{1,3}\.){3}\d{1,3}$/.test(p.host);
  const ipv6=p.host.includes(':');
  if(ipv4||ipv6) add('url_ip','IP address used as the host','high',30,'An address made of numbers instead of a recognisable domain can be used to disguise a destination.','Do not sign in or enter personal details. Verify the organisation through a known official address.',()=>true);
  if(p.authority.includes('@')) add('url_credentials','Extra text before the real host','high',32,'The @ symbol can make text that looks like a trusted site appear before a different actual host.','Do not open it. Check the actual domain carefully or contact the organisation directly.',()=>true);
  const labels=p.host.split('.').filter(Boolean); const domain=labels.slice(-2).join('.');
  if(labels.length>=5) add('url_subdomains','Many subdomains','medium',17,'Several levels before the main domain can hide which site actually controls the address.','Read the domain from right to left and verify the registered organisation independently.',()=>true);
  if(shorteners.has(p.host)) add('url_shortener','Shortened address','medium',20,'A short address conceals its destination, so its target cannot be checked from the text alone.','Avoid opening it. Ask for the full address or use an official channel.',()=>true);
  const suffix=labels.at(-1)||'';
  if(riskyTlds.has(suffix)) add('url_tld','Uncommon or frequently abused domain ending','low',10,`The “.${suffix}” ending is sometimes used in deceptive links. An ending alone does not prove a site is harmful.`,'Verify the exact domain through an independently trusted source.',()=>true);
  if(/[\u{1F000}-\u{1FAFF}]/u.test(p.host)||/[\u0080-\uFFFF]/.test(p.host)) add('url_unicode','Non-standard characters in the domain','medium',18,'Some characters can resemble familiar letters while pointing to a different domain.','Do not rely on how the domain looks. Verify using the organisation’s official app or known address.',()=>true);
  if(/%40|%2f|%5c|%00/i.test(p.trimmed)||/[\\]/.test(p.trimmed)) add('url_encoded','Unusual encoded or backslash characters','medium',14,'Encoded separators or backslashes can make an address harder to read and may disguise its structure.','Avoid entering information until you have verified the exact address.',()=>true);
  const countrySuffix=labels.length>2&&['co','com','net','org','gov','ac'].includes(labels.at(-2));
  const rootLabel=labels.length>1?labels[countrySuffix?labels.length-3:labels.length-2]:labels[0];
  const allText=p.host+p.path+p.query;
  const brandName=knownBrands.find(b=>b!=='gov.in'&&allText.includes(b)&&rootLabel!==b);
  if(brandName) add('url_brand','Brand name appears outside its main domain', 'high',28,`The text mentions “${brandName}” but the main domain does not appear to belong to that brand.`, 'A brand name in a subdomain or path does not make a site official. Check the exact registered domain.',()=>true);
  const lookalike=knownBrands.find(b=>b.length>=5&&!p.host.includes(b)&&editDistance(rootLabel,b)<=1);
  if(lookalike) add('url_lookalike','Domain may imitate a familiar brand','high',26,`The domain name is very close to “${lookalike}” but is spelled differently. That can be used to imitate a familiar service.`,`Do not sign in from this address. Find the service’s official app or type its known address yourself.`,()=>true);
  if(/\b(?:login|signin|verify|account|secure|update|password|wallet|payment|kyc|auth)\b/i.test(p.path+p.query)) add('url_login_path','Sign-in or account action in the address','low',9,'This path suggests a sign-in, verification, or payment action. Such pages are common in phishing, though legitimate sites use them too.','Only sign in after confirming the exact domain independently.',()=>true);
  if(/https?:\/\/|%3a%2f%2f/i.test(p.path+p.query)) add('url_nested','Another address embedded inside the link','medium',16,'A second address inside a path or parameter can be used to redirect people or make the destination harder to understand.','Avoid opening it and verify the expected destination from a trusted source.',()=>true);
  if(p.scheme!=='https') add('url_no_https','Address does not use HTTPS','low',7,'This address does not show an HTTPS connection. That does not prove it is a scam, but information sent to it may not be protected in transit.','Do not enter sensitive information unless you have verified the site and the connection.',()=>true);
  return {valid:true,findings:f};
}
function messageFindings(text) {
  return messageRules.filter(rule=>rule.test(text)); // One result per rule, regardless of repetitions.
}
function scoreFor(findings) {
  // Unique rule IDs are counted once; additive weights are capped at 100.
  const unique=[...new Map(findings.map(f=>[f.id,f])).values()];
  const score=Math.min(100,unique.reduce((n,f)=>n+f.weight,0));
  let label,color;
  if(score<=20){label='Low risk';color='#7c985c'} else if(score<=40){label='Moderate risk';color='#b7a052'} else if(score<=60){label='Suspicious';color='#d39b49'} else if(score<=80){label='High risk';color='#d77c54'} else {label='Critical risk';color='#c94f45'}
  return {score,label,color,raw:unique.reduce((n,f)=>n+f.weight,0)};
}
function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function render(findings, type, invalid=false) {
  const results=$('#results'); const empty=$('#empty-state'); empty.hidden=true; results.hidden=false;
  if(invalid){results.innerHTML='<div class="result-header"><div><span class="result-kicker">INPUT NEEDED</span><h3>That address is hard to read.</h3></div></div><p class="result-summary">Paste a domain or web address, such as example.com. This checker only reads what you paste.</p>';return;}
  const score=scoreFor(findings);
  const summary=score.score===0?'No common warning signs matched our checks. This does not prove the message or address is safe.':score.score<=20?'A few low-level clues appeared. This is not proof of fraud, so verify anything unexpected.':score.score<=40?'Some warning signs appeared. Take a moment to confirm the sender and request independently.':score.score<=60?'Several warning signs appeared. Avoid sharing information or paying until you have verified it.':score.score<=80?'Strong warning signs appeared. Do not click, reply, pay, or share private information before independent verification.':'Multiple serious warning signs appeared. Do not click, reply, pay, or share credentials. Contact the organisation through a trusted channel.';
  const ordered=[...findings].sort((a,b)=>b.weight-a.weight);
  const list=ordered.length?`<ul class="finding-list">${ordered.map(f=>`<li class="finding"><div class="finding-top"><span class="severity-dot severity-${f.severity==='critical'||f.severity==='high'?'high':f.severity==='medium'?'medium':'low'}"></span><span class="finding-title">${escapeHtml(f.title)}</span><span class="severity-label">${escapeHtml(f.severity)}</span></div><p>${escapeHtml(f.why)}</p><p class="advice">Next step: ${escapeHtml(f.advice)}</p></li>`).join('')}</ul>`:'<div class="no-findings">No common warning signs matched this text. Scams can still be convincing or new. Verify unexpected requests independently.</div>';
  results.innerHTML=`<div class="result-header"><div><span class="result-kicker">${type==='url'?'URL READOUT':'MESSAGE READOUT'}</span><h3>${escapeHtml(score.label)}</h3></div><div><div class="score-wrap"><div class="score-ring" style="--score:${score.score};--score-color:${score.color}"><strong>${score.score}</strong></div></div><span class="score-caption">OUT OF 100</span></div></div><p class="result-summary">${summary}</p>${list}<p class="score-note">Score = ${findings.map(x=>x.weight).join(' + ')||'0'} points${score.raw>100?' (capped at 100)':''}. Each rule counts once. This is a heuristic, not a verdict.</p>`;
}
function analyze(){
  if(mode==='message'){const text=messageInput.value.trim();if(!text){messageInput.focus();return;}render(messageFindings(text),'message');}
  else {const text=urlInput.value.trim();if(!text){urlInput.focus();return;}const r=urlFindings(text);render(r.findings,'url',!r.valid);}
}
document.querySelectorAll('.tab').forEach(tab=>tab.addEventListener('click',()=>{
  mode=tab.dataset.mode;document.querySelectorAll('.tab').forEach(t=>{t.classList.toggle('active',t===tab);t.setAttribute('aria-selected',String(t===tab));});
  $('#message-panel').hidden=mode!=='message';$('#url-panel').hidden=mode!=='url';$('#char-count').textContent=mode==='message'?`${messageInput.value.length} / 10,000`:`${urlInput.value.length} / 2,048`;
}));
messageInput.addEventListener('input',()=>{$('#char-count').textContent=`${messageInput.value.length} / 10,000`;});
urlInput.addEventListener('input',()=>{$('#char-count').textContent=`${urlInput.value.length} / 2,048`;});
$('#analyze-btn').addEventListener('click',analyze);
$('#clear-btn').addEventListener('click',()=>{messageInput.value='';urlInput.value='';$('#results').hidden=true;$('#empty-state').hidden=false;$('#char-count').textContent=mode==='message'?'0 / 10,000':'0 / 2,048';(mode==='message'?messageInput:urlInput).focus();});

const quiz=[
 {q:'A recruiter offers you an internship but asks for a ₹999 “seat confirmation” fee. What’s the safest next step?',a:['Pay quickly before the place is gone.','Verify the role through the company’s official careers page and don’t pay the fee.','Send your ID first and decide later.'],correct:1,explain:'A fee to secure a job or internship is a major warning sign. Verify the role independently and do not pay.'},
 {q:'A text says your bank account will be blocked unless you share an OTP. What should you do?',a:['Reply with the OTP so the bank can confirm your identity.','Call the number in the text.','Do not share the code; contact your bank using its official app or a known number.'],correct:2,explain:'An OTP can approve a sign-in or payment. Banks should not ask you to share one in a message.'},
 {q:'You get a surprise prize message with a shortened link. What is the safest move?',a:['Open it in private browsing.','Don’t open it; check the promotion through the company’s official site or channel.','Forward it to a friend to see if it works.'],correct:1,explain:'Shortened links hide their destination, and unexpected prizes may be bait. Verify outside the message.'}
];
let quizIndex=0,quizAnswered=false;
function renderQuiz(){const q=quiz[quizIndex];$('#quiz-count').textContent=`${quizIndex+1} / ${quiz.length}`;$('#quiz-question').textContent=q.q;$('#quiz-feedback').hidden=true;$('#quiz-next').hidden=true;quizAnswered=false;$('#quiz-options').innerHTML=q.a.map((choice,i)=>`<button class="quiz-option" type="button" data-index="${i}">${escapeHtml(choice)}</button>`).join('');document.querySelectorAll('.quiz-option').forEach(b=>b.addEventListener('click',()=>{if(quizAnswered)return;quizAnswered=true;const selected=Number(b.dataset.index);document.querySelectorAll('.quiz-option').forEach((option,i)=>{option.disabled=true;if(i===q.correct)option.classList.add('correct');if(i===selected&&selected!==q.correct)option.classList.add('incorrect');});const feedback=$('#quiz-feedback');feedback.textContent=(selected===q.correct?'That’s right. ':'Good instinct to pause. ')+q.explain;feedback.hidden=false;$('#quiz-next').textContent=quizIndex===quiz.length-1?'Try again':'Next question';$('#quiz-next').hidden=false;}));}
$('#quiz-next').addEventListener('click',()=>{quizIndex=(quizIndex+1)%quiz.length;renderQuiz();});renderQuiz();
