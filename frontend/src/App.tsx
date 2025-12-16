import "./App.css";
import "@xyflow/react/dist/style.css";
import {
  addEdge,
  applyEdgeChanges,
  applyNodeChanges,
  Background,
  Controls,
  MiniMap,
  ReactFlow,
  useReactFlow,
  type Connection,
  type Edge,
  type EdgeChange,
  type Node,
  type NodeChange,
} from "@xyflow/react";
import { useCallback, useEffect, useState, type MouseEvent } from "react";
import { getNewNodeData } from "./utils/get-new-node-data";
import { useHocuspocusProvider } from "./hooks/use-hocuspocus-provider";

type CursorPosition = { x: number; y: number };

type AwarenessUserData = {
  userName: string;
  cursorPosition: CursorPosition;
};

const Cursor = ({ cursorPosition, userName }: AwarenessUserData) => {
  return (
    <div
      className="cursor"
      style={{ top: cursorPosition.y, left: cursorPosition.x }}
    >
      <div className="pointer"></div>
      <div className="name-badge">{userName}</div>
    </div>
  );
};

export const App = () => {
  const [nodes, setNodes] = useState<Node[]>([]);
  const [edges, setEdges] = useState<Edge[]>([]);
  const { provider, nodesMap, edgesMap, userName } = useHocuspocusProvider();
  const [awareness, setAwareness] = useState<AwarenessUserData[]>([]);
  const { screenToFlowPosition, flowToScreenPosition } = useReactFlow();

  useEffect(() => {
    if (!nodesMap || !edgesMap) {
      return;
    }

    const nodesObserver = () => {
      setNodes(Array.from(nodesMap.values()));
    };
    const edgesObserver = () => {
      setEdges(Array.from(edgesMap.values()));
    };

    nodesObserver();
    edgesObserver();

    nodesMap.observe(nodesObserver);
    edgesMap.observe(edgesObserver);

    return () => {
      nodesMap.unobserve(nodesObserver);
      edgesMap.unobserve(edgesObserver);
    };
  }, [nodesMap, edgesMap]);

  const addNode = () => {
    if (!nodesMap) return;
    const nodeData = getNewNodeData();
    nodesMap.set(nodeData.id, nodeData);
  };

  const onNodesChange = useCallback(
    (changes: NodeChange<Node>[]) => {
      if (!nodesMap) return;

      const nodes = Array.from(nodesMap.values());
      const nextNodes = applyNodeChanges(changes, nodes);

      for (const change of changes) {
        if (change.type === "add" || change.type === "replace") {
          nodesMap.set(change.item.id, change.item);
        } else if (change.type === "remove" && nodesMap.has(change.id)) {
          nodesMap.delete(change.id);
        } else {
          nodesMap.set(change.id, nextNodes.find((n) => n.id === change.id)!);
        }
      }
    },
    [nodesMap]
  );

  const onEdgesChange = useCallback(
    (changes: EdgeChange<Edge>[]) => {
      if (!edgesMap) return;

      const edges = Array.from(edgesMap.values());
      const nextEdges = applyEdgeChanges(changes, edges);

      for (const change of changes) {
        if (change.type === "add" || change.type === "replace") {
          edgesMap.set(change.item.id, change.item);
        } else if (change.type === "remove" && edgesMap.has(change.id)) {
          edgesMap.delete(change.id);
        } else {
          edgesMap.set(change.id, nextEdges.find((n) => n.id === change.id)!);
        }
      }
    },
    [edgesMap]
  );

  const onConnect = useCallback(
    (params: Connection) => {
      if (!edgesMap) return;

      const edges = Array.from(edgesMap.values());
      const nextEdges = addEdge(params, edges);

      for (const edge of nextEdges) {
        if (edgesMap.has(edge.id)) {
          continue;
        }

        edgesMap.set(edge.id, edge);
      }
    },
    [edgesMap]
  );

  // Send awareness updates to other users
  const updateAwareness = useCallback(
    (e: MouseEvent) => {
      if (!provider) {
        return;
      }

      // Converting screen coordinates to flow position
      const flowPosition = screenToFlowPosition({ x: e.clientX, y: e.clientY });

      provider.setAwarenessField("userMetadata", {
        userName,
        cursorPosition: flowPosition,
      });
    },
    [provider, screenToFlowPosition, userName]
  );

  // Receiving awareness updates
  useEffect(() => {
    if (!provider?.awareness) return;

    const awarenessObserver = () => {
      const states = provider.awareness?.getStates();

      if (!states) return;

      const updatedAwareness: AwarenessUserData[] = [];

      for (const [clientId, state] of states.entries()) {
        const userMetadata: AwarenessUserData | undefined = state.userMetadata;

        // Do not track this client's cursor
        if (clientId === provider.awareness?.clientID || !userMetadata)
          continue;

        updatedAwareness.push({
          userName: userMetadata.userName,
          // Converting flow position to screen coordinates
          cursorPosition: flowToScreenPosition(userMetadata.cursorPosition),
        });
      }

      setAwareness(updatedAwareness);
    };

    provider.awareness.on("update", awarenessObserver);

    return () => {
      provider.awareness?.off("update", awarenessObserver);
    };
  }, [provider, flowToScreenPosition]);

  return (
    <>
      <div className="diagram-container">
        <ReactFlow
          nodes={nodes}
          edges={edges}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onConnect={onConnect}
          onMouseMove={updateAwareness}
          onNodeDrag={updateAwareness}
          fitView
        >
          <Background />
          <Controls />
          <MiniMap />
        </ReactFlow>
        <button className="add-node-btn" onClick={addNode}>
          Add node
        </button>
      </div>
      {awareness.map(({ cursorPosition, userName }, index) => (
        <Cursor
          key={index}
          cursorPosition={cursorPosition}
          userName={userName}
        />
      ))}
    </>
  );
};
