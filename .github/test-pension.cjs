const assert=require('node:assert/strict');
const {model,base,incomeTax,affordable,loan,employeeNI,employerNI,penny,room,amount}=require('../pension-salary-sacrifice-calculator/payroll.js');
const o={salary:40000,hours:37.5,region:'uk',plan:'',pg:false,basis:'full',unit:'rate',current:5,proposed:8,step:1,share:0,fixed:0,match:0,matchLimit:0};
assert.equal(incomeTax(12570,'uk'),0);
assert.equal(incomeTax(50270,'uk'),7540);
assert.equal(incomeTax(100000,'uk'),27432);
assert.equal(incomeTax(110000,'uk'),33432);
assert.equal(incomeTax(125140,'uk'),42516);
assert.equal(incomeTax(135140,'uk'),47016);
for(const [a,b,r] of [[12570,16537,.19],[16537,29526,.20],[29526,43662,.21],[43662,75000,.42],[75000,100000,.45],[100000,125140,.675],[125140,150000,.48]]){
 assert.equal(penny(incomeTax(b,'scotland')-incomeTax(a,'scotland')),penny((b-a)*r));
}
assert.equal(employeeNI(1048),0);
assert.equal(employeeNI(4189),251.28);
assert.equal(employeeNI(5189),271.28);
assert.equal(employerNI(1417),150);
assert.deepEqual(['1','2','4','5','pg'].map(p=>loan(3500,p)),[113,94,61,127,105]);
assert.equal(loan(2083,'pg'),19);
const a=model(o,5),b=model(o,8);
assert.equal(penny(a.net-b.net),72);
assert.equal(penny(a.tax-b.tax),20);
assert.equal(penny(a.ni-b.ni),8);
assert.equal(penny(b.pension-a.pension),100);
assert.equal(affordable(o,72),8);
assert.equal(affordable(o,71.99),7);
assert.equal(affordable(o,0),5);
assert.equal(penny(model(o,5,true).net-model(o,8,true).net),80);
assert.equal(model(o,3,true).ni,model(o,3).ni);
const employer={...o,fixed:3,match:100,matchLimit:5,share:100};
const m=model(employer,8);
assert.equal(m.match,166.67);assert.equal(m.employer,100);
assert.equal(m.shared,40);assert.equal(m.pension,573.34);
assert.equal(model(employer,8,true).shared,25);
assert.equal(base({...o,basis:'qualifying',salary:56000}),44030);
assert.equal(base({...o,basis:'custom',pensionable:20000}),20000);
assert.equal(amount({...o,unit:'cash'},124.57),124.57);
assert.equal(affordable({...o,unit:'cash',current:0},72),100);
// Independent forward sweep checks the highest affordable rate, even across loan rounding jumps.
let tests=0;
for(const salary of [25000,32500,44000,58000,110000,134000])for(const region of ['uk','scotland'])for(const plan of ['','1','2','4','5'])for(const cap of [false,true]){
 const x={...o,current:0,step:.1,salary,region,plan,pg:true};
 const net=model(x,0,cap).net;
 const rates=Array.from({length:1001},(_,i)=>i/10).filter(n=>amount(x,n)<=room(x));
 for(const budget of [10,50,100,200,900]){
   const expected=rates.filter(n=>net-model(x,n,cap).net<=budget+1e-8).at(-1);
   assert.equal(affordable(x,budget,cap),expected);tests++;
 }
}
console.log(tests,'budget comparisons and payroll examples passed');
