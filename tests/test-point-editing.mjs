import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import test from 'node:test';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Execute the app's actual functions and event handlers with numeric geometry and
// a minimal DOM seam. This does not simulate native pointer capture or layout.
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const html=fs.readFileSync(process.env.GD_HTML||path.join(root,'src/index.template.html'),'utf8');
function fn(name,optional=false){const start=html.indexOf('      function '+name+'(');if(start<0){if(optional)return '';throw new Error(`Missing function ${name}`);}const end=html.indexOf('\n      function ',start+1);return html.slice(start,end);}
const math=html.match(/\/\/ GD:MATH:BEGIN[^\n]*\n([\s\S]*?)\/\/ GD:MATH:END/)[1];
const point={id:'p-1',seriesId:'s-1',segmentId:1,px:80.125,py:50.875,source:'auto',needsReview:true};
const other={id:'p-2',seriesId:'s-1',segmentId:1,px:20,py:75,source:'manual',needsReview:false};
const plain=value=>JSON.parse(JSON.stringify(value));
function harness(){
 const state={image:{},imageWidth:100,imageHeight:100,sourceName:'synthetic',phase:'ready',generation:4,calibration:{x:{p1:{px:0,py:100},p2:{px:100,py:100}},y:{p1:{px:0,py:100},p2:{px:0,py:0}}},values:{x1:'0',x2:'10',y1:'0',y2:'20'},scales:{x:'linear',y:'linear'},points:structuredClone([point,other]),selectedId:'p-1',manualSegment:null,idSequence:2,series:[{id:'s-1',name:'A',color:'#16624f',visible:true}],activeSeriesId:'s-1',seriesSequence:1,currentAxis:null,dirty:false,view:{zoom:1,panX:0,panY:0,panMode:false,cropMode:false,crop:null},trace:{preview:null,rangeMode:false,colorPickMode:false,startMode:false},step:'extract',csvTarget:'all',csvFormat:'standard',projectSavedAt:'unchanged'};
 const elements=new Map(),listeners=new Map(),messages=[];let seq=0;
 const ctx2d={clearRect(){},drawImage(){},beginPath(){},moveTo(){},lineTo(){},stroke(){}};
 function element(key){if(!elements.has(key))elements.set(key,{value:'',hidden:false,disabled:false,width:216,children:[],dataset:{},validity:{badInput:false},style:{setProperty(){},removeProperty(){}},classList:{add(){},remove(){},toggle(){}},append(...xs){this.children.push(...xs);},replaceChildren(){this.children=[];},setAttribute(k,v){this[k]=v;},removeAttribute(k){delete this[k];},getContext:()=>ctx2d,focus(){this.focused=true;},addEventListener(n,f){listeners.set(key+':'+n,f);},matches(){return false;}});return elements.get(key);}
 const context={state,window:{},AXES:['x1','x2','y1','y2'],undoStack:[],redoStack:[],pointerAction:null,lastPointerType:'mouse',skipClick:false,document:{querySelector:element,createElement:()=>element('new'+seq++),addEventListener(n,f){listeners.set('document:'+n,f);}},$:element,render(){},renderSeriesList(){},scheduleCanvasDraw(){},clampView(){},imagePointFromEvent:e=>({px:e.clientX,py:e.clientY}),findNearestPoint:()=>state.points[0],findNearestTraceMarker:()=>null,showToast:(...args)=>messages.push(args),translate:x=>x,format:(key,vars)=>({key,...vars}),touchDraft:null,requestAnimationFrame:f=>f(),goStep:step=>{state.step=step;},clearTracePreview(){state.trace.preview=null;},nextAxis:()=>null};
 vm.createContext(context);
 const existing=['snapshot','refreshHistoryButtons','markDirty','recordHistory','restoreSnapshot','undo','redo','axisValueError','currentCalibration','beginPointer','movePointer','endPointer','segmentIdsForSeries','manualSegmentId','normalizeSeriesSegments','splitSelectedSegment','mergeSelectedSegment','addManualPoint','selectedPoint','selectPointById','showTouchDraft','clearTouchDraft','updateTouchMagnifier','applyTouchDraft','editSelectedPoint','nudgeTouchDraft','renderRows','readableNumber','markSelectedReviewed'];
 const added=['isPointEditDraftCurrent','syncPointCoordinateFields','updatePointCoordinateDraft','selectedPointDisplayIndex','updateAxisDraftViewport','updateTouchAxisValue','localizeTouchAxis'];
 vm.runInContext(math+'\n'+existing.map(n=>fn(n)).join('\n')+'\n'+added.map(n=>fn(n,true)).join('\n'),context);
 vm.runInContext(html.match(/document.addEventListener\('keydown',event=>\{\n        if\(state.step!=='extract'[\s\S]*?\n      \}\);/)[0],context);
 const inputBindings=html.match(/\/\/ GD:POINT-EDIT:LISTENERS:BEGIN\n([\s\S]*?)\/\/ GD:POINT-EDIT:LISTENERS:END/);if(inputBindings)vm.runInContext(inputBindings[1],context);
 return {c:context,state,element,listeners,messages,open(){context.editSelectedPoint();},input(x,y){element('#pointEditPx').value=x;element('#pointEditPy').value=y;const handler=listeners.get('#pointEditPx:input');assert.ok(handler,'exact coordinate input is wired');handler();}};
}
const event=(x,y,type='pointermove')=>({clientX:x,clientY:y,button:0,pointerType:'mouse',pointerId:1,type,cancelable:true,preventDefault(){},currentTarget:{setPointerCapture(){},hasPointerCapture(){return false;}}});
function key(h,key,shiftKey=false){h.listeners.get('document:keydown')({key,shiftKey,target:{matches:()=>false},preventDefault(){}});}
function saved(h){return JSON.stringify({state:h.state,undo:h.c.undoStack,redo:h.c.redoStack});}
function withRedo(h){h.c.redoStack.push({sentinel:'keep'});return saved(h);}
function apply(h){h.c.applyTouchDraft();}

test('cancelled and returned drags preserve complete automatic/review point, dirty state and history',()=>{
 for(const cancel of [true,false]){const h=harness();const before=withRedo(h);h.c.beginPointer(event(point.px,point.py,'pointerdown'));h.c.movePointer(event(70,40));if(!cancel)h.c.movePointer(event(point.px,point.py));h.c.endPointer(event(point.px,point.py,cancel?'pointercancel':'pointerup'));assert.equal(saved(h),before);}
});
test('real drag commits one full point change and Undo/Redo restores provenance',()=>{const h=harness();h.c.beginPointer(event(point.px,point.py,'pointerdown'));h.c.movePointer(event(70,40));h.c.endPointer(event(70,40,'pointerup'));assert.equal(h.c.undoStack.length,1);assert.equal(h.state.dirty,true);assert.equal(h.state.points[0].source,'manual');h.c.undo();assert.deepEqual(plain(h.state.points[0]),point);assert.equal(h.state.dirty,false);h.c.redo();assert.equal(h.state.points[0].px,70);assert.equal(h.state.points[0].needsReview,false);});
test('all clamped boundary nudges preserve history, Redo and review status',()=>{for(const [k,px,py] of [['ArrowLeft',0,50],['ArrowRight',100,50],['ArrowUp',50,0],['ArrowDown',50,100]])for(const shift of [false,true]){const h=harness();Object.assign(h.state.points[0],{px,py});const before=withRedo(h);key(h,k,shift);assert.equal(saved(h),before);}});
test('real keyboard nudge still changes one or ten pixels with one reversible commit',()=>{for(const shift of [false,true]){const h=harness();key(h,'ArrowLeft',shift);assert.equal(h.state.points[0].px,point.px-(shift?10:1));assert.equal(h.c.undoStack.length,1);h.c.undo();assert.deepEqual(plain(h.state.points[0]),point);h.c.redo();assert.equal(h.state.points[0].source,'manual');}});
test('repair inputs are labeled image pixels with fractional steps and local errors',()=>{for(const axis of ['X','Y']){const suffix=axis==='X'?'Px':'Py';assert.match(html,new RegExp(`<label[^>]*for="pointEdit${suffix}"`));assert.match(html,new RegExp(`<input[^>]*id="pointEdit${suffix}"[^>]*step="any"`));assert.match(html,new RegExp(`aria-describedby="pointEdit${suffix}Range pointEdit${suffix}Error"`));}for(const name of ['pointEditX','pointEditY','pointEditRange','pointEditInvalid'])assert.equal((html.match(new RegExp(name+":",'g'))||[]).length,2,`${name} translated in both languages`);});
test('opening the repair seeds full precision without touching point state',()=>{const h=harness();const before=saved(h);h.open();assert.equal(h.element('#pointEditPx').value,String(point.px));assert.equal(h.element('#pointEditPy').value,String(point.py));assert.equal(h.element('#pointCoordinateFields').hidden,false);assert.equal(saved(h),before);});
test('zero and fractional input stays a draft, then commits atomically with one Undo',()=>{const h=harness();h.open();const before=saved(h);h.input('0','23.456789012345');assert.equal(saved(h),before);assert.equal(h.c.touchDraft.point.py,23.456789012345);apply(h);assert.deepEqual(plain(h.state.points),[{...point,px:0,py:23.456789012345,source:'manual',needsReview:false},other]);assert.equal(h.c.undoStack.length,1);assert.equal(h.state.dirty,true);assert.equal(h.state.selectedId,point.id);assert.equal(h.state.projectSavedAt,'unchanged');h.c.undo();assert.deepEqual(plain(h.state.points),[point,other]);assert.equal(h.state.dirty,false);h.c.redo();assert.equal(h.state.points[0].py,23.456789012345);assert.equal(h.state.points[0].needsReview,false);});
test('Cancel and same-coordinate Apply preserve Redo, dirty state, provenance and timestamps',()=>{for(const cancel of [true,false])for(const dirty of [false,true]){const h=harness();h.state.dirty=dirty;const before=withRedo(h);h.open();if(cancel){h.input('10','30');h.c.clearTouchDraft();}else apply(h);assert.equal(saved(h),before);assert.equal(h.c.touchDraft,null);}});
test('blank, invalid, nonfinite and out-of-bounds inputs never apply partially',()=>{for(const bad of ['','  ','NaN','Infinity','-0.1','100.01','1e999'])for(const invalidX of [true,false]){const h=harness();const before=withRedo(h);h.open();h.input(invalidX?bad:'12.25',invalidX?'33.5':bad);assert.equal(h.element('#touchPrecisionApply').disabled,true);const suffix=invalidX?'Px':'Py';assert.equal(h.element('#pointEdit'+suffix)['aria-invalid'],'true');assert.equal(h.element('#pointEdit'+suffix+'Error').hidden,false);apply(h);assert.equal(saved(h),before);assert.ok(h.c.touchDraft);h.input('12.25','33.5');assert.equal(h.element('#touchPrecisionApply').disabled,false);apply(h);assert.equal(h.state.points[0].px,12.25);assert.equal(h.state.points[0].py,33.5);assert.equal(h.c.undoStack.length,1);}});
test('browser badInput is invalid even if its exposed value looks numeric',()=>{const h=harness();h.open();h.element('#pointEditPx').validity.badInput=true;h.input('0','50');assert.equal(h.element('#touchPrecisionApply').disabled,true);apply(h);assert.deepEqual(plain(h.state.points[0]),point);});
test('image bounds are inclusive and finite',()=>{const h=harness();h.open();h.input('100','0');apply(h);assert.equal(h.state.points[0].px,100);assert.equal(h.state.points[0].py,0);});
test('field edits and nudge buttons share the same full-precision draft',()=>{const h=harness();h.open();h.input('12.25','23.5');h.c.nudgeTouchDraft(1,-1);assert.equal(h.element('#pointEditPx').value,'13.25');assert.equal(h.element('#pointEditPy').value,'22.5');assert.deepEqual(plain(h.state.points[0]),point);apply(h);assert.equal(h.state.points[0].px,13.25);assert.equal(h.state.points[0].py,22.5);});
test('nudging an invalid draft does not discard unfinished input',()=>{const h=harness();h.open();h.input('','23.5');h.c.nudgeTouchDraft(1,0);assert.equal(h.element('#pointEditPx').value,'');assert.equal(h.element('#touchPrecisionApply').disabled,true);assert.deepEqual(plain(h.state.points[0]),point);});
test('repeated Apply has no duplicate history and reopening seeds current coordinates',()=>{const h=harness();h.open();h.input('10.25','30');apply(h);apply(h);assert.equal(h.c.undoStack.length,1);h.open();assert.equal(h.element('#pointEditPx').value,'10.25');apply(h);assert.equal(h.c.undoStack.length,1);});
test('obsolete edits after selection, deletion, source, target or history changes cannot commit',()=>{for(const change of [h=>h.c.selectPointById('p-2'),h=>h.state.points.splice(0,1),h=>h.state.generation++,h=>h.state.points[0].px++,h=>h.state.points[0].needsReview=false,h=>h.state.points[0]={...h.state.points[0]},h=>{h.c.recordHistory();h.state.points[0].py++;h.c.undo();},h=>{h.c.recordHistory();h.state.points[0].py++;h.c.undo();h.open();h.input('10','30');h.c.redo();}]){const h=harness();h.open();h.input('10','30');change(h);const before=saved(h);apply(h);assert.equal(saved(h),before);assert.equal(h.c.touchDraft,null);}});
test('unrelated point edits are preserved when the current exact edit commits',()=>{const h=harness();h.open();h.input('10','30');h.state.points[1].px=15;apply(h);assert.equal(h.state.points[1].px,15);h.c.undo();assert.equal(h.state.points[1].px,15);assert.equal(h.state.points[0].px,point.px);});
test('touch point placement keeps nudge/apply without a tick or edit field',()=>{const h=harness();h.c.showTouchDraft({px:10,py:20},'point');assert.equal(h.element('#pointCoordinateFields').hidden,true);assert.equal(h.element('#touchAxisField').hidden,true);h.c.nudgeTouchDraft(1,1);apply(h);assert.equal(h.state.points.at(-1).px,11);});
test('axis loupe commits position and tick as one undoable edit',()=>{
 const h=harness();h.state.step='axis';const old=plain(h.state.calibration.x.p1);const before=saved(h);
 h.c.showTouchDraft({px:0,py:50},'axis','x1');assert.equal(h.element('#pointCoordinateFields').hidden,true);assert.equal(h.element('#touchAxisField').hidden,false);
 const input=h.element('#touchAxisValue');assert.equal(input.value,'0');input.value=' -2.5 ';
 assert.ok(h.c.updateTouchAxisValue());h.c.nudgeTouchDraft(1,0);assert.equal(input.value,' -2.5 ');assert.equal(saved(h),before);
 apply(h);assert.deepEqual(plain(h.state.calibration.x.p1),{px:1,py:50});assert.equal(h.state.values.x1,'-2.5');assert.equal(h.c.undoStack.length,1);
 h.c.undo();assert.deepEqual(plain(h.state.calibration.x.p1),old);assert.equal(h.state.values.x1,'0');
 h.c.redo();assert.deepEqual(plain(h.state.calibration.x.p1),{px:1,py:50});assert.equal(h.state.values.x1,'-2.5');
});
test('invalid, canceled and obsolete axis drafts leave the existing calibration untouched',()=>{
 for(const [bad,scale] of [['','linear'],['NaN','linear'],['10','linear'],['-1','log10'],['0','log10']]){
  const h=harness();h.state.step='axis';h.state.scales.x=scale;const before=withRedo(h);
  h.c.showTouchDraft({px:0,py:50},'axis','x1');h.element('#touchAxisValue').value=bad;
  assert.equal(h.c.updateTouchAxisValue(),false);assert.equal(h.element('#touchPrecisionApply').disabled,true);
  apply(h);assert.equal(saved(h),before);h.c.clearTouchDraft();assert.equal(saved(h),before);
 }
 const h=harness();h.state.step='axis';h.c.showTouchDraft({px:0,py:50},'axis','x1');h.state.generation++;
 const before=withRedo(h);apply(h);assert.equal(saved(h),before);assert.equal(h.c.touchDraft,null);
});
test('summary ordinal matches actual sorted table rows across series, segments and ties',()=>{const h=harness();h.state.series.push({id:'s-2',name:'B',visible:true});h.state.points.push({...other,id:'p-3'},{...point,id:'p-4',seriesId:'s-2'},{...other,id:'p-5',segmentId:2});for(const p of h.state.points){h.state.selectedId=p.id;const summary=html.slice(html.indexOf('        const chosenPoint=selectedPoint();'),html.indexOf("        $('#resultSeries').textContent="));vm.runInContext('{ const validation=currentCalibration();\n'+summary+'\n}',h.c);h.c.renderRows(h.c.currentCalibration());const rows=h.element('#pointRows').children;const row=rows.find(r=>r.dataset.pointId===p.id);assert.equal(h.element('#selectedPointSummary').children[0].textContent.index,Number(row.children[0].children[0].textContent));assert.equal(h.state.selectedId,p.id);}});
test('exact edits preserve reversed/log mapping and CSV/TSV row identity',()=>{for(const scale of ['linear','log10']){const h=harness();h.state.scales.x=scale;h.state.values.x1=scale==='linear'?'10':'100';h.state.values.x2=scale==='linear'?'0':'1';const axes=JSON.stringify({calibration:h.state.calibration,values:h.state.values,scales:h.state.scales});h.open();h.input('50','25');apply(h);const cal=h.c.currentCalibration().calibration;const mapped=h.c.mapImagePoint(cal,50,25);assert.ok(Math.abs(mapped.x-(scale==='linear'?5:10))<1e-10);assert.equal(mapped.y,15);assert.equal(JSON.stringify({calibration:h.state.calibration,values:h.state.values,scales:h.state.scales}),axes);const csv=h.c.exportCSVText(h.state.points,cal,h.state.series);const tsv=h.c.exportTSVText(h.state.points,cal,h.state.series);assert.equal(csv.split('\r\n').length,tsv.split('\r\n').length);assert.ok(tsv.includes(`\t${mapped.x}\t15`));}});
test('coordinate fields keep unfinished input while refreshing translated bounds and errors',()=>{const h=harness();h.open();h.input('','40');h.c.format=(key,vars)=>`translated:${key}:${vars.max}`;h.c.updatePointCoordinateDraft();assert.equal(h.element('#pointEditPx').value,'');assert.equal(h.element('#pointEditPxRange').textContent,'translated:pointEditRange:100');assert.equal(h.element('#pointEditPxError').textContent,'translated:pointEditInvalid:100');assert.match(fn('applyLanguage'),/updatePointCoordinateDraft\(\)/);});
test('new inputs have explicit visible keyboard focus and short-viewport scrolling',()=>{assert.match(html,/\.point-coordinate-field input:focus-visible\s*\{/);assert.match(html,/\.touch-precision\{[^}]*max-height:[^}]*overflow-y:auto/);});

test('cancelling or returning a drag preserves a later explicit review action',()=>{
 for(const cancel of [true,false]){
  const h=harness();h.c.beginPointer(event(point.px,point.py,'pointerdown'));h.c.movePointer(event(70,40));
  h.c.markSelectedReviewed();const history=JSON.stringify({undo:h.c.undoStack,redo:h.c.redoStack});
  if(!cancel)h.c.movePointer(event(point.px,point.py));
  h.c.endPointer(event(point.px,point.py,cancel?'pointercancel':'pointerup'));
  assert.deepEqual(plain(h.state.points[0]),{...point,needsReview:false});assert.equal(h.state.dirty,true);
  assert.equal(JSON.stringify({undo:h.c.undoStack,redo:h.c.redoStack}),history);
 }
});

test('manual additions follow a split, an explicit target, and a new segment without reordering CSV',()=>{
  const {c,state}=harness();
  c.splitSelectedSegment();
  assert.equal(c.selectedPoint().segmentId,2);
  c.addManualPoint(85,30);
  assert.equal(c.selectedPoint().segmentId,2);
  state.manualSegment=1;
  c.addManualPoint(40,26);
  assert.equal(c.selectedPoint().segmentId,1);
  state.manualSegment='new';
  c.addManualPoint(10,35);
  c.addManualPoint(10,45);
  assert.equal(c.selectedPoint().segmentId,3);
  const ordered=()=>plain(c.sortedSeriesValues(state.points,c.currentCalibration().calibration,state.series).map(p=>[p.id,p.segmentId]));
  const expected=[['p-2',1],['p-4',1],['p-1',2],['p-3',2],['p-5',3],['p-6',3]];
  assert.deepEqual(ordered(),expected);
  c.mergeSelectedSegment();
  assert.equal(c.selectedPoint().segmentId,2);
  c.undo();
  assert.deepEqual(ordered(),expected);
  c.redo();
  assert.equal(c.selectedPoint().segmentId,2);
});

test('a missing selection continues the last segment of the active series only',()=>{
  const h=harness();
  h.state.selectedId=null;
  h.state.points[0].segmentId=2;
  h.c.showTouchDraft({px:50,py:50},'point');
  apply(h);
  assert.equal(h.c.selectedPoint().segmentId,2);
  h.state.series.push({id:'s-2',name:'B',visible:true});
  h.state.activeSeriesId='s-2';
  h.c.addManualPoint(60,30);
  assert.equal(h.c.selectedPoint().segmentId,1);
});

test('crop handles use display pixels and movement is constrained to source bounds',()=>{
  const code=html.slice(html.indexOf('      const MIN_CROP='),html.indexOf('      function drawCrop('));
  const {cropDrag,draggedCrop,cropBounds,validCrop}=vm.runInNewContext(code+';({cropDrag,draggedCrop,cropBounds,validCrop})');
  const rect={a:{px:300,py:240},b:{px:100,py:40}};
  const drag=(x,y)=>cropDrag(rect,{px:x,py:y},0.5,0.5,'touch');
  const end=(action,px,py)=>plain(cropBounds(draggedCrop(action,{px,py},400,300)));
  assert.equal(validCrop(null),false);
  assert.equal(validCrop({a:{px:0,py:0},b:{px:19,py:20}}),false);
  assert.equal(drag(200,140).mode,'move');
  assert.deepEqual(end(drag(200,140),-50,400),{x:0,y:100,w:200,h:200});
  assert.equal(drag(120,56).mode,'nw');
  assert.deepEqual(end(drag(100,40),350,280),{x:280,y:220,w:20,h:20});
  assert.deepEqual(end(drag(300,140),410,10),{x:100,y:40,w:300,h:200});
  assert.deepEqual(end(drag(10,10),95,80),{x:10,y:10,w:85,h:70});
  assert.deepEqual(rect,{a:{px:300,py:240},b:{px:100,py:40}},'the original remains available on pointer cancellation');
});
