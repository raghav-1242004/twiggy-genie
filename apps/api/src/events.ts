// Tiny in-memory pub/sub so the web cart panel updates the moment ANY client (web chat,
// Claude Desktop, REST) changes the cart. Trade-off: works on a single server instance only.
import { EventEmitter } from 'node:events';
const bus = new EventEmitter();
bus.setMaxListeners(0);

export const publishCart = (userId: number, cart: unknown) => bus.emit(`cart:${userId}`, cart);
export function subscribeCart(userId: number, fn: (cart: unknown) => void) {
  bus.on(`cart:${userId}`, fn);
  return () => bus.off(`cart:${userId}`, fn);
}
