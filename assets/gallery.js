/* The catalog collects actual rendered guide components from the demo trip.
   Gallery-only interactions are in-memory; no ledger storage or network writes. */
window.renderTravelGallery = function({days, selectDay, sampleExpenses, sampleBill, samplePacking, updateModeTabs, billPng, renderFlight, sampleMulti}) {
  const q = (s) => document.querySelector(s);
  const el = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  };
  const copy = (selector, retainIds = false) => {
    const node = q(selector).cloneNode(true);
    node.hidden = false;
    node.classList.remove('is-hidden');
    if (!retainIds) [node, ...node.querySelectorAll('[id]')].forEach(x => x.removeAttribute('id'));
    return node;
  };
  const sections = el('div','gallery-shell');
  const themeName = '笔记风格';
  const header = el('header','gallery-header');
  header.append(el('div','gallery-kicker','TRAVEL GUIDE / THEME LIBRARY'),
    el('h1','',themeName),
    el('p','','旅行攻略的真实组件一览。由相同行程渲染逻辑、主题 CSS 和共享布局生成；可以切换日期按钮、栏目、账单分类和打开演示弹窗。示例不保存任何账单。'));
  sections.append(header);
  const section = (title, desc) => {
    const s = el('section','gallery-section');
    s.append(el('h2','',title),el('p','',desc));
    const grid = el('div','gallery-grid');s.append(grid);sections.append(s);return grid;
  };
  const tile = (grid, name, code, nodes, size='') => {
    const t = el('article','gallery-tile '+size);
    const h = el('div','gallery-tile-head');h.append(el('h3','',name),el('code','',code));
    const stage = el('div','gallery-stage');stage.append(...nodes);t.append(h,stage);grid.append(t);return stage;
  };
  const pick = (predicate, fallback=0) => {const n=days.findIndex(predicate);return n<0?fallback:n};
  const found = (predicate) => days.some(predicate);
  const select = (predicate) => selectDay(pick(predicate));
  const palette=section('01 / 主题基础','共享颜色、字体、圆角和动效；修改主题文件即可重新生成。');
  const computed = getComputedStyle(document.documentElement);
  const tokens = ['--bg','--paper','--paper-warm','--panel','--ink','--muted','--blue','--green','--yellow','--tint-blue','--tint-cream','--tint-green','--nav-bg','--pending-bg','--booked-bg','--priority-ink'];
  const swatches=el('div','gallery-token-grid');
  for(const key of tokens) {
    const value=computed.getPropertyValue(key).trim();if(!value)continue;
    const card=el('div','gallery-token'), swatch=el('div','gallery-swatch');
    swatch.style.background=value;card.append(swatch,el('strong','',key),el('code','',value));swatches.append(card);
  }
  tile(palette,'色彩与语义状态','theme tokens',[swatches],'wide');
  const spec=el('div','gallery-spec');
  for(const [label,key] of [['标题字体','--font-heading'],['正文字体','--font-body'],['容器圆角','--sheet-radius'],['产品卡片圆角','--card-radius'],['标签圆角','--chip-radius'],['浮起卡片阴影','--card-shadow'],['缓停曲线','--motion-spring'],['账单分类滑动','--motion-soft-duration'],['按钮悬停','--motion-hover-duration']]){
    const value=computed.getPropertyValue(key).trim();if(!value)continue;
    const line=el('div','');line.append(el('b','',label+' · '),document.createTextNode(value));spec.append(line);
  }
  tile(palette,'字体、圆角、阴影、动效','foundation',[spec]);

  const nav=section('02 / 封面与导航','日期使用圆角矩形，切换栏目时文字下划线滑到选中项。');
  tile(nav,'封面与磨砂标签','hero / pill',[copy('.hero')],'wide');
  const tabs=copy('.mode-tabs');
  tabs.addEventListener('click', event => {
    const selected = event.target.closest('.mode-tab');
    if (selected) updateModeTabs(tabs, selected.dataset.mode);
  });
  const strip=copy('#strip');
  strip.addEventListener('click',e=>{const b=e.target.closest('button');if(b){strip.querySelectorAll('button').forEach(x=>{x.classList.toggle('active',x===b);x.setAttribute('aria-current',x===b?'date':'false')});b.scrollIntoView({behavior:'smooth',inline:'center',block:'nearest'})}});
  tile(nav,'栏目与日期选择','mode-tabs / dbtn',[tabs,strip]);
  const packing = copy('#packingView');
  samplePacking(packing);
  const packingAdd=packing.querySelector('.packing-add');if(packingAdd)packingAdd.open=true;
  tile(nav,'个人清单','packing-view',[packing],'wide');

  const itinerary=section('03 / 行程组件','航班、住宿、时间轴、景点照片及当日提示，使用真实示例数据。');
  if(found(d=>d.flight)){select(d=>d.flight&&d.flight.airportTime);tile(itinerary,'航班卡片','flight-card',[copy('#flightCard')]);}
  if(found(d=>d.flight?.arrive?.date&&d.flight.arrive.date!==d.flight.depart?.date)){select(d=>d.flight?.arrive?.date&&d.flight.arrive.date!==d.flight.depart?.date);tile(itinerary,'跨日航班状态','flight-date',[copy('#flightCard')]);}
  if(renderFlight){
    const samples=[
      {mode:'train',airline:'高铁',no:'G7501',airportTime:'08:30',duration:'约 1h',depart:{code:'上海虹桥',airport:'上海虹桥站',time:'09:00'},arrive:{code:'杭州东',airport:'杭州东站',time:'09:59'}},
      {mode:'ship',airline:'渡轮',no:'演示',airportTime:'09:30',duration:'约 1h',depart:{code:'中港城',airport:'香港中国客运码头',time:'10:00'},arrive:{code:'外港',airport:'澳门外港码头',time:'11:00'}},
      {mode:'bus',airline:'大巴',no:'演示',airportTime:'07:40',duration:'约 2h',depart:{code:'曼谷东站',airport:'Ekkamai 东部巴士站',time:'08:00'},arrive:{code:'芭提雅',airport:'芭提雅北路车站',time:'10:00'}}];
    const cards=samples.map(flight=>{flight.depart.date='';flight.arrive.date='';renderFlight({date:'演示',flight});return copy('#flightCard')});
    tile(itinerary,'高铁、轮船与大巴','flight-card · mode',cards);
  }
  select(d=>d.lodging?.address);
  const lodgingCard=copy('#stay');
  const lodgingNodes=[lodgingCard];
  if(lodgingCard.querySelector('.stay-status')){
    const stateRow=el('div','gallery-demo-actions');
    for(const [status,label] of [['pending','待确认'],['booked','已预订']]){
      const badge=lodgingCard.querySelector('.stay-status').cloneNode(true);
      badge.dataset.status=status;badge.textContent=label;stateRow.append(badge);
    }
    lodgingNodes.push(stateRow);
  }
  tile(itinerary,'住宿卡片与状态','stay-card',lodgingNodes);
  select(d=>d.items.length>1&&Object.keys(d.navigation).length);const heading=copy('.head > div:first-child');heading.classList.add('head');tile(itinerary,'日期、路线与时间轴','head / timeline',[heading,copy('#timeline')]);
  {
    // 在线版：点一条弹出详情和「修改 · 新增行程 · 排序 · 删除」；排序时每条带拖动手柄（演示，不保存）
    const online=copy('#timeline');online.querySelectorAll('.event').forEach(row=>row.classList.add('is-tappable'));
    tile(itinerary,'在线版时间轴：点一条弹出详情','event.is-tappable',[online]);
    const firstRow=q('#timeline .event');
    const detail=copy('.itin-sheet');detail.classList.add('is-detail');
    detail.querySelector('.itin-view').innerHTML=`<div class="v-head"><div class="v-title">${firstRow?.querySelector('.event-title')?.textContent||'行程'}</div></div>${firstRow?.querySelector('.note')?`<div class="v-note">${firstRow.querySelector('.note').innerHTML}</div>`:''}`;
    detail.querySelector('.expense-modal-head p').textContent=q('#dateTitle').textContent;
    tile(itinerary,'行程详情：修改 · 新增行程 · 排序 · 删除（删除要点两次）','itin-sheet.is-detail / itin-acts',[detail],'wide');
    const sorting=copy('#timeline');sorting.classList.add('is-ordering');sorting.querySelectorAll('.event-nav').forEach(n=>n.remove());
    sorting.querySelectorAll('.activity').forEach(a=>{const h=el('button','event-handle');h.type='button';h.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 8h14M5 12h14M5 16h14"/></svg>';a.append(h)});
    const bar=copy('#itineraryOrderBar');bar.hidden=false;
    tile(itinerary,'排序：按住手柄拖动（可以拖进别的时段），松手就保存，点完成结束','timeline.is-ordering / event-handle',[sorting,bar]);
    const title=q('#timeline .event-title')?.textContent||'行程';
    const edit=copy('.itin-sheet');edit.querySelector('.expense-modal-head h3').textContent='新增行程';edit.querySelector('.expense-modal-head p').textContent=q('#dateTitle').textContent;
    const inputs=edit.querySelectorAll('.add-row input');inputs[0].value='咖啡';
    
    tile(itinerary,'新增行程：事项、时间（选填）、备注、导航二选一','itin-sheet',[edit],'wide');
  }
  if(found(d=>d.photo)){select(d=>d.photo);tile(itinerary,'可选风景照片','day-photo',[copy('#dayPhoto')]);}
  select(d=>d.notes.length>1);if(q('#dayNotesList').children.length)tile(itinerary,'当日提示 / 线性图标','day-notes',[copy('#dayNotes')]);

  const expenses=section('04 / 费用与账单','以下均为演示金额，不连接真实账本。');
  const dayIndex=pick(d=>d.items.length>1);
  sampleExpenses(dayIndex);
  const total=copy('.trip-total-card');
  const dayCard=copy('.expense-day-card',true);dayCard.querySelectorAll('button').forEach(b=>b.disabled=false);
  tile(expenses,'记一笔与日账单（点一笔可编辑）','expense-day-card',[dayCard]);
  sampleExpenses(dayIndex,true);
  const swipedCard=copy('.expense-day-card');
  tile(expenses,'左滑一笔露出删除','expense-row.is-open',[swipedCard]);
  const editSheet=copy('#expenseModalBackdrop .expense-modal');
  editSheet.removeAttribute('role');editSheet.removeAttribute('aria-modal');editSheet.removeAttribute('aria-labelledby');
  editSheet.classList.add('is-editing');
  editSheet.querySelector('.add-currency').textContent='CNY';editSheet.querySelector('.add-currency').disabled=true;editSheet.querySelector('.add-amount strong').textContent='¥128';
  editSheet.querySelector('input[value="餐饮"]').checked=true;editSheet.querySelector('.add-row input').value='海边午餐';
  const del=editSheet.querySelector('.expense-modal-delete');
  del.addEventListener('click',()=>{if(del.classList.toggle('is-confirming'))del.querySelector('span').textContent='确认删除';else del.querySelector('span').textContent=''});
  tile(expenses,'编辑一笔：返回与删除','add-sheet.is-editing',[editSheet]);
  const customCard=copy('#customCategoryDialog .custom-category-modal');
  customCard.removeAttribute('role');customCard.removeAttribute('aria-modal');customCard.removeAttribute('aria-labelledby');
  customCard.querySelector('h3').textContent='修改分类';customCard.querySelector('.custom-category-tag').hidden=false;customCard.querySelector('input').value='机票车票';customCard.querySelector('input[value="flight"]').checked=true;
  const customDel=customCard.querySelector('.custom-category-delete');customDel.hidden=false;
  customDel.addEventListener('click',()=>{customDel.textContent=customDel.classList.toggle('is-confirming')?'确认删除':'删除'});
  customCard.addEventListener('submit',e=>e.preventDefault());
  tile(expenses,'自定义分类：「添加」后输入名称，长按改名或删除','custom-category-modal',[customCard]);
  tile(expenses,'完整账单入口','trip-total-card',[total]);
  sampleExpenses(dayIndex);
  sampleBill(false);const receipt=copy('.bill-print',true);
  sampleBill(true);const categoryContent=q('#billContent').innerHTML;
  const dayContent=receipt.querySelector('#billContent').innerHTML;
  const categoryButton=receipt.querySelector('#billByCategoryBtn'),dayButton=receipt.querySelector('#billByDayBtn');
  receipt.querySelector('.bill-sort').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;dayButton.classList.toggle('active',b===dayButton);categoryButton.classList.toggle('active',b===categoryButton);receipt.querySelector('#billContent').innerHTML=b===dayButton?dayContent:categoryContent});
  const reprint=el('button','expense-btn','重新出票');reprint.type='button';
  const billStage=tile(expenses,'完整账单：出票口与分组','bill-print / bill-receipt',[reprint,receipt],'wide');
  const printOut=()=>{billStage.classList.remove('is-printing');void billStage.offsetWidth;billStage.classList.add('is-printing')};
  reprint.addEventListener('click',printOut);
  total.addEventListener('click',()=>{receipt.scrollIntoView({behavior:'smooth',block:'center'});printOut()});
  const fab=copy('.bill-fab');const fabMenu=fab.querySelector('.bill-export-menu'),fabExport=fab.querySelector('.bill-fab-export');
  fabMenu.hidden=false;fabExport.setAttribute('aria-expanded','true');
  fabExport.addEventListener('click',e=>{e.stopPropagation();fabMenu.hidden=!fabMenu.hidden;fabExport.setAttribute('aria-expanded',String(!fabMenu.hidden))});
  fab.querySelector('.bill-fab-back').addEventListener('click',()=>receipt.scrollIntoView({behavior:'smooth',block:'center'}));
  const pngImage=el('img','gallery-bill-png');pngImage.alt='导出的账单长图';
  fabMenu.addEventListener('click',e=>{const b=e.target.closest('[data-export]');if(b?.dataset.export==='png')pngImage.scrollIntoView({behavior:'smooth',block:'center'})});
  if(sampleMulti){
    const demo=sampleMulti();
    const owner=el('div','expense-day-card');owner.innerHTML=`<div class="expense-list">${demo.list}</div><p class="expense-me">记账人 <strong>Ron</strong> ·<button type="button">切换</button></p>`;
    const settle=el('div','bill-receipt');settle.innerHTML=demo.settle;
    tile(expenses,'多人 AA：归属、记账人与结算（第二部分，可展开收起）','expense-owner / bill-settle',[owner,settle],'wide');
    const book=el('div','expense-day-card');book.innerHTML=`<div class="expense-list">${demo.bookList}</div><p class="expense-me">记账人 <strong>Ron</strong> ·<button type="button">切换</button></p>`;
    const logger=el('div','bill-receipt');logger.innerHTML=demo.logger;
    tile(expenses,'多人一本账：「X 记」与各人记账合计（不分摊，第二部分）','expense-owner / bill-settle',[book,logger],'wide');
  }
  tile(expenses,'悬浮返回与导出菜单','bill-fab / bill-export-menu',[fab]);
  const pngStage=tile(expenses,'导出的 PNG 长图','canvas → png',[pngImage]);
  if(billPng){sampleBill(false);billPng().then(blob=>{if(blob)pngImage.src=URL.createObjectURL(blob);else pngStage.closest('.gallery-tile').remove()})}

  const forms=section('05 / 表单与反馈','打开真实弹窗样式，体验进场动画。模拟确认仅产生提示。');
  const addModal=copy('#expenseModalBackdrop',true),lockModal=copy('#expenseLock',true),toast=copy('#expenseToast');
  addModal.classList.add('is-hidden');lockModal.classList.add('is-hidden');toast.classList.remove('show');
  const inlineForm=copy('#expenseModalBackdrop .expense-modal');
  inlineForm.removeAttribute('role');inlineForm.removeAttribute('aria-modal');inlineForm.removeAttribute('aria-labelledby');
  inlineForm.querySelector('.add-currency').textContent='CNY';inlineForm.querySelector('.add-currency').disabled=true;inlineForm.querySelector('.add-expr').textContent='45+83';inlineForm.querySelector('.add-amount strong').textContent='¥128';
  inlineForm.querySelector('.keypad').addEventListener('click',e=>{const k=e.target.closest('[data-key]');if(k)showToast()});
  const closeDialog=(m)=>m.classList.add('is-hidden');
  const openDialog=(m)=>{m.classList.remove('is-hidden');m.querySelector('input')?.focus()};
  let timer;const showToast=()=>{toast.textContent='演示完成 · 未保存数据';toast.classList.add('show');clearTimeout(timer);timer=setTimeout(()=>toast.classList.remove('show'),2500)};
  for(const modal of [addModal,lockModal]){
    modal.addEventListener('click',e=>{if(e.target===modal||e.target.closest('.expense-modal-actions button[type="button"],.expense-modal-close'))closeDialog(modal)});
    modal.querySelector('form').addEventListener('submit',e=>{e.preventDefault();closeDialog(modal);showToast()});
  }
  inlineForm.querySelector('form').addEventListener('submit',e=>{e.preventDefault();showToast()});
  inlineForm.querySelector('.expense-modal-close').addEventListener('click',()=>inlineForm.querySelector('form').reset());
  const demoButtons=el('div','gallery-demo-actions');
  for(const [name,fn] of [['记一笔',()=>openDialog(addModal)],['旅行口令',()=>openDialog(lockModal)],['提示消息',showToast]]){
    const button=el('button','expense-btn'+(name==='记一笔'?' primary':''),name);button.type='button';button.addEventListener('click',fn);demoButtons.append(button);
  }
  dayCard.querySelector('#expenseAddBtn').addEventListener('click',()=>openDialog(addModal));
  tile(forms,'实际弹窗及通知','expense-modal / toast',[demoButtons]);
  tile(forms,'费用表单输入态','expense-form',[inlineForm]);
  const inlineLock=copy('#expenseLock .expense-modal');
  inlineLock.removeAttribute('role');inlineLock.removeAttribute('aria-modal');inlineLock.removeAttribute('aria-labelledby');
  tile(forms,'共享口令输入态','expense-lock',[inlineLock]);
  const lockInline=forms.lastElementChild.querySelector('form');lockInline?.addEventListener('submit',e=>{e.preventDefault();showToast()});
  const lockInlineBack=forms.lastElementChild.querySelector('button[type="button"]');lockInlineBack?.addEventListener('click',()=>lockInline?.reset());
  const mapSheet=copy('#mapPicker .expense-modal');
  mapSheet.removeAttribute('role');mapSheet.removeAttribute('aria-modal');mapSheet.removeAttribute('aria-labelledby');
  const mapNames={amap:'高德地图',baidu:'百度地图',apple:'Apple 地图',google:'Google 地图'};
  const drawMaps=current=>{mapSheet.querySelector('.map-options').innerHTML=Object.entries(mapNames).map(([key,name])=>`<button type="button" data-map="${key}" class="${key===current?'is-current':''}"><span>${name}</span>${key===current?'<small>当前</small>':''}</button>`).join('')};
  drawMaps('amap');
  mapSheet.querySelector('.map-options').addEventListener('click',e=>{const b=e.target.closest('[data-map]');if(b)drawMaps(b.dataset.map)});
  tile(forms,'选择导航地图（国内行程四个选项）','map-picker',[mapSheet]);
  sections.append(el('footer','gallery-footer','旅行攻略 Skill · 组件样式与实际网页共用同一个主题文件；不需要独立维护一套 UI。'));
  document.body.className='gallery-page';document.body.replaceChildren(sections,addModal,lockModal,toast);
  document.title=themeName+' · 旅行攻略组件库';
  document.addEventListener('keydown',e=>{if(e.key==='Escape'){closeDialog(addModal);closeDialog(lockModal)}});
};
