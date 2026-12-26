// Works the music out away from the page, so the picture never stutters for it.
import { makeLayer, type LayerName } from './music';

addEventListener('message', (e: MessageEvent<LayerName>) => {
  const { rate, channels } = makeLayer(e.data);
  (postMessage as (m: unknown, t: Transferable[]) => void)({ name: e.data, rate, channels }, channels.map(c => c.buffer));
});
