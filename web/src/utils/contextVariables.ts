import type { WorkflowExecution, WorkflowGraph, WorkflowNode } from '../types/flow.types';

export interface ContextVariable {
  key: string;
  jsonPath: string;
  template: string;
  preview: string;
  valueType: string;
}

export interface ContextSourceGroup {
  sourceId: string;
  title: string;
  subtitle: string;
  variables: ContextVariable[];
}

function flattenObject(
  value: unknown,
  basePath: string,
  prefixLabel = '',
  depth = 0
): ContextVariable[] {
  if (depth > 4 || value === undefined) return [];

  if (value === null || typeof value !== 'object') {
    const str = value === null ? 'null' : String(value);
    return [
      {
        key: prefixLabel || basePath,
        jsonPath: basePath,
        template: `{{${basePath}}}`,
        preview: str.length > 48 ? `${str.slice(0, 48)}…` : str,
        valueType: value === null ? 'null' : typeof value,
      },
    ];
  }

  if (Array.isArray(value)) {
    const items: ContextVariable[] = [
      {
        key: prefixLabel || basePath,
        jsonPath: basePath,
        template: `{{${basePath}}}`,
        preview: `Array(${value.length})`,
        valueType: 'array',
      },
    ];
    if (value.length > 0) {
      items.push(
        ...flattenObject(
          value[0],
          `${basePath}[0]`,
          prefixLabel ? `${prefixLabel}[0]` : '[0]',
          depth + 1
        )
      );
    }
    return items;
  }

  const entries = Object.entries(value as Record<string, unknown>);
  if (entries.length === 0) return [];

  const result: ContextVariable[] = [];
  for (const [k, v] of entries) {
    const safeKey = /^[a-zA-Z_$][a-zA-Z0-9_$]*$/.test(k) ? `.${k}` : `['${k}']`;
    const nextPath = `${basePath}${safeKey}`;
    const nextLabel = prefixLabel ? `${prefixLabel}.${k}` : k;

    if (v !== null && typeof v === 'object') {
      result.push(...flattenObject(v, nextPath, nextLabel, depth + 1));
    } else {
      const str = v === null ? 'null' : String(v);
      result.push({
        key: nextLabel,
        jsonPath: nextPath,
        template: `{{${nextPath}}}`,
        preview: str.length > 48 ? `${str.slice(0, 48)}…` : str,
        valueType: v === null ? 'null' : typeof v,
      });
    }
  }
  return result;
}

export function getUpstreamNodeIds(
  graph: WorkflowGraph,
  targetWorkflowNodeId?: number,
  includeTarget = false
): number[] {
  if (!targetWorkflowNodeId) {
    return [];
  }

  const visited = new Set<number>();
  const queue: number[] = [];

  if (includeTarget) {
    visited.add(targetWorkflowNodeId);
    queue.push(targetWorkflowNodeId);
  } else {
    for (const conn of graph.connections) {
      if (conn.isActive !== false && conn.destinationNodeId === targetWorkflowNodeId) {
        queue.push(conn.sourceNodeId);
      }
    }
  }

  while (queue.length > 0) {
    const curr = queue.shift()!;
    if (!includeTarget && curr === targetWorkflowNodeId) continue;
    if (!visited.has(curr)) {
      visited.add(curr);
    }
    for (const conn of graph.connections) {
      if (
        conn.isActive !== false &&
        conn.destinationNodeId === curr &&
        !visited.has(conn.sourceNodeId) &&
        (includeTarget || conn.sourceNodeId !== targetWorkflowNodeId)
      ) {
        visited.add(conn.sourceNodeId);
        queue.push(conn.sourceNodeId);
      }
    }
  }

  if (!includeTarget) {
    visited.delete(targetWorkflowNodeId);
  }

  return Array.from(visited);
}

export function buildContextSources(
  graph: WorkflowGraph | undefined,
  latestExecution: WorkflowExecution | undefined,
  options?: {
    targetWorkflowNodeId?: number;
    previousNodeId?: number | null;
  }
): ContextSourceGroup[] {
  const groups: ContextSourceGroup[] = [];

  // 1. Trigger payload variables
  const triggerVars =
    latestExecution?.triggerPayload &&
    Object.keys(latestExecution.triggerPayload).length > 0
      ? flattenObject(latestExecution.triggerPayload, '$.nodes.trigger')
      : [];

  groups.push({
    sourceId: 'trigger',
    title: 'Trigger Input',
    subtitle: '$.nodes.trigger',
    variables: triggerVars,
  });

  if (!graph) return groups;

  let allowedIds: number[] = [];
  if (options?.targetWorkflowNodeId) {
    allowedIds = getUpstreamNodeIds(graph, options.targetWorkflowNodeId, false);
  } else if (options?.previousNodeId) {
    allowedIds = getUpstreamNodeIds(graph, options.previousNodeId, true);
  }

  const execByNodeId = new Map(
    (latestExecution?.workflowNodeExecutions || []).map((ne) => [
      ne.workflowNodeId,
      ne,
    ])
  );

  const nodeMap = new Map<number, WorkflowNode>(
    graph.workflowNodes.map((wn) => [wn.id, wn])
  );

  for (const wnId of allowedIds) {
    const wn = nodeMap.get(wnId);
    if (!wn) continue;
    const ne = execByNodeId.get(wnId);
    const vars =
      ne?.output !== undefined && ne?.output !== null
        ? flattenObject(ne.output, `$.nodes.wn_${wn.id}.data`)
        : [];

    groups.push({
      sourceId: `wn_${wn.id}`,
      title: `${wn.node.name} (#${wn.id})`,
      subtitle: `$.nodes.wn_${wn.id}.data`,
      variables: vars,
    });
  }

  return groups;
}
