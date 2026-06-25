(function(){
'use strict';
var $=function(s){return document.querySelector(s)};
var $$=function(s){return document.querySelectorAll(s)};

/* ====== DOM refs ====== */
var searchInput=$('#searchInput'),clearBtn=$('#clearBtn'),cancelBtn=$('#cancelSearchBtn');
var tabMarket=$('#tabMarket'),tabMyFunds=$('#tabMyFunds'),tabFlow=$('#tabFlow'),tabSearch=$('#tabSearch'),tabDetail=$('#tabDetail');
var indexStrip=$('#indexStrip'),hotFundList=$('#hotFundList'),myFundList=$('#myFundList');
var myFundsEmpty=$('#myFundsEmpty'),myFundsBar=$('#myFundsBar'),myFundsCount=$('#myFundsCount');
var editMyFundsBtn=$('#editMyFundsBtn'),detailCard=$('#detailCard');
var searchResultList=$('#searchResultList'),categoryGrid=$('#categoryGrid');
var flowMainNet=$('#flowMainNet'),flowBars=$('#flowBars'),flowTime=$('#flowTime'),sectorTime=$('#sectorTime');
var northGrid=$('#northGrid'),sectorList=$('#sectorList'),toast=$('#toast');

var currentTab='market',currentFund=null,autoRefreshTimer=null;
var searchTimer=null,editingMyFunds=false;

/* ====== toast ====== */
function showToast(msg,d){d=d||1600;toast.textContent=msg;toast.classList.add('show');
  clearTimeout(toast._t);toast._t=setTimeout(function(){toast.classList.remove('show')},d);}

/* ====== JSONP ====== */
function jsonp(url,tm){
  tm=tm||8000;
  return new Promise(function(resolve,reject){
    var fn='jp_'+Date.now()+'_'+Math.floor(Math.random()*1e4),s=document.createElement('script'),t;
    window[fn]=function(d){cleanup();resolve(d)};
    function cleanup(){if(t)clearTimeout(t);if(s.parentNode)s.parentNode.removeChild(s);delete window[fn]}
    t=setTimeout(function(){cleanup();reject(new Error('超时'))},tm);
    s.src=url+(url.indexOf('?')>-1?'&':'?')+'callback='+fn;
    s.onerror=function(){cleanup();reject(new Error('网络错误'))};
    document.head.appendChild(s);
  });
}
function jsonpFixed(url,cb,tm){
  tm=tm||8000;
  return new Promise(function(resolve,reject){
    var orig=window[cb],s=document.createElement('script'),t;
    window[cb]=function(d){cleanup();resolve(d)};
    function cleanup(){if(t)clearTimeout(t);if(s.parentNode)s.parentNode.removeChild(s);if(orig!==undefined)window[cb]=orig;else delete window[cb]}
    t=setTimeout(function(){cleanup();reject(new Error('超时'))},tm);
    s.src=url;s.onerror=function(){cleanup();reject(new Error('网络错误'))};
    document.head.appendChild(s);
  });
}

/* ====== HTTP ====== */
function getJSON(url){
  return new Promise(function(resolve,reject){
    var x=new XMLHttpRequest();
    x.open('GET',url);x.timeout=8000;
    x.onload=function(){try{resolve(JSON.parse(x.responseText))}catch(e){reject(new Error('解析失败'))}};
    x.onerror=function(){reject(new Error('网络错误'))};
    x.ontimeout=function(){reject(new Error('超时'))};
    x.send();
  });
}

/* ====== APIs ====== */
function searchFunds(kw){
  return jsonp('https://fundsuggest.eastmoney.com/FundSearch/api/FundSearchAPI.ashx?m=1&key='+encodeURIComponent(kw))
    .then(function(d){if(d&&d.Datas)return d.Datas.map(function(i){return{code:i.CODE,name:i.NAME}});return[]});
}
function getEstimate(code){
  return jsonpFixed('https://fundgz.1234567.com.cn/js/'+code+'.js','jsonpgz',6000);
}
function getNavHistory(code,sz){
  sz=sz||60;
  return getJSON('/api/fund/nav?fundCode='+code+'&pageIndex=1&pageSize='+sz)
    .then(function(d){if(d&&d.Data&&d.Data.LSJZList)return d.Data.LSJZList.map(function(i){return{date:i.FSRQ,nav:parseFloat(i.DWJZ),change:parseFloat(i.JZZZL)}}).reverse();return[]});
}
function getMarketFlow(){
  return getJSON('/api/market/flow?lmt=1&klt=1&secid=1.000001&fields1=f1,f2,f3,f7&fields2=f51,f52,f53,f54,f55,f56,f57')
    .then(function(d){if(d&&d.data&&d.data.klines&&d.data.klines.length){var p=d.data.klines[0].split(',');return{time:p[0],main:parseInt(p[1])||0,retail:parseInt(p[2])||0,superL:parseInt(p[4])||0,large:parseInt(p[5])||0,mid:parseInt(p[6])||0,small:parseInt(p[7])||0}}return null});
}
function getNorthFlow(){
  return getJSON('/api/market/north?fields1=f1,f2,f3,f4&fields2=f51,f52,f53,f54&klt=101&lmt=1')
    .then(function(d){if(d&&d.data){
      var h2sh=(d.data.hk2sh||[''])[0].split(','),h2sz=(d.data.hk2sz||[''])[0].split(','),
          s2hk=(d.data.sh2hk||[''])[0].split(','),s2sz=(d.data.sz2hk||[''])[0].split(',');
      return{hk2sh:parseFloat(h2sh[2])||0,hk2sz:parseFloat(h2sz[2])||0,sh2hk:parseFloat(s2hk[2])||0,sz2hk:parseFloat(s2sz[2])||0}}return null});
}
function getSectorData(){
  return getJSON('/sectors.json').then(function(d){return d||[]});
}

var INDEX_CODES=['1.000001','0.399001','0.399006','1.000688'];
var HOT_CODES=['161725','005827','320007','012414','011103'];

/* ====== format ====== */
function fmtN(v){if(v===undefined||v===null||v==='')return'--';var n=parseFloat(v);return isNaN(n)?v:n.toFixed(4)}
function fmtP(v){if(v===undefined||v===null||v==='')return'--';var n=parseFloat(v);return isNaN(n)?v:(n>0?'+':'')+n.toFixed(2)+'%'}
function fmtM(v){if(v===undefined||v===null)return'--';var n=Math.abs(v),s=v>=0?'':'-';if(n>=1e8)return s+(n/1e8).toFixed(2)+'亿';if(n>=1e4)return s+(n/1e4).toFixed(2)+'万';return s+n.toFixed(0)}
function clsV(v){var n=parseFloat(v);if(isNaN(n)||n===0)return'zero';return n>0?'up':'down'}

/* ====== localStorage ====== */
var SK='fund_my';
function getMy(){try{var r=localStorage.getItem(SK);return r?JSON.parse(r):[]}catch(e){return[]}}
function saveMy(l){localStorage.setItem(SK,JSON.stringify(l))}
function isMy(code){return getMy().some(function(f){return f.code===code})}
function toggleMy(code,name){
  var l=getMy(),idx=-1;
  for(var i=0;i<l.length;i++){if(l[i].code===code){idx=i;break}}
  if(idx>=0){l.splice(idx,1);saveMy(l);loadMyFunds();return false}
  l.push({code:code,name:name||code,time:Date.now()});saveMy(l);loadMyFunds();return true
}
function removeMy(code){var l=getMy(),idx=-1;for(var i=0;i<l.length;i++){if(l[i].code===code){idx=i;break}}if(idx>=0){l.splice(idx,1);saveMy(l)}}

/* ====== Tab ====== */
function switchTab(tab){
  currentTab=tab;
  [tabMarket,tabMyFunds,tabFlow,tabSearch,tabDetail].forEach(function(el){el.classList.remove('active')});
  $$('.tab-item').forEach(function(el){el.classList.remove('active')});
  if(tab==='market'){tabMarket.classList.add('active');$('[data-tab="market"]').classList.add('active')}
  else if(tab==='myfunds'){tabMyFunds.classList.add('active');$('[data-tab="myfunds"]').classList.add('active');loadMyFunds()}
  else if(tab==='flow'){tabFlow.classList.add('active');$('[data-tab="flow"]').classList.add('active');loadFlowPage()}
  else if(tab==='search'){tabSearch.classList.add('active')}
  else if(tab==='detail'){tabDetail.classList.add('active')}
  searchInput.value='';clearBtn.style.display='none';removeSuggestions();
}

/* ====== 搜索建议 ====== */
function showSuggestions(funds){
  removeSuggestions();
  if(!funds||!funds.length)return;
  var wrap=searchInput.parentNode,d=document.createElement('div');
  d.id='searchSuggestions';d.className='search-suggestions';
  var h='';
  for(var i=0;i<Math.min(funds.length,8);i++)h+='<div class="suggestion-item" data-code="'+funds[i].code+'"><span class="suggestion-name">'+funds[i].name+'</span><span class="suggestion-code">'+funds[i].code+'</span></div>';
  d.innerHTML=h;wrap.parentNode.style.position='relative';wrap.appendChild(d);
  d.querySelectorAll('.suggestion-item').forEach(function(el){el.addEventListener('click',function(){removeSuggestions();searchInput.value='';showDetail(this.getAttribute('data-code'))})});
}
function removeSuggestions(){var e=document.getElementById('searchSuggestions');if(e)e.remove()}

function doSearch(kw){
  if(!kw.trim())return;
  cancelBtn.style.display='inline-block';
  switchTab('search');
  renderSkel(4,searchResultList);
  searchFunds(kw).then(function(funds){
    if(!funds.length){searchResultList.innerHTML='<div class="empty">未找到相关基金</div>';return}
    var max=Math.min(funds.length,20),results=[];
    function fetchOne(i){
      if(i>=max){renderFunds(results.filter(function(x){return x}),searchResultList);return}
      var f=funds[i];
      getEstimate(f.code).then(function(d){results[i]={code:d.fundcode,name:d.name,nav:d.gsz,change:d.gszzl};fetchOne(i+1)}).catch(function(){results[i]={code:f.code,name:f.name,nav:null,change:null};fetchOne(i+1)});
    }
    fetchOne(0);
  }).catch(function(){searchResultList.innerHTML='<div class="error">搜索失败</div>'});
}
function renderSkel(cnt,ct){var h='';for(var i=0;i<cnt;i++)h+='<div class="skeleton"><div><div class="skeleton-line name"></div><div class="skeleton-line code"></div></div><div><div class="skeleton-line price"></div><div class="skeleton-line change"></div></div></div>';ct.innerHTML=h}
function renderFundCard(f){var c=f.change?clsV(f.change):'zero';return'<div class="fund-card" data-code="'+f.code+'"><div class="fund-info"><div class="fund-name">'+(f.name||'--')+'</div><div class="fund-code">'+f.code+'</div></div><div class="fund-data"><div class="fund-nav">'+fmtN(f.nav)+'</div><div class="fund-change '+c+'">'+fmtP(f.change)+'</div></div></div>'}
function renderFunds(funds,ct){
  if(!funds||!funds.length){ct.innerHTML='<div class="empty">暂无数据</div>';return}
  var h='';for(var i=0;i<funds.length;i++)h+=renderFundCard(funds[i]);ct.innerHTML=h;
  ct.querySelectorAll('.fund-card').forEach(function(card){card.addEventListener('click',function(){showDetail(this.getAttribute('data-code'))})});
}

/* ====== 指数行情 ====== */
function loadIndexStrip(){
  indexStrip.innerHTML='';
  var results=[],names=['上证指数','深证成指','创业板指','科创50'];
  function fetchOne(i){
    if(i>=INDEX_CODES.length){
      var h='';
      for(var j=0;j<results.length;j++){
        var d=results[j];if(!d){continue}
        var pct=d.f170||0,cls=clsV(pct);
        h+='<div class="index-item"><span>'+fmtN(d.f43)+'</span><small class="'+cls+'">'+names[j]+' '+fmtP(pct)+'</small></div>';
      }
      indexStrip.innerHTML=h||'<div class="index-item skeleton-index"><span>--</span><small>加载失败</small></div>';
      return;
    }
    getJSON('/api/index?secid='+INDEX_CODES[i]+'&fields=f43,f44,f45,f46,f57,f58,f170')
      .then(function(d){results[i]=d&&d.data?d.data:null;fetchOne(i+1)})
      .catch(function(){results[i]=null;fetchOne(i+1)});
  }
  fetchOne(0);
}

/* ====== 热门基金 ====== */
function loadHotFunds(){
  renderSkel(4,hotFundList);
  var results=[];
  function fetchOne(i){
    if(i>=HOT_CODES.length){var f=results.filter(function(x){return x});renderFunds(f,hotFundList);return}
    getEstimate(HOT_CODES[i]).then(function(d){results[i]={code:d.fundcode,name:d.name,nav:d.gsz,change:d.gszzl};fetchOne(i+1)}).catch(function(){results[i]=null;fetchOne(i+1)});
  }
  fetchOne(0);
}

/* ====== 我的基金 ====== */
function loadMyFunds(){
  var list=getMy();
  if(!list.length){myFundsEmpty.style.display='block';myFundList.innerHTML='';myFundsBar.style.display='none';return}
  myFundsEmpty.style.display='none';myFundsBar.style.display='flex';
  myFundsCount.textContent=list.length+'只基金';
  renderSkel(Math.min(list.length,4),myFundList);
  var rs=[];
  function fetchOne(i){
    if(i>=list.length){
      var h='';
      for(var j=0;j<rs.length;j++){
        var f=rs[j],c=f.change?clsV(f.change):'zero';
        if(editingMyFunds)h+='<div class="fund-card fund-card-edit"><button class="remove-fund-btn" data-code="'+f.code+'">&times;</button><div class="fund-info"><div class="fund-name">'+(f.name||'--')+'</div><div class="fund-code">'+f.code+'</div></div><div class="fund-data"><div class="fund-nav">'+fmtN(f.nav)+'</div><div class="fund-change '+c+'">'+fmtP(f.change)+'</div></div></div>';
        else h+='<div class="fund-card" data-code="'+f.code+'"><div class="fund-info"><div class="fund-name">'+(f.name||'--')+'</div><div class="fund-code">'+f.code+'</div></div><div class="fund-data"><div class="fund-nav">'+fmtN(f.nav)+'</div><div class="fund-change '+c+'">'+fmtP(f.change)+'</div></div></div>';
      }
      myFundList.innerHTML=h;
      if(!editingMyFunds){myFundList.querySelectorAll('.fund-card').forEach(function(card){card.addEventListener('click',function(){showDetail(this.getAttribute('data-code'))})})}
      else{myFundList.querySelectorAll('.remove-fund-btn').forEach(function(btn){btn.addEventListener('click',function(e){e.stopPropagation();removeMy(this.getAttribute('data-code'));saveMy(getMy());loadMyFunds()})})}
      return;
    }
    var f=list[i];
    getEstimate(f.code).then(function(d){rs[i]={code:d.fundcode,name:d.name,nav:d.gsz,change:d.gszzl};fetchOne(i+1)}).catch(function(){rs[i]={code:f.code,name:f.name||f.code,nav:null,change:null};fetchOne(i+1)});
  }
  fetchOne(0);
}

/* ====== 大盘资金 ====== */
function loadFlowPage(){
  getMarketFlow().then(function(d){
    if(!d){flowMainNet.innerHTML='<span class="error">获取失败</span>';return}
    flowTime.textContent=d.time?d.time.split(' ')[1]:'--';
    flowMainNet.textContent=fmtM(d.main);flowMainNet.className='flow-value '+(d.main>=0?'up':'down');
    var totalAbs=Math.abs(d.superL||0)+Math.abs(d.large||0)+Math.abs(d.mid||0)+Math.abs(d.small||0)||1;
    var bars=[
      {label:'超大单',val:d.superL||0,color:'#f85149'},
      {label:'大单',val:d.large||0,color:'#f78166'},
      {label:'中单',val:d.mid||0,color:'#d29922'},
      {label:'小单',val:d.small||0,color:'#3fb950'}
    ];
    var h='';
    bars.forEach(function(b){var pct=Math.min(Math.abs(b.val)/totalAbs*100,100);h+='<div class="flow-bar-row"><span class="flow-bar-label">'+b.label+'</span><div class="flow-bar-track"><div class="flow-bar-fill" style="width:'+pct+'%;background:'+b.color+'"></div></div><span class="flow-bar-val '+(b.val>=0?'up':'down')+'">'+fmtM(b.val)+'</span></div>'});
    flowBars.innerHTML=h;
  }).catch(function(){flowMainNet.innerHTML='<span class="error">获取失败</span>'});

  getNorthFlow().then(function(d){
    if(!d)return;
    var items=[
      {label:'沪股通',val:d.hk2sh},{label:'深股通',val:d.hk2sz},
      {label:'港股通沪',val:-d.sh2hk},{label:'港股通深',val:-d.sz2hk}
    ];
    var h='';items.forEach(function(it){h+='<div class="north-item"><span class="north-label">'+it.label+'</span><span class="north-value '+clsV(it.val)+'">'+fmtM(it.val)+'</span></div>'});
    northGrid.innerHTML=h;
  }).catch(function(){});

  loadSectorFlows();
}

function loadSectorFlows(){
  sectorTime.textContent=new Date().toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit'});
  sectorList.innerHTML='<div class="loading">加载中...</div>';
  getSectorData().then(function(data){
    if(!data||!data.length){sectorList.innerHTML='<div class="empty">暂无数据</div>';return}
    data.sort(function(a,b){return Math.abs(b.flow)-Math.abs(a.flow)});
    var h='';
    data.forEach(function(s){h+='<div class="sector-row"><div class="sector-info"><div class="sector-name">'+s.name+'</div><div class="sector-code">'+s.code+'</div></div><div class="sector-flow"><div class="sector-net '+clsV(s.flow)+'">'+fmtM(s.flow)+'</div><div class="sector-pct '+clsV(s.pct)+'">'+fmtP(s.pct)+'</div></div></div>'});
    sectorList.innerHTML=h||'<div class="empty">暂无数据</div>';
  }).catch(function(){sectorList.innerHTML='<div class="error">加载失败</div>'});
}

/* ====== 技术分析 ====== */
function calcMA(data,p){var r=[];for(var i=0;i<data.length;i++){if(i<p-1){r.push(null);continue}var s=0;for(var j=0;j<p;j++)s+=data[i-j].nav;r.push(s/p)}return r}
function analyzeFund(nav){
  if(nav.length<20)return null;
  var ma5=calcMA(nav,5),ma10=calcMA(nav,10),ma20=calcMA(nav,20),last=nav.length-1,price=nav[last].nav;
  var ma5v=ma5[last],ma10v=ma10[last],ma20v=ma20[last];
  var score=0;
  if(ma5v&&ma10v)score+=ma5v>ma10v?1:-1;
  if(ma10v&&ma20v)score+=ma10v>ma20v?1:-1;
  if(ma5v&&ma20v)score+=ma5v>ma20v?1:-1;
  if(price>ma5v)score+=1;else score-=1;
  var recent=0;for(var i=last;i>last-5&&i>0;i--)recent+=nav[i].change;
  var dev=ma20v?((price-ma20v)/ma20v*100):0;
  var sig,label,color,action,detail;
  if(score>=3&&recent>0){sig='strong_bull';label='强烈看涨';color='#f85149';action='持有/加仓';detail='均线多头排列，趋势强劲。已持仓继续持有，轻仓可逢回调加仓。'}
  else if(score>=1){sig='bull';label='看涨';color='#f78166';action='持有观望';detail='短期均线向上，建议持有，不宜追高。'}
  else if(score>=-1){sig='neutral';label='震荡';color='#d29922';action='观望/定投';detail='方向不明，适合定投，大跌时加仓。'}
  else if(score>=-3){sig='bear';label='看跌';color='#58a6ff';action='减仓观望';detail='短期均线死叉，暂停加仓，等待企稳。'}
  else{sig='strong_bear';label='强烈看跌';color='#a371f7';action='减仓避险';detail='均线空头排列，下跌趋势明显，降低仓位。'}
  var adv='';
  if(dev<-5&&sig.indexOf('bear')===-1)adv='价格低于MA20均线'+Math.abs(dev).toFixed(1)+'%，相对低位，可分批加仓。';
  else if(dev>8)adv='价格高于MA20均线'+dev.toFixed(1)+'%，偏离较大，注意回调，可适当减仓。';
  else if(dev<-3&&sig.indexOf('bull')>=0)adv='价格低于均线但趋势向好，是较好的加仓时机。';
  else if(dev>3&&sig.indexOf('bear')>=0)adv='价格高于均线但趋势转弱，建议减仓锁定利润。';
  else adv='当前位置适中，按计划定投，等待更明确信号。';
  return{price:price,ma5:ma5v,ma10:ma10v,ma20:ma20v,dev:dev,recent:recent,sig:sig,label:label,color:color,action:action,detail:detail,adv:adv,nav:nav,ma5a:ma5,ma10a:ma10,ma20a:ma20};
}

/* ====== SVG图表 ====== */
function renderChart(id,an){
  var d=an.nav,W=340,H=190,PL=44,PR=8,PT=8,PB=22,pw=W-PL-PR,ph=H-PT-PB;
  var vs=d.map(function(x){return x.nav});
  if(an.ma5)vs.push(an.ma5);if(an.ma10)vs.push(an.ma10);if(an.ma20)vs.push(an.ma20);
  var vMin=Math.min.apply(null,vs),vMax=Math.max.apply(null,vs),rg=vMax-vMin||.01;
  vMin-=rg*.05;vMax+=rg*.05;
  function x(i){return PL+(i/(d.length-1))*pw}
  function y(v){return PT+ph-((v-vMin)/(vMax-vMin))*ph}
  var svg='<svg width="'+W+'" height="'+H+'" viewBox="0 0 '+W+' '+H+'" style="max-width:100%">';
  for(var g=0;g<=4;g++){var gy=PT+(g/4)*ph;svg+='<line x1="'+PL+'" y1="'+gy+'" x2="'+(W-PR)+'" y2="'+gy+'" stroke="#30363d" stroke-width="0.5"/>'}
  var ad='M'+x(0)+' '+y(vMax);for(var i=0;i<d.length;i++)ad+=' L'+x(i)+' '+y(d[i].nav);ad+=' L'+x(d.length-1)+' '+y(vMax)+' Z';
  svg+='<path d="'+ad+'" fill="url(#ag)" opacity="0.2"/>';
  svg+='<defs><linearGradient id="ag" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#f85149" stop-opacity="0.5"/><stop offset="100%" stop-color="#f85149" stop-opacity="0"/></linearGradient></defs>';
  if(an.ma20a){var l='';for(var i=0;i<an.ma20a.length;i++){if(an.ma20a[i]===null)continue;l+=(l?' L':'M')+x(i)+' '+y(an.ma20a[i])}svg+='<path d="'+l+'" fill="none" stroke="#d29922" stroke-width="0.8" stroke-dasharray="3,2"/>'}
  if(an.ma10a){var l='';for(var i=0;i<an.ma10a.length;i++){if(an.ma10a[i]===null)continue;l+=(l?' L':'M')+x(i)+' '+y(an.ma10a[i])}svg+='<path d="'+l+'" fill="none" stroke="#3fb950" stroke-width="1"/>'}
  if(an.ma5a){var l='';for(var i=0;i<an.ma5a.length;i++){if(an.ma5a[i]===null)continue;l+=(l?' L':'M')+x(i)+' '+y(an.ma5a[i])}svg+='<path d="'+l+'" fill="none" stroke="#58a6ff" stroke-width="1"/>'}
  var pl='';for(var i=0;i<d.length;i++)pl+=(pl?' L':'M')+x(i)+' '+y(d[i].nav);svg+='<path d="'+pl+'" fill="none" stroke="#f85149" stroke-width="1.5"/>';
  svg+='<text x="'+(PL-4)+'" y="'+(PT+10)+'" fill="#484f58" font-size="9" text-anchor="end">'+vMax.toFixed(4)+'</text>';
  svg+='<text x="'+(PL-4)+'" y="'+(PT+ph+4)+'" fill="#484f58" font-size="9" text-anchor="end">'+vMin.toFixed(4)+'</text>';
  svg+='<text x="'+x(0)+'" y="'+(PT+ph+14)+'" fill="#484f58" font-size="8">'+d[0].date+'</text>';
  svg+='<text x="'+x(d.length-1)+'" y="'+(PT+ph+14)+'" fill="#484f58" font-size="8" text-anchor="end">'+d[d.length-1].date+'</text>';
  svg+='</svg>';document.getElementById(id).innerHTML=svg;
}

/* ====== 详情 ====== */
function showDetail(code){
  currentFund={code:code};switchTab('detail');
  detailCard.innerHTML='<div class="loading">加载中...</div>';
  Promise.all([getEstimate(code),getNavHistory(code,60)]).then(function(r){
    var est=r[0],nav=r[1],an=nav.length>=20?analyzeFund(nav):null,cc=clsV(est.gszzl),ev=est.gsz?parseFloat(est.gsz).toFixed(4):'--';
    var h='<div class="detail-card"><div class="detail-header">';
    h+='<button class="star-btn'+(isMy(code)?' starred':'')+'" id="starBtn">'+(isMy(code)?'★':'☆')+'</button>';
    h+='<div class="detail-name">'+(est.name||'--')+'</div><div class="detail-code">'+code+'</div>';
    h+='<div class="detail-nav-row"><span class="detail-nav-value">'+ev+'</span><span class="detail-nav-change '+cc+'">'+fmtP(est.gszzl)+'</span></div>';
    h+='<div class="detail-nav-date">估值时间: '+(est.gztime||'--')+'</div></div>';
    if(an){
      h+='<div class="signal-box" style="border-left:3px solid '+an.color+'"><div class="signal-header"><span class="signal-label" style="color:'+an.color+'">'+an.label+'</span><span class="signal-action">'+an.action+'</span></div><div class="signal-detail">'+an.detail+'</div></div>';
      h+='<div class="advice-box"><div class="advice-title">操作建议</div><div class="advice-text">'+an.adv+'</div></div>';
      h+='<div class="chart-container"><div id="navChart"></div><div class="chart-legend"><span class="legend-item"><span class="legend-dot" style="background:#f85149"></span>净值</span><span class="legend-item"><span class="legend-dot" style="background:#58a6ff"></span>MA5</span><span class="legend-item"><span class="legend-dot" style="background:#3fb950"></span>MA10</span><span class="legend-item"><span class="legend-dot" style="background:#d29922"></span>MA20</span></div></div>';
      h+='<div class="detail-grid"><div class="detail-item"><div class="detail-item-label">最新净值</div><div class="detail-item-value">'+fmtN(an.price)+'</div></div><div class="detail-item"><div class="detail-item-label">MA5</div><div class="detail-item-value">'+fmtN(an.ma5)+'</div></div><div class="detail-item"><div class="detail-item-label">MA10</div><div class="detail-item-value">'+fmtN(an.ma10)+'</div></div><div class="detail-item"><div class="detail-item-label">MA20</div><div class="detail-item-value">'+fmtN(an.ma20)+'</div></div></div>';
    }else{
      h+='<div class="detail-grid"><div class="detail-item"><div class="detail-item-label">估算净值</div><div class="detail-item-value">'+ev+'</div></div><div class="detail-item"><div class="detail-item-label">涨幅</div><div class="detail-item-value '+cc+'">'+fmtP(est.gszzl)+'</div></div><div class="detail-item"><div class="detail-item-label">代码</div><div class="detail-item-value">'+code+'</div></div><div class="detail-item"><div class="detail-item-label">净值日期</div><div class="detail-item-value">'+(est.jzrq||'--')+'</div></div></div>';
      if(nav.length>0){h+='<div class="chart-container"><div id="navChart"></div><div class="chart-legend"><span class="legend-item"><span class="legend-dot" style="background:#f85149"></span>净值</span></div></div>';var sa=calcMA(nav,5);renderChart('navChart',{nav:nav,ma5a:sa,ma5:sa[sa.length-1],ma10a:[],ma10:null,ma20a:[],ma20:null});}
    }
    h+='<div style="margin-top:12px;text-align:center;font-size:10px;color:#484f58">数据来源: 天天基金/东方财富</div></div>';
    detailCard.innerHTML=h;
    if(an&&nav.length>0)renderChart('navChart',an);
    var sb=$('#starBtn');if(sb){sb.addEventListener('click',function(e){e.stopPropagation();var added=toggleMy(code,est.name);sb.textContent=added?'★':'☆';if(added)sb.classList.add('starred');else sb.classList.remove('starred');showToast(added?'已加入自选':'已取消自选')})}
  }).catch(function(err){detailCard.innerHTML='<div class="error">加载失败: '+(err.message||'未知')+'</div>'});
}

/* ====== 自动刷新 ====== */
function startAutoRefresh(){
  autoRefreshTimer=setInterval(function(){
    if(currentTab==='myfunds')loadMyFunds();
    if(currentTab==='flow'){loadFlowPage()}
  },30000);
}

/* ====== 事件 ====== */
searchInput.addEventListener('input',function(){var v=this.value.trim();clearBtn.style.display=v?'flex':'none';clearTimeout(searchTimer);if(!v){removeSuggestions();cancelBtn.style.display='none';switchTab('market');return}if(currentTab==='detail')return;searchTimer=setTimeout(function(){searchFunds(v).then(showSuggestions).catch(function(){})},300)});
searchInput.addEventListener('keydown',function(e){if(e.key==='Enter'){removeSuggestions();doSearch(this.value)}});
searchInput.addEventListener('focus',function(){if(currentTab==='market'&&searchInput.value.trim()){searchFunds(searchInput.value.trim()).then(showSuggestions).catch(function(){})}});
clearBtn.addEventListener('click',function(){searchInput.value='';clearBtn.style.display='none';searchInput.focus();removeSuggestions()});
cancelBtn.addEventListener('click',function(){searchInput.value='';clearBtn.style.display='none';cancelBtn.style.display='none';removeSuggestions();switchTab('market')});
document.addEventListener('click',function(e){if(!e.target.closest('.search-input-wrap')&&!e.target.closest('.cancel-btn'))removeSuggestions()});

$$('.tab-item').forEach(function(el){el.addEventListener('click',function(){switchTab(this.getAttribute('data-tab'))})});
categoryGrid.addEventListener('click',function(e){var t=e.target.closest('.cat-tag');if(!t)return;searchInput.value=t.getAttribute('data-kw');doSearch(t.getAttribute('data-kw'))});
editMyFundsBtn.addEventListener('click',function(){editingMyFunds=!editingMyFunds;this.textContent=editingMyFunds?'完成':'编辑';loadMyFunds()});

/* ====== init ====== */
loadIndexStrip();loadHotFunds();loadMyFunds();startAutoRefresh();
})();
