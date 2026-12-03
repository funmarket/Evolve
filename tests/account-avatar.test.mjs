import {after,before,test} from 'node:test';
import assert from 'node:assert/strict';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {createServer} from 'vite';

let vite, AccountAvatar;
before(async()=>{
 vite=await createServer({root:new URL('../apps/web/',import.meta.url).pathname,
  configFile:false,appType:'custom',optimizeDeps:{noDiscovery:true,include:[]},server:{middlewareMode:true,watch:null,ws:false}});
 ({AccountAvatar}=await vite.ssrLoadModule('/src/shell/AccountAvatar.tsx'));
});
after(async()=>{await vite?.close();});
test('account avatar falls back to a decorative glyph or shows a decorative image',()=>{
 const render=src=>renderToStaticMarkup(createElement(AccountAvatar,{src}));
 assert.match(render(null),/<svg[^>]+aria-hidden="true"/);
 assert.doesNotMatch(render(null),/<img/);
 const avatar=render('blob:https://evolve.example/evolve-fixture');
 assert.match(avatar,/<img[^>]+class="account-avatar-image"[^>]+src="blob:https:\/\/evolve\.example\/evolve-fixture"[^>]+alt=""/);
 assert.doesNotMatch(avatar,/<svg/);
});
