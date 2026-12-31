import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';

test('the incentives page renders before the first request completes', async () => {
  const vite = await createServer({
    configFile: false,
    optimizeDeps: { noDiscovery: true, include: [] },
    server: { middlewareMode: true, hmr: false, watch: null },
    plugins: [{
      name: 'stub-incentives-http',
      load(id) {
        if (id.endsWith('/core/http/httpClient.js')) return 'export const request = () => {};';
      },
    }],
  });
  try {
    const { default: IncentivesPage } = await vite.ssrLoadModule('/src/modules/pick-and-mix/incentives/IncentivesPage.jsx');
    const html = renderToStaticMarkup(React.createElement(IncentivesPage));
    assert.match(html, /Incentive rules/);
    assert.match(html, /Progress &amp; earnings/);
  } finally {
    await vite.close();
  }
});
