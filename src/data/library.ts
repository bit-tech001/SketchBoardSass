import type { ExcalidrawElement, LibraryItem } from '../types/excalidraw';
import { createElement, DEFAULT_TOOL_STYLE } from '../utils/elements';

export function buildSampleDiagram(): ExcalidrawElement[] {
  const client = createElement('rectangle', 120, 180, {
    ...DEFAULT_TOOL_STYLE,
    strokeColor: '#1971c2',
    backgroundColor: '#a5d8ff',
    fillStyle: 'hachure',
  }, {
    width: 170,
    height: 86,
  });

  const clientLabel = createElement('text', 155, 208, {
    ...DEFAULT_TOOL_STYLE,
    strokeColor: '#1e1e1e',
    fontSize: 22,
    fontFamily: 1,
  }, {
    text: 'Web Client',
    width: 105,
    height: 28,
  });

  const gateway = createElement('diamond', 385, 162, {
    ...DEFAULT_TOOL_STYLE,
    strokeColor: '#9c36b5',
    backgroundColor: '#eebefa',
    fillStyle: 'cross-hatch',
  }, {
    width: 150,
    height: 120,
  });

  const gatewayLabel = createElement('text', 428, 208, {
    ...DEFAULT_TOOL_STYLE,
    strokeColor: '#1e1e1e',
    fontSize: 20,
    fontFamily: 1,
  }, {
    text: 'Auth?',
    width: 65,
    height: 25,
  });

  const api = createElement('rectangle', 635, 115, {
    ...DEFAULT_TOOL_STYLE,
    strokeColor: '#2f9e44',
    backgroundColor: '#b2f2bb',
    fillStyle: 'hachure',
  }, {
    width: 180,
    height: 82,
  });

  const apiLabel = createElement('text', 672, 141, {
    ...DEFAULT_TOOL_STYLE,
    strokeColor: '#1e1e1e',
    fontSize: 20,
    fontFamily: 1,
  }, {
    text: 'API Service',
    width: 110,
    height: 25,
  });

  const db = createElement('ellipse', 655, 260, {
    ...DEFAULT_TOOL_STYLE,
    strokeColor: '#f08c00',
    backgroundColor: '#ffec99',
    fillStyle: 'hachure',
  }, {
    width: 145,
    height: 86,
  });

  const dbLabel = createElement('text', 693, 289, {
    ...DEFAULT_TOOL_STYLE,
    strokeColor: '#1e1e1e',
    fontSize: 20,
    fontFamily: 1,
  }, {
    text: 'Cache DB',
    width: 75,
    height: 25,
  });

  const arrow1 = createElement('arrow', 296, 223, DEFAULT_TOOL_STYLE, {
    points: [[0, 0], [82, 0]],
    width: 82,
    height: 0,
    startBinding: { elementId: client.id, focus: 0, gap: 6 },
    endBinding: { elementId: gateway.id, focus: 0, gap: 6 },
  });

  const arrow2 = createElement('arrow', 540, 200, DEFAULT_TOOL_STYLE, {
    points: [[0, 0], [89, -40]],
    width: 89,
    height: 40,
    startBinding: { elementId: gateway.id, focus: 0, gap: 6 },
    endBinding: { elementId: api.id, focus: 0, gap: 6 },
  });

  const arrow3 = createElement('arrow', 540, 244, DEFAULT_TOOL_STYLE, {
    points: [[0, 0], [108, 48]],
    width: 108,
    height: 48,
    startBinding: { elementId: gateway.id, focus: 0, gap: 6 },
    endBinding: { elementId: db.id, focus: 0, gap: 6 },
  });

  const title = createElement('text', 120, 95, {
    ...DEFAULT_TOOL_STYLE,
    strokeColor: '#1e1e1e',
    fontSize: 28,
    fontFamily: 1,
  }, {
    text: 'Request Routing Sketch',
    width: 270,
    height: 36,
  });

  return [
    title,
    client,
    clientLabel,
    gateway,
    gatewayLabel,
    api,
    apiLabel,
    db,
    dbLabel,
    arrow1,
    arrow2,
    arrow3,
  ];
}

export const BUILTIN_LIBRARY_ITEMS: LibraryItem[] = [
  {
    id: 'lib-sticky-note',
    name: 'Sticky Note',
    createdAt: 1,
    isBuiltIn: true,
    elements: [
      createElement('rectangle', 0, 0, {
        ...DEFAULT_TOOL_STYLE,
        strokeColor: '#f08c00',
        backgroundColor: '#ffec99',
        fillStyle: 'solid',
        roundness: null,
      }, { width: 160, height: 150 }),
      createElement('text', 18, 22, {
        ...DEFAULT_TOOL_STYLE,
        strokeColor: '#1e1e1e',
        fontSize: 20,
      }, { text: 'Idea / Note...', width: 120, height: 25 }),
    ],
  },
  {
    id: 'lib-service-node',
    name: 'Service Box',
    createdAt: 2,
    isBuiltIn: true,
    elements: [
      createElement('rectangle', 0, 0, {
        ...DEFAULT_TOOL_STYLE,
        strokeColor: '#1971c2',
        backgroundColor: '#a5d8ff',
        fillStyle: 'hachure',
      }, { width: 180, height: 80 }),
      createElement('text', 42, 26, {
        ...DEFAULT_TOOL_STYLE,
        strokeColor: '#1e1e1e',
        fontSize: 20,
      }, { text: 'Microservice', width: 100, height: 25 }),
    ],
  },
  {
    id: 'lib-decision-block',
    name: 'Decision Diamond',
    createdAt: 3,
    isBuiltIn: true,
    elements: [
      createElement('diamond', 0, 0, {
        ...DEFAULT_TOOL_STYLE,
        strokeColor: '#9c36b5',
        backgroundColor: '#eebefa',
        fillStyle: 'cross-hatch',
      }, { width: 150, height: 110 }),
      createElement('text', 44, 42, {
        ...DEFAULT_TOOL_STYLE,
        strokeColor: '#1e1e1e',
        fontSize: 20,
      }, { text: 'Valid?', width: 64, height: 25 }),
    ],
  },
  {
    id: 'lib-database-pill',
    name: 'Data Store',
    createdAt: 4,
    isBuiltIn: true,
    elements: [
      createElement('ellipse', 0, 0, {
        ...DEFAULT_TOOL_STYLE,
        strokeColor: '#2f9e44',
        backgroundColor: '#b2f2bb',
        fillStyle: 'hachure',
      }, { width: 150, height: 88 }),
      createElement('text', 38, 30, {
        ...DEFAULT_TOOL_STYLE,
        strokeColor: '#1e1e1e',
        fontSize: 20,
      }, { text: 'Database', width: 78, height: 25 }),
    ],
  },
  {
    id: 'lib-browser-card',
    name: 'UI Wireframe Card',
    createdAt: 5,
    isBuiltIn: true,
    elements: [
      createElement('rectangle', 0, 0, {
        ...DEFAULT_TOOL_STYLE,
        strokeColor: '#1e1e1e',
        backgroundColor: '#f8f9fa',
        fillStyle: 'solid',
      }, { width: 260, height: 180 }),
      createElement('line', 0, 36, DEFAULT_TOOL_STYLE, {
        points: [[0, 0], [260, 0]],
        width: 260,
        height: 0,
      }),
      createElement('text', 16, 8, {
        ...DEFAULT_TOOL_STYLE,
        fontSize: 16,
        fontFamily: 2,
      }, { text: 'app.example.com', width: 140, height: 20 }),
      createElement('rectangle', 20, 56, {
        ...DEFAULT_TOOL_STYLE,
        strokeColor: '#1971c2',
        backgroundColor: '#a5d8ff',
        fillStyle: 'hachure',
      }, { width: 220, height: 50 }),
    ],
  },
];
