'use strict';

// Studio starts from an immutable portal release. Keep its route table,
// login presentation and per-game changes while updating shared controllers.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {Script} = require('node:vm');
const inbox = require('./inbox-build.cjs');
const read = file => fs.readFileSync(path.resolve(__dirname,'../..',file),'utf8').replaceAll('\r\n','\n');
const tag = src => '<script src="'+src+'"></script>';

module.exports = function startup({documents,assets,asset,once}) {
  function emit(name,body) {
    new Script(body,{filename:name});
    return asset('portal',name,body);
  }
  const login = emit('repo-login.js',read('repo-login.js'));
  const loader = emit('repo-community-loader.js',read('repo-community-loader.js'));
  for (const doc of documents) {
    const urls = Array.from(doc.after.matchAll(/<script src="([^"]+)"><\/script>/g), m=>m[1]);
    function locate(name) {
      const matches = urls.filter(src => src.split('?')[0].endsWith('-'+name));
      assert.equal(matches.length,1,name);
      return matches[0];
    }
    function replace(name,edit) {
      const current = locate(name);
      const body = assets[current.split('?')[0]];
      assert.ok(body,'Missing pinned asset '+current);
      const next = emit(name,edit(body));
      doc.after = once(doc.after,tag(current),tag(next));
      return next;
    }
    replace('portal-shell.js', body=>once(body,"    const name = requested; requested = '';",
      "    if (overlay(requested) && window.repoCommunityPending) return;\n    const name = requested; requested = '';"));
    replace('dashboard-service.js', body=>once(body,'state.character=character;',
      "state.character=character;\n    dispatchEvent(new Event('repo-collection-ready'));"));
    replace('account-views.js', body=>{
      const start = body.indexOf('// achievement-service.js\n');
      const end = body.indexOf('// account-profile.js\n',start);
      assert(start>=0 && end>start,'Missing achievement service boundary');
      return body.slice(0,start)+'// achievement-service.js\n'+read('achievement-service.js')+'\n;\n'+body.slice(end);
    });
    const voice = locate('chat-voice.js');
    const community = replace('community-ui.js',inbox.messaging);
    const workspaces = replace('workspaces.js',inbox.community);
    const scripts = [voice,community,workspaces].map(tag).join('');
    doc.after = once(doc.after,scripts,'<template id="repo-community-scripts">'+scripts+'</template>'+tag(loader));
    doc.after = once(doc.after,tag('repo-login.js?v=2df1e4f0fd3e'),tag(login));
  }
};
