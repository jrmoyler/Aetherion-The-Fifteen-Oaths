import { crates, shipCity } from './cityShip.js';
self.onmessage = ({ data }) => {
  try { const city = shipCity(data.id, data.options); self.postMessage({ id: data.id, city }, crates(city)); }
  catch (error) { self.postMessage({ id: data.id, error: String(error?.message ?? error) }); }
};
