const STORAGE_KEY = "liguilla_tenis_state_v1";

function createDefaultState() {
  return {
    settings: {
      title: "🎾 Liguilla de Tenis",
      pin: "649117411",
      firebaseUrl: "https://liguillatenis-default-rtdb.europe-west1.firebasedatabase.app/"
    },
    players: [],
    matches: []
  };
}

function loadLocalState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? { ...createDefaultState(), ...JSON.parse(raw) } : createDefaultState();
  } catch {
    return createDefaultState();
  }
}

function saveLocalState(state) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function getFirebaseEndpoint(url) {
  if (!url) return "";
  return url.trim().replace(/\/+$/, "") + "/liguilla.json";
}

async function fetchCloudState(firebaseUrl) {
  const endpoint = getFirebaseEndpoint(firebaseUrl);
  if (!endpoint) return null;
  const res = await fetch(endpoint);
  if (!res.ok) throw new Error("No se pudo leer de Firebase");
  return await res.json();
}

async function pushCloudState(state) {
  const endpoint = getFirebaseEndpoint(state.settings.firebaseUrl);
  if (!endpoint) return false;
  const res = await fetch(endpoint, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(state)
  });
  return res.ok;
}