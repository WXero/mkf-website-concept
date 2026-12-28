import { drawKey } from './keycap.js';
import { mountTravel } from './travel.js';

export function mountKey() {
  const key = drawKey({ instruments: true });
  document.getElementById('stage').replaceChildren(key.el);
  mountTravel({
    setLabel: (label) => key.set({ label }),
    draw: ({ travel, actuation, fullTravel, registered }) => key.set({ travel, level: actuation / fullTravel, on: registered }),
  });
}
