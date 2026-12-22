// Calcula os sons fora da página, para o jogo não engasgar enquanto eles ficam prontos.
import { render } from './synth.js';
onmessage = e => { const { n, v } = e.data; let b = null; try { b = render(n, v); } catch (x) { postMessage({ n, v, e: String(x) }); return; } postMessage({ n, v, b }, [b.buffer]); };
