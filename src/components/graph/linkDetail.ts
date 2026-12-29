import type { GraphLink } from './types';
import { getLinkId } from './localGraph';

export interface LinkDetail {
  source: string;
  target: string;
  backbone: boolean;
  revealAt: number;
}

const plans = new WeakMap<readonly GraphLink[], ReadonlyMap<GraphLink, LinkDetail>>();

function hashKey(key: string) {
  let hash = 2166136261;
  for (let i = 0; i < key.length; i++) hash = Math.imul(hash ^ key.charCodeAt(i), 16777619);
  return (hash >>> 0) / 4294967296;
}

/** Cached topology-only plan: movement never reranks edges or changes physics. */
export function getLinkDetailPlan(links: readonly GraphLink[]): ReadonlyMap<GraphLink, LinkDetail> {
  const cached = plans.get(links);
  if (cached) return cached;
  const degree = new Map<string, number>();
  const edges = links.map(link => {
    const source = getLinkId(link.source);
    const target = getLinkId(link.target);
    degree.set(source, (degree.get(source) ?? 0) + 1);
    degree.set(target, (degree.get(target) ?? 0) + 1);
    const key = JSON.stringify(source < target ? [source, target] : [target, source]);
    return { link, source, target, key, rank: hashKey(key), hubDegree: 0 };
  });
  for (const edge of edges) edge.hubDegree = Math.max(degree.get(edge.source)!, degree.get(edge.target)!);
  // Prefer less congested routes for the spanning forest. Every true bridge
  // survives, including lone leaf-to-hub connections; no component is severed.
  edges.sort((a, b) => a.hubDegree - b.hubDegree || a.rank - b.rank || a.key.localeCompare(b.key));
  const parent = new Map<string, string>();
  const sizes = new Map<string, number>();
  const find = (id: string): string => {
    let root = id;
    while (parent.has(root)) root = parent.get(root)!;
    while (parent.has(id)) {
      const next = parent.get(id)!;
      parent.set(id, root);
      id = next;
    }
    return root;
  };
  const plan = new Map<GraphLink, LinkDetail>();
  const retainedDegree = new Map<string, number>();
  const retain = (source: string, target: string) => {
    retainedDegree.set(source, (retainedDegree.get(source) ?? 0) + 1);
    retainedDegree.set(target, (retainedDegree.get(target) ?? 0) + 1);
  };
  for (const edge of edges) {
    let a = find(edge.source), b = find(edge.target);
    const backbone = a !== b;
    if (backbone) {
      if ((sizes.get(a) ?? 1) < (sizes.get(b) ?? 1)) [a, b] = [b, a];
      parent.set(b, a);
      sizes.set(a, (sizes.get(a) ?? 1) + (sizes.get(b) ?? 1));
      retain(edge.source, edge.target);
    }
    plan.set(edge.link, {
      source: edge.source, target: edge.target, backbone,
      // Dense hub edges return later, with stable staggered fades during zoom.
      revealAt: 0.1 + 0.28 * edge.rank + 0.17 * Math.min(1, edge.hubDegree / 24)
    });
  }
  // Keep a recognizable fan at hubs even if the forest only needs one spoke.
  for (const edge of edges) {
    const detail = plan.get(edge.link)!;
    if (!detail.backbone && [edge.source, edge.target].some(id =>
      degree.get(id)! >= 8 && (retainedDegree.get(id) ?? 0) < 4)) {
      detail.backbone = true;
      retain(edge.source, edge.target);
    }
  }
  plans.set(links, plan);
  return plan;
}

export function resolveLinkDetailAlpha(
  detail: LinkDetail | undefined, scale: number,
  selected?: string | null, hovered?: string | null, root?: string | null
): number {
  if (!detail || detail.backbone ||
    detail.source === selected || detail.target === selected ||
    detail.source === hovered || detail.target === hovered ||
    detail.source === root || detail.target === root) return 1;
  const t = Math.max(0, Math.min(1, (scale - detail.revealAt) / 0.1));
  return t * t * (3 - 2 * t);
}

export interface LinkSelection {
  links: readonly GraphLink[];
  alpha?: ReadonlyMap<GraphLink, number>;
}
const selections = new WeakMap<readonly GraphLink[], {
  scale: number; selected?: string | null; hovered?: string | null; root?: string | null;
  result: LinkSelection;
}>();

export function selectDetailedLinks(
  links: readonly GraphLink[], enabled: boolean | undefined, scale: number,
  selected?: string | null, hovered?: string | null, root?: string | null
): LinkSelection {
  if (!enabled || links.length <= 2000 || scale >= 0.65) return { links };
  scale = scale <= 0.1 ? 0 : scale;
  const cached = selections.get(links);
  if (cached && cached.scale === scale && cached.selected === selected && cached.hovered === hovered && cached.root === root) {
    return cached.result;
  }
  const plan = getLinkDetailPlan(links);
  const alpha = new Map<GraphLink, number>();
  const selectedLinks: GraphLink[] = [];
  for (const link of links) {
    const value = resolveLinkDetailAlpha(plan.get(link), scale, selected, hovered, root);
    if (value <= 0.001) continue;
    selectedLinks.push(link);
    if (value < 1) alpha.set(link, value);
  }
  const result = { links: selectedLinks, alpha };
  selections.set(links, { scale, selected, hovered, root, result });
  return result;
}
