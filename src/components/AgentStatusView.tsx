import { Issue } from "../types";
import { Cpu, Terminal, CheckCircle2, AlertCircle, Loader2, Info, Zap } from "lucide-react";
import { motion } from "motion/react";

interface AgentStatusViewProps {
  issue: Issue | null;
  isMockMode?: boolean;
}

const agentsList = [
  { name: "Reporter" as const, role: "Input Sanitizer & Categorizer", icon: "📑" },
  { name: "Verifier" as const, role: "Duplicate Detection & Validation", icon: "🔍" },
  { name: "Prioritizer" as const, role: "Urgency & Severity Scoring", icon: "⚖️" },
  { name: "Predictor" as const, role: "Impact Forecast & Risk Analysis", icon: "🔮" },
  { name: "Coordinator" as const, role: "Resource Matching & Eco Metrics", icon: "🤝" },
  { name: "Resolver" as const, role: "Formal Petition Drafting", icon: "📜" },
];

export default function AgentStatusView({ issue, isMockMode = false }: AgentStatusViewProps) {
  if (!issue) {
    // Hidden when no issue selected — don't show a confusing empty panel
    return (
      <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 flex items-center gap-3 text-slate-400 shadow-sm">
        <Info size={16} className="text-slate-300 flex-shrink-0" />
        <p className="text-xs text-slate-400">
          Select a complaint from the list to view the AI processing pipeline status.
        </p>
      </div>
    );
  }

  const getAgentStatus = (agentName: string) => {
    const logs = issue.agentLogs.filter(l => l.agent === agentName);
    if (logs.length === 0) return { status: "pending", output: "Waiting in queue…" };
    const sorted = [...logs].sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
    return { status: sorted[0].status, output: sorted[0].output };
  };

  const completedCount = agentsList.filter(a => getAgentStatus(a.name).status === "completed").length;
  const isFullyComplete = completedCount === agentsList.length;

  return (
    <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
      {/* Header */}
      <div className="bg-slate-50 px-4 py-2.5 border-b border-slate-200 flex justify-between items-center">
        <div className="flex items-center gap-2">
          <Cpu size={14} className={`text-teal-500 ${!isFullyComplete ? "animate-spin" : ""}`} style={{ animationDuration: "3s" }} />
          <h3 className="text-xs font-semibold text-slate-700 uppercase tracking-wider">
            AI Processing Pipeline
          </h3>
        </div>
        <div className="flex items-center gap-1.5">
          <Terminal size={11} className={isFullyComplete ? "text-emerald-500" : "text-amber-500"} />
          <span className={`text-[9px] font-semibold font-mono uppercase ${isFullyComplete ? "text-emerald-600" : "text-amber-600"}`}>
            {completedCount}/{agentsList.length} complete
          </span>
        </div>
      </div>

      {/* Issue meta */}
      <div className="bg-slate-50/50 px-4 py-2 border-b border-slate-100 flex items-center justify-between">
        <span className="text-[10px] font-mono text-slate-500">
          Ticket <span className="text-slate-700 font-semibold">#{issue.id.slice(-6)}</span> — {issue.title.slice(0, 35)}{issue.title.length > 35 ? "…" : ""}
        </span>
        <span className={`text-[9px] font-semibold font-mono uppercase px-1.5 py-0.5 rounded-full ${
          issue.status === "resolved" ? "bg-emerald-50 text-emerald-700" :
          issue.status === "resolving" ? "bg-cyan-50 text-cyan-700" :
          "bg-amber-50 text-amber-700"
        }`}>{issue.status}</span>
      </div>

      {/* Pipeline */}
      <div className="p-4 space-y-3 max-h-[360px] overflow-y-auto">
        {agentsList.map((agent, index) => {
          const { status, output } = getAgentStatus(agent.name);

          let borderColor = "border-slate-200 bg-slate-50";
          let textColor = "text-slate-500";
          let iconEl = null;

          if (status === "completed") {
            borderColor = "border-emerald-200 bg-emerald-50/40";
            textColor = "text-emerald-800";
            iconEl = <CheckCircle2 size={12} className="text-emerald-500" />;
          } else if (status === "thinking") {
            borderColor = "border-teal-300 bg-teal-50/40";
            textColor = "text-teal-800";
            iconEl = <Loader2 size={12} className="text-teal-500 animate-spin" />;
          } else if (status === "failed") {
            borderColor = "border-red-200 bg-red-50/40";
            textColor = "text-red-800";
            iconEl = <AlertCircle size={12} className="text-red-500" />;
          }

          return (
            <div key={agent.name} className="relative flex gap-3">
              {/* Connector */}
              {index < agentsList.length - 1 && (
                <div className={`absolute left-4 top-8 bottom-[-16px] w-0.5 ${status === "completed" ? "bg-emerald-300" : "bg-slate-200"}`} />
              )}

              {/* Icon */}
              <div className={`w-8 h-8 rounded-full border flex items-center justify-center text-sm z-10 flex-shrink-0 ${borderColor}`}>
                {agent.icon}
              </div>

              {/* Content */}
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-1.5">
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-[11px] font-semibold text-slate-800">{agent.name} Agent</span>
                    <span className="text-[9px] text-slate-400 hidden sm:inline">{agent.role}</span>
                  </div>
                  {iconEl && (
                    <div className="flex items-center gap-1 text-[9px] font-semibold uppercase text-slate-500">
                      {iconEl}
                      <span className={status === "thinking" ? "text-teal-600" : status === "completed" ? "text-emerald-600" : "text-red-600"}>
                        {status}
                      </span>
                    </div>
                  )}
                </div>
                <div className={`mt-1 p-2 rounded border text-[10px] leading-relaxed font-mono transition-colors ${
                  status === "thinking" ? "bg-teal-50 border-teal-200 text-teal-700 animate-pulse" :
                  status === "completed" ? "bg-slate-50 border-slate-200 text-slate-600" :
                  status === "failed" ? "bg-red-50 border-red-200 text-red-600" :
                  "bg-slate-50/50 border-slate-100 text-slate-400"
                }`}>
                  {output}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Footer */}
      <div className="bg-slate-50 px-4 py-2.5 border-t border-slate-200 text-[9px] font-mono text-slate-400 flex justify-between items-center">
        <span>6-Stage Processing Pipeline</span>
        <div className="flex items-center gap-2">
          {isMockMode && (
            <span className="flex items-center gap-1 bg-yellow-50 text-yellow-700 border border-yellow-200 px-1.5 py-0.5 rounded text-[8px] font-bold uppercase">
              <Zap size={8} className="text-yellow-500" />
              AI Mock Mode
            </span>
          )}
          <span className={isFullyComplete ? "text-emerald-500" : "text-amber-500"}>
            {isFullyComplete ? "● All agents complete" : "● Processing…"}
          </span>
        </div>
      </div>
    </div>
  );
}
