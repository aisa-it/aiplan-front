import type { TypesStatesFlowGraph } from '@aisa-it/aiplan-api-ts/src/data-contracts';
import { MarkerType, Position, type Connection, type Edge, type Node } from '@vue-flow/core';
import type { ProjectState } from './project-states';

export const CREATION_NODE_ID = '00000000-0000-0000-0000-000000000000';
export const WORKFLOW_HANDLE_POSITIONS = [Position.Right, Position.Bottom, Position.Left, Position.Top];

export type WorkflowNode = Node<{ label?: string }>;

function readHandle(handle: string | null | undefined, fallback: Position) {
  const side = /^(?:(?:source|target)-)?(right|bottom|left|top)(?:-|$)/.exec(handle ?? '')?.[1];
  return `source-${side ?? fallback}`;
}

export function workflowEdge(connection: Connection, id: string, animated?: boolean): Edge {
  return {
    ...connection,
    id,
    type: 'smoothstep',
    sourceHandle: readHandle(connection.sourceHandle, Position.Right),
    targetHandle: readHandle(connection.targetHandle, Position.Left),
    markerEnd: { type: MarkerType.ArrowClosed, color: '#4a90e2', width: 15, height: 15 },
    animated,
  };
}

export function readWorkflow(
  flow: TypesStatesFlowGraph | undefined,
  states: ProjectState[],
  { width, height }: { width: number; height: number },
  creationLabel: string,
) {
  const positions = new Map(flow?.nodes?.map(({ id, position }) => [id, position]));
  const positionFor = (id: string, fallback: { x: number; y: number }) => {
    const position = positions.get(id);
    if (typeof position?.x === 'number' && typeof position.y === 'number' &&
      Number.isFinite(position.x) && Number.isFinite(position.y)) {
      return { x: position.x, y: position.y };
    }
    return fallback;
  };

  const nodes: WorkflowNode[] = [{
    id: CREATION_NODE_ID,
    type: 'circle',
    deletable: false,
    ariaLabel: creationLabel,
    position: positionFor(CREATION_NODE_ID, { x: width / 2.2, y: height / 4 }),
  }, ...states.map(({ id, name, color }, index): WorkflowNode => ({
    id,
    type: 'default',
    deletable: false,
    position: positionFor(id, { x: width / 2 + 50, y: states.length + 20 + index * 50 }),
    style: { backgroundColor: color },
    data: { label: name },
  }))];

  const nodeIds = new Set(nodes.map(({ id }) => id));
  const edges = (flow?.edges ?? []).flatMap(({ id, source, target, source_handle, target_handle, animated }) => {
    if (!source || !target || target === CREATION_NODE_ID || !nodeIds.has(source) || !nodeIds.has(target)) return [];
    return [workflowEdge(
      { source, target, sourceHandle: source_handle, targetHandle: target_handle },
      id || `e-${source}-${target}`,
      animated,
    )];
  });
  return { nodes, edges };
}

export function writeWorkflow(nodes: WorkflowNode[], edges: Edge[]): TypesStatesFlowGraph {
  return {
    nodes: nodes.map(({ id, type, position: { x, y } }) => ({ id, type, position: { x, y } })),
    edges: edges.map(({ id, source, target, sourceHandle, targetHandle, animated }) => ({
      id,
      source,
      target,
      source_handle: sourceHandle ?? undefined,
      target_handle: targetHandle ?? undefined,
      animated,
    })),
  };
}
