'use client';
import { useEffect, useState } from 'react';
import api from '@/services/api';
import { useAuthStore } from '@/store/auth-store';

export default function AgentDashboard() {
  const { user } = useAuthStore();
  const [data, setData] = useState<any>(null);
  const [err, setErr] = useState('');
  const load = async () => { try { const r = await api.get('/agent/dashboard'); setData(r.data.data ?? r.data); } catch(e:any){ setErr(e?.response?.data?.message || 'Failed to load'); } };
  useEffect(()=>{ load(); },[]);
  const accept = async (id:string)=>{ await api.post(`/agent/tasks/${id}/accept`); load(); };
  const submit = async (id:string)=>{ const content = prompt('Submission note / URL'); if(content===null) return; await api.post(`/agent/tasks/${id}/submit`, { content }); load(); };
  return <div className="min-h-screen bg-[#fafaf9] p-8 max-w-6xl mx-auto space-y-6">
    <div><h1 className="text-2xl font-bold text-[#1a1a1a]">Account Manager Dashboard</h1><p className="text-sm text-[#777]">Welcome {(user as any)?.firstName || (user as any)?.name || ''}. Manage assigned businesses and support tasks.</p></div>
    {err && <div className="p-3 bg-red-50 text-red-700 rounded-lg text-sm">{err}</div>}
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
      {[['Assigned businesses', data?.stats?.assignedBusinesses ?? 0],['Open tasks', data?.stats?.openTasks ?? 0],['Completed tasks', data?.stats?.completedTasks ?? 0]].map(([l,v])=> (
        <div key={String(l)} className="bg-white border border-[#eee] rounded-2xl p-5"><p className="text-xs text-[#888] uppercase font-semibold">{l}</p><p className="text-3xl font-bold text-[#1a1a1a] mt-2">{v as any}</p></div>
      ))}
    </div>
    <div className="bg-white border border-[#eee] rounded-2xl p-6">
      <div className="flex items-center justify-between mb-4"><h2 className="font-semibold text-[#1a1a1a]">My Tasks</h2><button onClick={load} className="text-sm text-[#f97316] font-medium">Refresh</button></div>
      <div className="space-y-3">
        {(data?.tasks||[]).map((t:any)=>(
          <div key={t.id} className="border border-[#eee] rounded-xl p-4 flex items-start justify-between gap-4">
            <div><p className="font-medium text-[#1a1a1a]">{t.title}</p><p className="text-xs text-[#777] mt-1">{t.business?.name || 'No business'} · {t.status} · {t.type}</p>{t.description && <p className="text-sm text-[#555] mt-2">{t.description}</p>}</div>
            <div className="flex gap-2 shrink-0">
              {['Open','Assigned','Rejected'].includes(t.status) && <button onClick={()=>accept(t.id)} className="px-3 py-1.5 text-xs rounded-lg bg-stone-100">Accept</button>}
              {['Assigned','InProgress','Rejected'].includes(t.status) && <button onClick={()=>submit(t.id)} className="px-3 py-1.5 text-xs rounded-lg bg-[#f97316] text-white">Submit</button>}
            </div>
          </div>
        ))}
        {!data?.tasks?.length && <p className="text-sm text-[#888]">No tasks assigned yet.</p>}
      </div>
    </div>
  </div>;
}
