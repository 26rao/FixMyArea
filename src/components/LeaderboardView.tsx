import { useState, useMemo } from "react";
import { Challenge, LeaderboardEntry } from "../types";
import { Trophy, Users, Recycle, Droplet, Trees, TrendingUp, CheckCircle2, Award, Mail, Bell, BellOff } from "lucide-react";
import { motion } from "motion/react";

interface LeaderboardViewProps {
  leaderboard: LeaderboardEntry[];
  challenges: Challenge[];
  currentUser: string;
}

export default function LeaderboardView({ leaderboard, challenges, currentUser }: LeaderboardViewProps) {
  const [activeTab, setActiveTab] = useState<"activities" | "contributors" | "impact">("activities");
  const [digestSubscribed, setDigestSubscribed] = useState<boolean>(() => {
    try { return localStorage.getItem('fixmyarea.digest-sub') === 'true'; } catch { return false; }
  });
  const [digestToast, setDigestToast] = useState<string | null>(null);

  const userStats = useMemo(() => {
    const sorted = [...leaderboard].sort((a, b) => b.points - a.points);
    const entry = sorted.find(l => l.name.toLowerCase() === currentUser.toLowerCase());
    const rank = sorted.findIndex(l => l.name.toLowerCase() === currentUser.toLowerCase()) + 1;
    return {
      points: entry?.points || 0,
      resolvedCount: entry?.resolvedCount || 0,
      badges: entry?.badges || [],
      rank: rank || leaderboard.length || 1,
    };
  }, [leaderboard, currentUser]);

  const environmentalTotal = useMemo(() => ({
    wasteClearedKg: 215,
    waterSavedLiters: 12000,
    carbonOffsetKg: 32,
    greenCoverSqm: 45,
  }), []);

  const getBadgeLabel = (badge: string) => {
    switch (badge) {
      case "First Responder": return "🛡️";
      case "Waste Warrior": return "🗑️";
      case "Hydrologist": return "💧";
      case "Energy Guard": return "💡";
      case "Eco-Hero": return "🌿";
      case "Pothole Patroller": return "👷";
      default: return "🏅";
    }
  };

  const tabs = [
    { id: "activities" as const, label: "Active Tasks", icon: Trophy },
    { id: "contributors" as const, label: "Contributors", icon: Users },
    { id: "impact" as const, label: "Impact", icon: Recycle },
  ];

  return (
    <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm flex flex-col text-[#1E2937]">
      {/* Tab navigation */}
      <div className="bg-slate-50 px-3 py-2.5 border-b border-slate-200 flex items-center justify-between">
        <div className="flex gap-1">
          {tabs.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => setActiveTab(id)}
              className={`px-2.5 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                activeTab === id
                  ? "bg-white text-slate-900 border border-slate-200 shadow-sm"
                  : "text-slate-500 hover:text-slate-700"
              }`}
            >
              <Icon size={12} className="inline mr-1" />
              {label}
            </button>
          ))}
        </div>
        {/* My points */}
        <div className="hidden sm:flex items-center gap-1.5 bg-slate-100 px-2 py-1 rounded text-[10px] font-mono text-slate-600">
          <Award size={11} className="text-amber-500" />
          {userStats.points} pts
        </div>
      </div>

      <div className="p-3.5 flex-1 overflow-y-auto max-h-[420px] space-y-3">

        {/* ACTIVE TASKS */}
        {activeTab === "activities" && (
          <>
            <div className="flex items-center justify-between text-[9px] font-semibold uppercase text-slate-400 mb-1">
              <span>Community Targets</span>
              <span className="text-amber-600 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                {challenges.filter(c => c.completed).length}/{challenges.length} met
              </span>
            </div>

            {challenges.map((ch) => (
              <div key={ch.id} className={`p-3 rounded-lg border transition-all ${
                ch.completed ? "bg-emerald-50 border-emerald-200 opacity-80" : "bg-white border-slate-200 shadow-sm"
              }`}>
                <div className="flex justify-between items-start gap-1.5 mb-2">
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-semibold text-slate-800">{ch.title}</span>
                      {ch.completed && (
                        <span className="flex items-center gap-0.5 bg-emerald-100 text-emerald-700 text-[8px] font-semibold px-1.5 py-0.5 rounded border border-emerald-200 uppercase">
                          <CheckCircle2 size={9} />
                          Done
                        </span>
                      )}
                    </div>
                    <p className="text-[10px] text-slate-500 mt-0.5 leading-snug">{ch.description}</p>
                  </div>
                  <span className="text-xs font-semibold text-amber-600 flex-shrink-0">+{ch.points}</span>
                </div>
                <div>
                  <div className="flex justify-between text-[9px] text-slate-400 mb-1">
                    <span>Progress</span>
                    <span>{ch.progress}/{ch.maxProgress} {ch.category === "garbage" ? "kg" : "tasks"}</span>
                  </div>
                  <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                    <motion.div
                      className={`h-full rounded-full ${ch.completed ? "bg-emerald-500" : "bg-teal-500"}`}
                      initial={{ width: 0 }}
                      animate={{ width: `${(ch.progress / ch.maxProgress) * 100}%` }}
                      transition={{ duration: 0.8 }}
                    />
                  </div>
                </div>
              </div>
            ))}
          </>
        )}

        {/* CONTRIBUTORS */}
        {activeTab === "contributors" && (
          <div className="space-y-2">
            <div className="flex items-center justify-between text-[9px] font-semibold uppercase text-slate-400 pb-1 border-b border-slate-100">
              <span>Contributor</span>
              <span>Points / Resolved</span>
            </div>
            {leaderboard.map((user, i) => {
              const isMe = user.name.toLowerCase() === currentUser.toLowerCase();
              return (
                <div key={user.name} className={`flex justify-between items-center p-2.5 rounded-lg border transition-all ${
                  isMe ? "bg-teal-50 border-teal-200" : "bg-white border-slate-200 shadow-sm"
                }`}>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs w-5 text-slate-400 text-right flex-shrink-0">
                      {i === 0 ? "🥇" : i === 1 ? "🥈" : i === 2 ? "🥉" : `${i + 1}`}
                    </span>
                    <div>
                      <span className={`text-xs font-semibold ${isMe ? "text-teal-700" : "text-slate-800"}`}>
                        {user.name} {isMe && <span className="text-[9px] font-normal">(you)</span>}
                      </span>
                      <div className="flex gap-0.5 mt-0.5">
                        {user.badges.map((b) => (
                          <span key={b} title={b} className="text-[10px]">{getBadgeLabel(b)}</span>
                        ))}
                      </div>
                    </div>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <div className="text-xs font-semibold text-slate-700">{user.points} pts</div>
                    <div className="text-[9px] text-slate-400">{user.resolvedCount} resolved</div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* IMPACT */}
        {activeTab === "impact" && (
          <div className="space-y-4">
            {/* My stats */}
            <div className="bg-slate-50 border border-slate-200 p-3.5 rounded-lg space-y-2.5">
              <div className="text-[9px] font-semibold text-slate-500 uppercase tracking-wider">My Contribution</div>
              <div className="grid grid-cols-3 gap-2 text-center">
                {[
                  { label: "Points", value: userStats.points },
                  { label: "Resolved", value: userStats.resolvedCount },
                  { label: "Rank", value: `#${userStats.rank}` },
                ].map((s) => (
                  <div key={s.label} className="bg-white border border-slate-200 p-2 rounded">
                    <div className="text-[8px] text-slate-400 uppercase font-semibold">{s.label}</div>
                    <div className="text-sm font-bold text-slate-800 mt-0.5">{s.value}</div>
                  </div>
                ))}
              </div>
              {userStats.badges.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-2 border-t border-slate-200">
                  {userStats.badges.map((b) => (
                    <span key={b} className="flex items-center gap-1 text-[9px] bg-white border border-slate-200 px-2 py-0.5 rounded-full text-slate-700 font-medium">
                      {getBadgeLabel(b)} {b}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Community totals */}
            <div className="text-[9px] font-semibold text-slate-500 uppercase tracking-wider">Community Impact</div>
            <div className="grid grid-cols-2 gap-2.5">
              {[
                { label: "Waste Diverted", value: `${environmentalTotal.wasteClearedKg} kg`, icon: Recycle, color: "text-emerald-600" },
                { label: "Water Preserved", value: `${environmentalTotal.waterSavedLiters.toLocaleString()} L`, icon: Droplet, color: "text-cyan-600" },
                { label: "Carbon Offset", value: `${environmentalTotal.carbonOffsetKg} kg CO₂`, icon: Trees, color: "text-green-600" },
                { label: "Area Restored", value: `${environmentalTotal.greenCoverSqm} m²`, icon: TrendingUp, color: "text-amber-600" },
              ].map((item) => (
                <div key={item.label} className="bg-slate-50 border border-slate-200 p-3 rounded-lg">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-[9px] text-slate-400 uppercase font-semibold">{item.label}</span>
                    <item.icon size={13} className={item.color} />
                  </div>
                  <div className={`text-sm font-bold ${item.color}`}>{item.value}</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <div className="bg-slate-50 px-3.5 py-2.5 border-t border-slate-200 space-y-2 relative">
        {/* Weekly Digest Subscribe Toggle */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <Mail size={11} className="text-slate-400" />
            <span className="text-[9px] font-mono text-slate-500 uppercase tracking-wide">Weekly Civic Digest</span>
          </div>
          <button
            onClick={() => {
              const next = !digestSubscribed;
              setDigestSubscribed(next);
              try { localStorage.setItem('fixmyarea.digest-sub', String(next)); } catch {}
              setDigestToast(next
                ? "📬 Subscribed! Weekly digest every Monday morning."
                : "🔕 Unsubscribed from weekly digest."
              );
              setTimeout(() => setDigestToast(null), 3500);
            }}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[9px] font-mono font-bold uppercase transition-all cursor-pointer border ${
              digestSubscribed
                ? "bg-teal-50 text-teal-700 border-teal-200 hover:bg-teal-100"
                : "bg-slate-100 text-slate-500 border-slate-200 hover:bg-slate-200"
            }`}
          >
            {digestSubscribed ? <Bell size={9} className="text-teal-600" /> : <BellOff size={9} />}
            {digestSubscribed ? "Subscribed" : "Subscribe"}
          </button>
        </div>
        {digestToast && (
          <div className="absolute bottom-full left-0 right-0 mb-1 mx-2 bg-slate-900 text-white text-[10px] font-mono px-3 py-2 rounded-lg shadow-xl border border-slate-700 flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-teal-400 animate-ping flex-shrink-0" />
            {digestToast}
          </div>
        )}
        <div className="text-[9px] text-slate-400 text-center font-mono">
          Report issues and help coordinate repairs to earn recognition.
        </div>
      </div>
    </div>
  );
}
