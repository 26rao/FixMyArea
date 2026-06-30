import React, { useState } from "react";
import { X, PlusCircle, MapPin, Volume2, UploadCloud, Send, AlertTriangle } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { Issue } from "../types";

interface ComplaintFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: {
    title: string;
    description: string;
    category: string;
    address: string;
    lat: number | null;
    lng: number | null;
    image?: string | null;
    reporterName: string;
  }) => Promise<void>;
  currentUser: string;
  defaultLat?: number | null;
  defaultLng?: number | null;
  defaultAddress?: string;
  allIssues?: Issue[];
  onSelectPossibleDuplicate?: (id: string) => void;
}

const PHOTO_TEMPLATES = [
  { id: "pothole_cracked", label: "Pothole (Deep Crack)", category: "pothole", icon: "🔴" },
  { id: "leak_gushing", label: "Pipe Leak", category: "water leak", icon: "💧" },
  { id: "dump_waste", label: "Illegal Dump", category: "garbage", icon: "🗑️" },
  { id: "light_flicker", label: "Streetlight Out", category: "streetlight", icon: "💡" },
];

const TEMPLATE_PREFILLS: Record<string, { title: string; description: string }> = {
  pothole_cracked: {
    title: "Deep asphalt pothole on main avenue",
    description: "A very deep structural pothole which is damaging vehicle wheels and causing cars to swerve in high-speed zones.",
  },
  leak_gushing: {
    title: "Water pipeline burst causing street pooling",
    description: "Hundreds of gallons of drinking water are being wasted due to a ruptured underground municipal valve.",
  },
  dump_waste: {
    title: "Hazardous drywall and electronic dumping",
    description: "Sidewalk blocked completely by illegal dump containing computer cathode tubes and toxic chemical materials.",
  },
  light_flicker: {
    title: "Total streetlight failure near crosswalk",
    description: "Crosswalk light has been flickering and is now completely out, rendering crossings highly insecure.",
  },
};

export default function ComplaintFormModal({
  isOpen,
  onClose,
  onSubmit,
  currentUser,
  defaultLat,
  defaultLng,
  defaultAddress = "",
  allIssues = [],
  onSelectPossibleDuplicate,
}: ComplaintFormModalProps) {
  const [formTitle, setFormTitle] = useState("");
  const [formDescription, setFormDescription] = useState("");
  const [formCategory, setFormCategory] = useState("pothole");
  const [formAddress, setFormAddress] = useState(defaultAddress);
  const [formImageTemplate, setFormImageTemplate] = useState<string | null>(null);
  const [customImageBase64, setCustomImageBase64] = useState<string | null>(null);
  const [customImageName, setCustomImageName] = useState("");
  const [isRecordingVoice, setIsRecordingVoice] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);

  const possibleDuplicates = React.useMemo(() => {
    if (!allIssues || allIssues.length === 0 || !formCategory) return [];

    return allIssues.filter((issue) => {
      // Must NOT be resolved, and must be same category
      if (issue.status === "resolved" || issue.category !== formCategory) return false;

      // Check distance if both have coordinates
      if (defaultLat != null && defaultLng != null && issue.lat != null && issue.lng != null) {
        const getDistanceMeters = (lat1: number, lon1: number, lat2: number, lon2: number) => {
          const R = 6371e3; // metres
          const phi1 = lat1 * Math.PI / 180;
          const phi2 = lat2 * Math.PI / 180;
          const deltaPhi = (lat2 - lat1) * Math.PI / 180;
          const deltaLambda = (lon2 - lon1) * Math.PI / 180;
          const a = Math.sin(deltaPhi / 2) * Math.sin(deltaPhi / 2) +
                    Math.cos(phi1) * Math.cos(phi2) *
                    Math.sin(deltaLambda / 2) * Math.sin(deltaLambda / 2);
          const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
          return R * c;
        };
        const distance = getDistanceMeters(defaultLat, defaultLng, issue.lat, issue.lng);
        if (distance < 200) return true; // within 200m
      }

      // Keyword similarity check as fallback
      if (formTitle.trim().length > 3) {
        const titleWords1 = formTitle.toLowerCase().split(/\s+/).filter(w => w.length > 3);
        const titleWords2 = issue.title.toLowerCase().split(/\s+/).filter(w => w.length > 3);
        const commonWords = titleWords1.filter(w => titleWords2.includes(w));
        if (commonWords.length >= 2) return true;
      }

      return false;
    });
  }, [allIssues, formCategory, formTitle, defaultLat, defaultLng]);

  if (!isOpen) return null;

  const handleSelectTemplate = (tpl: typeof PHOTO_TEMPLATES[0]) => {
    setFormImageTemplate(tpl.id);
    setFormCategory(tpl.category);
    const prefill = TEMPLATE_PREFILLS[tpl.id];
    if (prefill) {
      setFormTitle(prefill.title);
      setFormDescription(prefill.description);
    }
    setCustomImageBase64(null);
    setCustomImageName("");
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCustomImageName(file.name);
    const reader = new FileReader();
    reader.onloadend = () => {
      setCustomImageBase64(reader.result as string);
      setFormImageTemplate(null);
    };
    reader.readAsDataURL(file);
  };

  const triggerVoiceInput = () => {
    setVoiceError(null);
    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (!SpeechRecognition) {
      // Simulation fallback
      setIsRecordingVoice(true);
      setTimeout(() => {
        setFormTitle("Gushing Water Meter Leak");
        setFormDescription(
          "Severe pressurized water leak gushing out of cracked asphalt pipe near the sidewalk. Wasting significant amounts of water."
        );
        setFormCategory("water leak");
        setIsRecordingVoice(false);
      }, 2200);
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.lang = "en-US";

    recognition.onstart = () => setIsRecordingVoice(true);
    recognition.onend = () => setIsRecordingVoice(false);
    recognition.onerror = () => {
      setIsRecordingVoice(false);
      setVoiceError("Microphone access was denied. Please enable microphone permissions and try again.");
    };
    recognition.onresult = (event: any) => {
      const transcript = event.results[0][0].transcript;
      if (!transcript) return;
      setFormDescription(transcript);
      const lower = transcript.toLowerCase();
      if (lower.includes("water") || lower.includes("leak") || lower.includes("pipe")) {
        setFormCategory("water leak");
        setFormTitle("Reported Sidewalk Water Leak");
      } else if (lower.includes("pothole") || lower.includes("crack") || lower.includes("hole")) {
        setFormCategory("pothole");
        setFormTitle("Road Pothole & Asphalt Hazard");
      } else if (lower.includes("garbage") || lower.includes("dump") || lower.includes("trash")) {
        setFormCategory("garbage");
        setFormTitle("Street Litter & Debris");
      } else if (lower.includes("light") || lower.includes("dark") || lower.includes("outage")) {
        setFormCategory("streetlight");
        setFormTitle("Streetlight Failure");
      } else if (lower.includes("flood") || lower.includes("drain")) {
        setFormCategory("flooding");
        setFormTitle("Clogged Drain / Flooding");
      } else {
        setFormTitle("Voice Transcribed Report");
      }
    };
    recognition.start();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle || !formDescription) return;
    setIsSubmitting(true);
    try {
      await onSubmit({
        title: formTitle,
        description: formDescription,
        category: formCategory,
        address: formAddress || "San Francisco, CA",
        lat: defaultLat ?? null,
        lng: defaultLng ?? null,
        image: customImageBase64 || formImageTemplate || null,
        reporterName: currentUser,
      });
      // Reset form
      setFormTitle("");
      setFormDescription("");
      setFormCategory("pothole");
      setFormAddress(defaultAddress);
      setFormImageTemplate(null);
      setCustomImageBase64(null);
      setCustomImageName("");
      onClose();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <motion.div
        initial={{ scale: 0.96, opacity: 0, y: 8 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        exit={{ scale: 0.96, opacity: 0, y: 8 }}
        className="bg-white border border-slate-200 rounded-2xl w-full max-w-2xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="bg-slate-50 border-b border-slate-200 px-6 py-4 flex justify-between items-center flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-teal-600 flex items-center justify-center">
              <PlusCircle size={18} className="text-white" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900 tracking-tight">Submit a Complaint</h2>
              <p className="text-xs text-slate-500">Report a civic issue in your area</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="overflow-y-auto flex-1 p-6">
          <form id="complaint-form" onSubmit={handleSubmit} className="space-y-5">

            {/* Photo / template row */}
            <div className="space-y-2">
              <label className="text-xs font-semibold text-slate-600 uppercase tracking-wider block">
                Issue Type — Select or Upload Photo
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {PHOTO_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => handleSelectTemplate(tpl)}
                    className={`p-2.5 rounded-lg text-xs border text-left transition-all cursor-pointer ${
                      formImageTemplate === tpl.id
                        ? "bg-teal-50 text-teal-800 border-teal-400 shadow-sm font-semibold"
                        : "bg-white text-slate-600 border-slate-200 hover:border-slate-300 shadow-sm"
                    }`}
                  >
                    <span className="block text-base mb-1">{tpl.icon}</span>
                    <span className="leading-tight">{tpl.label}</span>
                  </button>
                ))}
              </div>

              <label className="flex items-center justify-center border-2 border-dashed border-slate-300 rounded-lg p-3 hover:bg-slate-50 hover:border-slate-400 cursor-pointer transition-all mt-1">
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <UploadCloud size={15} className="text-slate-400" />
                  {customImageName
                    ? `📎 ${customImageName.slice(0, 30)}`
                    : "Or upload your own photo evidence"}
                </div>
                <input type="file" accept="image/*" className="hidden" onChange={handleImageUpload} />
              </label>
            </div>

            {/* Title + Category row */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-semibold text-slate-600 block mb-1.5">Issue Title *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Broken pothole on Market St"
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2.5 text-sm text-slate-800 focus:outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600 block mb-1.5">Category *</label>
                <select
                  value={formCategory}
                  onChange={(e) => setFormCategory(e.target.value)}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2.5 text-sm text-slate-800 focus:outline-none focus:border-teal-500"
                >
                  <option value="pothole">🔴 Pothole / Road Damage</option>
                  <option value="water leak">💧 Water Main / Pipe Leak</option>
                  <option value="garbage">🗑️ Illegal Dumping / Garbage</option>
                  <option value="streetlight">💡 Streetlight Outage</option>
                  <option value="flooding">🌊 Flooding / Drain Blockage</option>
                </select>
              </div>
            </div>

            {/* Location */}
            <div>
              <label className="text-xs font-semibold text-slate-600 block mb-1.5">
                Location / Address
                {defaultLat && (
                  <span className="ml-2 text-teal-600 font-normal">
                    (GPS pin: {defaultLat.toFixed(4)}, {defaultLng?.toFixed(4)})
                  </span>
                )}
              </label>
              <div className="relative">
                <MapPin size={14} className="absolute left-3 top-3 text-slate-400 pointer-events-none" />
                <input
                  type="text"
                  placeholder="e.g. 1050 Market St, San Francisco, CA — or drop a pin on the map"
                  value={formAddress}
                  onChange={(e) => setFormAddress(e.target.value)}
                  className="w-full border border-slate-300 rounded-lg pl-9 pr-3 py-2.5 text-sm text-slate-800 focus:outline-none focus:border-teal-500"
                />
              </div>
            </div>

            {/* Description */}
            <div>
              <div className="flex justify-between items-center mb-1.5">
                <label className="text-xs font-semibold text-slate-600">Description *</label>
                <button
                  type="button"
                  onClick={triggerVoiceInput}
                  disabled={isRecordingVoice}
                  className="flex items-center gap-1.5 text-xs text-slate-500 hover:text-teal-700 border border-slate-200 hover:border-teal-300 px-2.5 py-1 rounded-lg transition-all"
                >
                  <Volume2 size={12} className={isRecordingVoice ? "text-red-500 animate-bounce" : "text-slate-400"} />
                  {isRecordingVoice ? "Listening…" : "Voice Input"}
                </button>
              </div>
              {voiceError && (
                <p className="text-xs text-red-600 mb-1.5 bg-red-50 border border-red-200 px-3 py-1.5 rounded-lg">{voiceError}</p>
              )}
              <textarea
                required
                rows={4}
                placeholder="Describe the issue in detail — location, severity, potential risks, when it started…"
                value={formDescription}
                onChange={(e) => setFormDescription(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-3 py-2.5 text-sm text-slate-800 focus:outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100 resize-none"
              />
              {possibleDuplicates.length > 0 && (
                <div className="bg-amber-50 border border-amber-200 rounded-xl p-3.5 space-y-2.5 shadow-sm text-xs text-amber-800 animate-fade-in mt-3">
                  <div className="flex items-center gap-2 font-semibold text-amber-900">
                    <AlertTriangle size={15} className="text-amber-600 animate-pulse" />
                    <span>Potential Duplicate Issue(s) Detected</span>
                  </div>
                  <p className="text-[11px] text-amber-700 leading-normal">
                    We found issues reported near this location or with similar details. Please review them. If it is the same issue, you can support/volunteer on the existing report instead:
                  </p>
                  <div className="space-y-1.5 max-h-[100px] overflow-y-auto pr-1">
                    {possibleDuplicates.map(issue => (
                      <button
                        key={issue.id}
                        type="button"
                        onClick={() => onSelectPossibleDuplicate && onSelectPossibleDuplicate(issue.id)}
                        className="w-full text-left bg-white hover:bg-amber-50/50 border border-amber-200 hover:border-amber-300 px-2.5 py-1.5 rounded-lg text-teal-700 font-medium hover:underline transition-all block cursor-pointer"
                      >
                        • {issue.title} ({issue.address}) — <span className="uppercase text-[9px] font-bold text-slate-500">{issue.status}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

          </form>
        </div>

        {/* Footer actions */}
        <div className="bg-slate-50 border-t border-slate-200 px-6 py-4 flex justify-between items-center flex-shrink-0">
          <p className="text-xs text-slate-500">
            Submitting as <strong className="text-slate-700">{currentUser}</strong>
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm text-slate-600 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="complaint-form"
              disabled={isSubmitting}
              className="px-5 py-2 text-sm font-semibold bg-teal-600 hover:bg-teal-700 disabled:bg-slate-300 text-white rounded-lg flex items-center gap-2 transition-colors shadow-sm"
            >
              <Send size={14} />
              {isSubmitting ? "Submitting…" : "Submit Complaint"}
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
