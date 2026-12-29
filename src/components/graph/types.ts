import type { AriaRole, CSSProperties, ReactNode } from 'react';

/** Visual category used to resolve the default node color. */
export type GraphNodeType =
  | "note"
  | "tag"
  | "attachment"
  | "unresolved"
  | "hub"
  | "structure"
  | "domain";

/** Consumer-owned metadata stored on nodes and links without interpretation. */
export type GraphNodeMetadata = Record<string, unknown>;

/** A graph node rendered and simulated by `GraphView`. */
export interface GraphNode<Metadata extends GraphNodeMetadata = GraphNodeMetadata> {
  /** Stable unique node ID. Empty or non-string IDs are dropped at the public input boundary. */
  id: string;
  /** Human-readable label drawn near the node when label visibility rules allow it. */
  label: string;
  /** Optional visual category used by the default color resolver. */
  type?: GraphNodeType;
  /** Optional consumer-defined grouping value. */
  group?: string;
  /** Optional visual size multiplier. */
  size?: number;
  /** Optional precomputed degree; active simulation degree is recalculated from valid links. */
  degree?: number;
  /** Optional initial world X coordinate. */
  x?: number;
  /** Optional initial world Y coordinate. */
  y?: number;
  /** Optional initial d3-force X velocity. */
  vx?: number;
  /** Optional initial d3-force Y velocity. */
  vy?: number;
  /** Optional fixed d3-force X coordinate. Dragging temporarily writes this value. */
  fx?: number | null;
  /** Optional fixed d3-force Y coordinate. Dragging temporarily writes this value. */
  fy?: number | null;
  /** Consumer-owned metadata returned through node callbacks without interpretation. */
  metadata?: Metadata;
}

/** A graph edge connecting two node IDs or node objects. */
export interface GraphLink<
  Metadata extends GraphNodeMetadata = GraphNodeMetadata,
  NodeMetadata extends GraphNodeMetadata = GraphNodeMetadata
> {
  /** Source endpoint as a node ID or node object. Links with missing endpoints are dropped. */
  source: string | GraphNode<NodeMetadata>;
  /** Target endpoint as a node ID or node object. Self-links and missing endpoints are dropped. */
  target: string | GraphNode<NodeMetadata>;
  /** Optional consumer-defined relationship type. */
  type?: string;
  /** Optional consumer-defined edge weight. The current renderer does not vary width by weight. */
  weight?: number;
  /** Optional consumer-defined force strength. The current simulation uses preset-level strength. */
  strength?: number;
  /** Optional consumer-defined edge label. The current renderer does not draw link labels. */
  label?: string;
  /** Consumer-owned metadata stored without interpretation. */
  metadata?: Metadata;
}

export type GraphGrowthTimestamp = string | number | Date | null | undefined;

/** Optional chronological reveal settings for graph growth animations. */
export interface GraphGrowthAnimationOptions<Metadata extends GraphNodeMetadata = GraphNodeMetadata> {
  /** Set to false to keep an options object around while disabling the animation. */
  enabled?: boolean;
  /** Extracts a timestamp value from a node. Defaults to `node.metadata?.createdAt`. */
  getNodeTimestamp?: (node: GraphNode<Metadata>) => GraphGrowthTimestamp;
  /** Metadata key read when `getNodeTimestamp` is omitted. */
  timestampMetadataKey?: string;
  /** Milliseconds between each newly revealed node. */
  stepMs?: number;
  /** Delay before the first node is revealed. */
  initialDelayMs?: number;
}

/** Options for camera requests that center a specific graph node. */
export interface GraphCameraFocusOptions {
  /** Target zoom scale. When omitted, the current camera scale is preserved. */
  scale?: number;
  /** Minimum zoom scale to use while preserving or applying the requested scale. */
  minScale?: number;
  /** Whether to animate the camera request. Defaults to `true`; reduced motion applies immediately. */
  animated?: boolean;
}

/** Hover tooltip presentation, independent of the canvas theme and physics. */
export interface GraphTooltipOptions<Metadata extends GraphNodeMetadata = GraphNodeMetadata> {
  /** Additional class names on the tooltip wrapper. */
  className?: string;
  /** Wrapper overrides, including colors, shape, typography and position. */
  style?: CSSProperties;
  /** Overrides for the built-in color dot; ignored by custom rendering. */
  dotStyle?: CSSProperties;
  /** Overrides for the built-in node label; ignored by custom rendering. */
  labelStyle?: CSSProperties;
  /** Overrides for the built-in node type; ignored by custom rendering. */
  typeStyle?: CSSProperties;
  /** Replaces the built-in UI inside an undecorated, positioned tooltip wrapper.
   * Return null or false to hide it for this node. Called only for a resolved
   * hovered node. Return JSX rather than calling hooks inside this callback.
   */
  render?: (node: GraphNode<Metadata>) => ReactNode;
}

/** Canvas color and typography tokens used by the graph renderer. */
export interface GraphTheme {
  /** Canvas and container background color. */
  backgroundColor: string;

  /** Default color for note nodes. */
  nodeNoteColor: string;
  /** Default color for tag nodes. */
  nodeTagColor: string;
  /** Default color for attachment nodes. */
  nodeAttachmentColor: string;
  /** Default color for unresolved nodes. */
  nodeUnresolvedColor: string;
  /** Default color for hub, structure, and domain nodes. */
  nodeHubColor: string;
  /** Fallback color for unknown or omitted node types. */
  nodeDefaultColor: string;
  /** Overlay color for the selected node. */
  nodeSelectedColor: string;
  /** Overlay color for the hovered node. */
  nodeHoverColor: string;
  /** Overlay color for the local lens root node. */
  nodeRootColor: string;
  /** Overlay color for focused neighbor nodes. */
  nodeNeighborColor: string;

  /** Default node outline color. */
  nodeBorderColor: string;
  /** Selected node outline color. */
  nodeBorderSelectedColor: string;

  /** Default link stroke color. */
  linkColor: string;
  /** Hover-focus link stroke color. */
  linkHoverColor: string;
  /** Selection-focus link stroke color. */
  linkSelectedColor: string;
  /** Root-focus link stroke color. */
  linkRootColor: string;
  /** Neighbor-focus link stroke color. */
  linkNeighborColor: string;

  /** Default label fill color. */
  labelColor: string;
  /** Hovered label fill color. */
  labelHoverColor: string;
  /** Selected label fill color. */
  labelSelectedColor: string;
  /** Root label fill color. */
  labelRootColor: string;

  /** CSS font-family string used for node labels. */
  fontFamily: string;
}

/** Coordinated heat, damping, spring and collision behavior. */
export type GraphPhysicsPresetName = 'obsidian' | 'calm' | 'lively' | 'legacy';

export interface GraphPhysicsProfile {
  linkDistance: number;
  chargeStrength: number;
  collisionRadius: number;
  gravityStrength: number;
  chargeDistanceMin: number;
  sizeBasedCollision: boolean;
  centerFirst: boolean;
  referenceHz: number;
  velocityDecay: number;
  alphaDecay: number;
  dragAlpha: number;
  reheatAlpha: number;
  linkStrength: number;
  degreeNormalizedLinks: boolean;
  collisionStrength: number;
  coolCollision: boolean;
}

/** Force-layout and rendering heuristics used by `GraphView`. */
export interface GraphPreset {
  /** Named motion profile. Defaults to obsidian; numeric overrides below win. */
  physicsPreset?: GraphPhysicsPresetName;
  /** Optional drag heat override in [0, 1]. */
  dragAlpha?: number;
  /** Optional explicit restart heat override in (0, 1]. */
  reheatAlpha?: number;
  /** Base rendered node radius in CSS pixels. */
  nodeRadius: number;
  /** d3-force link distance in world units. */
  linkDistance?: number;
  /** d3-force many-body charge strength. */
  chargeStrength?: number;
  /** Physical radius; legacy adds this as padding to the rendered node radius. */
  collisionRadius?: number;
  /** Label reveal density from `0` to `1`; higher values reveal labels earlier. */
  labelDensity: number;
  /**
   * Simplify graphs with more than 2,000 links at low zoom while keeping each component connected.
   * Focus reveals incident links. Scale 0.65 restores all links. Defaults to false.
   */
  adaptiveLinks?: boolean;
  /**
   * Optional caps for labels painted per frame. Invalid values disable the
   * corresponding cap, and omitted interaction caps fall back to `maxLabels`.
   */
  labelRenderBudget?: {
    /** Maximum labels painted on settled frames. */
    maxLabels?: number;
    /** Maximum labels painted while input, simulation, or canvas transitions are active. */
    maxLabelsDuringInteraction?: number;
  };
  /** Opacity multiplier for unrelated graph elements during hover focus. */
  hoverDimming: number;
  /** Opacity multiplier for unrelated graph elements during selection focus. */
  selectionDimming: number;
  /** Default traversal depth used by debug presets and consumers that mirror preset behavior. */
  localGraphDepthBehavior: number;

  /** Optional rendered node size multiplier. */
  nodeSizeScale?: number;
  /** Optional gravity strength around the simulation center. */
  gravityStrength?: number;
  /** Optional d3-force velocity decay, clamped to the valid d3 range. */
  velocityDecay?: number;
  /** Optional d3-force alpha decay override, clamped to the valid d3 range. */
  alphaDecay?: number;
}

/** Global graph mode or local focus-lens mode. */
export type GraphViewMode = "global" | "local";

/** Screen-space graph viewport emitted through `onViewportChange`. */
export interface GraphViewport {
  /** Screen-space X translation in CSS pixels. */
  x: number;
  /** Screen-space Y translation in CSS pixels. */
  y: number;
  /** Zoom scale clamped by the graph pointer controls. */
  scale: number;
}

/** Props accepted by the public `GraphView` component. */
export interface GraphViewProps<
  NodeMetadata extends GraphNodeMetadata = GraphNodeMetadata,
  LinkMetadata extends GraphNodeMetadata = GraphNodeMetadata
> {
  /** Nodes to render and simulate. Invalid IDs are dropped before graph hooks run. */
  nodes: GraphNode<NodeMetadata>[];
  /** Links to render and simulate. Dangling links and self-links are dropped before graph hooks run. */
  links: GraphLink<LinkMetadata, NodeMetadata>[];
  /** Externally controlled selected node ID. */
  selectedNodeId?: string | null;
  /** Externally controlled hovered node ID; when omitted, hover is tracked locally. */
  hoveredNodeId?: string | null;
  /** Hover tooltip: true/omitted keeps the default, false hides it, an object customizes it. */
  tooltip?: boolean | GraphTooltipOptions<NodeMetadata>;
  /** Root node ID used for local focus-lens mode and root highlighting. */
  rootNodeId?: string | null;
  /** Whether to display the full graph or the local focus lens. */
  mode?: GraphViewMode;
  /** Local focus traversal depth, clamped to an integer from `1` through `10`. */
  localDepth?: number;
  /** Optional time-ordered node reveal that grows the graph through the existing force simulation. */
  growthAnimation?: boolean | GraphGrowthAnimationOptions<NodeMetadata>;
  /** Node ID for a camera-only focus request. Does not change selection, hover, or local root state. */
  cameraFocusNodeId?: string | null;
  /** Enable automatic global fitting on node changes. Default true; local lens fitting is unaffected. */
  autoFit?: boolean;
  /** Options used with `cameraFocusNodeId` camera requests. */
  cameraFocusOptions?: GraphCameraFocusOptions;
  /** Stops d3-force ticks while keeping the canvas mounted and renderable. */
  paused?: boolean;
  /** Partial theme override merged over `defaultGraphTheme`. */
  theme?: Partial<GraphTheme>;
  /** Force/layout/rendering preset or the built-in default preset. */
  preset?: "default" | Partial<GraphPreset>;
  /** Additional class names applied to the outer graph container. */
  className?: string;
  /** Inline styles applied to the outer graph container after the background color. */
  style?: CSSProperties;
  /** Accessible name applied to the canvas element for assistive technologies. */
  ariaLabel?: string;
  /** Optional ARIA role applied to the canvas when a consumer needs a specific semantic role. */
  canvasRole?: AriaRole;

  /** Called when a node is clicked without dragging. */
  onNodeClick?: (node: GraphNode<NodeMetadata>) => void;
  /** Called on a second click within the graph double-click threshold. */
  onNodeDoubleClick?: (node: GraphNode<NodeMetadata>) => void;
  /** Called when the semantic hover target changes. */
  onNodeHover?: (node: GraphNode<NodeMetadata> | null) => void;
  /** Called when a node drag starts after the movement threshold. */
  onNodeDragStart?: (node: GraphNode<NodeMetadata>) => void;
  /** Called as a dragged node position updates. */
  onNodeDrag?: (node: GraphNode<NodeMetadata>) => void;
  /** Called when a node drag ends or is cancelled. */
  onNodeDragEnd?: (node: GraphNode<NodeMetadata>) => void;
  /** Called when pan, zoom, reset, or fit operations update the target viewport. */
  onViewportChange?: (viewport: GraphViewport) => void;
  /** Called when graph-owned render, draw-loop, or simulation setup catches an error. */
  onError?: (error: Error) => void;
}
