import { createRoute } from '@tanstack/react-router';
import { chat } from './role-bundles.js';
import { root } from './route-root.js';

const route = <P extends string>(path: P, component: () => React.JSX.Element) =>
  createRoute({ getParentRoute: () => root, path, component });

/**
 * Xabarlar (ADR 0012): xodim va ustoz — `/staff/chat` (MS-37/38), ota-ona va oʻquvchi — `/chat`
 * (MG-12, M-STU-05). Eski `/tickets` deep link'i ham yozishmani ochadi (Q-137).
 */
export const chatRoutes = [
  route('/staff/chat', chat('ChatThreadsPage')),
  route('/staff/chat/new', chat('ChatNewPage')),
  route('/staff/chat/$userId', chat('ChatThreadPage')),
  route('/chat', chat('MyChatPage')),
  route('/tickets', chat('MyChatPage')),
];
