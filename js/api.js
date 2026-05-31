// ============================================================
// api.js — Frontend API client
// Probeert eerst de backend (MongoDB), valt terug op localStorage.
// ============================================================

const api = (() => {
  let backendOk = null; // null = nog niet getest, true/false = resultaat

  async function ping() {
    if (SIG_CONFIG.FORCE_LOCAL_ONLY) return false;
    if (backendOk !== null) return backendOk;
    try {
      const r = await fetch(SIG_CONFIG.API_URL + '/health', { signal: AbortSignal.timeout(2000) });
      backendOk = r.ok;
    } catch { backendOk = false; }
    return backendOk;
  }

  async function req(method, path, body) {
    const r = await fetch(SIG_CONFIG.API_URL + path, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(8000)
    });
    if (!r.ok) throw new Error(await r.text());
    return r.json();
  }

  // ─── AFSPRAKEN ───
  async function getAfspraken(email) {
    if (await ping()) {
      try { return (await req('GET', '/api/afspraken?email=' + encodeURIComponent(email))).data; }
      catch { /* val terug */ }
    }
    return store.get('afspraken_' + email) || [];
  }

  async function saveAfspraken(email, list) {
    store.set('afspraken_' + email, list); // altijd lokaal bijhouden
    if (await ping()) {
      try { await req('PUT', '/api/afspraken', { email, list }); }
      catch { console.warn('Backend opslaan mislukt, alleen localStorage bijgewerkt'); }
    }
  }

  async function saveAfspraak(email, afspraak) {
    const list = store.get('afspraken_' + email) || [];
    const idx = list.findIndex(a => a.id === afspraak.id);
    if (idx >= 0) list[idx] = afspraak; else list.push(afspraak);
    await saveAfspraken(email, list);
    return list;
  }

  async function deleteAfspraak(email, id) {
    const list = (store.get('afspraken_' + email) || []).filter(a => a.id !== id);
    await saveAfspraken(email, list);
    return list;
  }

  // ─── LEADS ───
  async function saveLead(data) {
    if (await ping()) {
      try { return await req('POST', '/api/leads', data); }
      catch { console.warn('Lead opslaan in backend mislukt'); }
    }
    // Lokale fallback
    const leads = store.get('leads') || [];
    const lead = { ...data, _id: Date.now() + '', savedAt: new Date().toISOString() };
    leads.push(lead);
    store.set('leads', leads);
    return lead;
  }

  async function getLeads() {
    if (await ping()) {
      try { return (await req('GET', '/api/leads')).data; }
      catch {}
    }
    return store.get('leads') || [];
  }

  // ─── BACKEND STATUS ───
  async function status() {
    const ok = await ping();
    return { online: ok, url: SIG_CONFIG.API_URL };
  }

  return { getAfspraken, saveAfspraken, saveAfspraak, deleteAfspraak, saveLead, getLeads, status, ping };
})();
