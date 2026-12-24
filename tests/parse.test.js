const fs=require('fs'),path=require('path'),vm=require('vm'),test=require('node:test'),assert=require('node:assert');
const ctx={module:undefined,localStorage:{getItem(){return null},setItem(){}},console};vm.createContext(ctx);
for(const f of['extras.js','parse.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,'../js/'+f),'utf8'),ctx);
const P=JSON.parse(fs.readFileSync(path.join(__dirname,'sample-products.json'),'utf8'));
ctx.P=P;const U=t=>{ctx.T=t;return JSON.parse(vm.runInContext('JSON.stringify(understand(T,P))',ctx))};
const S=r=>r.lines.map(l=>`${l.en||l.title} ${l.size} x${l.qty}=${l.amount}`).join(' | ');
const has=(t,...want)=>test(t,()=>{const r=U(t),s=S(r);want.forEach((w,i)=>assert.ok(w.test(`${s} || total ${r.total} pay ${r.pay} cust ${r.cust} dep ${r.deposit}`),`${w} in: ${s} || total ${r.total} pay ${r.pay} cust ${r.cust} dep ${r.deposit}`))});
module.exports={U,S};
if(require.main===module||process.env.NODE_TEST_CONTEXT){
has('दो किलो चीनी',/CHINI 1KG x2=/);
has('आधा किलो चीनी',/CHINI 500G x1=/);
has('2 किलो चीनी एक पैकेट टाटा नमक',/CHINI 1KG x2=/,/SALT|NAMAK/);
has('एक मैगी पांच वाली',/MAGGI 5\/- x1=5/);
has('चीनी दो किलो, मैगी पंद्रह वाली तीन',/CHINI 1KG x2=/,/MAGGI 15\/- x3=45/);
has('दो किलो चीनी रमेश यादव के खाते में',/CHINI 1KG x2=/,/pay उधार cust रमेश यादव/);
has('रमेश ने पांच सौ रुपये जमा किए',/dep 500/,/cust रमेश/);
has('दो किलो चीनी और एक मैगी पांच वाली कुल एक सौ चालीस रुपये नकद',/total 140 pay नकद/);
has('पचास रुपये का सामान',/=50/);
has('डेढ़ किलो चीनी',/x1\.5=|1\.5KG x1/);
has('5star das wala do',/5STAR 10\/- x2=20/);
}
