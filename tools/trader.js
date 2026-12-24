// How much does a simple trader earn? One simulated player per world, from when the player arrives, for 3 years.
//   node tools/trader.js [worlds]     (8 worlds take about 10 minutes; STRATEGIES=towns for only one)
// strategies: towns (carry a good to where it was dearest when last seen), towns-fresh (the same, knowing every price now),
// hold-<village> (stay put: buy what's far below its usual price, sell when it's well up)
// It sends the story's letters as soon as it has their price and what it must keep (quests are ignored), to see the pace.
const fs=require('fs'),vm=require('vm'),path=require('path');
const REPO=process.env.REPO=process.env.REPO||path.join(__dirname,'..'), {inParallel,serveWorker}=require(REPO+'/tools/parallel.js');
const YEARS=3;
const STRATEGIES=process.env.STRATEGIES?process.env.STRATEGIES.split(','):['towns','towns-fresh','hold-Riverside','hold-Crestwood','hold-Red Rock']; // or STRATEGIES=towns,hold-Riverside
const EARLY=['wheat','flour','bread','ore','metal','tools'];
function load(){
 const order=fs.readFileSync(REPO+'/index.html','utf8').match(/js\/[\w-]+\.js/g);
 const files=['main','villages','needs','events','firms','nobles','masters','pricing','trade','buy','market','village-report','trips','scenes','disasters','letters','road','people','player'].sort((a,b)=>order.indexOf('js/'+a+'.js')-order.indexOf('js/'+b+'.js'));
 const code=files.map(f=>fs.readFileSync(REPO+'/js/'+f+'.js','utf8')).join('\n');
 return vm.runInNewContext('(function(){"use strict";'+code+'\nreturn c=>eval(c)})()',{console:{log(){},error(){}}});
}
function run({seed,strategy,goods}){
 const r=load();
 r(`verbose=false;seedRandom(${seed});start(undefined,THREE_VILLAGES);while(ticks<PLAYER_ARRIVES)step();player=new Player(villages[0]);player.inventory.money=STORY_START.money;player.lettersSent=[];player.letterCosts=[]`);
 const step=r('step'),V=r('villages'),p=r('player'),T=()=>r('ticks'),LETTERS=r('LETTERS'),EASY_SELL=r('EASY_SELL');
 const start=T(),end=start+YEARS*300, GOODS=goods=='early'?EARLY:Object.keys(r('WEIGHT')).concat(['wheat','flour','bread','ore','lumber']).filter((g,i,a)=>a.indexOf(g)==i);
 p.open={villages:'everything',goods:GOODS,tabs:'everything',records:'everything',people:'everything',places:'everything'};
 const letterCost=r('letterCost'), costs=[];
 let letter=0, sent=[], trips=0, yearly=[], gains=[];
 const tick=()=>{step();
  const L=LETTERS[letter]&&letterCost(p); if(L&&p.inventory.money>=L.price+L.keep){p.inventory.money-=L.price;costs.push(L.price);sent.push(T()-start);p.lettersSent.push(T());letter++;letterCost(p);}
  if((T()-start)%300==0) yearly.push(Math.round(p.inventory.money + Object.values(p.cargo).reduce((a,c)=>a+c.cost,0)));
 };
 const wait=n=>{for(let i=0;i<n&&T()<end;i++)tick();};
 const food=()=>{if(p.village&&p.carried('bread')<6)try{r('buySupplies')(p,'food')}catch(e){} if(p.village)r('buyFeed')(p,r('feedOffer')(p))};
 const trade=(g,side,most)=>{const m0=p.inventory.money,h0=p.inventory[g]||0;if(!p.easyOrder(g,side))return 0;let n=0;while(p.orders[g]&&n++<most&&T()<end)tick();p.clearOrders();
  if(side=='sell'&&h0>(p.inventory[g]||0)){const c=p.cargo[g];} return side=='buy'?(p.inventory[g]||0)-h0:p.inventory.money-m0;};
 const goTo=v=>{food();p.travelTo(v);while(!p.village&&T()<end)tick();food();};
 const known=(v,g)=>strategy=='towns-fresh'?v.marketPrices[g]:(p.news[v.name]?p.news[v.name].prices[g]:v.marketPrices[g]); // never seen: guessed from the start
 if(strategy.startsWith('towns')){
  while(T()<end){
   const here=p.village;
   for(const g of p.goods()){const before=p.inventory.money;const cost=p.cargo[g]?p.cargo[g].cost*(1):0;trade(g,'sell',30);if(cost)gains.push((p.inventory.money-before-cost)/cost);}
   let best=null;
   for(const u of V){if(u==here)continue;for(const g of GOODS){const ph=here.marketPrices[g],pu=known(u,g);if(!(ph>0&&pu>0))continue;
    const amount=Math.min(p.roomFor(g),Math.floor(p.inventory.money/(ph*1.1)));const gain=(pu*EASY_SELL-ph*1.05)*amount;
    if(amount>0&&gain>0.1*ph*amount&&(!best||gain>best.gain))best={u,g,gain};}}
   if(best){if(trade(best.g,'buy',15)>0)trips++;goTo(best.u);}
   else{const stale=V.filter(u=>u!=here).sort((a,b)=>(p.news[a.name]?p.news[a.name].tick:0)-(p.news[b.name]?p.news[b.name].tick:0))[0];goTo(stale);}
  }
 } else {
  const home=V.find(v=>v.name==strategy.slice(5));if(home!=p.village)goTo(home);
  let held=null;
  while(T()<end){
   if(held){const pr=home.marketPrices[held.g];if(pr*EASY_SELL>=held.paid*1.3||T()-held.at>200){const c=p.cargo[held.g]?p.cargo[held.g].cost:0,m=p.inventory.money;trade(held.g,'sell',30);gains.push((p.inventory.money-m-c)/c);if(!p.inventory[held.g])held=null;}}
   else{let best=null;for(const g of GOODS){const pr=home.marketPrices[g],u=home.usualPriceOf(g);if(pr>0&&u>0&&pr/u<0.75&&(!best||pr/u<best.ratio))best={g,ratio:pr/u};}
    if(best){const got=trade(best.g,'buy',15);if(got>0){trips++;held={g:best.g,paid:p.cargo[best.g].cost/p.inventory[best.g],at:T()};}}}
   wait(3);
  }
 }
 const bread=V[0].usualPriceOf('bread');
 return {seed,strategy,goods,yearly,sent,costs,trips,gain:gains.length?gains.reduce((a,b)=>a+b,0)/gains.length:0,bread};
}
async function main(){
 const worlds=+(process.argv[2]||8), jobs=[];
 for(const goods of ['early','all'])for(const strategy of STRATEGIES)for(let s=1;s<=worlds;s++)jobs.push({seed:s,strategy,goods});
 const res=await inParallel(__filename,jobs,d=>process.stderr.write(d+'/'+jobs.length+'\r'));
 
 const med=a=>{a=a.slice().sort((x,y)=>x-y);return a.length?a[Math.floor(a.length/2)]:NaN;};
 const g=m=>(m/10).toFixed(0)+'g';
 console.log('money (cart counted at cost), median of worlds, in gold.  letters: median day each was sent (of '+YEARS*300+'), - = not in time');
 for(const goods of ['early','all'])for(const strategy of STRATEGIES){
  const rs=res.filter(x=>x.goods==goods&&x.strategy==strategy);
  const yr=[0,1,2].map(i=>g(med(rs.map(x=>x.yearly[i]||0))));
  const let_=[0,1,2,3,4,5].map(i=>{const d=rs.map(x=>x.sent[i]);const n=d.filter(x=>x!==undefined).length;return n>rs.length/2?String(med(d.filter(x=>x!==undefined))):'-';});
  console.log((goods+' '+strategy).padEnd(22),'letters cost',[0,1,2,3,4,5].map(i=>g(med(rs.map(x=>x.costs[i]).filter(x=>x!==undefined)))).join(' '),'year 1-3:',yr.join(' / ').padEnd(22),'trades/yr',(med(rs.map(x=>x.trips))/YEARS).toFixed(0).padStart(3),' avg gain/trade',(100*med(rs.map(x=>x.gain))).toFixed(0).padStart(4)+'%','  letters 1-6 on day',let_.join(' '));
 }
}
if(!serveWorker(run))main();
