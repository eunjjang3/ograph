import assert from 'node:assert/strict';
import { test } from 'node:test';
import { build } from 'esbuild';

async function source(path) {
  const result = await build({ entryPoints: [path], bundle: true, write: false, platform: 'node', format: 'esm' });
  return import(`data:text/javascript;base64,${Buffer.from(result.outputFiles[0].text).toString('base64')}`);
}
const { getLinkDetailPlan, resolveLinkDetailAlpha, selectDetailedLinks } = await source('src/components/graph/linkDetail.ts');
const { generateMockGraphData } = await source('src/components/graph/debug/generateMockGraphData.ts');

function hubGraph() {
  const links = [];
  for (let i = 0; i < 64; i++) {
    links.push({ source: 'hub', target: `n${i}` });
    links.push({ source: `n${i}`, target: `n${(i + 1) % 64}` });
  }
  links.push({ source: 'hub', target: 'leaf' }, { source: 'separate-a', target: 'separate-b' });
  return links;
}

test('overview reduces a dense hub fan but preserves bridges, components, and representative spokes', () => {
  const links = hubGraph();
  const before = JSON.stringify(links);
  const plan = getLinkDetailPlan(links);
  const kept = links.filter(link => resolveLinkDetailAlpha(plan.get(link), 0.05) > 0);
  assert.ok(kept.length < links.length * 0.7);
  assert.ok(kept.filter(link => link.source === 'hub').length >= 4);
  assert.ok(kept.some(link => link.target === 'leaf'));
  assert.ok(kept.some(link => link.source === 'separate-a'));
  const reached = new Set(['hub']);
  for (let i = 0; i < 66; i++) for (const edge of kept) {
    if (reached.has(edge.source)) reached.add(edge.target);
    if (reached.has(edge.target)) reached.add(edge.source);
  }
  assert.equal(reached.size, 66);
  assert.equal(JSON.stringify(links), before, 'render planning cannot mutate physical topology');
});

test('zoom fades monotonically to full detail and selection, hover, root restore every incident edge', () => {
  const links = hubGraph();
  const plan = getLinkDetailPlan(links);
  for (const detail of plan.values()) {
    let previous = 0;
    for (let step = 0; step <= 65; step++) {
      const alpha = resolveLinkDetailAlpha(detail, step / 100);
      assert.ok(alpha >= previous && alpha <= 1);
      previous = alpha;
    }
    assert.equal(previous, 1);
    assert.equal(resolveLinkDetailAlpha(detail, 0.01, detail.source), 1);
    assert.equal(resolveLinkDetailAlpha(detail, 0.01, 'other', detail.target), 1);
    assert.equal(resolveLinkDetailAlpha(detail, 0.01, null, null, detail.source), 1);
  }
  const hidden = [...plan.values()].find(detail => !detail.backbone);
  assert.equal(resolveLinkDetailAlpha(hidden, 0.01, 'unrelated'), 0);
  assert.ok(resolveLinkDetailAlpha(hidden, hidden.revealAt + 0.05) > 0.49);
  assert.ok(resolveLinkDetailAlpha(hidden, hidden.revealAt + 0.05) < 0.51);
});

test('topology ordering, endpoint direction, and node movement do not flicker the chosen edges', () => {
  const links = hubGraph();
  const keys = plan => [...plan.values()].filter(d => d.backbone)
    .map(d => [d.source, d.target].sort().join(':')).sort();
  const expected = keys(getLinkDetailPlan(links));
  const reversed = links.toReversed().map(l => ({ source: { id: l.target, x: 100 }, target: { id: l.source, x: -100 } }));
  assert.deepEqual(keys(getLinkDetailPlan(reversed)), expected);
  reversed[0].source.x = 9999;
  assert.deepEqual(keys(getLinkDetailPlan(reversed)), expected);
});

test('20k fixture hides redundant links at overview; a pure star retains its necessary connections', () => {
  const { links } = generateMockGraphData(20000, 3.5, 42);
  const plan = getLinkDetailPlan(links);
  const kept = [...plan.values()].filter(d => d.backbone).length;
  assert.equal(links.length, 35000);
  assert.ok(kept < links.length * 0.75, `${kept} links retained`);
  const star = Array.from({ length: 100 }, (_, i) => ({ source: 'hub', target: String(i) }));
  assert.equal([...getLinkDetailPlan(star).values()].filter(d => d.backbone).length, star.length);
});

test('Canvas skips hidden line geometry and restores it on zoom/focus without changing node positions', async () => {
  const { drawGraph } = await source('src/components/graph/canvasRenderer.ts');
  const { defaultGraphPreset, defaultGraphTheme } = await source('src/components/graph/presets.ts');
  const nodes = Array.from({ length: 80 }, (_, i) => ({ id: String(i), label: '', x: i % 10, y: Math.floor(i / 10) }));
  const links = nodes.flatMap((a, i) => nodes.slice(i + 1).map(b => ({ source: a, target: b })));
  let lines = 0;
  const ctx = { arc() {}, beginPath() {}, fill() {}, fillRect() {}, fillText() {},
    lineTo() { lines++; }, moveTo() {}, restore() {}, save() {}, scale() {}, stroke() {}, strokeText() {}, translate() {} };
  const draw = (adaptiveLinks, scale, selected = null) => {
    lines = 0;
    const detail = selectDetailedLinks(links, adaptiveLinks, scale, selected);
    const count = drawGraph(ctx, 800, 600, nodes, detail.links, { x: 100, y: 100, scale }, defaultGraphTheme,
      { ...defaultGraphPreset, adaptiveLinks, labelDensity: 0 }, selected, null, null, new Set(), 0,
      undefined, undefined, undefined, undefined, detail.alpha);
    assert.equal(lines, count);
    return count;
  };
  const before = JSON.stringify(nodes);
  assert.equal(draw(defaultGraphPreset.adaptiveLinks, 0.05), links.length);
  const small = links.slice(0, 2000);
  assert.equal(selectDetailedLinks(small, true, 0.05).links, small);
  assert.ok(selectDetailedLinks(links.slice(0, 2001), true, 0.05).links.length < 2001);
  const simplified = draw(true, 0.05);
  assert.ok(simplified < links.length / 2);
  assert.ok(draw(true, 0.05, '0') > simplified);
  assert.equal(draw(true, 0.65), links.length);
  assert.equal(draw(false, 0.05), links.length);
  assert.equal(JSON.stringify(nodes), before);
});

test('selection cache reuses overview work but invalidates for focus, zoom, and replacement topology', () => {
  const { links } = generateMockGraphData(2000, 3.5, 42);
  const overview = selectDetailedLinks(links, true, 0.05);
  assert.equal(selectDetailedLinks(links, true, 0.08), overview);
  assert.equal(selectDetailedLinks(links, false, 0.05).links, links);
  assert.equal(selectDetailedLinks(links, true, 0.65).links, links);
  const hidden = links.find(link => !overview.links.includes(link));
  assert.ok(hidden);
  const focused = selectDetailedLinks(links, true, 0.05, hidden.source);
  assert.ok(focused.links.includes(hidden));
  assert.notEqual(focused, overview);
  assert.ok(!selectDetailedLinks(links, true, 0.05).links.includes(hidden));
  assert.notEqual(selectDetailedLinks([...links], true, 0.05), overview);
  const partial = selectDetailedLinks(links, true, 0.3);
  assert.ok(partial.alpha.size > 0);
  assert.ok([...partial.alpha.values()].every(value => value > 0 && value < 1));
});
