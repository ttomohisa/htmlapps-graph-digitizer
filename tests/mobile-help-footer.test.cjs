'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {gunzipSync}=require('node:zlib');
let html=fs.readFileSync(process.env.APP_HTML||path.join(__dirname,'../src/index.template.html'),'utf8');
const payload=html.match(/<script id="self-extract-payload" type="application\/octet-stream">([A-Za-z0-9+/=\r\n]+)<\/script>/);
if(payload)html=gunzipSync(Buffer.from(payload[1],'base64')).toString('utf8');
test('phone layout hides presentation-only footer and privacy badge',()=>{
  assert.match(html,/@media \(max-width: 600px\) \{ body > footer, \.local-badge \{ display: none; \} \}/);
  assert.match(html,/localBadge\s*:\s*'Fully local processing'/);
  assert.match(html,/<footer data-bk-footer>.*id="footerVersion".*MIT License.*https:\/\/github\.com\/ttomohisa\/htmlapps-graph-digitizer.*<\/footer>/);
  assert.doesNotMatch(html,/id="heroTitle"/);
});
test('About this app stays unique and last in Help, with offline licenses',()=>{
  const h=html.match(/<dialog id="helpDialog"[^]*?<\/dialog>/)[0];
  assert.match(h,/<details data-bk-about class="build-details">[^]*?<\/details>\s*<\/div>\s*<\/dialog>$/);
  assert.match(h,/<svg class="about-icon"[^>]*><circle cx="12" cy="12" r="9"\/><path d="M12 11v5"\/><circle cx="12" cy="8" r="\.8"/);
  for(const id of ['buildVersion','builtAt','appLicenseText','pdfjsLicenseText']){
    assert.equal((html.match(new RegExp('id="'+id+'"','g'))||[]).length,1);
    assert.ok(h.includes('id="'+id+'"'));
  }
  assert.match(h,/PDF\.js \(pdfjs-dist\)/);
  assert.match(h,/Apache License 2\.0/);
  assert.doesNotMatch(h,/id="dependencyCount"/);
});
test('keyboard activation inside Help is not mistaken for backdrop click',()=>{assert.match(html,/helpDialog\.addEventListener\('click',\s*event\s*=>\s*\{\s*if\s*\(event\.target\s*!==\s*helpDialog\)\s*return;/);});
