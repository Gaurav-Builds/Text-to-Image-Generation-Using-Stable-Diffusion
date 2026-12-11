const API_BASE = '/api';
const HF_TOKEN_KEY = 'diffustudio_hf_token';
const CLOUD_HISTORY_KEY = 'diffustudio_cloud_history';

export function getStoredHfToken() {
  try {
    return localStorage.getItem(HF_TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

export function setStoredHfToken(token) {
  try {
    const trimmed = (token || '').trim();
    if (trimmed) {
      localStorage.setItem(HF_TOKEN_KEY, trimmed);
    } else {
      localStorage.removeItem(HF_TOKEN_KEY);
    }
  } catch {
    // ignore storage quota errors
  }
}

export function loadCloudHistory() {
  try {
    const raw = localStorage.getItem(CLOUD_HISTORY_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function saveCloudHistory(records) {
  const list = [...records].slice(0, 12);
  while (list.length > 0) {
    try {
      localStorage.setItem(CLOUD_HISTORY_KEY, JSON.stringify(list));
      return list;
    } catch {
      // Evict oldest non-favorite item if base64 payload hits localStorage quota
      const evictIdx = [...list].reverse().findIndex((r) => !r.favorite);
      if (evictIdx >= 0) {
        list.splice(list.length - 1 - evictIdx, 1);
      } else {
        list.pop();
      }
    }
  }
  try {
    localStorage.setItem(CLOUD_HISTORY_KEY, '[]');
  } catch {
    // ignore
  }
  return [];
}

export function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });
}

function authHeaders(extra = {}) {
  const token = getStoredHfToken();
  return token ? { ...extra, 'X-HF-Token': token } : { ...extra };
}

async function handleJson(res) {
  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = { detail: text };
  }
  if (!res.ok) {
    throw new Error(data?.detail || `Request failed (${res.status})`);
  }
  return data;
}

export async function fetchHealth() {
  const res = await fetch(`${API_BASE}/health`);
  return handleJson(res);
}

export async function fetchConfig() {
  const res = await fetch(`${API_BASE}/config`);
  return handleJson(res);
}

export async function enhancePrompt(prompt, style_id) {
  const res = await fetch(`${API_BASE}/prompt/enhance`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt, style_id }),
  });
  return handleJson(res);
}

export async function preloadModel(model_id) {
  const res = await fetch(`${API_BASE}/models/load`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ model_id }),
  });
  return handleJson(res);
}

export async function unloadModel() {
  const res = await fetch(`${API_BASE}/models/unload`, { method: 'POST' });
  return handleJson(res);
}

export async function generateTxt2Img(payload) {
  const res = await fetch(`${API_BASE}/generate`, {
    method: 'POST',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(payload),
  });
  return handleJson(res);
}

export async function generateImg2Img(formData) {
  const res = await fetch(`${API_BASE}/img2img`, {
    method: 'POST',
    headers: authHeaders(),
    body: formData,
  });
  return handleJson(res);
}

export async function generateImg2ImgCloud(payload) {
  const res = await fetch(`${API_BASE}/img2img`, {
    method: 'POST',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(payload),
  });
  return handleJson(res);
}

export async function cancelJob(jobId) {
  const res = await fetch(`${API_BASE}/jobs/${jobId}/cancel`, {
    method: 'POST',
  });
  return handleJson(res);
}

export function subscribeProgress(jobId, onUpdate) {
  const es = new EventSource(`${API_BASE}/progress/${jobId}`);
  es.onmessage = (evt) => {
    try {
      const data = JSON.parse(evt.data);
      onUpdate(data);
      if (['completed', 'error', 'cancelled'].includes(data.status)) {
        es.close();
      }
    } catch {
      // ignore malformed chunk
    }
  };
  es.onerror = () => {
    es.close();
  };
  return () => es.close();
}

export async function fetchHistory(params = {}) {
  const qs = new URLSearchParams();
  if (params.search) qs.set('search', params.search);
  if (params.mode && params.mode !== 'all') qs.set('mode', params.mode);
  if (params.model_id && params.model_id !== 'all') qs.set('model_id', params.model_id);
  if (params.favorites_only) qs.set('favorites_only', 'true');
  const query = qs.toString();
  const res = await fetch(`${API_BASE}/history${query ? `?${query}` : ''}`);
  return handleJson(res);
}

export async function setFavorite(recordId, favorite) {
  const res = await fetch(`${API_BASE}/history/${recordId}/favorite`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ favorite }),
  });
  return handleJson(res);
}

export async function deleteHistoryRecord(recordId) {
  const res = await fetch(`${API_BASE}/history/${recordId}`, {
    method: 'DELETE',
  });
  return handleJson(res);
}

export function getDownloadUrl(record) {
  if (typeof record === 'string') {
    return `${API_BASE}/history/${record}/download`;
  }
  if (record?.image_url?.startsWith('data:')) {
    return record.image_url;
  }
  return `${API_BASE}/history/${record?.id}/download`;
}
