import React, { useState, useEffect, useMemo, useRef } from "react";
import { Issue, LeaderboardEntry, Challenge } from "./types";
import MapComponent from "./components/MapComponent";
import AgentStatusView from "./components/AgentStatusView";
import LeaderboardView from "./components/LeaderboardView";
import IssueDetailsModal from "./components/IssueDetailsModal";
import ComplaintFormModal from "./components/ComplaintFormModal";
import { AnimatedCounter } from "./components/AnimatedCounter";
import { auth, db, doc, getDoc, onAuthStateChanged, signOut, collection, query, orderBy, onSnapshot } from "./lib/firebase";
import AuthModal from "./components/AuthModal";
import { clearLocalSession, getLocalSession } from "./lib/localAuth";
import { exportBatchPdf } from "./lib/complaintPdf";
import {
  Shield,
  Activity,
  AlertOctagon,
  User,
  PlusCircle,
  CheckCircle,
  Clock,
  Sparkles,
  Cpu,
  Search,
  CheckSquare,
  Square,
  Layers,
  Download,
  X,
  Plus,
  FileText,
  SlidersHorizontal,
  Info,
  Sun,
  Moon,
  ChevronDown,
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

export default function App() {
  const [issues, setIssues] = useState<Issue[]>([]);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [challenges, setChallenges] = useState<Challenge[]>([]);
  const [selectedIssueId, setSelectedIssueId] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<string>("Elena Rostova");
  const [activeTab, setActiveTab] = useState<"citizen" | "municipal">(() =>
    typeof window !== "undefined" && window.location.pathname === "/municipal-core"
      ? "municipal"
      : "citizen"
  );
  const [justSubmittedIssue, setJustSubmittedIssue] = useState<Issue | null>(null);

  // Auth state
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [userUid, setUserUid] = useState<string | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [userRole, setUserRole] = useState<"citizen" | "municipal">("citizen");
  const [roleToast, setRoleToast] = useState<string | null>(null);

  // Complaint modal (replaces floating + button / scroll workflow)
  const [showComplaintModal, setShowComplaintModal] = useState(false);
  const [pinCoordinates, setPinCoordinates] = useState<{ lat: number; lng: number; address: string } | null>(null);

  // Issues filter + sort
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [sortOrder, setSortOrder] = useState<"newest" | "oldest" | "priority" | "category" | "longest-pending" | "shortest-resolution">("newest");
  const [citizenViewMode, setCitizenViewMode] = useState<"all" | "my-reports">("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [isDarkMode, setIsDarkMode] = useState<boolean>(() => {
    if (typeof window !== "undefined") {
      return localStorage.getItem("theme") === "dark" || 
             (!localStorage.getItem("theme") && window.matchMedia("(prefers-color-scheme: dark)").matches);
    }
    return false;
  });

  // Mobile active section for responsive display
  const [mobileActiveSection, setMobileActiveSection] = useState<"list" | "map" | "leaderboard">("list");

  // Municipal dashboard state
  const muniSearch = searchQuery;
  const setMuniSearch = setSearchQuery;
  const [muniCategoryFilter, setMuniCategoryFilter] = useState("all");
  const [muniStatusFilter, setMuniStatusFilter] = useState("all");
  const [muniZoneFilter, setMuniZoneFilter] = useState("all");
  const [muniSort, setMuniSort] = useState<"newest" | "oldest" | "longest-pending" | "shortest-resolution" | "priority" | "category" | "location">("newest");
  const [selectedMuniIssues, setSelectedMuniIssues] = useState<string[]>([]);
  const [showAIReasoning, setShowAIReasoning] = useState(true);
  const [isExportingPdf, setIsExportingPdf] = useState(false);

  // Report export filters
  const [reportPeriod, setReportPeriod] = useState<string>("7");
  const [reportCategory, setReportCategory] = useState("all");
  const [reportZone, setReportZone] = useState("all");
  const [reportFrom, setReportFrom] = useState("");
  const [reportTo, setReportTo] = useState("");
  const [showReportPanel, setShowReportPanel] = useState(false);

  const fetchData = async () => {
    try {
      const [issuesRes, leaderboardRes, challengesRes] = await Promise.all([
        fetch("/api/issues"),
        fetch("/api/leaderboard"),
        fetch("/api/challenges"),
      ]);
      const isJson = (res: Response) => {
        const ct = res.headers.get("content-type");
        return ct && ct.includes("application/json");
      };
      if (issuesRes.ok && isJson(issuesRes)) setIssues(await issuesRes.json());
      if (leaderboardRes.ok && isJson(leaderboardRes)) setLeaderboard(await leaderboardRes.json());
      if (challengesRes.ok && isJson(challengesRes)) setChallenges(await challengesRes.json());
    } catch (err) {
      console.log("Data fetch during hot-reload:", err);
    }
  };

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 3000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const useLocalSession = () => {
      const localUser = getLocalSession();
      if (!localUser) return false;
      setUserUid(localUser.uid);
      setUserEmail(localUser.email);
      setCurrentUser(localUser.name);
      setUserRole(localUser.role);
      setActiveTab(localUser.role);
      return true;
    };

    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (user) {
        setUserUid(user.uid);
        setUserEmail(user.email);
        try {
          const userDocRef = doc(db, "users", user.uid);
          const userDoc = await getDoc(userDocRef);
          if (userDoc.exists()) {
            const userData = userDoc.data();
            const role = userData.role === "municipal" ? "municipal" : "citizen";
            setCurrentUser(userData.name || user.email || "Community Member");
            setUserRole(role);
            setActiveTab(role);
            await fetch("/api/users/sync", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(userData),
            });
            fetchData();
          } else {
            setCurrentUser(user.email || "Community Member");
            setUserRole("citizen");
            setActiveTab("citizen");
          }
        } catch (err) {
          console.error("Profile load failed:", err);
          setCurrentUser(user.email || "Community Member");
          setUserRole("citizen");
          setActiveTab("citizen");
        }
      } else if (!useLocalSession()) {
        setUserUid(null);
        setUserEmail(null);
        setCurrentUser("Guest User");
        setUserRole("citizen");
        setActiveTab("citizen");
      }
      setAuthReady(true);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    // Only enforce RBAC after auth is fully resolved and a user is confirmed
    if (!authReady || !userUid) return;
    if (activeTab === "municipal" && userRole !== "municipal") {
      setActiveTab("citizen");
      setRoleToast("Municipal access requires a Municipal Official account.");
      setTimeout(() => setRoleToast(null), 4000);
    }
  }, [activeTab, authReady, userRole, userUid]);

  useEffect(() => {
    const handleLocationChange = () => {
      const path = window.location.pathname;
      if (path === "/citizen-desk") setActiveTab("citizen");
      else if (path === "/municipal-core") setActiveTab("municipal");
    };
    window.addEventListener("popstate", handleLocationChange);
    return () => window.removeEventListener("popstate", handleLocationChange);
  }, []);

  useEffect(() => {
    const currentPath = window.location.pathname;
    const targetPath = activeTab === "citizen" ? "/citizen-desk" : "/municipal-core";
    if (currentPath !== targetPath) window.history.pushState(null, "", targetPath);
  }, [activeTab]);

  useEffect(() => {
    try {
      const q = query(collection(db, "issues"), orderBy("createdAt", "desc"));
      const unsubscribe = onSnapshot(q, (snapshot) => {
        const liveIssues: Issue[] = [];
        snapshot.forEach((d) => liveIssues.push({ id: d.id, ...d.data() } as Issue));
        if (liveIssues.length > 0) setIssues(liveIssues);
      }, (err) => {
        console.warn("Firestore listener unavailable, polling active:", err);
      });
      return () => unsubscribe();
    } catch (err) {
      console.error("Firestore listener setup failed:", err);
    }
  }, []);

  // Keep track of previous issue statuses to trigger browser notifications on changes
  const prevStatusesRef = useRef<Record<string, string>>({});

  useEffect(() => {
    // Request notification permission if not already requested
    if (typeof window !== "undefined" && "Notification" in window) {
      if (Notification.permission === "default") {
        Notification.requestPermission();
      }
    }
  }, []);

  useEffect(() => {
    if (!issues || issues.length === 0) return;

    // Find issues where the status changed
    issues.forEach((issue) => {
      const prevStatus = prevStatusesRef.current[issue.id];
      if (prevStatus && prevStatus !== issue.status) {
        // If this issue was reported by the current user, notify them!
        const isMyReport = issue.reporterName && currentUser && 
          issue.reporterName.toLowerCase() === currentUser.toLowerCase();
        if (isMyReport) {
          if (typeof window !== "undefined" && "Notification" in window && Notification.permission === "granted") {
            try {
              new Notification("FixMyArea - Issue Status Changed", {
                body: `Your report "${issue.title}" has transitioned from ${prevStatus.toUpperCase()} to ${issue.status.toUpperCase()}!`,
                tag: issue.id,
              });
            } catch (err) {
              console.warn("Notification trigger failed:", err);
            }
          }
        }
      }
      // Update reference
      prevStatusesRef.current[issue.id] = issue.status;
    });
  }, [issues, currentUser]);
  const handleSetCoordinates = (lat: number, lng: number, address: string) => {
    setPinCoordinates({ lat, lng, address });
    setShowComplaintModal(true);
  };

  // Handle complaint submission
  const handleSubmitComplaint = async (data: {
    title: string; description: string; category: string;
    address: string; lat: number | null; lng: number | null;
    image?: string | null; reporterName: string;
  }) => {
    try {
      const response = await fetch("/api/issues", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: data.title,
          description: data.description,
          category: data.category,
          lat: data.lat,
          lng: data.lng,
          address: data.address,
          image: data.image || undefined,
          reporterName: data.reporterName,
        }),
      });
      if (response.ok) {
        const createdIssue: Issue = await response.json();
        setSelectedIssueId(createdIssue.id);
        setJustSubmittedIssue(createdIssue);
        setPinCoordinates(null);
        fetchData();
      } else {
        const errJson = await response.json().catch(() => ({}));
        const errMsg = errJson.error || "Submission failed. Please try again.";
        setRoleToast(errMsg);
        setTimeout(() => setRoleToast(null), 5000);
      }
    } catch (err) {
      console.error("Submission failed:", err);
      setRoleToast("A network error occurred. Please try again.");
      setTimeout(() => setRoleToast(null), 5000);
    }
  };

  const handleUpdateStatus = async (issueId: string, status: string) => {
    try {
      const res = await fetch(`/api/issues/${issueId}/status`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status, operatorName: currentUser }),
      });
      if (res.ok) fetchData();
    } catch (err) {
      console.error("Status update failed:", err);
    }
  };

  const handleMarkDuplicate = async (issueId: string, duplicateOfId: string | null) => {
    try {
      const res = await fetch(`/api/issues/${issueId}/duplicate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ duplicateOfId, operatorName: currentUser }),
      });
      if (res.ok) fetchData();
    } catch (err) {
      console.error("Duplicate link failed:", err);
    }
  };

  const handleVolunteer = async (issueId: string) => {
    try {
      const res = await fetch(`/api/issues/${issueId}/volunteer`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: currentUser }),
      });
      if (res.ok) fetchData();
    } catch (err) {
      console.error("Volunteer assignment failed:", err);
    }
  };

  const handleResolve = async (issueId: string) => {
    try {
      const res = await fetch(`/api/issues/${issueId}/resolve`, { method: "POST" });
      if (res.ok) fetchData();
    } catch (err) {
      console.error("Resolve failed:", err);
    }
  };

  const getIssueZone = (issue: Issue) => {
    const explicit = issue.address.match(/(?:ward|zone)\s*([a-z0-9-]+)/i);
    if (explicit) return `Ward ${explicit[1].toUpperCase()}`;
    if (issue.lng < -122.46) return "West Zone";
    if (issue.lat > 37.775) return "North Zone";
    if (issue.lat < 37.755) return "South Zone";
    return "Central Zone";
  };

  const availableZones = useMemo(
    () => Array.from(new Set(issues.map(getIssueZone))).sort(),
    [issues]
  );

  // Citizen issues list (filtered + sorted)
  const filteredIssues = useMemo(() => {
    const now = Date.now();
    const resTime = (issue: Issue) =>
      issue.resolvedAt
        ? new Date(issue.resolvedAt).getTime() - new Date(issue.createdAt).getTime()
        : Infinity;

    return issues
      .filter((i) => {
        const matchesCategory = categoryFilter === "all" || i.category === categoryFilter;
        const matchesViewMode = citizenViewMode === "all" || i.reporterName.toLowerCase() === currentUser.toLowerCase();
        const matchesSearch = !searchQuery.trim() || 
          [i.title, i.address, i.id, i.reporterName].some(v => (v || "").toLowerCase().includes(searchQuery.toLowerCase()));
        return matchesCategory && matchesViewMode && matchesSearch;
      })
      .sort((a, b) => {
        if (sortOrder === "oldest") return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
        if (sortOrder === "longest-pending") return (now - new Date(a.createdAt).getTime()) - (now - new Date(b.createdAt).getTime());
        if (sortOrder === "shortest-resolution") return resTime(a) - resTime(b);
        if (sortOrder === "priority") return b.urgencyScore - a.urgencyScore;
        if (sortOrder === "category") return a.category.localeCompare(b.category);
        // newest (default)
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      });
  }, [issues, categoryFilter, sortOrder, citizenViewMode, currentUser, searchQuery]);

  // Municipal issues list
  const municipalIssues = useMemo(() => {
    const now = Date.now();
    const resolutionHours = (issue: Issue) =>
      issue.resolvedAt
        ? new Date(issue.resolvedAt).getTime() - new Date(issue.createdAt).getTime()
        : Number.POSITIVE_INFINITY;
    return issues
      .filter((issue) => {
        const queryText = muniSearch.trim().toLowerCase();
        const matchSearch =
          !queryText ||
          [issue.title, issue.address, issue.id, issue.reporterName].some((v) =>
            v.toLowerCase().includes(queryText)
          );
        return (
          matchSearch &&
          (muniCategoryFilter === "all" || issue.category === muniCategoryFilter) &&
          (muniStatusFilter === "all" || issue.status === muniStatusFilter) &&
          (muniZoneFilter === "all" || getIssueZone(issue) === muniZoneFilter)
        );
      })
      .sort((a, b) => {
        if (muniSort === "oldest") return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
        if (muniSort === "longest-pending") return (now - new Date(b.createdAt).getTime()) - (now - new Date(a.createdAt).getTime());
        if (muniSort === "shortest-resolution") return resolutionHours(a) - resolutionHours(b);
        if (muniSort === "priority") return b.urgencyScore - a.urgencyScore;
        if (muniSort === "category") return a.category.localeCompare(b.category);
        if (muniSort === "location") return getIssueZone(a).localeCompare(getIssueZone(b)) || a.address.localeCompare(b.address);
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      });
  }, [issues, muniCategoryFilter, muniSearch, muniSort, muniStatusFilter, muniZoneFilter]);

  // Report export filter
  const reportIssues = useMemo(() => {
    const now = new Date();
    const from =
      reportPeriod === "custom" && reportFrom
        ? new Date(`${reportFrom}T00:00:00`)
        : new Date(now.getTime() - Number(reportPeriod) * 24 * 60 * 60 * 1000);
    const to =
      reportPeriod === "custom" && reportTo
        ? new Date(`${reportTo}T23:59:59`)
        : now;
    return issues.filter((issue) => {
      const created = new Date(issue.createdAt);
      return (
        created >= from &&
        created <= to &&
        (reportCategory === "all" || issue.category === reportCategory) &&
        (reportZone === "all" || getIssueZone(issue) === reportZone)
      );
    });
  }, [issues, reportCategory, reportFrom, reportPeriod, reportTo, reportZone]);

  const exportComplaintsPdf = async (records: Issue[] = reportIssues) => {
    setIsExportingPdf(true);
    try {
      exportBatchPdf(records, currentUser);
      setRoleToast(`PDF exported: ${records.length} records.`);
      setTimeout(() => setRoleToast(null), 3500);
    } catch (error) {
      console.error("PDF export failed:", error);
      setRoleToast("PDF export failed. Please try again.");
      setTimeout(() => setRoleToast(null), 3500);
    } finally {
      setIsExportingPdf(false);
    }
  };

  const stats = useMemo(() => {
    const resolved = issues.filter((i) => i.status === "resolved");
    const resolvedWithDates = resolved.filter((i) => i.resolvedAt);
    const avgResolutionTime = resolvedWithDates.length > 0
      ? resolvedWithDates.reduce((sum, i) => {
          const diffMs = new Date(i.resolvedAt!).getTime() - new Date(i.createdAt).getTime();
          return sum + (diffMs / (1000 * 60 * 60)); // convert to hours
        }, 0) / resolvedWithDates.length
      : 0;

    return {
      totalResolved: resolved.length,
      activeMissions: issues.filter((i) => i.status !== "resolved" && !i.duplicateOf).length,
      activeVolunteers: leaderboard.length,
      avgResolutionTime,
    };
  }, [issues, leaderboard]);
  const selectedIssue = issues.find((i) => i.id === selectedIssueId) || null;

  const getStatusStyle = (status: string) => {
    switch (status) {
      case "resolved": return "bg-emerald-50 text-emerald-700 border-emerald-200";
      case "resolving": return "bg-cyan-50 text-cyan-700 border-cyan-200";
      case "coordinated": return "bg-purple-50 text-purple-700 border-purple-200";
      case "prioritized": return "bg-yellow-50 text-yellow-700 border-yellow-200";
      case "verified": return "bg-blue-50 text-blue-700 border-blue-200";
      default: return "bg-slate-50 text-slate-600 border-slate-200";
    }
  };

  const getCategoryBorder = (category: string) => {
    const n = (category || "").toLowerCase();
    if (n.includes("pothole")) return "border-l-4 border-l-orange-400";
    if (n.includes("water") || n.includes("leak")) return "border-l-4 border-l-teal-400";
    if (n.includes("garbage") || n.includes("dump") || n.includes("trash")) return "border-l-4 border-l-green-400";
    if (n.includes("light") || n.includes("street")) return "border-l-4 border-l-yellow-400";
    if (n.includes("flood") || n.includes("drain")) return "border-l-4 border-l-blue-400";
    return "border-l-4 border-l-slate-300";
  };

  return (
    <div className={`min-h-screen bg-gradient-to-br from-slate-950 via-[#0f172a] to-slate-900 text-[#1E2937] flex flex-col font-sans ${isDarkMode ? "dark bg-slate-950" : ""}`}>

      {/* ── HEADER ────────────────────────────────────────────────────────── */}
      <header className="bg-gradient-to-r from-[#0B1120] via-[#0F172A] to-[#111827] border-b border-slate-800/80 px-6 py-3 sticky top-0 z-30 shadow-[0_4px_24px_rgba(0,0,0,0.4)] text-white backdrop-blur-sm">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row justify-between items-center gap-3">

          {/* Logo */}
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-teal-400 via-teal-500 to-orange-400 flex items-center justify-center shadow-[0_0_16px_rgba(20,184,166,0.4)]">
              <Shield className="text-slate-950" size={18} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-sm font-bold tracking-tight text-white uppercase font-display">FixMyArea</h1>
                <span className="text-teal-400 text-[9px] font-mono font-bold px-1.5 py-0.5 rounded-full border border-teal-500/40 bg-teal-500/10 tracking-wider">
                  AI
                </span>
              </div>
              <p className="text-[10px] text-slate-500 font-mono">Civic Issue Reporting Platform</p>
            </div>
          </div>

          {/* Stats */}
          <div className="hidden xl:flex items-center gap-2">
            {[
              { label: "Resolved", value: stats.totalResolved, color: "text-emerald-400", bg: "bg-emerald-500/10 border-emerald-500/20" },
              { label: "Active", value: stats.activeMissions, color: "text-amber-400", bg: "bg-amber-500/10 border-amber-500/20" },
              { label: "Responders", value: stats.activeVolunteers, color: "text-sky-400", bg: "bg-sky-500/10 border-sky-500/20" },
              { 
                label: "Avg Resolution", 
                value: stats.avgResolutionTime > 0 ? `${stats.avgResolutionTime.toFixed(1)}h` : "N/A", 
                color: "text-pink-400", 
                bg: "bg-pink-500/10 border-pink-500/20" 
              },
            ].map((s) => (
              <div key={s.label} className={`flex items-center gap-2 ${s.bg} px-3 py-1.5 rounded-lg border`}>
                <div className="font-mono">
                  <div className="text-[8px] text-slate-400 uppercase font-bold tracking-wider">{s.label}</div>
                  <div className={`text-xs font-bold ${s.color}`}>{s.value}</div>
                </div>
              </div>
            ))}
          </div>

          {/* Global Search Bar */}
          <div className="relative max-w-[200px] w-full hidden md:block">
            <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              placeholder="Search reports..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 bg-slate-900/65 border border-slate-800 hover:border-slate-700 focus:border-teal-500 text-xs rounded-lg text-white placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-teal-500 transition-all font-mono"
            />
          </div>

          {/* Auth / Action panel */}
          <div className="flex items-center gap-2">
            {/* Dark Mode Toggle */}
            <button
              onClick={() => {
                const nextDark = !isDarkMode;
                setIsDarkMode(nextDark);
                localStorage.setItem("theme", nextDark ? "dark" : "light");
              }}
              className="p-2 bg-slate-800/80 border border-slate-700 hover:bg-slate-700 hover:text-white text-slate-300 rounded-lg transition-colors cursor-pointer"
              title={isDarkMode ? "Switch to Light Mode" : "Switch to Dark Mode"}
            >
              {isDarkMode ? <Sun size={13} /> : <Moon size={13} />}
            </button>

            {/* Report button in header — always accessible */}
            <button
              onClick={() => { setPinCoordinates(null); setShowComplaintModal(true); }}
              className="flex items-center gap-1.5 bg-gradient-to-r from-teal-500 to-teal-600 hover:from-teal-400 hover:to-teal-500 text-white text-xs font-semibold px-3.5 py-2 rounded-lg transition-all shadow-[0_2px_12px_rgba(20,184,166,0.3)] border border-teal-500/50"
            >
              <Plus size={14} />
              Report Issue
            </button>

            {/* Demo role switcher — always visible for presentations */}
            <button
              id="demo-role-switcher"
              onClick={() => {
                const next = userRole === "citizen" ? "municipal" : "citizen";
                setUserRole(next);
                setActiveTab(next);
                setRoleToast(
                  next === "municipal"
                    ? "Swapped to Municipal Command 🛡️ (Demo mode)"
                    : "Swapped to Citizen Desk 🏡 (Demo mode)"
                );
                setTimeout(() => setRoleToast(null), 3500);
              }}
              className={`flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-lg transition-all border ${
                userRole === "municipal"
                  ? "bg-gradient-to-r from-indigo-700 to-indigo-800 border-indigo-500/50 text-indigo-200 hover:from-indigo-600 hover:to-indigo-700 shadow-[0_2px_10px_rgba(99,102,241,0.25)]"
                  : "bg-slate-800/80 border-slate-700 text-slate-300 hover:bg-slate-700 hover:text-white"
              }`}
              title="Demo: Instantly swap between Citizen and Municipal view"
            >
              <Shield size={13} />
              <span className="hidden sm:inline">Role:</span> {userRole === "municipal" ? "Municipal" : "Citizen"}
            </button>

            {userUid ? (
              <div className="flex items-center gap-2 bg-slate-900/60 p-1.5 pr-3 rounded-xl border border-slate-800">
                <div className={`w-7 h-7 rounded-lg border flex items-center justify-center text-xs font-bold ${
                  userRole === "municipal"
                    ? "bg-indigo-950 border-indigo-500 text-indigo-300"
                    : "bg-teal-950 border-teal-600 text-teal-300"
                }`}>
                  {currentUser.slice(0, 2).toUpperCase()}
                </div>
                <div>
                  <div className="text-[8px] font-mono text-slate-400 uppercase">{userRole === "municipal" ? "Authority" : "Responder"}</div>
                  <div className="text-xs text-slate-100 font-semibold font-mono">{currentUser}</div>
                </div>
                <button
                  onClick={async () => {
                    if (userUid?.startsWith("local-")) {
                      clearLocalSession();
                      setUserUid(null); setUserEmail(null);
                      setCurrentUser("Guest User"); setUserRole("citizen"); setActiveTab("citizen");
                    } else {
                      await signOut(auth);
                    }
                  }}
                  className="ml-1 bg-slate-800 border border-slate-700 hover:border-red-500/50 hover:bg-red-950/20 rounded px-2 py-1 font-mono text-[9px] text-slate-400 hover:text-red-400 transition-all"
                >
                  Sign out
                </button>
              </div>
            ) : (
              <button
                onClick={() => setIsAuthModalOpen(true)}
                className="flex items-center gap-1.5 bg-slate-800 border border-slate-700 hover:bg-slate-700 text-slate-200 text-xs font-semibold px-3 py-2 rounded-lg transition-colors"
              >
                <User size={13} />
                Sign in
              </button>
            )}
          </div>
        </div>
      </header>

      {/* ── TAB BAR ───────────────────────────────────────────────────────── */}
      <div className="bg-[#0B1120]/95 border-b border-slate-800/60 px-4 py-2 flex justify-center backdrop-blur-sm">
        <div className="bg-slate-900/80 p-1 rounded-xl border border-slate-700/50 flex gap-1 max-w-sm w-full shadow-inner">
          <button
            onClick={() => setActiveTab("citizen")}
            className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-all flex items-center justify-center gap-1.5 ${
              activeTab === "citizen"
                ? "bg-gradient-to-r from-teal-600 to-teal-700 text-white shadow-md shadow-teal-900/50 border border-teal-500/30"
                : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/60"
            }`}
          >
            <Activity size={13} />
            Citizen Desk
          </button>
          {userRole === "municipal" && (
            <button
              onClick={() => setActiveTab("municipal")}
              className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-all flex items-center justify-center gap-1.5 ${
                activeTab === "municipal"
                  ? "bg-gradient-to-r from-indigo-600 to-indigo-700 text-white shadow-md shadow-indigo-900/50 border border-indigo-500/30"
                  : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/60"
              }`}
            >
              <Cpu size={13} />
              Municipal Core
              {activeTab !== "municipal" && (
                <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 animate-pulse" />
              )}
            </button>
          )}
        </div>
      </div>

      {/* ── MAIN CONTENT ──────────────────────────────────────────────────── */}
      <main className="flex-1 p-4 max-w-7xl mx-auto w-full grid grid-cols-1 lg:grid-cols-12 gap-4 bg-[#F8FAFC] rounded-t-2xl mt-0">

        {/* Mobile View Segmented Switcher */}
        <div className="lg:hidden col-span-1 flex bg-slate-200/50 dark:bg-slate-800/40 p-1 rounded-xl border border-slate-355/40 dark:border-slate-800/60 shadow-inner w-full mb-1">
          {[
            { id: "list", label: activeTab === "citizen" ? "Reports" : "Command Queue" },
            { id: "map", label: activeTab === "citizen" ? "Interactive Map" : "Command Panel" },
            { id: "leaderboard", label: "Leaderboard" }
          ].map((sec) => (
            <button
              key={sec.id}
              onClick={() => setMobileActiveSection(sec.id as any)}
              className={`flex-grow py-2 text-[10px] font-bold rounded-lg transition-all text-center cursor-pointer ${
                mobileActiveSection === sec.id
                  ? "bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 shadow-sm border border-slate-200 dark:border-slate-800"
                  : "text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200"
              }`}
            >
              {sec.label}
            </button>
          ))}
        </div>

        {/* LEFT: Issue List (3 cols) */}
        <div className={`lg:col-span-3 flex flex-col gap-3 ${mobileActiveSection === "list" ? "flex" : "hidden lg:flex"}`}>
          <div className="flex items-center justify-between">
            {activeTab === "citizen" ? (
              <div className="flex bg-slate-100 p-0.5 rounded-lg border border-slate-250 text-[10px] font-semibold">
                <button
                  onClick={() => setCitizenViewMode("all")}
                  className={`px-2 py-1 rounded-md transition-all cursor-pointer ${
                    citizenViewMode === "all"
                      ? "bg-white text-slate-900 shadow-sm font-bold border border-slate-200"
                      : "text-slate-500 hover:text-slate-700"
                  }`}
                >
                  All Reports
                </button>
                <button
                  onClick={() => setCitizenViewMode("my-reports")}
                  className={`px-2 py-1 rounded-md transition-all cursor-pointer ${
                    citizenViewMode === "my-reports"
                      ? "bg-white text-slate-900 shadow-sm font-bold border border-slate-200"
                      : "text-slate-500 hover:text-slate-700"
                  }`}
                >
                  My Reports
                </button>
              </div>
            ) : (
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                Queue
              </span>
            )}
            <span className="text-[10px] bg-white border border-slate-200 text-slate-600 px-2 py-0.5 rounded font-mono">
              {filteredIssues.length}
            </span>
          </div>

          <div className="bg-white border border-slate-200 p-3 rounded-2xl shadow-sm flex flex-col gap-3 flex-1">
            {/* Category filters */}
            <div className="grid grid-cols-3 gap-1 bg-slate-100 p-1 rounded-lg">
              {["all", "pothole", "water leak", "garbage", "streetlight", "flooding"].map((cat) => (
                <button
                  key={cat}
                  onClick={() => setCategoryFilter(cat)}
                  className={`py-1.5 text-[9px] font-semibold uppercase rounded-md transition-all ${
                    categoryFilter === cat
                      ? "bg-white text-teal-700 border border-slate-200 shadow-sm"
                      : "text-slate-500 hover:text-slate-700"
                  }`}
                >
                  {cat === "all" ? "All" : cat === "water leak" ? "Water" : cat.slice(0, 8)}
                </button>
              ))}
            </div>

            {/* Sort */}
            <div className="flex items-center gap-1.5">
              <SlidersHorizontal size={11} className="text-slate-400 flex-shrink-0" />
              <select
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value as any)}
                className="flex-1 bg-white border border-slate-200 rounded text-[10px] px-2 py-1 text-slate-600 focus:outline-none focus:border-teal-500 font-mono"
              >
                <option value="newest">Newest first</option>
                <option value="oldest">Oldest first</option>
                <option value="priority">Highest priority</option>
                <option value="longest-pending">Longest pending</option>
                <option value="shortest-resolution">Fastest resolved</option>
                <option value="category">Category</option>
              </select>
            </div>

            {/* Issue list */}
            <div className="space-y-2 max-h-[520px] overflow-y-auto flex-1 pr-0.5">
              {filteredIssues.length > 0 ? (
                filteredIssues.map((issue) => {
                  const isSelected = selectedIssueId === issue.id;
                  const isDupe = !!issue.duplicateOf;
                  return (
                    <div
                      key={issue.id}
                      onClick={() => setSelectedIssueId(issue.id)}
                      className={`p-3 rounded-xl border cursor-pointer transition-all duration-150 ${getCategoryBorder(issue.category)} ${
                        isSelected
                          ? "bg-slate-50 border-teal-400 shadow ring-1 ring-teal-100"
                          : "bg-white border-slate-200 hover:border-slate-300 hover:shadow"
                      } ${isDupe ? "opacity-50" : ""}`}
                    >
                      <div className="flex justify-between items-start gap-1 mb-1.5">
                        <span className="font-mono text-[9px] text-slate-400">#{issue.id.slice(-6)}</span>
                        <span className={`text-[8px] font-semibold px-1.5 py-0.5 rounded border uppercase ${getStatusStyle(isDupe ? "reported" : issue.status)}`}>
                          {isDupe ? "DUPE" : issue.status}
                        </span>
                      </div>
                      <h4 className="text-xs font-semibold text-slate-800 line-clamp-1 leading-snug">{issue.title}</h4>
                      <p className="text-[10px] text-slate-500 line-clamp-1 mt-0.5">{issue.address}</p>
                      <div className="flex justify-between items-center mt-2 pt-2 border-t border-slate-100 text-[9px] font-mono text-slate-400">
                        <span>{issue.reporterName.split(" ")[0]}</span>
                        {issue.urgencyScore > 0 && !isDupe && (
                          <span className={`font-bold px-1.5 py-0.5 rounded ${issue.urgencyScore >= 8 ? "bg-red-50 text-red-600" : "bg-amber-50 text-amber-600"}`}>
                            P{issue.urgencyScore}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })
              ) : (
                <div className="text-center py-8 border border-dashed border-slate-200 rounded-lg">
                  <AlertOctagon size={20} className="text-slate-300 mx-auto mb-1.5" />
                  <span className="text-xs text-slate-400">No reports found</span>
                </div>
              )}
            </div>

            {/* Submit / Action buttons */}
            <div className="flex gap-2 mt-1">
              <button
                onClick={() => { setPinCoordinates(null); setShowComplaintModal(true); }}
                className="flex-grow py-2.5 text-xs font-semibold bg-teal-600 hover:bg-teal-700 text-white rounded-xl flex items-center justify-center gap-1.5 transition-colors shadow-sm border border-teal-700 cursor-pointer"
              >
                <PlusCircle size={14} />
                New Report
              </button>
              {activeTab === "citizen" && citizenViewMode === "my-reports" && filteredIssues.length > 0 && (
                <button
                  onClick={() => exportComplaintsPdf(filteredIssues)}
                  disabled={isExportingPdf}
                  className="px-3 py-2.5 text-xs font-semibold bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 rounded-xl flex items-center justify-center gap-1.5 transition-colors shadow-sm cursor-pointer"
                  title="Export my reports to PDF"
                >
                  <Download size={14} />
                  {isExportingPdf ? "…" : "Export"}
                </button>
              )}
            </div>
          </div>
        </div>

        {/* CENTER: Map / Municipal Dashboard (6 cols) */}
        <div className={`lg:col-span-6 flex flex-col gap-4 ${mobileActiveSection === "map" ? "flex" : "hidden lg:flex"}`}>

          {/* CITIZEN VIEW */}
          {activeTab === "citizen" && (
            <>
              {/* Stats row */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  { label: "Total Reports", value: issues.length, color: "border-t-blue-500", text: "text-slate-800" },
                  { label: "Resolved", value: stats.totalResolved, color: "border-t-emerald-500", text: "text-emerald-700" },
                  { label: "Responders", value: stats.activeVolunteers, color: "border-t-cyan-500", text: "text-blue-700" },
                  { label: "Pending", value: stats.activeMissions, color: "border-t-amber-500", text: "text-amber-700" },
                ].map((s) => (
                  <div key={s.label} className={`bg-white border-t-4 ${s.color} border-x border-b border-slate-200 p-3.5 rounded-xl shadow-sm`}>
                    <div className="text-[9px] text-slate-400 uppercase font-semibold tracking-wider">{s.label}</div>
                    <div className={`text-xl font-bold mt-1.5 font-display ${s.text}`}>
                      <AnimatedCounter value={s.value} />
                    </div>
                  </div>
                ))}
              </div>

              {/* Map — full height, always visible */}
              <div className="flex-1">
                <MapComponent
                  issues={issues}
                  selectedIssueId={selectedIssueId}
                  onSelectIssue={setSelectedIssueId}
                  onSetCoordinates={handleSetCoordinates}
                  pinCoordinates={pinCoordinates ? { lat: pinCoordinates.lat, lng: pinCoordinates.lng } : null}
                />
              </div>
            </>
          )}

          {/* MUNICIPAL VIEW */}
          {activeTab === "municipal" && (
            <div className="bg-white border border-slate-200 rounded-2xl shadow-sm flex flex-col text-[#1e293b]">

              {/* Header */}
              <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <Shield className="text-indigo-600" size={20} />
                  <div>
                    <h3 className="text-sm font-bold text-slate-900 tracking-tight">Municipal Command Centre</h3>
                    <p className="text-[10px] text-slate-500">Government Portal — Administrative Operations</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="bg-indigo-50 border border-indigo-200 text-indigo-700 text-[8px] font-semibold px-2 py-0.5 rounded uppercase">
                    Authorized
                  </span>
                  <span className="text-[9px] text-emerald-600 font-semibold flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping" />
                    Online
                  </span>
                </div>
              </div>

              <div className="p-5 space-y-5 overflow-y-auto max-h-[calc(100vh-200px)]">

                {/* KPIs */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                  {[
                    { label: "Open Backlog", value: issues.filter(i => i.status !== "resolved").length, sub: "active issues" },
                    { label: "Resolution Rate", value: `${Math.round((stats.totalResolved / Math.max(issues.length, 1)) * 100)}%`, sub: "AI-assisted" },
                    { label: "Dispatched", value: issues.filter(i => i.status === "coordinated" || i.status === "resolving").length, sub: "in progress" },
                    { label: "City Health", value: "88.4", sub: "/ 100 — Stable" },
                  ].map((k) => (
                    <div key={k.label} className="bg-slate-50 border border-slate-200 p-3 rounded-lg">
                      <div className="text-[9px] text-slate-400 uppercase font-semibold">{k.label}</div>
                      <div className="text-base font-bold text-slate-800 mt-1">{k.value}</div>
                      <div className="text-[9px] text-slate-400 mt-0.5">{k.sub}</div>
                    </div>
                  ))}
                </div>

                {/* AI recommendation */}
                {issues.filter(i => i.status !== "resolved").sort((a, b) => b.urgencyScore - a.urgencyScore).slice(0, 1).map((topIssue) => (
                  <div key={topIssue.id} className="bg-amber-50 border border-amber-200 rounded-lg p-3.5 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[9px] font-semibold text-amber-800 uppercase flex items-center gap-1">
                        <Cpu size={11} className="text-amber-600" />
                        Highest Priority — Recommended Next Action
                      </span>
                      <button onClick={() => setShowAIReasoning(!showAIReasoning)} className="text-[9px] text-amber-700 underline">
                        {showAIReasoning ? "Hide" : "Show"} AI reasoning
                      </button>
                    </div>
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="text-xs font-semibold text-slate-800">{topIssue.title}</div>
                        <div className="text-[10px] text-slate-500 mt-0.5">📍 {topIssue.address}</div>
                      </div>
                      <div className="flex gap-1.5 flex-shrink-0">
                        <span className="bg-red-50 text-red-700 text-[9px] border border-red-200 px-2 py-0.5 rounded font-semibold">
                          P{topIssue.urgencyScore}/10
                        </span>
                        <button
                          onClick={() => { handleUpdateStatus(topIssue.id, "coordinated"); setRoleToast(`Dispatched: ${topIssue.title}`); setTimeout(() => setRoleToast(null), 3000); }}
                          className="px-2.5 py-1 text-[9px] font-semibold bg-amber-500 hover:bg-amber-600 text-white rounded border border-amber-600"
                        >
                          Dispatch
                        </button>
                      </div>
                    </div>
                    {showAIReasoning && topIssue.prioritizerReason && (
                      <div className="bg-white p-2.5 rounded border border-amber-200 text-[10px] text-slate-600 border-l-4 border-l-amber-400">
                        <strong>AI Analysis:</strong> {topIssue.prioritizerReason}
                      </div>
                    )}
                  </div>
                ))}

                {/* Filters + sort */}
                <div className="flex flex-wrap gap-2 items-center">
                  <div className="relative">
                    <Search className="absolute left-2 top-1.5 h-3 w-3 text-slate-400" />
                    <input
                      type="text"
                      placeholder="Search…"
                      value={muniSearch}
                      onChange={(e) => setMuniSearch(e.target.value)}
                      className="pl-6 bg-white border border-slate-300 rounded px-2 py-1 text-[10px] focus:outline-none focus:border-indigo-400 max-w-[130px]"
                    />
                  </div>
                  {[
                    { label: "Category", value: muniCategoryFilter, setter: setMuniCategoryFilter, options: [["all","All Categories"],["pothole","Pothole"],["water leak","Water Leak"],["garbage","Garbage"],["streetlight","Streetlight"],["flooding","Flooding"]] },
                    { label: "Status", value: muniStatusFilter, setter: setMuniStatusFilter, options: [["all","All Statuses"],["reported","Reported"],["verified","Verified"],["prioritized","Prioritized"],["coordinated","Coordinated"],["resolving","Resolving"],["resolved","Resolved"]] },
                    { label: "Zone", value: muniZoneFilter, setter: setMuniZoneFilter, options: [["all","All Zones"], ...availableZones.map(z => [z, z])] as [string,string][] },
                    { label: "Sort", value: muniSort, setter: setMuniSort, options: [["newest","Newest"],["oldest","Oldest"],["longest-pending","Longest Pending"],["shortest-resolution","Fastest Resolved"],["priority","Highest Priority"],["category","Category"],["location","Location"]] },
                  ].map((f) => (
                    <select key={f.label} value={f.value} onChange={(e) => f.setter(e.target.value as any)}
                      className="bg-white border border-slate-300 rounded px-2 py-1 text-[10px] focus:outline-none focus:border-indigo-400">
                      {f.options.map(([val, label]) => <option key={val} value={val}>{label}</option>)}
                    </select>
                  ))}
                </div>

                {/* Table */}
                <div className="overflow-x-auto border border-slate-200 rounded-xl">
                  <table className="w-full text-left text-[11px] border-collapse">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-[9px] text-slate-400 uppercase font-semibold">
                        <th className="p-2.5 w-6 text-center">
                          <button type="button" onClick={() => {
                            if (selectedMuniIssues.length === municipalIssues.length) setSelectedMuniIssues([]);
                            else setSelectedMuniIssues(municipalIssues.map(i => i.id));
                          }}><CheckSquare size={13} className="text-slate-400" /></button>
                        </th>
                        <th className="p-2.5">Title / Category</th>
                        <th className="p-2.5">Location</th>
                        <th className="p-2.5 text-center">Priority</th>
                        <th className="p-2.5 text-center">Status</th>
                        <th className="p-2.5 text-center">Confidence</th>
                        <th className="p-2.5 text-center">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white">
                      {municipalIssues.map((ticket) => (
                        <tr key={ticket.id} className={`hover:bg-slate-50 transition-colors ${selectedMuniIssues.includes(ticket.id) ? "bg-indigo-50/30" : ""}`}>
                          <td className="p-2.5 text-center">
                            <button type="button" onClick={() => {
                              if (selectedMuniIssues.includes(ticket.id)) setSelectedMuniIssues(selectedMuniIssues.filter(id => id !== ticket.id));
                              else setSelectedMuniIssues([...selectedMuniIssues, ticket.id]);
                            }}>
                              {selectedMuniIssues.includes(ticket.id)
                                ? <CheckSquare size={13} className="text-indigo-600" />
                                : <Square size={13} className="text-slate-300" />}
                            </button>
                          </td>
                          <td className="p-2.5">
                            <span className="text-[8px] bg-slate-100 text-slate-500 font-semibold px-1.5 py-0.5 rounded uppercase block w-max mb-1">{ticket.category}</span>
                            <span className="font-medium text-slate-800 line-clamp-1">{ticket.title}</span>
                          </td>
                          <td className="p-2.5 text-slate-500 text-[10px] max-w-[150px] line-clamp-1" title={ticket.address}>{ticket.address}</td>
                          <td className="p-2.5 text-center">
                            <span className={`px-2 py-0.5 rounded text-[9px] font-semibold ${ticket.urgencyScore >= 8 ? "bg-red-50 text-red-700" : ticket.urgencyScore >= 5 ? "bg-amber-50 text-amber-700" : "bg-slate-50 text-slate-600"}`}>
                              {ticket.urgencyScore}/10
                            </span>
                          </td>
                          <td className="p-2.5 text-center">
                            <span className={`px-2 py-0.5 rounded-full border text-[9px] font-semibold uppercase ${getStatusStyle(ticket.status)}`}>{ticket.status}</span>
                          </td>
                          <td className="p-2.5 text-center text-[10px] font-semibold text-slate-500">
                            {ticket.verificationConfidence ? `${Math.round(Number(ticket.verificationConfidence) <= 1 ? ticket.verificationConfidence * 100 : ticket.verificationConfidence)}%` : "85%"}
                          </td>
                          <td className="p-2.5 text-center">
                            <button onClick={() => setSelectedIssueId(ticket.id)} className="px-2 py-1 text-[10px] bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded text-slate-700">
                              View
                            </button>
                          </td>
                        </tr>
                      ))}
                      {municipalIssues.length === 0 && (
                        <tr><td colSpan={7} className="p-6 text-center text-slate-400 text-xs">No issues match the current filters.</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Bulk actions */}
                <AnimatePresence>
                  {selectedMuniIssues.length > 0 && (
                    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8 }}
                      className="bg-slate-900 border border-slate-700 text-white p-3.5 rounded-xl flex flex-wrap justify-between items-center gap-3">
                      <span className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
                        <CheckSquare size={14} className="text-indigo-400" />
                        {selectedMuniIssues.length} selected
                      </span>
                      <div className="flex gap-2 flex-wrap">
                        <select defaultValue="" onChange={async (e) => {
                          const s = e.target.value; if (!s) return;
                          for (const id of selectedMuniIssues) await handleUpdateStatus(id, s);
                          setSelectedMuniIssues([]); setRoleToast(`Status set to ${s}.`); setTimeout(() => setRoleToast(null), 3000);
                        }} className="bg-slate-800 text-white text-[10px] border border-slate-700 rounded p-1 focus:outline-none">
                          <option value="" disabled>Set Status…</option>
                          {["reported","verified","prioritized","coordinated","resolving","resolved"].map(s => <option key={s} value={s}>{s}</option>)}
                        </select>
                        <button onClick={() => exportComplaintsPdf(issues.filter(i => selectedMuniIssues.includes(i.id)))} disabled={isExportingPdf}
                          className="px-3 py-1 text-[10px] font-semibold bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-600 text-white rounded">
                          Export PDF
                        </button>
                        <button onClick={() => setSelectedMuniIssues([])} className="px-2 py-1 text-[10px] text-slate-400 hover:text-white">Clear</button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Export / Analytics panel */}
                <div className="border border-slate-200 rounded-xl overflow-hidden">
                  <button onClick={() => setShowReportPanel(!showReportPanel)}
                    className="w-full bg-slate-50 px-4 py-3 flex justify-between items-center text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors">
                    <span className="flex items-center gap-2"><FileText size={14} className="text-indigo-500" /> Export Analytics Report (PDF)</span>
                    <ChevronDown size={14} className={`text-slate-400 transition-transform ${showReportPanel ? "rotate-180" : ""}`} />
                  </button>
                  {showReportPanel && (
                    <div className="p-4 bg-white border-t border-slate-200 space-y-3">
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        <div>
                          <label className="text-[9px] font-semibold text-slate-500 block mb-1 uppercase">Period</label>
                          <select value={reportPeriod} onChange={(e) => setReportPeriod(e.target.value)}
                            className="w-full bg-white border border-slate-300 rounded px-2 py-1.5 text-[10px] focus:outline-none focus:border-indigo-400">
                            <option value="7">Last 7 days</option>
                            <option value="30">Last 30 days</option>
                            <option value="90">Last 90 days</option>
                            <option value="custom">Custom range</option>
                          </select>
                        </div>
                        <div>
                          <label className="text-[9px] font-semibold text-slate-500 block mb-1 uppercase">Category</label>
                          <select value={reportCategory} onChange={(e) => setReportCategory(e.target.value)}
                            className="w-full bg-white border border-slate-300 rounded px-2 py-1.5 text-[10px] focus:outline-none focus:border-indigo-400">
                            <option value="all">All</option>
                            <option value="pothole">Pothole</option>
                            <option value="water leak">Water Leak</option>
                            <option value="garbage">Garbage</option>
                            <option value="streetlight">Streetlight</option>
                            <option value="flooding">Flooding</option>
                          </select>
                        </div>
                        <div>
                          <label className="text-[9px] font-semibold text-slate-500 block mb-1 uppercase">Zone</label>
                          <select value={reportZone} onChange={(e) => setReportZone(e.target.value)}
                            className="w-full bg-white border border-slate-300 rounded px-2 py-1.5 text-[10px] focus:outline-none focus:border-indigo-400">
                            <option value="all">All Zones</option>
                            {availableZones.map(z => <option key={z} value={z}>{z}</option>)}
                          </select>
                        </div>
                        <div className="flex flex-col justify-end">
                          <button onClick={() => exportComplaintsPdf()} disabled={isExportingPdf}
                            className="w-full py-1.5 text-[10px] font-semibold bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 text-white rounded flex items-center justify-center gap-1 transition-colors">
                            <Download size={12} />
                            {isExportingPdf ? "Generating…" : `Export (${reportIssues.length})`}
                          </button>
                        </div>
                      </div>
                      {reportPeriod === "custom" && (
                        <div className="grid grid-cols-2 gap-2">
                          <div>
                            <label className="text-[9px] font-semibold text-slate-500 block mb-1">From</label>
                            <input type="date" value={reportFrom} onChange={(e) => setReportFrom(e.target.value)}
                              className="w-full border border-slate-300 rounded px-2 py-1 text-[10px] focus:outline-none focus:border-indigo-400" />
                          </div>
                          <div>
                            <label className="text-[9px] font-semibold text-slate-500 block mb-1">To</label>
                            <input type="date" value={reportTo} onChange={(e) => setReportTo(e.target.value)}
                              className="w-full border border-slate-300 rounded px-2 py-1 text-[10px] focus:outline-none focus:border-indigo-400" />
                          </div>
                        </div>
                      )}
                      <p className="text-[9px] text-slate-400">
                        {reportIssues.length} issues match · {reportIssues.filter(i => i.status === "resolved").length} resolved · {reportIssues.filter(i => i.status !== "resolved").length} open
                      </p>
                    </div>
                  )}
                </div>

              </div>
            </div>
          )}

          {/* Agent Status Panel — visible in both tabs when issue is selected */}
          <AgentStatusView issue={selectedIssue} />

        </div>

        {/* RIGHT: Leaderboard / challenges (3 cols) */}
        <div className={`lg:col-span-3 flex flex-col gap-4 ${mobileActiveSection === "leaderboard" ? "flex" : "hidden lg:flex"}`}>
          <LeaderboardView
            leaderboard={leaderboard}
            challenges={challenges}
            currentUser={currentUser}
          />
        </div>

      </main>

      {/* ── MODALS ────────────────────────────────────────────────────────── */}

      {/* Complaint Form Modal */}
      <AnimatePresence>
        {showComplaintModal && (
          <ComplaintFormModal
            isOpen={showComplaintModal}
            onClose={() => { setShowComplaintModal(false); setPinCoordinates(null); }}
            onSubmit={handleSubmitComplaint}
            currentUser={currentUser}
            defaultLat={pinCoordinates?.lat}
            defaultLng={pinCoordinates?.lng}
            defaultAddress={pinCoordinates?.address || ""}
            allIssues={issues}
            onSelectPossibleDuplicate={(id) => { setSelectedIssueId(id); setShowComplaintModal(false); }}
          />
        )}
      </AnimatePresence>

      {/* Issue Details Modal */}
      <AnimatePresence>
        {selectedIssueId && selectedIssue && (
          <IssueDetailsModal
            issue={selectedIssue}
            onClose={() => setSelectedIssueId(null)}
            onVolunteer={handleVolunteer}
            onResolve={handleResolve}
            currentUser={currentUser}
            onUpdateStatus={handleUpdateStatus}
            allIssues={issues}
            onMarkDuplicate={handleMarkDuplicate}
            currentUserRole={userRole}
          />
        )}
      </AnimatePresence>

      {/* Success Modal after submission */}
      <AnimatePresence>
        {justSubmittedIssue && (
          <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
            <motion.div initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white border border-slate-200 rounded-2xl max-w-sm w-full p-6 shadow-xl space-y-4">
              <div className="text-center space-y-2">
                <div className="w-12 h-12 rounded-full bg-emerald-100 flex items-center justify-center mx-auto">
                  <CheckCircle size={24} className="text-emerald-600" />
                </div>
                <h3 className="text-sm font-bold text-slate-800">Complaint Submitted</h3>
                <p className="text-xs text-slate-500">
                  Ticket <strong className="font-mono text-slate-700">#{justSubmittedIssue.id.slice(-6)}</strong> has been registered and is being processed by the AI pipeline.
                </p>
              </div>
              <div className="bg-slate-50 border border-slate-200 p-3 rounded-lg space-y-1.5 text-[10px] font-mono text-slate-600">
                <div className="font-semibold text-slate-700 text-[9px] uppercase mb-1">AI Processing Pipeline</div>
                {["Reporter: Standardizing input", "Verifier: Checking for duplicates", "Prioritizer: Assessing urgency"].map(step => (
                  <div key={step} className="flex items-center gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-teal-500 animate-pulse" />
                    {step}
                  </div>
                ))}
              </div>
              <button
                onClick={() => setJustSubmittedIssue(null)}
                className="w-full py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-sm font-semibold transition-colors"
              >
                Track Progress
              </button>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Auth Modal */}
      <AnimatePresence>
        {isAuthModalOpen && (
          <AuthModal
            isOpen={isAuthModalOpen}
            onClose={() => setIsAuthModalOpen(false)}
            onAuthSuccess={(userName, email, uid, role, isSignUp, source) => {
              setCurrentUser(userName);
              setUserEmail(email);
              setUserUid(uid);
              setUserRole(role);
              setActiveTab(role);
              setAuthReady(true);
              const msg = isSignUp
                ? `Account created${source === "local" ? " (local mode)" : ""}.`
                : `Signed in as ${userName}${source === "local" ? " (local mode)" : ""}.`;
              setRoleToast(msg);
              setTimeout(() => setRoleToast(null), 4000);
              fetchData();
            }}
          />
        )}
      </AnimatePresence>

      {/* Toast */}
      <AnimatePresence>
        {roleToast && (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 20 }}
            className="fixed bottom-4 left-4 z-50 bg-slate-900 text-slate-100 border border-slate-700 px-4 py-2.5 rounded-lg shadow-xl text-xs font-mono flex items-center gap-2">
            <Sparkles size={13} className="text-teal-400" />
            {roleToast}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Footer */}
      <footer className="bg-[#0f172a] border-t border-slate-800 py-4 px-4 text-center text-slate-400 font-mono text-xs mt-auto">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row justify-between items-center gap-2">
          <span>FixMyArea — Civic Issue Reporting Platform</span>
          <span>AI-Powered by Gemini • June 2026</span>
        </div>
      </footer>

    </div>
  );
}
