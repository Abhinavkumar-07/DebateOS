const BASE = import.meta.env.VITE_API_URL || ''

async function apiFetch(path, getToken = null, opts = {}) {
  const headers = { 'Content-Type': 'application/json', ...opts.headers }
  let url = BASE + path

  if (getToken) {
    try {
      const token = await getToken()
      if (token) {
        const sep = url.includes('?') ? '&' : '?'
        url += `${sep}token=${encodeURIComponent(token)}`
      }
    } catch {}
  }

  const res = await fetch(url, { ...opts, headers })
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }))
    throw new Error(err.detail || 'Request failed')
  }
  return res.json()
}

export const api = {
  trending:         ()          => apiFetch('/trending'),
  fallacyStats:     ()          => apiFetch('/stats/fallacies'),
  getDebate:        (id)        => apiFetch(`/debate/${id}`),
  userDebates:      (getToken)  => apiFetch('/user/debates', getToken),
  me:               (getToken)  => apiFetch('/user/me', getToken),
  getUserScore:     (getToken)  => apiFetch('/user/score', getToken),
  debateOfDay:      ()          => apiFetch('/debate-of-day'),
  scoreLeaderboard: ()          => apiFetch('/leaderboard/scores'),
  updateScore: (params, getToken) => apiFetch(
    `/user/score/update?logic=${params.logic}&evidence=${params.evidence}&rhetoric=${params.rhetoric}&fallacies=${params.fallacies}&won=${params.won}`,
    getToken, { method: 'POST' }
  ),

  uploadPdf: async (file) => {
    const form = new FormData()
    form.append('file', file)
    const res = await fetch(`${BASE}/debate/upload-pdf`, { method: 'POST', body: form })
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: res.statusText }))
      throw new Error(err.detail || 'Upload failed')
    }
    return res.json()
  },
}
