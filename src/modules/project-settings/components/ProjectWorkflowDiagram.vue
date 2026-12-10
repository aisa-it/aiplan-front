<template>
  <div ref="canvas" class="workflow-canvas" :aria-label="t('projectSettings.workflow.diagram')" role="group"
    @click.capture="completeReconnect">
    <VueFlow
      v-if="baseline"
      v-model:nodes="nodes"
      v-model:edges="edges"
      :default-viewport="defaultViewport"
      :fit-view-on-init="fitOnInit"
      :min-zoom="0.2"
      :nodes-draggable="!disabled"
      :nodes-connectable="!disabled"
      :edges-updatable="!disabled"
      :delete-key-code="disabled ? null : ['Backspace', 'Delete']"
      :is-valid-connection="isValidConnection"
      @connect="connect"
      @edge-update-start="startEdgeUpdate"
      @edge-update="({ edge, connection }) => updateTransition(edge, connection)"
      @edge-update-end="updatingEdgeId = undefined"
      @edge-double-click="reconnect"
      @pane-click="endReconnect"
      @keydown.esc="endReconnect"
    >
      <template #node-default="{ data }">
        <span class="break-words font-bold">{{ data.label }}</span>
        <Handle v-for="position in WORKFLOW_HANDLE_POSITIONS" :key="position"
          :id="`source-${position}`" type="source" :position="position" />
      </template>
      <template #node-circle>
        <div class="workflow-creation-node">
          <Handle v-for="position in WORKFLOW_HANDLE_POSITIONS" :key="position"
            :id="`source-${position}`" type="source" :position="position" :connectable-end="false" />
        </div>
      </template>
    </VueFlow>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref, shallowRef } from 'vue';
import { useI18n } from 'vue-i18n';
import { Handle, VueFlow, useVueFlow, type Connection, type Edge, type EdgeMouseEvent } from '@vue-flow/core';
import type { TypesStatesFlowGraph } from '@aisa-it/aiplan-api-ts/src/data-contracts';
import '@vue-flow/core/dist/style.css';
import '@vue-flow/core/dist/theme-default.css';
import type { ProjectState } from '../model/project-states';
import {
  CREATION_NODE_ID, WORKFLOW_HANDLE_POSITIONS, readWorkflow, workflowEdge, writeWorkflow, type WorkflowNode,
} from '../model/project-workflow';

const props = defineProps<{ initialFlow?: TypesStatesFlowGraph; states: ProjectState[]; disabled: boolean }>();
const { t } = useI18n();
const { startConnection, endConnection, connectionClickStartHandle, findNode } = useVueFlow();
const canvas = ref<HTMLElement>();
const nodes = shallowRef<WorkflowNode[]>([]);
const edges = shallowRef<Edge[]>([]);
const baseline = shallowRef<TypesStatesFlowGraph>();
const defaultViewport = ref({ x: 100, y: 200, zoom: 1 });
const fitOnInit = ref(false);
let reconnecting: Edge | undefined;
let updatingEdgeId: string | undefined;

function showFlow(graph?: TypesStatesFlowGraph) {
  const layout = readWorkflow(
    graph,
    props.states,
    { width: canvas.value?.clientWidth ?? 800, height: canvas.value?.clientHeight ?? 300 },
    t('projectSettings.workflow.creationNode'),
  );
  nodes.value = layout.nodes;
  edges.value = layout.edges;
}

onMounted(() => {
  const width = canvas.value?.clientWidth ?? 800;
  const height = canvas.value?.clientHeight ?? 300;
  fitOnInit.value = width < 560;
  const lastNodeBottom = props.states.length + 58 + Math.max(0, props.states.length - 1) * 50;
  const zoom = Math.min(1, Math.max(0.65, (height - 28) / lastNodeBottom));
  defaultViewport.value = {
    x: 100,
    y: Math.min(200, Math.max(12, height - lastNodeBottom * zoom - 16)),
    zoom,
  };
  showFlow(props.initialFlow);
  baseline.value = getGraph();
});

function isValidConnection(connection: Connection) {
  // Vue Flow also calls this when syncing already loaded edges.
  return 'id' in connection || canConnect(connection, updatingEdgeId);
}

function canConnect({ source, target, sourceHandle, targetHandle }: Connection, replacedEdgeId?: string) {
  const differentHandles = !!sourceHandle && !!targetHandle && sourceHandle !== targetHandle;
  return !props.disabled && target !== CREATION_NODE_ID &&
    (source !== target || differentHandles) &&
    !edges.value.some((edge) => edge.id !== replacedEdgeId && edge.source === source && edge.target === target);
}

function connect(connection: Connection) {
  if (!canConnect(connection)) return;
  if (reconnecting) endReconnect();
  edges.value = [...edges.value, workflowEdge(
    connection, `e-${connection.source}-${connection.target}-${Date.now()}`,
  )];
}

function startEdgeUpdate({ edge }: EdgeMouseEvent) {
  endReconnect();
  updatingEdgeId = edge.id;
}

function updateTransition(edge: Edge, connection: Connection) {
  if (!canConnect(connection, edge.id)) return false;
  edges.value = edges.value.map((item) =>
    item.id === edge.id ? workflowEdge(connection, edge.id, edge.animated) : item,
  );
  return true;
}

function reconnect({ edge, event }: EdgeMouseEvent) {
  event.stopPropagation();
  if (props.disabled) return;
  const handle = findNode(edge.source)?.handleBounds?.source?.find(({ id }) => id === edge.sourceHandle);
  if (!handle) return;
  endReconnect();
  reconnecting = edge;
  startConnection({ ...handle, nodeId: edge.source }, undefined, true);
}

function completeReconnect(event: MouseEvent) {
  const edge = reconnecting;
  const element = event.target instanceof Element && event.target.closest<HTMLElement>('.vue-flow__handle');
  if (!edge || !element) return;

  // Vue Flow's click-to-connect rejects all loops, including two distinct handles on one node.
  event.stopPropagation();
  const { nodeid: target, handleid: targetHandle } = element.dataset;
  if (!target || !targetHandle) return;
  const connection = { source: edge.source, sourceHandle: edge.sourceHandle, target, targetHandle };
  if (updateTransition(edge, connection)) endReconnect();
}

function endReconnect() {
  reconnecting = undefined;
  if (connectionClickStartHandle.value) endConnection(undefined, true);
}

function getGraph() {
  return writeWorkflow(nodes.value, edges.value);
}

function commit(graph: TypesStatesFlowGraph) {
  endReconnect();
  baseline.value = graph;
}

function reset() {
  endReconnect();
  showFlow(baseline.value);
}

defineExpose({ getGraph, commit, reset });
</script>

<style scoped>
.workflow-canvas {
  position: relative;
  width: 100%;
  height: 100%;
  --vf-connection-path: rgb(var(--v-theme-icon));
}

.workflow-creation-node {
  width: 64px;
  height: 64px;
  border: 4px solid #888;
  border-radius: 50%;
}

.workflow-canvas :deep(.vue-flow__node-default) {
  border: none;
  box-shadow: none;
}

.workflow-canvas :deep(.vue-flow__handle) {
  width: 10px;
  height: 10px;
  border: none;
  background-color: rgb(var(--v-theme-icon));
}

.workflow-canvas :deep(.vue-flow__handle.connecting),
.workflow-canvas :deep(.vue-flow__handle-valid) {
  background-color: rgb(var(--v-theme-primary));
}

.workflow-canvas :deep(.vue-flow__handle-bottom) {
  bottom: 0;
  transform: translate(-50%, 50%);
}

.workflow-canvas :deep(.vue-flow__handle-top) {
  top: 0;
  transform: translate(-50%, -50%);
}

.workflow-canvas :deep(.vue-flow__handle-left) {
  left: 0;
  transform: translate(-50%, -50%);
}

.workflow-canvas :deep(.vue-flow__handle-right) {
  right: 0;
  transform: translate(50%, -50%);
}
</style>
