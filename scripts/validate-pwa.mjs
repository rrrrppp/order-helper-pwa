import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import vm from 'node:vm';

const root = path.resolve('www');
const htmlPath = path.join(root, 'index.html');
const html = fs.readFileSync(htmlPath, 'utf8');
const required = [
  'manifest.webmanifest', 'apple-touch-icon.png', 'navigator.serviceWorker.register',
  'calcPrice', 'calcAccQtyByArea', 'buildXlsxBytes', 'cfgImport', 'backupRestoreBtn'
];
for (const token of required) {
  if (!html.includes(token)) throw new Error(`index.html missing ${token}`);
}

const scriptRe = /<script\b[^>]*>([\s\S]*?)<\/script>/gi;
let match, inlineCount = 0;
while ((match = scriptRe.exec(html))) {
  if (!match[1].trim()) continue;
  new vm.Script(match[1], {filename: `inline-${++inlineCount}.js`});
}
if (inlineCount < 2) throw new Error(`Expected bundled app scripts, got ${inlineCount}`);

const manifest = JSON.parse(fs.readFileSync(path.join(root, 'manifest.webmanifest'), 'utf8'));
for (const icon of manifest.icons) {
  const file = path.resolve(root, icon.src.replace(/^\.\//, ''));
  if (!file.startsWith(root + path.sep) || !fs.existsSync(file)) throw new Error(`Missing or unsafe icon path: ${icon.src}`);
}

const sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
new vm.Script(sw.replace(/\bself\./g, 'globalThis.'), {filename: 'sw.js'});
const cacheBlock = sw.match(/const APP_SHELL = \[([\s\S]*?)\];/);
if (!cacheBlock) throw new Error('APP_SHELL cache list missing');
const assets = [...cacheBlock[1].matchAll(/'([^']+)'/g)].map(x => x[1]);
for (const asset of assets) {
  const relative = asset === './' ? 'index.html' : asset.replace(/^\.\//, '');
  if (!fs.existsSync(path.join(root, relative))) throw new Error(`Offline shell asset missing: ${relative}`);
}

// Isolated regression check of the real quote-calculation function against fixed test fixtures.
const scripts = [...html.matchAll(scriptRe)].map(x => x[1]).filter(x => x.trim());
const source = scripts.join('\n');
function extractFunction(name) {
  const re = new RegExp(`function\\s+${name}\\s*\\(`);
  const m = re.exec(source);
  if (!m) throw new Error(`Missing business function ${name}`);
  const start = source.indexOf('{', m.index + m[0].length);
  let depth = 0, quote = '', escaped = false;
  for (let i = start; i < source.length; i++) {
    const c = source[i];
    if (quote) {
      if (escaped) escaped = false;
      else if (c === '\\') escaped = true;
      else if (c === quote) quote = '';
      continue;
    }
    if (c === '"' || c === "'" || c === '`') { quote = c; continue; }
    if (c === '{') depth++;
    if (c === '}' && --depth === 0) return source.slice(m.index, i + 1);
  }
  throw new Error(`Unclosed function ${name}`);
}
const calcPrice = extractFunction('calcPrice');
const ctx = {
  DATA: {specs:[{id:'s',name:'规格A',priceWith:10000,priceNoAcc:8000,factoryPrice:5000}],accessories:[{id:'a',name:'配件A',price:1000,priceThick:1500,factoryPrice:400,factoryPriceThick:700},{id:'a9',name:'灯',price:2000,factoryPrice:900}]},
  STATE: {styleId:'平面款',accessoryMode:'with',accThickness:'normal',specRows:[{specId:'s',qty:2}],accRows:[{accId:'a',qty:3,autoQty:3},{accId:'a9',qty:0}],packFeeEdited:false,shipFeeEdited:false,area:'12'},
  FIXED_STYLES:['平面款'], specUnitFen:(s,w)=>w?s.priceWith:s.priceNoAcc,
  accUnitFen:(a,t)=>a.id==='a9'?a.price:t==='thick'?a.priceThick:a.price,
  accFactoryUnitFen:(a,t)=>a.id==='a9'?a.factoryPrice:t==='thick'?a.factoryPriceThick:a.factoryPrice,
  ceilSafe:Math.ceil, yuanToFen:y=>Math.round(y*100), Number, Math, isFinite, parseFloat
};
vm.createContext(ctx);
vm.runInContext(`${calcPrice}; this.calc=calcPrice`, ctx);
const quote = ctx.calc();
if (quote.totalFen !== 20000 || quote.factoryTotalFen !== 11200 || quote.profitFen !== 4400 || quote.packFeeFen !== 900 || quote.shipFeeFen !== 3500) {
  throw new Error(`Quote regression mismatch: ${JSON.stringify({total:quote.totalFen,factory:quote.factoryTotalFen,profit:quote.profitFen,pack:quote.packFeeFen,ship:quote.shipFeeFen})}`);
}

console.log(`PWA validation OK: ${inlineCount} inline scripts, ${assets.length} offline shell assets, manifest ${manifest.short_name}, quote regression ¥${(quote.profitFen/100).toFixed(2)}`);
