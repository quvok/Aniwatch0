let currentOwner = () => null;
export function bindPlusOwner(getOwner) {
  currentOwner = getOwner;
}
function scoped(key) {
  return "aw.plus.v1:" + (currentOwner() || "guest") + ":" + key;
}
export function readPlus(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(scoped(key))) ?? fallback;
  } catch {
    return fallback;
  }
}
export function writePlus(key, value) {
  try {
    localStorage.setItem(scoped(key), JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}
