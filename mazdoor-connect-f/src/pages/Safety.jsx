import { useCallback, useEffect, useState } from 'react'
import { safetyAPI } from '../api/client.js'
import { useAuth } from '../context/AuthContext.jsx'
export default function Safety() {
  const { user } = useAuth()
  const [blocks, setBlocks] = useState([])
  const [reports, setReports] = useState([])
  const [workers, setWorkers] = useState([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const load = useCallback(async () => {
    setError('')
    try {
      const result = await safetyAPI.blocks(); setBlocks(result.blocks)
      if (user.role === 'ADMIN') {
        const [r, w] = await Promise.all([safetyAPI.reports(), safetyAPI.workers()])
        setReports(r.reports); setWorkers(w.workers)
      }
    } catch (err) { setError(err.message) }
  }, [user.role])
  useEffect(() => { const timer = setTimeout(load, 0); return () => clearTimeout(timer) }, [load])
  async function act(action) {
    setBusy(true)
    try { await action(); await load() } catch (err) { setError(err.message) } finally { setBusy(false) }
  }
  return <main className="max-w-3xl mx-auto p-6 space-y-6">
    <h1 className="text-2xl font-bold">Safety and moderation</h1>
    {error && <div role="alert">{error}<button onClick={load} className="btn-outline ml-3">Retry</button></div>}
    <section><h2 className="font-bold mb-3">Blocked people</h2>
      {!blocks.length && <p>No blocked people.</p>}
      {blocks.map(block => <div key={block.id} className="bg-white border rounded-xl p-4 flex justify-between my-2"><span>{block.blocked.name}</span><button disabled={busy} className="btn-outline" onClick={() => act(() => safetyAPI.unblock(block.blockedId))}>Unblock</button></div>)}
    </section>
    {user.role === 'ADMIN' && <>
      <section><h2 className="font-bold mb-3">Open reports</h2>
        {reports.map(report => <article className="bg-white border rounded-xl p-4 my-3" key={report.id}><p>{report.reporter.name} reported {report.reported.name}</p><p className="my-3">{report.reason}</p><button disabled={busy} className="btn-outline mr-2" onClick={() => act(() => safetyAPI.resolve(report.id, 'REVIEWED'))}>Mark reviewed</button><button disabled={busy} className="btn-outline" onClick={() => act(() => safetyAPI.resolve(report.id, 'DISMISSED'))}>Dismiss</button></article>)}
        {!reports.length && <p>No open reports.</p>}
      </section>
      <section><h2 className="font-bold mb-3">Verification queue</h2><p className="text-sm mb-3">Verify only after completing your identity checks outside this app.</p>
        {workers.map(worker => <article key={worker.id} className="bg-white border rounded-xl p-4 my-3"><p>{worker.user.name} · {worker.category} · {worker.location}</p><button disabled={busy} className="btn-outline mr-2 mt-3" onClick={() => act(() => safetyAPI.verify(worker.userId, 'VERIFIED'))}>Verify</button><button disabled={busy} className="btn-outline" onClick={() => act(() => safetyAPI.verify(worker.userId, 'REJECTED'))}>Reject</button></article>)}
        {!workers.length && <p>No workers awaiting verification.</p>}
      </section>
    </>}
  </main>
}

