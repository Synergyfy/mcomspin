'use client';
export default function AgentPage(){
  return <div className="max-w-4xl space-y-6">
    <div><h1 className="text-2xl font-bold text-[#1a1a1a]">Account Manager</h1><p className="text-sm text-[#777] mt-1">Your assigned account manager can help with setup and campaign planning.</p></div>
    <div className="bg-white border border-[#eee] rounded-2xl p-6">
      <p className="text-sm text-[#555]">Account manager information will appear here when an agent is assigned to your business.</p>
    </div>
  </div>;
}
