import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';
import { resolveAccess, workspaceForPage } from '../src/app/workspaces.js';

test('login, section links and all three workspace menus render', async () => {
  const server = await createServer({
    root: fileURLToPath(new URL('../', import.meta.url)),
    configFile: false, appType: 'custom',
    server: { middlewareMode: true, hmr: false, ws: false, watch: null },
  });
  const channel = globalThis.BroadcastChannel;
  try {
    globalThis.BroadcastChannel = undefined;
    const { default: Login } = await server.ssrLoadModule('/src/platform/auth/Login.jsx');
    const { default: Sidebar } = await server.ssrLoadModule('/src/app/Sidebar.jsx');
    const { SectionNavigation } = await server.ssrLoadModule('/src/app/Navigation.jsx');
    const render = (component, props) => renderToStaticMarkup(React.createElement(component, props));
    assert.match(render(Login), /Administrator sign in/);
    assert.match(render(SectionNavigation, {
      page: 'presence', sections: [['presence', 'Attendance', () => null]],
    }), /aria-current="page"/);
    for (const [page, link] of [['dashboard', 'products'], ['finance', 'finance'], ['field-dashboard', 'brand-master'], ['field-dashboard', 'field-approvals']]) {
      const html = render(Sidebar, {
        access: resolveAccess('SUPER_ADMIN', page), workspace: workspaceForPage(page), currentTrackerQuery: '',
      });
      assert.ok(html.includes('href="#' + link + '"'), page);
    }
  } finally {
    globalThis.BroadcastChannel = channel;
    await server.close();
  }
});

test('only super admins can open TNV account approvals', () => {
  const page = 'field-approvals';
  assert.equal(workspaceForPage(page), 'field_ops');
  assert.equal(resolveAccess('SUPER_ADMIN', page).page, page);
  for (const role of ['HO','ASM','BRAND_MANAGER','ADMIN','FINANCE','PROMOTER_MANAGER','INVENTORY_MANAGER']) {
    assert.notEqual(resolveAccess(role, page).page, page);
  }
});

test('workspace selection preserves existing hash routes', () => {
  for (const [workspace, pages] of Object.entries({
    operations: ['dashboard', 'inventory-kiosk', 'sales', 'presence'],
    finance: ['finance', 'finance-dashboard'],
    field_ops: ['field-dashboard', 'field-users', 'visibility', 'travel', 'brand-master'],
  })) {
    for (const page of pages) assert.equal(workspaceForPage(page), workspace, page);
  }
});

test('restricted roles retain their landing pages and allowed routes', () => {
  for (const [role, requested, expected] of [
    ['FINANCE', 'sales', 'finance'],
    ['ASM', 'brand-master', 'field-dashboard'],
    ['HO', 'brand-master', 'brand-master'],
    ['BRAND_MANAGER', 'travel', 'visibility'],
    ['INVENTORY_MANAGER', 'inventory-kiosk', 'inventory-kiosk'],
    ['PROMOTER_MANAGER', 'products', 'dashboard'],
    ['ADMIN', 'settings', 'dashboard'],
    ['SUPER_ADMIN', 'settings', 'settings'],
  ]) assert.equal(resolveAccess(role, requested).page, expected, role);
});

test('relative imports respect workspace and platform boundaries', () => {
  const root = fileURLToPath(new URL('../src/', import.meta.url));
  const allowed = {
    core: ['core'],
    shared: ['shared', 'core'],
    platform: ['platform', 'shared', 'core'],
    modules: ['platform', 'shared', 'core'],
  };
  for (const file of readdirSync(root, { recursive: true })) {
    if (!/\.jsx?$/.test(file)) continue;
    const [layer, workspace] = file.split(sep);
    const source = readFileSync(join(root, file), 'utf8');
    const imports = /(?:\bfrom\s*|\bimport\s*\(?\s*|new URL\(\s*)['"](\.{1,2}\/[^'"]+)['"]/g;
    for (const [, specifier] of source.matchAll(imports)) {
      const path = resolve(root, dirname(file), specifier);
      const [target, owner] = relative(root, path).split(sep);
      const edge = file + ' imports ' + specifier;
      assert.ok(existsSync(path), edge);
      if (!allowed[layer]) continue;
      const internal = layer === 'modules' && target === layer && owner === workspace;
      assert.ok(internal || allowed[layer].includes(target), edge);
    }
  }
});
