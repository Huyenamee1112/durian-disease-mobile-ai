const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
function setup(getUserMedia) {
  const nodes = new Map();
  function get(id) {
    if (!nodes.has(id)) nodes.set(id, {classList: {add(){},remove(){},toggle(){}}, play: async()=>{}, disabled:false});
    return nodes.get(id);
  }
  const context = {window:{isSecureContext:true,addEventListener(){}}, navigator:{mediaDevices:{getUserMedia}}, document:{getElementById:get,addEventListener(){}}, File:class{}};
  vm.createContext(context);
  vm.runInContext(fs.readFileSync(path.join(__dirname,'static/capture.js'),'utf8'),context);
  return {guide:context.window.CaptureGuide,get};
}
test('closing camera while permission is pending stops incoming tracks', async()=>{
  let resolve, stopped=0;
  const h=setup(()=>new Promise(r=>{resolve=r}));
  const pending=h.guide.open(()=>assert.fail('unexpected fallback'));
  h.guide.close();
  resolve({getTracks:()=>[{stop(){stopped++}}]});
  await pending;
  assert.equal(stopped,1);
  assert.equal(h.get('capture-video').srcObject,null);
});
test('camera denial falls back to native photo picker', async()=>{
  let fallback=0;
  const h=setup(async()=>{throw new Error('denied')});
  await h.guide.open(()=>fallback++);
  assert.equal(fallback,1);
});
test('ready camera enables shutter and closing releases stream', async()=>{
  let stopped=0;
  const h=setup(async()=>({getTracks:()=>[{stop(){stopped++}}]}));
  await h.guide.open(()=>assert.fail());
  assert.equal(h.get('capture-shutter').disabled,false);
  h.guide.close();
  assert.equal(stopped,1);
});
