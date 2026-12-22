import { Core } from './core.js'; const c = new Core((m, t) => self.postMessage(m, t || [])); self.onmessage = e => c.on(e.data);
