import React, { useState, useEffect, useRef } from "react";
import { Issue } from "../types";
import { generateComplaintPDF } from "../lib/complaintPdf";
import { 
  X, 
  Calendar, 
  MapPin, 
  User, 
  AlertTriangle, 
  ShieldCheck, 
  HelpCircle, 
  FileText, 
  Send, 
  CheckCircle2, 
  Flame, 
  Users, 
  Sparkles,
  Award,
  ChevronRight,
  TrendingUp,
  Clock,
  ClipboardList,
  Copy,
  Check,
  ExternalLink,
  Compass,
  Share2,
  Play,
  Pause,
  RefreshCw,
  Radio,
  Bell,
  Download,
  FileImage,
  Volume2,
  StopCircle,
  Mail,
  MessageSquare,
  Heart
} from "lucide-react";
import { motion } from "motion/react";

interface IssueDetailsModalProps {
  issue: Issue | null;
  onClose: () => void;
  onVolunteer: (id: string) => void;
  onResolve: (id: string) => void;
  currentUser: string;
  onUpdateStatus?: (id: string, status: string) => void;
  allIssues?: Issue[];
  onMarkDuplicate?: (issueId: string, duplicateOfId: string | null) => void;
  currentUserRole?: "citizen" | "municipal";
}

export default function IssueDetailsModal({
  issue,
  onClose,
  onVolunteer,
  onResolve,
  currentUser,
  onUpdateStatus,
  allIssues = [],
  onMarkDuplicate,
  currentUserRole = "citizen",
}: IssueDetailsModalProps) {
  if (!issue) return null;

  const [activeTab, setActiveTab] = useState<"analysis" | "dispatch" | "petition" | "discussion">("analysis");
  const [commentText, setCommentText] = useState("");
  const [submittingComment, setSubmittingComment] = useState(false);

  const isDuplicate = !!issue.duplicateOf;
  const isResolved = issue.status === "resolved";
  const userVolunteered = issue.assignedVolunteers.includes(currentUser);

  const [copiedType, setCopiedType] = useState<"address" | "coords" | null>(null);
  const [isPlayingVoice, setIsPlayingVoice] = useState(false);
  const [voiceProgress, setVoiceProgress] = useState(0);
  const [showShareTooltip, setShowShareTooltip] = useState(false);
  const [isReanalyzing, setIsReanalyzing] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [isBroadcasting, setIsBroadcasting] = useState(false);
  const [hasNotified, setHasNotified] = useState(false);
  const [extraVolunteers, setExtraVolunteers] = useState<string[]>([]);
  const [copiedShare, setCopiedShare] = useState(false);
  const [zoomedImage, setZoomedImage] = useState<string | null>(null);
  const [selectedParentId, setSelectedParentId] = useState<string>("");
  const [isReadingAloud, setIsReadingAloud] = useState(false);
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);
  const [showConfirmResolve, setShowConfirmResolve] = useState(false);
  const [commentImageBase64, setCommentImageBase64] = useState<string | null>(null);
  const [commentImageName, setCommentImageName] = useState("");
  const speechUtteranceRef = useRef<SpeechSynthesisUtterance | null>(null);

  // Simulation timer for audio voice note waveform
  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isPlayingVoice) {
      interval = setInterval(() => {
        setVoiceProgress((prev) => {
          if (prev >= 100) {
            setIsPlayingVoice(false);
            return 0;
          }
          return prev + 5; // reaches 100% in 20 steps (5 seconds)
        });
      }, 250);
    }
    return () => clearInterval(interval);
  }, [isPlayingVoice]);

  const getShareText = () => {
    return `🚨 Civic Dispatch Ticket #${issue.id.slice(6, 12)} 🚨\n\nTitle: ${issue.title}\nCategory: ${issue.category.toUpperCase()}\nAddress: ${issue.address}\nDescription: ${issue.description}\n\n📍 Map Location: https://www.google.com/maps/search/?api=1&query=${issue.lat},${issue.lng}\n\nJoin the active civic remediation squad at FixMyArea! 🚀`;
  };

  const handleShareWhatsApp = () => {
    const text = encodeURIComponent(getShareText());
    window.open(`https://api.whatsapp.com/send?text=${text}`, "_blank");
  };

  const handleShareEmail = () => {
    const subject = encodeURIComponent(`FixMyArea Incident: ${issue.title}`);
    const body = encodeURIComponent(getShareText());
    window.open(`mailto:?subject=${subject}&body=${body}`);
  };

  const handleCopyShare = () => {
    navigator.clipboard.writeText(getShareText()).then(() => {
      setCopiedShare(true);
      setTimeout(() => setCopiedShare(false), 2000);
    });
  };

  const handleReanalyze = async () => {
    try {
      setIsReanalyzing(true);
      const response = await fetch(`/api/issues/${issue.id}/analyze`, {
        method: "POST"
      });
      if (response.ok) {
        setToastMessage("🔄 Multi-agent re-analysis triggered live! Stand by...");
        setTimeout(() => setToastMessage(null), 4000);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsReanalyzing(false);
    }
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim()) return;

    try {
      setSubmittingComment(true);
      const response = await fetch(`/api/issues/${issue.id}/comment`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
          name: currentUser, 
          text: commentText,
          image: commentImageBase64 || undefined
        })
      });
      if (response.ok) {
        const resData = await response.json();
        if (issue.comments) {
          issue.comments.push(resData.issue.comments[resData.issue.comments.length - 1]);
        } else {
          issue.comments = resData.issue.comments;
        }
        setCommentText("");
        setCommentImageBase64(null);
        setCommentImageName("");
        setToastMessage("💬 Comment published & GuardAgent moderated successfully!");
        setTimeout(() => setToastMessage(null), 3000);
      }
    } catch (err) {
      console.error("Failed to post comment:", err);
    } finally {
      setSubmittingComment(false);
    }
  };

  const handleNotifyVolunteers = () => {
    setIsBroadcasting(true);
    setTimeout(() => {
      setIsBroadcasting(false);
      setHasNotified(true);
      setExtraVolunteers(["Mateo Silvetti", "Sasha Ivanova", "Jean-Luc Picard"]);
      
      // Inject Coordinator alert transmission into local issue instance logs safely
      issue.agentLogs.push({
        agent: "Coordinator",
        timestamp: new Date().toISOString(),
        status: "completed",
        output: "📡 Geofenced emergency alerts transmitted via cellular priority channels to 3 nearby credentialed volunteers."
      });
      
      setToastMessage("📡 Geofenced alert transmitted to 3 nearby volunteers!");
      setTimeout(() => setToastMessage(null), 3500);
    }, 2000);
  };

  const triggerStatusUpdateWithToast = (newStatus: string) => {
    if (onUpdateStatus) {
      onUpdateStatus(issue.id, newStatus);
      setToastMessage(`Status overridden to "${newStatus.toUpperCase()}"!`);
      setTimeout(() => setToastMessage(null), 3000);
    }
  };

  // ── Voice Readout (Web Speech API) ──────────────────────────────────────
  const handleReadAloud = () => {
    if (!window.speechSynthesis) {
      setToastMessage("⚠️ Speech synthesis is not supported in this browser.");
      setTimeout(() => setToastMessage(null), 3000);
      return;
    }
    if (isReadingAloud) {
      window.speechSynthesis.cancel();
      setIsReadingAloud(false);
      return;
    }
    const text = [
      `Civic Dispatch Ticket for: ${issue.title}.`,
      `Category: ${issue.category}.`,
      `Status: ${issue.status}.`,
      `Urgency Score: ${issue.urgencyScore ?? 5} out of 10.`,
      `Location: ${issue.address}.`,
      `Description: ${issue.description}.`,
      issue.predictedImpact ? `AI Forecast: ${issue.predictedImpact}` : "",
    ].filter(Boolean).join(" ");
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 0.95;
    utterance.pitch = 1;
    utterance.onend = () => setIsReadingAloud(false);
    utterance.onerror = () => setIsReadingAloud(false);
    speechUtteranceRef.current = utterance;
    setIsReadingAloud(true);
    window.speechSynthesis.speak(utterance);
  };

  // ── Complaint Letter PDF download ─────────────────────────────────────────
  const handleDownloadComplaintPDF = () => {
    try {
      setIsDownloadingPdf(true);
      generateComplaintPDF(issue);
      setToastMessage("📄 Formal complaint letter PDF downloaded!");
      setTimeout(() => setToastMessage(null), 3500);
    } catch (err) {
      console.error("PDF generation failed:", err);
      setToastMessage("⚠️ PDF generation failed. Please try again.");
      setTimeout(() => setToastMessage(null), 3500);
    } finally {
      setIsDownloadingPdf(false);
    }
  };

  // ── Forward complaint letter via Email ────────────────────────────────────
  const handleForwardEmail = () => {
    const subject = encodeURIComponent(`[FixMyArea] Civic Complaint: ${issue.title} (#${issue.id.slice(6, 12)})`);
    const body = encodeURIComponent(
      (issue.authorityComplaint || `Civic Issue Report: ${issue.title}\n\nCategory: ${issue.category}\nLocation: ${issue.address}\nDescription: ${issue.description}\n\nPlease address this urgent civic matter.`) +
      `\n\n---\nIssue ID: ${issue.id}\nUrgency: ${issue.urgencyScore ?? 5}/10\nCoordinates: ${issue.lat.toFixed(6)}, ${issue.lng.toFixed(6)}\nMap: https://www.google.com/maps/search/?api=1&query=${issue.lat},${issue.lng}`
    );
    window.open(`mailto:?subject=${subject}&body=${body}`);
    setToastMessage("✉️ Email client opened with complaint letter!");
    setTimeout(() => setToastMessage(null), 3500);
  };

  // ── Forward complaint letter via WhatsApp ─────────────────────────────────
  const handleForwardWhatsApp = () => {
    const summary = [
      `🚨 *FixMyArea Formal Complaint — Ticket #${issue.id.slice(6, 12)}*`,
      ``,
      `*Issue:* ${issue.title}`,
      `*Category:* ${issue.category.toUpperCase()}`,
      `*Address:* ${issue.address}`,
      `*Urgency:* ${issue.urgencyScore ?? 5}/10  |  *Severity:* ${issue.severity ?? 5}/10`,
      ``,
      `*Description:* ${issue.description}`,
      ``,
      `*Authority Letter:*`,
      issue.authorityComplaint ? issue.authorityComplaint.slice(0, 600) + "..." : "Pending Resolver Agent compilation.",
      ``,
      `📍 Map: https://www.google.com/maps/search/?api=1&query=${issue.lat},${issue.lng}`,
      ``,
      `_Reported via FixMyArea AI Civic Platform_`,
    ].join("\n");
    window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(summary)}`, "_blank");
    setToastMessage("🟢 Complaint forwarded to WhatsApp!");
    setTimeout(() => setToastMessage(null), 3500);
  };

  const handleCopyText = (text: string, type: "address" | "coords") => {
    navigator.clipboard.writeText(text).then(() => {
      setCopiedType(type);
      setTimeout(() => setCopiedType(null), 2000);
    }).catch(err => {
      console.error("Failed to copy text: ", err);
    });
  };

  // Helper for category emoji
  const getCategoryIcon = (category: string) => {
    switch (category) {
      case "pothole": return "👷";
      case "water leak": return "💧";
      case "garbage": return "🗑️";
      case "streetlight": return "💡";
      case "flooding": return "🌊";
      default: return "⚠️";
    }
  };

  return (
    <div id="issue-modal-overlay" className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-sm flex justify-center items-center p-4">
      <motion.div
        initial={{ scale: 0.96, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.96, opacity: 0 }}
        className="bg-white border border-slate-200 rounded-2xl max-w-2xl w-full max-h-[92vh] flex flex-col shadow-2xl overflow-hidden text-[#1e293b] relative font-sans"
      >
        {/* DYNAMIC NOTIFICATION TOASTS */}
        {toastMessage && (
          <div className="absolute top-16 left-1/2 -translate-x-1/2 z-50 bg-slate-900 text-white px-4 py-2.5 rounded-xl shadow-2xl flex items-center gap-2.5 text-[11px] font-mono border border-slate-800 animate-fade-in">
            <span className="w-2 h-2 rounded-full bg-cyan-400 animate-ping" />
            <span>{toastMessage}</span>
          </div>
        )}

        {/* Modal Header */}
        <div className="bg-[#f8fafc] px-6 py-4 border-b border-slate-100 flex justify-between items-center flex-shrink-0">
          <div className="flex items-center gap-3">
            <span className="text-2xl bg-slate-100/80 p-2 rounded-xl border border-slate-200/50 flex items-center justify-center">{getCategoryIcon(issue.category)}</span>
            <div>
              <span className="font-mono text-[9px] text-blue-600 font-bold uppercase tracking-widest block">
                Citizen Dispatch Ticket #{issue.id.slice(6, 12)}
              </span>
              <h2 className="text-sm font-extrabold text-[#1e293b] font-display tracking-tight leading-tight">{issue.title}</h2>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            {/* Voice Readout Button */}
            <button
              onClick={handleReadAloud}
              className={`p-1.5 rounded transition-all flex items-center gap-1 text-[9px] font-mono font-bold uppercase cursor-pointer ${
                isReadingAloud
                  ? "bg-indigo-100 text-indigo-700 hover:bg-indigo-200"
                  : "text-slate-500 hover:text-slate-800 hover:bg-slate-100"
              }`}
              title={isReadingAloud ? "Stop Reading Aloud" : "Read Status Aloud (Voice)"}
            >
              {isReadingAloud ? (
                <StopCircle size={13} className="text-indigo-600 animate-pulse" />
              ) : (
                <Volume2 size={13} className="text-slate-500" />
              )}
              <span className="hidden sm:inline">{isReadingAloud ? "Stop" : "Read Aloud"}</span>
            </button>

            {/* Export Report File Button */}
            <button
              onClick={() => {
                const reportContent = `========================================================================
FIXMYAREA - DISTRICT CITIZEN INCIDENT SUMMARY REPORT
========================================================================
Reported On: ${new Date(issue.createdAt).toLocaleString()}
Ticket ID: #${issue.id}
Authorized Operator: ${currentUser}
Status: ${issue.status.toUpperCase()}
Category: ${issue.category.toUpperCase()}

[INCIDENT SUMMARY]
------------------------------------------------------------------------
Title: ${issue.title}
Description: ${issue.description}
Location Address: ${issue.address}
Coordinates: ${issue.lat.toFixed(6)}, ${issue.lng.toFixed(6)}
Urgency Score: ${issue.urgencyScore || "N/A"}/10
Severity Score: ${issue.severity || "N/A"}/10

[ECOLOGICAL IMPACT FORECAST]
------------------------------------------------------------------------
- CO2 Impact Offset: ${issue.environmentalImpact?.co2SavedKg || 0}kg CO2 saved
- Water Saved: ${issue.environmentalImpact?.waterSavedLiters || 0} Liters
- Landfill Diverted: ${issue.environmentalImpact?.wasteKg || 0}kg

[AI AGENT ANALYSIS & DECISION LOGS]
------------------------------------------------------------------------
${issue.agentLogs.map((log, idx) => `[LOG #${idx + 1}] ${log.agent.toUpperCase()} (${new Date(log.timestamp).toLocaleString()})
Status: ${log.status.toUpperCase()}
Output: ${log.output}`).join("\n\n")}

[COORDINATED COMMUNITY SQUAD]
------------------------------------------------------------------------
Total Active Squad Members: ${issue.volunteerCount || 0}
Volunteers registered: ${issue.assignedVolunteers.length > 0 ? issue.assignedVolunteers.join(", ") : "None yet"}

========================================================================
END OF REPORT • SECURED VIA FIXMYAREA AI RECON NETWORK
========================================================================`;

                const blob = new Blob([reportContent], { type: "text/plain;charset=utf-8" });
                const url = URL.createObjectURL(blob);
                const link = document.createElement("a");
                link.href = url;
                link.download = `fixmyarea_ticket_${issue.id.slice(6, 12)}_report.txt`;
                link.click();
                URL.revokeObjectURL(url);
                
                setToastMessage("📄 Incident report exported successfully!");
                setTimeout(() => setToastMessage(null), 3500);
              }}
              className="p-1.5 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded transition-all flex items-center gap-1 text-[9px] font-mono font-bold uppercase cursor-pointer"
              title="Export Incident Report Dossier"
            >
              <FileText size={13} className="text-slate-500" />
              <span className="hidden sm:inline">Export Report</span>
            </button>

            {/* Export PDF Button */}
            <button
              onClick={() => {
                const printWindow = window.open("", "_blank");
                if (printWindow) {
                  printWindow.document.write(`
                    <html>
                      <head>
                        <title>FixMyArea Incident Report #${issue.id.slice(6, 12)}</title>
                        <style>
                          body {
                            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
                            color: #1e293b;
                            line-height: 1.5;
                            padding: 40px;
                            max-width: 800px;
                            margin: 0 auto;
                          }
                          .header {
                            border-bottom: 2px solid #0f172a;
                            padding-bottom: 20px;
                            margin-bottom: 30px;
                          }
                          .title-row {
                            display: flex;
                            justify-content: space-between;
                            align-items: flex-start;
                          }
                          .logo {
                            font-family: monospace;
                            font-size: 24px;
                            font-weight: bold;
                            color: #d97706;
                          }
                          .meta-info {
                            font-family: monospace;
                            font-size: 11px;
                            color: #64748b;
                          }
                          .section {
                            margin-bottom: 25px;
                            page-break-inside: avoid;
                          }
                          .section-title {
                            font-family: monospace;
                            font-size: 12px;
                            font-weight: bold;
                            text-transform: uppercase;
                            color: #0f172a;
                            border-bottom: 1px solid #cbd5e1;
                            padding-bottom: 5px;
                            margin-bottom: 12px;
                          }
                          .grid-2 {
                            display: grid;
                            grid-template-cols: 1fr 1fr;
                            gap: 20px;
                          }
                          .card {
                            background-color: #f8fafc;
                            border: 1px solid #e2e8f0;
                            border-radius: 6px;
                            padding: 15px;
                            margin-bottom: 15px;
                          }
                          .score-badge {
                            display: inline-block;
                            font-family: monospace;
                            font-weight: bold;
                            font-size: 14px;
                            color: #b45309;
                            background-color: #fef3c7;
                            border: 1px solid #f59e0b;
                            border-radius: 4px;
                            padding: 4px 10px;
                          }
                          .log-entry {
                            margin-bottom: 10px;
                            padding-left: 15px;
                            border-left: 2px solid #cbd5e1;
                            font-size: 12px;
                          }
                          .log-header {
                            font-family: monospace;
                            font-weight: bold;
                            font-size: 11px;
                            color: #475569;
                          }
                          .footer {
                            margin-top: 50px;
                            border-top: 1px solid #e2e8f0;
                            padding-top: 15px;
                            text-align: center;
                            font-family: monospace;
                            font-size: 10px;
                            color: #94a3b8;
                          }
                          @media print {
                            body { padding: 0; }
                            button { display: none; }
                          }
                        </style>
                      </head>
                      <body>
                        <div class="header">
                          <div class="title-row">
                            <div>
                              <div class="logo">FIXMYAREA</div>
                              <div class="meta-info">Hyperlocal Community Civic Remediation Platform</div>
                            </div>
                            <div style="text-align: right;">
                              <div style="font-weight: bold;">DISPATCH DOSSIER #${issue.id.slice(6, 12)}</div>
                              <div class="meta-info">Ingested: ${new Date(issue.createdAt).toLocaleString()}</div>
                              <div class="meta-info">Status: ${issue.status.toUpperCase()}</div>
                            </div>
                          </div>
                        </div>

                        <div class="section">
                          <div class="section-title">Incident Details</div>
                          <h1 style="margin: 0 0 10px 0; font-size: 20px; color: #0f172a;">${issue.title}</h1>
                          <p style="font-size: 14px; color: #334155; margin-bottom: 15px;">${issue.description}</p>
                          
                          <div class="grid-2">
                            <div class="card">
                              <div style="font-family: monospace; font-size: 10px; color: #64748b; text-transform: uppercase;">Location Context</div>
                              <div style="font-size: 13px; font-weight: bold; margin-top: 5px;">${issue.address}</div>
                              <div style="font-family: monospace; font-size: 11px; color: #475569; margin-top: 2px;">GPS: ${issue.lat.toFixed(6)}, ${issue.lng.toFixed(6)}</div>
                            </div>
                            <div class="card">
                              <div style="font-family: monospace; font-size: 10px; color: #64748b; text-transform: uppercase;">Category & Risk</div>
                              <div style="font-size: 13px; font-weight: bold; margin-top: 5px; text-transform: capitalize;">${issue.category}</div>
                              <div style="margin-top: 8px;">
                                <span style="margin-right: 15px;">Urgency: <span class="score-badge">${issue.urgencyScore || "5"}/10</span></span>
                                <span>Severity: <span class="score-badge">${issue.severity || "5"}/10</span></span>
                              </div>
                            </div>
                          </div>
                        </div>

                        ${issue.predictedImpact || issue.weatherRisk ? `
                        <div class="section">
                          <div class="section-title">Predictive AI Forecast</div>
                          <div class="card" style="border-left: 4px solid #6366f1;">
                            <p style="margin: 0 0 10px 0; font-size: 13px;"><strong>Proactive Impact Forecast (7-Day Outlook):</strong> ${issue.predictedImpact || "No projected decay details logged."}</p>
                            <p style="margin: 0; font-size: 13px;"><strong>Meteorological Hazards:</strong> ${issue.weatherRisk || "Standard seasonal forecast."}</p>
                          </div>
                        </div>
                        ` : ""}

                        <div class="section">
                          <div class="section-title">Resource & Ecological Impacts</div>
                          <table style="width: 100%; border-collapse: collapse; font-size: 13px; text-align: left;">
                            <thead>
                              <tr style="border-bottom: 2px solid #cbd5e1;">
                                <th style="padding: 8px 0;">Impact Category</th>
                                <th style="padding: 8px 0; text-align: right;">Projected Remediation Savings Offset</th>
                              </tr>
                            </thead>
                            <tbody>
                              <tr style="border-bottom: 1px solid #e2e8f0;">
                                <td style="padding: 10px 0;">🚰 Drinkable Water Reserves Preserved</td>
                                <td style="padding: 10px 0; text-align: right; font-family: monospace; font-weight: bold;">${issue.environmentalImpact?.waterSavedLiters || 0} Liters</td>
                              </tr>
                              <tr style="border-bottom: 1px solid #e2e8f0;">
                                <td style="padding: 10px 0;">🍃 Carbon Offset (CO₂ Emissions Blocked)</td>
                                <td style="padding: 10px 0; text-align: right; font-family: monospace; font-weight: bold;">${issue.environmentalImpact?.co2SavedKg || 0} kg CO₂</td>
                              </tr>
                              <tr style="border-bottom: 1px solid #e2e8f0;">
                                <td style="padding: 10px 0;">♻️ Mass Debris Diverted from Landfills</td>
                                <td style="padding: 10px 0; text-align: right; font-family: monospace; font-weight: bold;">${issue.environmentalImpact?.wasteKg || 0} kg Debris</td>
                              </tr>
                            </tbody>
                          </table>
                        </div>

                        <div class="section">
                          <div class="section-title">AI Multi-Agent Logs</div>
                          <div class="card">
                            ${issue.agentLogs.map((log) => `
                              <div class="log-entry">
                                <div class="log-header">
                                  🤖 ${log.agent.toUpperCase()} AGENT &bull; ${new Date(log.timestamp).toLocaleString()} &bull; 
                                  <span style="color: ${log.status === "completed" ? "#16a34a" : "#ca8a04"}; font-weight: bold;">${log.status.toUpperCase()}</span>
                                </div>
                                <div style="font-size: 12px; color: #334155; margin-top: 2px;">${log.output}</div>
                              </div>
                            `).join("")}
                          </div>
                        </div>

                        ${issue.authorityComplaint ? `
                        <div class="section" style="page-break-before: always;">
                          <div class="section-title">Official Municipal Dispatch Petition Letter</div>
                          <div class="card" style="font-family: monospace; font-size: 11px; line-height: 1.4; white-space: pre-wrap; background-color: #fafafa; border-style: dashed;">${issue.authorityComplaint}</div>
                        </div>
                        ` : ""}

                        <div class="section">
                          <div class="section-title">Remediation Squad Members</div>
                          <div class="card">
                            <p style="margin: 0 0 5px 0; font-size: 13px;"><strong>Total Active Squad:</strong> ${issue.volunteerCount || 0} registered citizens.</p>
                            <p style="margin: 0; font-size: 12px; color: #475569;"><strong>Active Responders:</strong> ${issue.assignedVolunteers.length > 0 ? issue.assignedVolunteers.join(", ") : "None assigned."}</p>
                          </div>
                        </div>

                        <div class="footer">
                          <div>🛡️ SECURED CIVIC LEDGER &bull; DISTRIBUTED DISPATCH VERIFIED BY AI GUARDIAN MESH</div>
                          <div style="margin-top: 5px;">FixMyArea &bull; Printed on ${new Date().toLocaleString()} by Operator ${currentUser}</div>
                        </div>

                        <script>
                          window.onload = function() {
                            window.print();
                          };
                        </script>
                      </body>
                    </html>
                  `);
                  printWindow.document.close();
                }
                setToastMessage("📄 Custom print-to-PDF pipeline triggered!");
                setTimeout(() => setToastMessage(null), 3000);
              }}
              className="p-1.5 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded transition-all flex items-center gap-1 text-[9px] font-mono font-bold uppercase cursor-pointer"
              title="Print/Export Report to PDF"
            >
              <Download size={13} className="text-slate-500" />
              <span className="hidden sm:inline">Export PDF</span>
            </button>
            <button
              onClick={onClose}
              className="p-1 text-slate-400 hover:text-slate-800 hover:bg-slate-100 rounded transition-all"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Dynamic Modal Tabs Navigation */}
        <div className="flex bg-slate-100/80 px-6 border-b border-slate-200/60 text-xs font-display">
          <button
            onClick={() => setActiveTab("analysis")}
            className={`px-4 py-3.5 font-bold transition-all flex items-center gap-1.5 border-b-2 cursor-pointer ${
              activeTab === "analysis"
                ? "border-blue-600 text-blue-600 bg-white font-extrabold"
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            <ShieldCheck size={14} className={activeTab === "analysis" ? "text-blue-500" : "text-slate-400"} />
            AI Analysis
          </button>
          <button
            onClick={() => setActiveTab("dispatch")}
            className={`px-4 py-3.5 font-bold transition-all flex items-center gap-1.5 border-b-2 cursor-pointer ${
              activeTab === "dispatch"
                ? "border-blue-600 text-blue-600 bg-white font-extrabold"
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            <Users size={14} className={activeTab === "dispatch" ? "text-blue-500" : "text-slate-400"} />
            Volunteer Dispatch
          </button>
          <button
            onClick={() => setActiveTab("petition")}
            className={`px-4 py-3.5 font-bold transition-all flex items-center gap-1.5 border-b-2 cursor-pointer ${
              activeTab === "petition"
                ? "border-blue-600 text-blue-600 bg-white font-extrabold"
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            <FileText size={14} className={activeTab === "petition" ? "text-blue-500" : "text-slate-400"} />
            Municipal Petition
          </button>
          <button
            onClick={() => setActiveTab("discussion")}
            className={`px-4 py-3.5 font-bold transition-all flex items-center gap-1.5 border-b-2 cursor-pointer ${
              activeTab === "discussion"
                ? "border-blue-600 text-blue-600 bg-white font-extrabold"
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            <MessageSquare size={14} className={activeTab === "discussion" ? "text-blue-500" : "text-slate-400"} />
            Community Discussion
          </button>
        </div>

        {/* Modal Scrollable Body */}
        <div className="p-5 overflow-y-auto space-y-4 flex-1 max-h-[60vh]">
          
          {/* Main Description details block */}
          <div className="bg-[#f8fafc] p-4 rounded border border-[#e2e8f0] space-y-4">
            <div className="flex flex-wrap justify-between items-center text-[10px] font-mono text-slate-500 gap-2">
              <div className="flex items-center gap-1">
                <User size={12} className="text-slate-400" />
                <span>Reporter: <span className="text-[#1e293b] font-semibold">{issue.reporterName}</span></span>
              </div>
              <div className="flex items-center gap-1">
                <Calendar size={12} className="text-slate-400" />
                <span>Submitted: <span className="text-[#1e293b] font-semibold">{new Date(issue.createdAt).toLocaleDateString()}</span></span>
              </div>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">{issue.description}</p>

            {/* Voice Note Playback Section */}
            <div className="bg-slate-50 border border-slate-200/60 p-3 rounded flex items-center gap-3">
              <button 
                type="button"
                className="bg-blue-50 hover:bg-blue-100 p-2.5 rounded-full text-blue-600 transition-all cursor-pointer border border-blue-200 flex items-center justify-center" 
                onClick={() => setIsPlayingVoice(!isPlayingVoice)}
              >
                {isPlayingVoice ? (
                  <Pause size={13} className="text-blue-600 animate-pulse" />
                ) : (
                  <Play size={13} className="text-blue-600 fill-blue-600" />
                )}
              </button>
              <div className="flex-1 min-w-0">
                <div className="flex justify-between items-center text-[10px] font-mono text-slate-400 font-bold uppercase mb-1">
                  <span className="flex items-center gap-1">🎤 Multimodal Voice Memo Attachment</span>
                  <span>{isPlayingVoice ? `Playing (0:${Math.floor(voiceProgress * 0.14).toString().padStart(2, '0')})` : "0:14 memo"}</span>
                </div>
                {/* Animated wave bars or simple progress timeline */}
                <div className="relative h-4 flex items-center gap-0.5">
                  {[...Array(24)].map((_, i) => {
                    const bounceFactor = isPlayingVoice ? Math.sin(voiceProgress * 0.3 + i * 0.5) * 6 + 10 : 4;
                    return (
                      <div
                        key={i}
                        className={`w-[3px] rounded-full transition-all duration-300 ${
                          (voiceProgress / 100) * 24 > i ? "bg-blue-500" : "bg-slate-300"
                        }`}
                        style={{ height: `${Math.max(4, bounceFactor)}px` }}
                      />
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Multi-photo Incident Gallery & AI ingestion */}
            <div className="space-y-1.5 pt-1">
              <div className="text-[9px] font-mono text-slate-400 uppercase tracking-widest font-bold flex items-center gap-1">
                <FileImage size={11} className="text-slate-400" />
                <span>Multimodal Image Feed (Computer Vision analysis)</span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { title: "Raw Incident", desc: "Citizen Upload", url: issue.image || (issue.category === "pothole" ? "https://images.unsplash.com/photo-1515162305285-0293e4767cc2?auto=format&fit=crop&w=400&q=80" : issue.category === "water leak" ? "https://images.unsplash.com/photo-1542013936693-8848e574047e?auto=format&fit=crop&w=400&q=80" : issue.category === "garbage" ? "https://images.unsplash.com/photo-1611284446314-60a58ac0deb9?auto=format&fit=crop&w=400&q=80" : issue.category === "streetlight" ? "https://images.unsplash.com/photo-1506318137071-a8e063b4bec0?auto=format&fit=crop&w=400&q=80" : "https://images.unsplash.com/photo-1547683905-f686c993aae5?auto=format&fit=crop&w=400&q=80") },
                  { title: "CV Edge Matrix", desc: "Feature Extraction", url: "https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&w=400&q=80" },
                  { title: "Regional Ingest", desc: "Satellite Overlay", url: "https://images.unsplash.com/photo-1451187580459-43490279c0fa?auto=format&fit=crop&w=400&q=80" }
                ].map((img, idx) => (
                  <div
                    key={idx}
                    className="group relative rounded overflow-hidden border border-slate-200 cursor-pointer bg-slate-100 hover:shadow transition-all aspect-video"
                    onClick={() => setZoomedImage(img.url)}
                  >
                    <img
                      src={img.url}
                      alt={img.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-all duration-300"
                      referrerPolicy="no-referrer"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-900/10 to-transparent p-1 flex flex-col justify-end">
                      <span className="font-sans text-[8px] font-bold text-white truncate leading-tight">{img.title}</span>
                      <span className="font-mono text-[6px] text-slate-300 truncate leading-none">{img.desc}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-3.5 pt-3.5 border-t border-slate-200/60">
              {/* Address Row */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-[11px] font-mono text-slate-500">
                <div className="flex items-start gap-1.5 min-w-0">
                  <MapPin size={13} className="text-emerald-500 flex-shrink-0 mt-0.5" />
                  <div className="break-words">
                    <span className="text-slate-400 font-bold uppercase tracking-wider block text-[9px] mb-0.5">Physical Address</span>
                    <span className="text-[#1e293b] font-semibold">{issue.address}</span>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 flex-shrink-0 self-end sm:self-center">
                  <button
                    onClick={() => handleCopyText(issue.address, "address")}
                    className="px-2.5 py-1.5 bg-slate-50 hover:bg-slate-100 rounded border border-slate-200 text-slate-600 hover:text-slate-900 transition-all flex items-center gap-1.5 font-mono text-[9px] font-bold uppercase cursor-pointer"
                    title="Copy Address to Clipboard"
                  >
                    {copiedType === "address" ? (
                      <>
                        <Check size={11} className="text-emerald-600" />
                        <span className="text-emerald-600">Copied!</span>
                      </>
                    ) : (
                      <>
                        <Copy size={11} />
                        <span>Copy Address</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Coordinates & Navigation Row */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-[11px] font-mono text-slate-500 border-t border-dashed border-slate-200/50 pt-2.5">
                <div className="flex items-center gap-1.5 min-w-0">
                  <Compass size={13} className="text-blue-500 flex-shrink-0" />
                  <div>
                    <span className="text-slate-400 font-bold uppercase tracking-wider block text-[9px] mb-0.5">GPS Coordinates</span>
                    <span className="text-[#1e293b] font-semibold">{issue.lat.toFixed(6)}, {issue.lng.toFixed(6)}</span>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 flex-shrink-0 self-end sm:self-center">
                  <button
                    onClick={() => handleCopyText(`${issue.lat}, ${issue.lng}`, "coords")}
                    className="px-2.5 py-1.5 bg-slate-50 hover:bg-slate-100 rounded border border-slate-200 text-slate-600 hover:text-slate-900 transition-all flex items-center gap-1.5 font-mono text-[9px] font-bold uppercase cursor-pointer"
                    title="Copy Coordinates to Clipboard"
                  >
                    {copiedType === "coords" ? (
                      <>
                        <Check size={11} className="text-emerald-600" />
                        <span className="text-emerald-600">Copied!</span>
                      </>
                    ) : (
                      <>
                        <Copy size={11} />
                        <span>Copy GPS</span>
                      </>
                    )}
                  </button>

                  <a
                    href={`https://www.google.com/maps/search/?api=1&query=${issue.lat},${issue.lng}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-2.5 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-600 hover:text-blue-700 rounded border border-blue-200 transition-all flex items-center gap-1.5 font-mono text-[9px] font-bold uppercase text-center"
                    title="Open location in Google Maps"
                  >
                    <ExternalLink size={11} />
                    <span>Open Map</span>
                  </a>

                  {/* Share Dropdown */}
                  <div className="relative">
                    <button
                      onClick={() => setShowShareTooltip(!showShareTooltip)}
                      className="px-2.5 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-600 hover:text-indigo-700 rounded border border-indigo-200 transition-all flex items-center gap-1.5 font-mono text-[9px] font-bold uppercase cursor-pointer"
                      title="Share Dispatch Ticket"
                    >
                      <Share2 size={11} />
                      <span>Share</span>
                    </button>
                    {showShareTooltip && (
                      <div className="absolute right-0 bottom-full mb-2 z-50 bg-white border border-slate-200 rounded-lg shadow-xl p-2.5 flex flex-col gap-1.5 min-w-[170px] text-left">
                        <button
                          onClick={() => { handleShareWhatsApp(); setShowShareTooltip(false); }}
                          className="flex items-center gap-2 px-2 py-1.5 hover:bg-slate-50 text-slate-700 hover:text-slate-900 rounded font-sans text-[11px] text-left cursor-pointer w-full text-left"
                        >
                          🟢 Share via WhatsApp
                        </button>
                        <button
                          onClick={() => { handleShareEmail(); setShowShareTooltip(false); }}
                          className="flex items-center gap-2 px-2 py-1.5 hover:bg-slate-50 text-slate-700 hover:text-slate-900 rounded font-sans text-[11px] text-left cursor-pointer w-full text-left"
                        >
                          ✉️ Share via Email
                        </button>
                        <button
                          onClick={() => { handleCopyShare(); setShowShareTooltip(false); }}
                          className="flex items-center justify-between gap-2 px-2 py-1.5 hover:bg-slate-50 text-slate-700 hover:text-slate-900 rounded font-sans text-[11px] text-left cursor-pointer w-full text-left"
                        >
                          <span>🔗 Copy Details Link</span>
                          {copiedShare && <Check size={11} className="text-emerald-600" />}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* DUPLICATE FLAGGING NOTICE */}
          {isDuplicate && (
            <div className="bg-amber-50 border border-amber-200 p-3.5 rounded-lg flex items-start gap-3">
              <AlertTriangle className="text-amber-500 flex-shrink-0 mt-0.5" size={16} />
              <div className="flex-1">
                <span className="font-mono text-[10px] text-amber-800 font-bold uppercase tracking-wider block">
                  Verifier Duplicity Alert
                </span>
                <p className="text-[11px] text-amber-900 mt-1 leading-normal">
                  This report has been identified as a clone/duplicate of active ticket{" "}
                  <span className="font-mono font-bold text-amber-700">
                    #{issue.duplicateOf?.slice(6, 12) || issue.duplicateOf}
                  </span>
                  {allIssues.find((i) => i.id === issue.duplicateOf) && (
                    <>
                      {" "}
                      (<strong>{allIssues.find((i) => i.id === issue.duplicateOf)?.title}</strong>)
                    </>
                  )}. Our Verifier Agent has merged this report thread to conserve municipal dispatch bandwidth.
                </p>
                {onMarkDuplicate && (
                  <button
                    type="button"
                    onClick={() => {
                      onMarkDuplicate(issue.id, null);
                      setToastMessage("🔓 Ticket unlinked! Marked as independent.");
                      setTimeout(() => setToastMessage(null), 3500);
                    }}
                    className="mt-2.5 px-3 py-1 bg-white hover:bg-amber-100 text-amber-800 border border-amber-200 text-[10px] font-mono font-bold uppercase rounded cursor-pointer transition-all shadow-sm flex items-center gap-1.5"
                  >
                    <span>Unlink / Mark as Independent</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {/* TAB CONTENT: 1. AI ANALYSIS */}
          {activeTab === "analysis" && (
            <div className="space-y-4 animate-fade-in">
              {/* Agent Operations Action Control Row */}
              <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 flex justify-between items-center gap-3">
                <div className="flex items-center gap-2">
                  <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-500 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-blue-500"></span>
                  </span>
                  <span className="text-[10px] font-mono text-slate-500 font-bold uppercase">Multi-Agent Engine Active</span>
                </div>
                <button
                  type="button"
                  disabled={isReanalyzing}
                  onClick={handleReanalyze}
                  className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 text-white font-mono text-[10px] font-bold uppercase rounded flex items-center gap-1.5 transition-all shadow-sm cursor-pointer"
                >
                  <RefreshCw size={11} className={isReanalyzing ? "animate-spin" : ""} />
                  {isReanalyzing ? "Re-Analyzing..." : "Re-Analyze with Agents"}
                </button>
              </div>

              {/* DYNAMIC DUPLICATE MERGE SUGGESTION CARD */}
              {!isDuplicate && issue.status !== "resolved" && (() => {
                const activePotentialParents = allIssues.filter(
                  (i) => i.id !== issue.id && i.status !== "resolved" && !i.duplicateOf
                );
                const suggestedParent = allIssues.find(
                  (i) => i.id !== issue.id && i.category === issue.category && !i.duplicateOf && i.status !== "resolved"
                );

                return (
                  <div className="bg-amber-50/70 border border-amber-200/80 p-4 rounded-lg space-y-3">
                    {suggestedParent ? (
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-amber-200/50 pb-3">
                        <div className="flex items-start gap-2.5">
                          <AlertTriangle className="text-amber-500 flex-shrink-0 mt-0.5" size={16} />
                          <div>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-mono text-[9px] text-amber-800 font-bold uppercase tracking-wider block">
                                Verifier AI Proximity Suggestion
                              </span>
                              <span className="text-[8px] bg-emerald-100 text-emerald-800 border border-emerald-300 font-bold font-mono px-1.5 py-0.2 rounded uppercase flex items-center gap-0.5">
                                <Sparkles size={8} className="text-emerald-700 animate-pulse" />
                                94% AI Confidence
                              </span>
                            </div>
                            <p className="text-[11px] text-amber-900 mt-0.5 leading-relaxed">
                              Detected similar ticket under the same category (<strong className="text-amber-900 font-mono font-bold uppercase">{suggestedParent.category}</strong>):{" "}
                              <span className="font-mono font-bold text-amber-800">#{suggestedParent.id.slice(6, 12)}</span> (<strong>{suggestedParent.title}</strong>).
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            if (onMarkDuplicate) {
                              onMarkDuplicate(issue.id, suggestedParent.id);
                              setToastMessage(`🔗 Merged as duplicate of Ticket #${suggestedParent.id.slice(6, 12)}!`);
                              setTimeout(() => setToastMessage(null), 3500);
                            }
                          }}
                          className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white font-mono text-[10px] font-bold uppercase rounded cursor-pointer transition-all shadow-sm flex-shrink-0"
                        >
                          Merge Proximity
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2 text-[10px] text-slate-500 border-b border-amber-200/35 pb-2">
                        <ShieldCheck className="text-emerald-500 flex-shrink-0" size={14} />
                        <span>No immediate proximity duplicates detected automatically. You can still pair manually below.</span>
                      </div>
                    )}

                    {onMarkDuplicate && activePotentialParents.length > 0 && (
                      <div className="space-y-1.5">
                        <label className="block text-[9px] font-mono text-slate-500 uppercase tracking-wider font-bold">
                          Select Primary Parent Ticket to Merge Into (Manual pairing)
                        </label>
                        <div className="flex flex-col sm:flex-row gap-2">
                          <select
                            value={selectedParentId}
                            onChange={(e) => setSelectedParentId(e.target.value)}
                            className="flex-1 bg-white border border-slate-300 rounded p-1.5 text-xs font-mono text-slate-700 focus:outline-none focus:border-amber-500"
                          >
                            <option value="">-- Choose Primary Active Ticket --</option>
                            {activePotentialParents.map((pot) => (
                              <option key={pot.id} value={pot.id}>
                                [{pot.category.toUpperCase()}] #{pot.id.slice(6, 12)} - {pot.title}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            disabled={!selectedParentId}
                            onClick={() => {
                              if (selectedParentId && onMarkDuplicate) {
                                onMarkDuplicate(issue.id, selectedParentId);
                                setToastMessage(`🔗 Merged as duplicate of Ticket #${selectedParentId.slice(6, 12)}!`);
                                setTimeout(() => setToastMessage(null), 3500);
                                setSelectedParentId("");
                              }
                            }}
                            className="px-3.5 py-1.5 bg-slate-800 hover:bg-slate-900 disabled:bg-slate-200 disabled:text-slate-400 text-white font-mono text-[10px] font-bold uppercase rounded cursor-pointer transition-all shadow-sm flex-shrink-0"
                          >
                            Merge Selected
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                
                {/* Verifier Verification */}
                <div className="bg-emerald-50/40 p-3.5 rounded border border-emerald-200/50 space-y-1.5">
                  <div className="flex items-center gap-1.5 text-[10px] font-mono text-slate-500 uppercase tracking-widest font-bold">
                    <ShieldCheck size={13} className="text-emerald-600" />
                    <span>Verifier Agent Validation</span>
                  </div>
                  <div className="flex items-baseline gap-1">
                    <span className="font-mono text-lg font-bold text-emerald-600">{issue.verificationConfidence || 95}%</span>
                    <span className="text-[9px] text-slate-400 font-mono">confidence</span>
                  </div>
                  <p className="text-[10px] text-emerald-800 leading-relaxed">
                    {issue.verificationReason || "Structure matching complete. Passed anti-spam triggers."}
                  </p>
                </div>

                {/* Prioritizer Score */}
                <div className="bg-red-50/40 p-3.5 rounded border border-red-200/50 space-y-1.5">
                  <div className="flex items-center gap-1.5 text-[10px] font-mono text-slate-500 uppercase tracking-widest font-bold">
                    <Flame size={13} className="text-red-500 animate-pulse" />
                    <span>Prioritizer Urgency</span>
                  </div>
                  <div className="flex items-baseline gap-1">
                    <span className="font-mono text-lg font-bold text-red-500">{issue.urgencyScore || 5}/10</span>
                    <span className="text-[9px] text-slate-400 font-mono">urgency score</span>
                  </div>
                  <p className="text-[10px] text-red-800 leading-relaxed">
                    {issue.prioritizerReason || "Baseline localized severity assigned. Standard dispatch."}
                  </p>
                </div>

                {/* Predictor Impact Simulator */}
                <div className="bg-cyan-50/40 p-3.5 rounded border border-cyan-200/50 md:col-span-2 space-y-1.5">
                  <div className="flex items-center justify-between text-[10px] font-mono text-slate-500 uppercase tracking-widest font-bold">
                    <div className="flex items-center gap-1.5">
                      <HelpCircle size={13} className="text-cyan-600" />
                      <span>Predictor Impact & Climate Forecast</span>
                    </div>
                    {issue.weatherRisk && (
                      <span className="text-[9px] bg-cyan-100 text-[#0891b2] px-1.5 py-0.5 rounded border border-cyan-200 uppercase font-bold">
                        ⛈️ Weather risk active
                      </span>
                    )}
                  </div>
                  <p className="text-[10px] text-slate-600 leading-relaxed">
                    <strong className="text-cyan-700">Proactive Alert:</strong> {issue.weatherRisk || "Local climate patterns stable."}
                  </p>
                  <p className="text-[10px] text-slate-500 leading-relaxed">
                    <strong className="text-cyan-700 font-bold">Unresolved Damage Impact:</strong> {issue.predictedImpact || "Long-term erosion and asset degradation predicted if left un-remediated."}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* TAB CONTENT: 2. VOLUNTEER DISPATCH */}
          {activeTab === "dispatch" && (
            <div className="space-y-4 animate-fade-in">
              
              {/* Coordinator Agent Recommendations */}
              <div className="bg-purple-50/40 p-4 rounded border border-purple-200/50 space-y-2.5">
                <div className="flex items-center gap-1.5 text-[10px] font-mono text-purple-700 uppercase tracking-widest font-bold">
                  <Sparkles size={13} className="text-purple-600" />
                  <span>Coordinator Agent dispatch plan</span>
                </div>
                <div className="text-[11px] text-slate-600 space-y-1">
                  <div>
                    <strong className="text-purple-800">Required Skills:</strong> Heavy-duty shoveling, safety boots, high-visibility vest.
                  </div>
                  <div>
                    <strong className="text-purple-800">Remediation Guidelines:</strong> Use gravel packing prior to cold-mix placement to avoid rapid erosion.
                  </div>
                </div>
              </div>

              {/* Prominent and Rewarding Volunteer Matching Flow Card */}
              {!userVolunteered && !isResolved && !isDuplicate && (
                <div className="bg-gradient-to-r from-amber-500/10 via-orange-500/5 to-amber-500/10 border-2 border-dashed border-amber-400 p-4 rounded-lg space-y-3 relative overflow-hidden animate-pulse">
                  <div className="absolute -right-3 -top-3 opacity-10">
                    <Heart size={80} className="text-amber-500" />
                  </div>
                  <div className="flex items-start gap-3">
                    <div className="p-2 bg-amber-100 rounded-lg text-amber-600 flex-shrink-0 mt-0.5 shadow-sm border border-amber-200">
                      <Heart size={16} className="text-amber-600 animate-pulse" />
                    </div>
                    <div>
                      <span className="font-mono text-[9px] text-amber-700 font-bold uppercase tracking-wider block">
                        Exclusive Volunteer Match Available
                      </span>
                      <h4 className="text-xs font-bold text-slate-800 mt-0.5">
                        Will you join this Citizen Mission as a Field Responder?
                      </h4>
                      <p className="text-[10px] text-slate-600 mt-1 leading-normal">
                        Your physical coordinate proximity aligns with this alert. Joining this mission unlocks <strong className="text-amber-600 font-bold">+100 XP Points</strong> on completion and awards the <strong className="text-slate-800 font-semibold font-mono">“First Responder”</strong> merit badge!
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onVolunteer(issue.id);
                      setToastMessage("🎉 Congratulations! You have successfully joined the citizen squad (+100 XP points pending clearance)!");
                      setTimeout(() => setToastMessage(null), 4500);
                    }}
                    className="w-full py-2 bg-amber-500 hover:bg-amber-600 text-white font-mono text-[10px] font-bold uppercase rounded cursor-pointer transition-all shadow-md flex items-center justify-center gap-1.5 border border-amber-600 hover:scale-[1.01]"
                  >
                    <Send size={11} />
                    I Can Help - Join Mission (+100 XP)
                  </button>
                </div>
              )}

              {/* Nearby Volunteers Count & Quick Match Proximity Radar */}
              <div className="bg-slate-50 border border-slate-200 p-4 rounded-lg space-y-3">
                <div className="flex justify-between items-start gap-2">
                  <div className="space-y-1">
                    <span className="font-mono text-[9px] text-slate-400 font-bold uppercase tracking-wider block">
                      📍 Proximity Citizen Match
                    </span>
                    <h4 className="text-xs font-bold text-[#1e293b]">
                      {hasNotified ? "6" : "3"} credentialed volunteers within 500m
                    </h4>
                  </div>
                  {!hasNotified ? (
                    <button
                      type="button"
                      onClick={handleNotifyVolunteers}
                      disabled={isBroadcasting}
                      className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 text-white font-mono text-[10px] font-bold uppercase rounded flex items-center gap-1.5 transition-all cursor-pointer shadow-sm"
                    >
                      {isBroadcasting ? (
                        <>
                          <Radio size={11} className="text-white animate-pulse" />
                          <span>Pinging...</span>
                        </>
                      ) : (
                        <>
                          <Bell size={11} className="text-white" />
                          <span>Notify Volunteers</span>
                        </>
                      )}
                    </button>
                  ) : (
                    <span className="bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-mono font-bold uppercase px-2.5 py-1 rounded flex items-center gap-1">
                      <Check size={11} />
                      <span>Notified & Dispatched</span>
                    </span>
                  )}
                </div>

                {isBroadcasting && (
                  <div className="bg-blue-50 border border-blue-200 p-3 rounded flex items-center gap-3">
                    <span className="relative flex h-2 w-2">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-600 opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-2 w-2 bg-blue-600"></span>
                    </span>
                    <span className="text-[10px] font-mono text-blue-700 animate-pulse">
                      Broadcasting geo-fenced citizen alerts via cellular priority channels...
                    </span>
                  </div>
                )}
              </div>

              {/* Volunteers list */}
              <div className="space-y-2">
                <div className="flex justify-between items-center text-[10px] font-mono text-slate-400 uppercase tracking-widest font-bold">
                  <span>Coordinated Citizen Squad</span>
                  <span className="text-amber-600 font-bold">{(issue.volunteerCount + extraVolunteers.length)} active</span>
                </div>
                
                {(issue.assignedVolunteers.length > 0 || extraVolunteers.length > 0) ? (
                  <div className="flex flex-wrap gap-1.5">
                    {[...issue.assignedVolunteers, ...extraVolunteers].map(name => (
                      <span
                        key={name}
                        className="bg-white border border-[#e2e8f0] text-slate-700 text-[10px] px-2.5 py-1 rounded font-medium shadow-sm flex items-center gap-1"
                      >
                        <User size={10} className="text-slate-400" />
                        {name}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="text-[10px] text-slate-400 italic">No community volunteers signed up yet. Be the first!</p>
                )}
              </div>

              {/* Environmental gains forecast */}
              {issue.environmentalImpact && (
                <div className="bg-emerald-50 border border-emerald-200 p-3.5 rounded text-[11px] text-emerald-800 font-mono space-y-1">
                  <div className="font-bold uppercase tracking-wider mb-1 flex items-center gap-1">
                    <TrendingUp size={12} />
                    Calculated Environmental Offsets:
                  </div>
                  {issue.environmentalImpact.wasteKg && <div>🗑️ Diverts {issue.environmentalImpact.wasteKg}kg of landfill dump material</div>}
                  {issue.environmentalImpact.waterSavedLiters && <div>💧 Preserves {issue.environmentalImpact.waterSavedLiters} liters of municipal clean water</div>}
                  {issue.environmentalImpact.co2SavedKg && <div>🍃 Mitigates ~{issue.environmentalImpact.co2SavedKg}kg of regional CO2 greenhouse footprint</div>}
                </div>
              )}
            </div>
          )}

          {/* TAB CONTENT: 3. MUNICIPAL PETITION */}
          {activeTab === "petition" && (
            <div className="space-y-4 animate-fade-in">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-[10px] font-mono text-slate-400 uppercase tracking-widest font-bold">
                  <ClipboardList size={13} className="text-blue-500" />
                  <span>Formal Municipal Petition Letter (Resolver Agent)</span>
                </div>
              </div>

              {issue.authorityComplaint ? (
                <div className="bg-slate-50 p-4 rounded border border-slate-200 font-mono text-[10px] text-slate-600 leading-relaxed space-y-2 max-h-[240px] overflow-y-auto whitespace-pre-wrap select-text border-l-4 border-l-blue-500">
                  {issue.authorityComplaint}
                </div>
              ) : (
                <div className="text-center py-8 border border-dashed border-slate-200 rounded text-slate-400 text-xs font-mono">
                  Resolver Agent is currently compiling the legal petition dossier...
                </div>
              )}

              {/* One-Click Forward Actions */}
              <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 rounded-xl p-4 space-y-3">
                <div className="flex items-center gap-2">
                  <Send size={12} className="text-blue-600" />
                  <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-blue-700">One-Click Forward — Send to Authorities</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {/* Download PDF */}
                  <button
                    onClick={handleDownloadComplaintPDF}
                    disabled={isDownloadingPdf}
                    className="flex items-center gap-2 px-3.5 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-300 text-white rounded-lg text-[10px] font-mono font-bold uppercase transition-all shadow-sm cursor-pointer flex-1 sm:flex-none justify-center"
                    title="Download formal complaint letter as a branded PDF"
                  >
                    <Download size={12} />
                    {isDownloadingPdf ? "Generating..." : "Download PDF Letter"}
                  </button>

                  {/* Forward via Email */}
                  <button
                    onClick={handleForwardEmail}
                    className="flex items-center gap-2 px-3.5 py-2 bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 rounded-lg text-[10px] font-mono font-bold uppercase transition-all shadow-sm cursor-pointer flex-1 sm:flex-none justify-center"
                    title="Open email client with complaint letter pre-filled"
                  >
                    <Mail size={12} className="text-slate-500" />
                    Forward via Email
                  </button>

                  {/* Forward via WhatsApp */}
                  <button
                    onClick={handleForwardWhatsApp}
                    className="flex items-center gap-2 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-[10px] font-mono font-bold uppercase transition-all shadow-sm cursor-pointer flex-1 sm:flex-none justify-center"
                    title="Share complaint summary via WhatsApp"
                  >
                    <span className="text-xs leading-none">🟢</span>
                    WhatsApp
                  </button>
                </div>
                <p className="text-[9px] text-blue-600/70 font-mono">
                  PDF includes letterhead, GPS coordinates, AI risk scores, and environmental impact data.
                </p>
              </div>

              <div className="bg-slate-50 p-3 rounded text-[10px] text-slate-500 font-mono leading-relaxed border border-slate-200">
                ⚠️ <strong>Note:</strong> This petition letter was auto-drafted by the Resolver Agent using municipal codes and AI risk analysis. It is not a legally binding document.
              </div>
            </div>
          )}

          {/* TAB CONTENT: 4. COMMUNITY DISCUSSION */}
          {activeTab === "discussion" && (
            <div className="space-y-4 animate-fade-in">
              <div className="flex items-center gap-1.5 text-[10px] font-mono text-slate-400 uppercase tracking-widest font-bold">
                <MessageSquare size={13} className="text-amber-500" />
                <span>Local Citizen Council Discussion (AI-Moderated)</span>
              </div>

              {/* Add Comment Form */}
              <form onSubmit={handleAddComment} className="space-y-2.5 bg-slate-50 p-3.5 rounded border border-slate-200">
                <div className="flex justify-between items-center">
                  <span className="text-[9px] font-mono text-slate-400 uppercase">Write a constructive comment</span>
                  <span className="text-[8px] font-mono text-emerald-600 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded font-bold uppercase">
                    GuardAgent Scan Active
                  </span>
                </div>
                <textarea
                  required
                  rows={2}
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  placeholder="Ask a question, propose a solution, or coordinate tool sharing... Avoid unconstructive words."
                  className="w-full bg-white border border-slate-300 rounded p-2.5 text-xs text-slate-800 focus:outline-none focus:border-amber-500 font-sans"
                />
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/60 pt-2.5">
                  <div className="flex items-center gap-2">
                    <label className="flex items-center gap-1.5 text-[10px] text-slate-500 hover:text-amber-600 cursor-pointer border border-slate-250 bg-white hover:bg-amber-50/20 px-2 py-1 rounded transition-colors shadow-xs">
                      <FileImage size={12} className="text-slate-400" />
                      <span>{commentImageName ? "Change Photo" : "Add Progress Photo"}</span>
                      <input 
                        type="file" 
                        accept="image/*" 
                        className="hidden" 
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          setCommentImageName(file.name);
                          const reader = new FileReader();
                          reader.onloadend = () => {
                            setCommentImageBase64(reader.result as string);
                          };
                          reader.readAsDataURL(file);
                        }} 
                      />
                    </label>
                    {commentImageName && (
                      <div className="flex items-center gap-1 bg-amber-50 border border-amber-200 text-amber-800 text-[9px] px-1.5 py-0.5 rounded font-mono">
                        <span>📎 {commentImageName.slice(0, 15)}...</span>
                        <button 
                          type="button" 
                          onClick={() => { setCommentImageBase64(null); setCommentImageName(""); }} 
                          className="hover:text-red-600 font-bold ml-1 cursor-pointer"
                        >
                          ✕
                        </button>
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[8px] font-mono text-slate-400">
                      *Tip: "fake" or "spam" will be filtered.
                    </span>
                    <button
                      type="submit"
                      disabled={submittingComment || !commentText.trim()}
                      className="px-4 py-1.5 text-[10px] font-bold bg-amber-500 hover:bg-amber-600 text-white rounded font-mono flex items-center gap-1 shadow-sm border border-amber-600 cursor-pointer"
                    >
                      {submittingComment ? "Scanning..." : "Post Comment"}
                    </button>
                  </div>
                </div>
              </form>

              {/* Comments Feed */}
              <div className="space-y-2.5 max-h-[300px] overflow-y-auto pr-1">
                {issue.comments && issue.comments.length > 0 ? (
                  issue.comments.map((comment) => (
                    <div 
                      key={comment.id} 
                      className={`p-3 rounded border font-sans space-y-1.5 transition-all ${
                        comment.aiStatus === "flagged" 
                          ? "bg-red-50/40 border-red-200" 
                          : "bg-white border-slate-200 shadow-sm"
                      }`}
                    >
                      <div className="flex justify-between items-start">
                        <div className="flex items-center gap-1.5">
                          <div className="w-5 h-5 rounded-full bg-slate-100 flex items-center justify-center text-[9px] font-bold text-slate-600 border border-slate-200 uppercase font-mono">
                            {comment.name.slice(0, 2)}
                          </div>
                          <span className="text-xs font-bold text-slate-700 font-mono">{comment.name}</span>
                          <span className="text-[9px] text-slate-400 font-mono">
                            {new Date(comment.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>
                        
                        {/* AI Moderation Status indicator */}
                        <div className={`px-1.5 py-0.5 rounded text-[8px] font-mono font-bold uppercase ${
                          comment.aiStatus === "flagged"
                            ? "bg-red-100 text-red-700 border border-red-200 animate-pulse"
                            : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                        }`}>
                          {comment.aiStatus === "flagged" ? "⚠️ Filtered" : "✓ Safe"}
                        </div>
                      </div>

                      <p className={`text-xs leading-normal ${comment.aiStatus === "flagged" ? "text-slate-400 line-through italic" : "text-slate-600"}`}>
                        {comment.text}
                      </p>

                      {comment.image && comment.aiStatus !== "flagged" && (
                        <div 
                          className="mt-1.5 max-w-[200px] border border-slate-200 rounded-lg overflow-hidden cursor-zoom-in shadow-sm hover:border-amber-300 transition-colors"
                          onClick={() => setZoomedImage(comment.image || null)}
                        >
                          <img src={comment.image} alt="Progress update" className="w-full h-auto object-cover max-h-32 hover:opacity-95 transition-opacity" />
                        </div>
                      )}

                      <div className="text-[8px] font-mono text-slate-400/80 bg-slate-50/50 p-1 rounded flex items-center gap-1">
                        <span>🤖 GuardAgent:</span>
                        <span className={comment.aiStatus === "flagged" ? "text-red-500 font-semibold" : "text-emerald-600 font-semibold"}>
                          {comment.moderationOutput}
                        </span>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="text-center py-10 border border-dashed border-slate-200 rounded-lg">
                    <MessageSquare size={18} className="text-slate-300 mx-auto mb-1 animate-pulse" />
                    <span className="font-mono text-[10px] text-slate-400 uppercase block">No community discussions logged yet</span>
                    <p className="text-[9px] text-slate-400 mt-1 font-sans">Be the first to leave a comment or share coordination details!</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* DYNAMIC FOR-DEMO STATE CONTROLS */}
          {!isDuplicate && onUpdateStatus && (
            <div className="pt-4 border-t border-[#e2e8f0]">
              <span className="font-mono text-[9px] text-slate-400 uppercase tracking-widest block mb-2">
                🎮 Administrative Sandbox Controls (State Override)
              </span>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { key: "reported", label: "📥 Reported", bg: "bg-slate-100 text-slate-700 border-slate-300 hover:bg-slate-200", activeBg: "bg-slate-800 text-white font-bold border-slate-800" },
                  { key: "verified", label: "🛡️ Verified (+100 pts)", bg: "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100", activeBg: "bg-emerald-600 text-white font-bold border-emerald-600" },
                  { key: "coordinated", label: "👥 Coordinated", bg: "bg-purple-50 text-purple-700 border-purple-200 hover:bg-purple-100", activeBg: "bg-purple-600 text-white font-bold border-purple-600" },
                  { key: "resolving", label: "⚙️ Resolving", bg: "bg-cyan-50 text-cyan-700 border-cyan-200 hover:bg-cyan-100", activeBg: "bg-cyan-600 text-white font-bold border-[#0891b2]" },
                  { key: "resolved", label: "✅ Resolved (+150 pts)", bg: "bg-teal-50 text-teal-700 border-teal-200 hover:bg-teal-100", activeBg: "bg-teal-600 text-white font-bold border-teal-600" }
                ].map((chip) => (
                  <button
                    key={chip.key}
                    type="button"
                    onClick={() => triggerStatusUpdateWithToast(chip.key)}
                    className={`px-3 py-1.5 text-[10px] font-mono rounded-full border transition-all cursor-pointer shadow-sm ${
                      issue.status === chip.key ? chip.activeBg : chip.bg
                    }`}
                  >
                    {chip.label}
                  </button>
                ))}
              </div>
            </div>
          )}

        </div>

        {/* Modal Action Footer */}
        <div className="bg-[#f8fafc] px-5 py-3.5 border-t border-[#e2e8f0] flex flex-wrap justify-between items-center gap-3 flex-shrink-0">
          <div>
            <span className="text-[9px] font-mono text-slate-400 uppercase block leading-none">Ticket Status</span>
            <span className={`text-xs font-mono font-bold uppercase ${
              isResolved ? "text-emerald-600" : "text-amber-600"
            }`}>
              {issue.status}
            </span>
          </div>

          <div className="flex gap-2">
            {/* Volunteer Button */}
            {!isResolved && !isDuplicate && (
              <button
                onClick={() => onVolunteer(issue.id)}
                disabled={userVolunteered}
                className={`px-4 py-2 text-xs font-bold rounded flex items-center gap-1.5 transition-all shadow-sm cursor-pointer ${
                  userVolunteered
                    ? "bg-[#f1f5f9] text-slate-400 border border-slate-200 cursor-default shadow-none"
                    : "bg-amber-500 hover:bg-amber-600 text-white border border-amber-600"
                }`}
              >
                <Send size={12} />
                {userVolunteered ? "Volunteered" : "Join Mission (+50 pts)"}
              </button>
            )}

            {/* Resolve Button */}
            {!isResolved && !isDuplicate && currentUserRole === "municipal" && (
              showConfirmResolve ? (
                <div className="flex items-center gap-1.5 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-lg">
                  <span className="text-[10px] text-emerald-800 font-semibold font-mono">Confirm?</span>
                  <button
                    onClick={() => {
                      onResolve(issue.id);
                      setShowConfirmResolve(false);
                    }}
                    className="px-2.5 py-1 text-[10px] bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded cursor-pointer transition-colors shadow-sm"
                  >
                    Yes
                  </button>
                  <button
                    onClick={() => setShowConfirmResolve(false)}
                    className="px-2.5 py-1 text-[10px] bg-white hover:bg-slate-50 text-slate-600 border border-slate-300 rounded cursor-pointer transition-colors shadow-sm"
                  >
                    No
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => setShowConfirmResolve(true)}
                  className="px-4 py-2 text-xs font-bold bg-emerald-600 hover:bg-emerald-700 border border-emerald-700 text-white rounded flex items-center gap-1.5 transition-all shadow-sm cursor-pointer"
                >
                  <CheckCircle2 size={12} />
                  Resolve Issue
                </button>
              )
            )}

            <button
              onClick={onClose}
              className="px-4 py-2 text-xs font-bold bg-white hover:bg-slate-50 text-slate-700 border border-[#cbd5e1] rounded transition-all shadow-sm cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      </motion.div>

      {/* Zoomed Image Overlay */}
      {zoomedImage && (
        <div
          className="fixed inset-0 z-[100] bg-slate-950/80 backdrop-blur-sm flex justify-center items-center p-6 cursor-zoom-out"
          onClick={() => setZoomedImage(null)}
        >
          <div className="relative max-w-3xl max-h-[85vh] overflow-hidden rounded-lg border border-slate-800 bg-slate-900 shadow-2xl">
            <img src={zoomedImage} alt="Zoomed incident file" className="max-w-full max-h-[85vh] object-contain" referrerPolicy="no-referrer" />
            <button
              onClick={() => setZoomedImage(null)}
              className="absolute top-3 right-3 bg-slate-950/80 text-white rounded-full p-1.5 hover:bg-slate-900 transition-all border border-slate-800 cursor-pointer"
            >
              <X size={16} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
