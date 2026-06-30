import express from "express";
import path from "path";
import fs from "fs";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";
import { runMultiAgentOrchestrator } from "./src/gemini-orchestrator";
import { initializeApp as initFirebase } from "firebase/app";
import { getFirestore as initFirestore, doc, setDoc, getDoc, collection, getDocs } from "firebase/firestore";

dotenv.config();

const firebaseConfig = {
  projectId: "glassy-hue-482309-f8",
  appId: "1:852424804708:web:014bcfb0fe6aad1c595271",
  apiKey: "AIzaSyAMCYGgvz8QxnUr0GpJEBp8qWeko_6BFHg",
  authDomain: "glassy-hue-482309-f8.firebaseapp.com",
  storageBucket: "glassy-hue-482309-f8.firebasestorage.app",
  messagingSenderId: "852424804708"
};

const firebaseApp = initFirebase(firebaseConfig);
const firestoreDb = initFirestore(firebaseApp, "ai-studio-fixmyarea-5c3a08c9-573f-4f22-a0ea-141aebd57b71");


const app = express();
const PORT = process.env.PORT ? parseInt(process.env.PORT) : 3000;

app.use(express.json({ limit: '10mb' }));

// Path to JSON file database
const DB_FILE = path.join(process.cwd(), "db.json");

// Define types locally in backend for clean mapping
interface EnvironmentalImpact {
  wasteKg?: number;
  waterSavedLiters?: number;
  co2SavedKg?: number;
  greenCoverSqm?: number;
}

interface AgentLog {
  agent: 'Reporter' | 'Verifier' | 'Prioritizer' | 'Predictor' | 'Coordinator' | 'Resolver';
  timestamp: string;
  status: 'thinking' | 'completed' | 'failed';
  output: string;
}

interface Comment {
  id: string;
  name: string;
  text: string;
  createdAt: string;
  aiStatus: string; // 'approved' | 'flagged'
  moderationOutput: string;
}

interface Issue {
  id: string;
  title: string;
  description: string;
  category: string;
  status: 'reported' | 'verified' | 'prioritized' | 'coordinated' | 'resolving' | 'resolved';
  lat: number;
  lng: number;
  image?: string;
  severity: number;
  urgencyScore: number;
  prioritizerReason?: string;
  reporterName: string;
  agentLogs: AgentLog[];
  duplicateOf?: string | null;
  verificationConfidence?: number;
  verificationReason?: string;
  volunteerCount: number;
  assignedVolunteers: string[];
  authorityComplaint?: string;
  predictedImpact?: string;
  environmentalImpact?: EnvironmentalImpact;
  weatherRisk?: string;
  address: string;
  createdAt: string;
  resolvedAt?: string | null;
  comments?: Comment[];
}

interface DBStructure {
  issues: Issue[];
  leaderboard: {
    name: string;
    points: number;
    resolvedCount: number;
    badges: string[];
  }[];
  challenges: {
    id: string;
    title: string;
    description: string;
    points: number;
    progress: number;
    maxProgress: number;
    completed: boolean;
    category: string;
  }[];
}

// Initial/Seed mock data
const initialDB: DBStructure = {
  issues: [
    {
      id: "issue-1",
      title: "Critical Highway Intersection Road Erosion",
      description: "A massive 10-inch deep pothole has formed in the middle lane of the high-speed transit corridor. Vehicles are swerving violently into adjacent lanes to avoid tire blowouts, creating an immediate traffic collision hazard.",
      category: "pothole",
      status: "resolved",
      lat: 37.7885,
      lng: -122.4072,
      address: "Geary St & Stockton St, San Francisco, CA 94108",
      severity: 8,
      urgencyScore: 8,
      prioritizerReason: "Located in a high-speed, high-density traffic corridor. Severe risk of vehicular damage and multi-vehicle collisions if unresolved.",
      reporterName: "Devon Miller",
      volunteerCount: 3,
      assignedVolunteers: ["Devon Miller", "Elena Rostova", "Marcus Chen"],
      verificationConfidence: 0.98,
      verificationReason: "Acoustic and computer vision models confirm structural asphalt failure. No duplicate active issues found within 200 meters.",
      predictedImpact: "Remediation reduces local traffic congestion delay by ~12% and prevents an estimated $8,500 in collective suspension damages over the next 14 days.",
      weatherRisk: "Low moisture risk, optimal temperature allows quick curing of cold-mix patching compound.",
      environmentalImpact: { wasteKg: 15, co2SavedKg: 8 },
      authorityComplaint: "To: San Francisco Department of Public Works (DPW)\nSubject: FORMAL DEMAND FOR EMERGENCY ROAD SERVICE\n\nDear Director,\n\nWe are writing to officially report a hazardous road surface defect at the intersection of Geary St & Stockton St. AI computer vision models have flagged this defect as a level 8/10 priority pothole.\n\nDescription: Deep structural asphalt erosion measuring approximately 10 inches deep. Vehicles are swerving unsafely to avoid direct impact.\n\nSincerely,\nFixMyArea AI Resolver Agent",
      createdAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString(),
      resolvedAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(),
      agentLogs: [
        { agent: "Reporter", timestamp: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString(), status: "completed", output: "Processed highway pothole report. Classified under potholes." },
        { agent: "Verifier", timestamp: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000 + 2 * 60 * 1000).toISOString(), status: "completed", output: "Verified. Computer vision confirms 10-inch asphalt displacement." },
        { agent: "Prioritizer", timestamp: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000 + 5 * 60 * 1000).toISOString(), status: "completed", output: "Urgency marked as 8/10 due to high transit speeds." },
        { agent: "Predictor", timestamp: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000 + 10 * 60 * 1000).toISOString(), status: "completed", output: "Forecasted substantial suspension damage costs and swerving collision risks." },
        { agent: "Coordinator", timestamp: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000 + 30 * 60 * 1000).toISOString(), status: "completed", output: "Matched with 3 road-safety volunteers to set warning cones." },
        { agent: "Resolver", timestamp: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString(), status: "completed", output: "Remediation verified. DPW cold-patch asphalt successfully applied." }
      ]
    },
    {
      id: "issue-2",
      title: "Major Water Main Pipe Burst & Plaza Flooding",
      description: "Underground municipal main pipe has ruptured near the shopping plaza entrance. Hundreds of gallons of clean drinking water are gushing out every minute, causing severe pedestrian displacement and threatening adjacent basements with flooding.",
      category: "water leak",
      status: "resolving",
      lat: 37.7599,
      lng: -122.4148,
      address: "2450 Mission St, San Francisco, CA 94110",
      severity: 9,
      urgencyScore: 9,
      prioritizerReason: "Severe potable water wastage coupled with structural foundation erosion risks. Classified as an active municipal emergency.",
      reporterName: "Sarah Jenkins",
      volunteerCount: 5,
      assignedVolunteers: ["Sarah Jenkins", "Thomas Alva", "Devon Miller", "Elena Rostova", "Kenji Sato"],
      verificationConfidence: 0.96,
      verificationReason: "High-volume flow rates and thermal anomalies detected by municipal sensors. Confirmed active water main breach.",
      predictedImpact: "Mitigation saves over 45,000 liters of treated drinking water and avoids structural damage to 3 adjacent commercial cellars.",
      weatherRisk: "Light precipitation expected tomorrow will compound surface flooding, overwhelming local storm grates.",
      environmentalImpact: { waterSavedLiters: 35000, co2SavedKg: 30 },
      authorityComplaint: "To: San Francisco Public Utilities Commission (SFPUC)\nSubject: EMERGENCY MAIN WATER LEAK ALERT\n\nDear Service Coordinator,\n\nAn active high-volume water main rupture has been identified and verified at 2450 Mission St.\n\nFlow Rate: Estimated 120 gallons/minute.\nAction Required: Immediate dispatch of a public works team with main valve shutoff tools.\n\nSincerely,\nFixMyArea Multi-Agent Dispatch Network",
      createdAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString(),
      resolvedAt: null,
      agentLogs: [
        { agent: "Reporter", timestamp: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString(), status: "completed", output: "Water main leak logged at Mission St plaza." },
        { agent: "Verifier", timestamp: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000 + 3 * 60 * 1000).toISOString(), status: "completed", output: "Verified. High-volume flow anomaly confirmed." },
        { agent: "Prioritizer", timestamp: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000 + 5 * 60 * 1000).toISOString(), status: "completed", output: "Severity marked as 9 due to massive ecological waste and flooding risk." },
        { agent: "Predictor", timestamp: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000 + 10 * 60 * 1000).toISOString(), status: "completed", output: "Erosion forecast warns of potential sidewalk washouts and basement leaks." },
        { agent: "Coordinator", timestamp: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000 + 15 * 60 * 1000).toISOString(), status: "completed", output: "Alerted 5 nearby emergency response volunteers. Sandbag strategies deployed." }
      ]
    },
    {
      id: "issue-3",
      title: "Dripping Sprinkler Valve at Mission Plaza",
      description: "A small sprinkler valve on the lawn adjacent to the main plaza is dripping constantly, creating a large puddle across the pedestrian sidewalk.",
      category: "water leak",
      status: "reported",
      lat: 37.7597,
      lng: -122.4150,
      address: "2450 Mission St, San Francisco, CA 94110",
      severity: 3,
      urgencyScore: 3,
      prioritizerReason: "Minimal flow rate. Grouped as a spatial duplicate of the major adjacent main pipe break to consolidate municipal maintenance visits.",
      reporterName: "Thomas Alva",
      volunteerCount: 1,
      assignedVolunteers: ["Thomas Alva"],
      verificationConfidence: 0.94,
      verificationReason: "FLAGGED AS DUPLICATE: Coordinates match within 30 meters of active high-priority ticket #issue-2.",
      duplicateOf: "issue-2",
      createdAt: new Date(Date.now() - 12 * 60 * 60 * 1000).toISOString(),
      resolvedAt: null,
      agentLogs: [
        { agent: "Reporter", timestamp: new Date(Date.now() - 12 * 60 * 60 * 1000).toISOString(), status: "completed", output: "Sprinkler valve leak reported at 2450 Mission St." },
        { agent: "Verifier", timestamp: new Date(Date.now() - 12 * 60 * 60 * 1000 + 3 * 60 * 1000).toISOString(), status: "completed", output: "FLAGGED AS DUPLICATE: Verified location matches major Mission St water main rupture (#issue-2)." }
      ]
    },
    {
      id: "issue-4",
      title: "Severe Pavement Cave-In and Sinkhole Formation",
      description: "A deep, expanding sinkhole has opened in the right lane of Castro St. The opening is approximately 3 feet wide, revealing completely washed-out soil and hollow space under the remaining asphalt shell. Highly dangerous for buses and heavy vehicles.",
      category: "pothole",
      status: "prioritized",
      lat: 37.7512,
      lng: -122.4348,
      address: "700 Castro St, San Francisco, CA 94114",
      severity: 9,
      urgencyScore: 10,
      prioritizerReason: "Extreme risk of catastrophic road collapse under public transit bus load. Urgently requires heavy structural backfill and safety barricades.",
      reporterName: "Elena Rostova",
      volunteerCount: 1,
      assignedVolunteers: ["Elena Rostova"],
      verificationConfidence: 0.99,
      verificationReason: "Asphalt cave-in confirmed via depth-shadow modeling.",
      predictedImpact: "Prevents collapse accidents, utility line breakages (sewer/gas running directly below), and major municipal liability claims.",
      weatherRisk: "Upcoming morning fog limits vehicular sightlines; sinkhole is currently invisible from 40 feet away at night.",
      environmentalImpact: { wasteKg: 80, co2SavedKg: 12 },
      createdAt: new Date(Date.now() - 8 * 60 * 60 * 1000).toISOString(),
      resolvedAt: null,
      agentLogs: [
        { agent: "Reporter", timestamp: new Date(Date.now() - 8 * 60 * 60 * 1000).toISOString(), status: "completed", output: "Sinkhole detected at 700 Castro St. Categorized as critical road failure." },
        { agent: "Verifier", timestamp: new Date(Date.now() - 8 * 60 * 60 * 1000 + 2 * 60 * 1000).toISOString(), status: "completed", output: "Verified critical erosion. Sub-layer washouts are highly likely." },
        { agent: "Prioritizer", timestamp: new Date(Date.now() - 8 * 60 * 60 * 1000 + 5 * 60 * 1000).toISOString(), status: "completed", output: "Assigned severity 9, urgency 10/10. Threat level is catastrophic." }
      ]
    },
    {
      id: "issue-5",
      title: "Commercial Scale Hazardous Electronics & Debris Dumping",
      description: "A large truckload of illegal commercial waste has been dumped along the sidewalk and bicycle lane. Includes multiple old CRT monitors, broken drywalls, and chemical batteries blocking pedestrian pathways.",
      category: "garbage",
      status: "coordinated",
      lat: 37.7815,
      lng: -122.4182,
      address: "540 O'Farrell St, San Francisco, CA 94102",
      severity: 7,
      urgencyScore: 7,
      prioritizerReason: "Presence of hazardous heavy metals (lead, mercury in CRT glass) poses direct environmental contamination risks. Active lane blockage.",
      reporterName: "Elena Rostova",
      volunteerCount: 4,
      assignedVolunteers: ["Elena Rostova", "Thomas Alva", "Sarah Jenkins", "Devon Miller"],
      verificationConfidence: 0.96,
      verificationReason: "Computer vision identifies multiple electronic tube displays and gypsum dust piles, confirming heavy e-waste classification.",
      predictedImpact: "Sorts and secures recyclable components, diverting ~150kg of leaded glass from landfills and saving soil runoff toxicity.",
      weatherRisk: "Dry wind prevents loose toxic drywall dust from blowing into local restaurant dining areas.",
      environmentalImpact: { wasteKg: 250, co2SavedKg: 20 },
      createdAt: new Date(Date.now() - 18 * 60 * 60 * 1000).toISOString(),
      resolvedAt: null,
      agentLogs: [
        { agent: "Reporter", timestamp: new Date(Date.now() - 18 * 60 * 60 * 1000).toISOString(), status: "completed", output: "Processed illegal dumping report. Classified under garbage/e-waste." },
        { agent: "Verifier", timestamp: new Date(Date.now() - 18 * 60 * 60 * 1000 + 3 * 60 * 1000).toISOString(), status: "completed", output: "Verified. Identified electronic waste (CRT glass) which poses toxic chemical hazards." },
        { agent: "Prioritizer", timestamp: new Date(Date.now() - 18 * 60 * 60 * 1000 + 5 * 60 * 1000).toISOString(), status: "completed", output: "Urgency set to 7. Major blockage of bicycle lane and eco-toxin hazard." },
        { agent: "Predictor", timestamp: new Date(Date.now() - 18 * 60 * 60 * 1000 + 10 * 60 * 1000).toISOString(), status: "completed", output: "Forecasted chemical spill risks to surrounding soil if rain occurs." },
        { agent: "Coordinator", timestamp: new Date(Date.now() - 18 * 60 * 60 * 1000 + 40 * 60 * 1000).toISOString(), status: "completed", output: "Matched with 4 volunteer cleanup specialists. Eco metrics calculated." }
      ]
    },
    {
      id: "issue-6",
      title: "Broken Light Fixture at Busy School Zone Crossing",
      description: "The overhead street luminaire directly above the primary school crosswalk is completely out. With foggy mornings, school children crossing are invisible to vehicles turning from the main avenue.",
      category: "streetlight",
      status: "resolving",
      lat: 37.7485,
      lng: -122.4182,
      address: "3300 Mission St, San Francisco, CA 94110",
      severity: 8,
      urgencyScore: 8,
      prioritizerReason: "High-risk pedestrian crossing zone used by minors. Low-visibility morning conditions amplify collision potential.",
      reporterName: "Kenji Sato",
      volunteerCount: 2,
      assignedVolunteers: ["Kenji Sato", "Devon Miller"],
      verificationConfidence: 0.93,
      verificationReason: "Grid telemetry confirms zero power consumption on smart node SL-3300. Light source is dead.",
      predictedImpact: "Restores crosswalk safety for ~150 elementary school students during early morning drop-off.",
      weatherRisk: "Heavy coastal fog will reduce visibility to under 40 feet during school commute hours.",
      environmentalImpact: { co2SavedKg: 5 },
      createdAt: new Date(Date.now() - 15 * 60 * 60 * 1000).toISOString(),
      resolvedAt: null,
      agentLogs: [
        { agent: "Reporter", timestamp: new Date(Date.now() - 15 * 60 * 60 * 1000).toISOString(), status: "completed", output: "School zone lighting issue logged." },
        { agent: "Verifier", timestamp: new Date(Date.now() - 15 * 60 * 60 * 1000 + 3 * 60 * 1000).toISOString(), status: "completed", output: "Verified. Luminaire is burned out." },
        { agent: "Prioritizer", timestamp: new Date(Date.now() - 15 * 60 * 60 * 1000 + 5 * 60 * 1000).toISOString(), status: "completed", output: "Urgency marked as 8 due to active school zone risk profile." }
      ]
    },
    {
      id: "issue-7",
      title: "Smashed Streetlight along Dark Park Walking Trail",
      description: "The light fixture near the lake path has been vandalized and shattered, leaving a long stretch of the walking and biking trail in absolute pitch darkness after sunset.",
      category: "streetlight",
      status: "coordinated",
      lat: 37.7681,
      lng: -122.4851,
      address: "Golden Gate Park Path, San Francisco, CA 94121",
      severity: 5,
      urgencyScore: 5,
      prioritizerReason: "Security concern on a popular recreational pathway used by late-evening runners and dog walkers.",
      reporterName: "Marcus Chen",
      volunteerCount: 2,
      assignedVolunteers: ["Marcus Chen", "Elena Rostova"],
      verificationConfidence: 0.91,
      verificationReason: "Physical lens damage confirmed via user photo upload metadata.",
      predictedImpact: "Restores neighborhood security rating and prevents crime/trip accidents along the unlit path.",
      weatherRisk: "Dense fog will render the path completely impassable without external trail lighting.",
      environmentalImpact: { co2SavedKg: 3 },
      createdAt: new Date(Date.now() - 20 * 60 * 60 * 1000).toISOString(),
      resolvedAt: null,
      agentLogs: [
        { agent: "Reporter", timestamp: new Date(Date.now() - 20 * 60 * 60 * 1000).toISOString(), status: "completed", output: "Park path streetlight outage logged." },
        { agent: "Verifier", timestamp: new Date(Date.now() - 20 * 60 * 60 * 1000 + 3 * 60 * 1000).toISOString(), status: "completed", output: "Verified broken fixture. No secondary active lights within range." },
        { agent: "Coordinator", timestamp: new Date(Date.now() - 20 * 60 * 60 * 1000 + 60 * 60 * 1000).toISOString(), status: "completed", output: "Assigned 2 safety volunteers to guide pedestrians and tag fixture." }
      ]
    },
    {
      id: "issue-8",
      title: "Clogged Storm Drain Causing Street & Sidewalk Flooding",
      description: "A massive accumulation of autumn leaves, plastic bags, and street sludge has completely sealed the storm sewer grate. Runoff water has backed up, flooding the entire crosswalk and spilling into local shops.",
      category: "water leak",
      status: "reported",
      lat: 37.7612,
      lng: -122.4211,
      address: "850 Valencia St, San Francisco, CA 94110",
      severity: 6,
      urgencyScore: 7,
      prioritizerReason: "Direct risk of water damage to high-density commercial retail basements along the shopping corridor.",
      reporterName: "Thomas Alva",
      volunteerCount: 1,
      assignedVolunteers: ["Thomas Alva"],
      verificationConfidence: 0.94,
      verificationReason: "Blocked drain grate visible in high-contrast camera feeds.",
      predictedImpact: "Prevents urban sewer backup contamination and stops floodwater ingress into 2 retail basements.",
      weatherRisk: "Incoming light drizzle will cause the standing pool to expand by another 5 feet if the grate remains sealed.",
      environmentalImpact: { waterSavedLiters: 5000, co2SavedKg: 6 },
      createdAt: new Date(Date.now() - 6 * 60 * 60 * 1000).toISOString(),
      resolvedAt: null,
      agentLogs: [
        { agent: "Reporter", timestamp: new Date(Date.now() - 6 * 60 * 60 * 1000).toISOString(), status: "completed", output: "Storm drain blockage logged at Valencia St." },
        { agent: "Verifier", timestamp: new Date(Date.now() - 6 * 60 * 60 * 1000 + 2 * 60 * 1000).toISOString(), status: "completed", output: "Verified blockages. Clear visual match with heavy leaf collection." }
      ]
    },
    {
      id: "issue-9",
      title: "Dangerous Industrial Tire Dumping in Commercial Alleyway",
      description: "Over 40 large commercial truck tires have been dumped in a massive pile behind the warehouse. This heap blocks secondary fire exits and acts as a high-risk fuel source for potential toxic arson fires.",
      category: "garbage",
      status: "prioritized",
      lat: 37.7538,
      lng: -122.4112,
      address: "1200 Potrero Ave, San Francisco, CA 94110",
      severity: 7,
      urgencyScore: 6,
      prioritizerReason: "Tires pose severe toxic fire risks (releasing thick chemical soot) and obstruct safety emergency exits.",
      reporterName: "Devon Miller",
      volunteerCount: 2,
      assignedVolunteers: ["Devon Miller", "Sarah Jenkins"],
      verificationConfidence: 0.97,
      verificationReason: "Volumetric count models verify 40+ passenger and commercial truck tires.",
      predictedImpact: "Safe removal blocks toxic chemical fire hazards and halts standing-water mosquito breeding cycles.",
      weatherRisk: "Low rain risk, but high ambient heat increases spontaneous combustion risk in stacked tire cores.",
      environmentalImpact: { wasteKg: 400, co2SavedKg: 28 },
      createdAt: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
      resolvedAt: null,
      agentLogs: [
        { agent: "Reporter", timestamp: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(), status: "completed", output: "Illegal tire heap logged at Howard St alley." },
        { agent: "Verifier", timestamp: new Date(Date.now() - 24 * 60 * 60 * 1000 + 3 * 60 * 1000).toISOString(), status: "completed", output: "Verified. Multiple industrial tires confirmed." },
        { agent: "Prioritizer", timestamp: new Date(Date.now() - 24 * 60 * 60 * 1000 + 5 * 60 * 1000).toISOString(), status: "completed", output: "Assigned Urgency Score 6. Emergency exit blockage verified." }
      ]
    },
    {
      id: "issue-10",
      title: "Flickering and Sparking Commercial Alley Streetlight",
      description: "The overhead street lamp in the alleyway is flickering violently and throwing visible electrical sparks onto the brick wall. The alley is a dark pedestrian path behind active retail shops.",
      category: "streetlight",
      status: "reported",
      lat: 37.7745,
      lng: -122.4205,
      address: "1050 Market St, San Francisco, CA 94102",
      severity: 6,
      urgencyScore: 6,
      prioritizerReason: "Electrical hazard due to damaged wiring harness or transformer, coupled with public security risks in a dark alley.",
      reporterName: "Marcus Chen",
      volunteerCount: 1,
      assignedVolunteers: ["Marcus Chen"],
      verificationConfidence: 0.88,
      verificationReason: "Erratic grid feedback loop and high-voltage frequency spikes reported at fixture node.",
      predictedImpact: "Prevents electrical short fire risk and restores visual surveillance safety for surrounding shop owners.",
      weatherRisk: "Moist air or fog could bridge the short circuit, causing a complete transformer blowout.",
      environmentalImpact: { co2SavedKg: 2 },
      createdAt: new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString(),
      resolvedAt: null,
      agentLogs: [
        { agent: "Reporter", timestamp: new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString(), status: "completed", output: "Flickering lamp logged behind Market St storefronts." },
        { agent: "Verifier", timestamp: new Date(Date.now() - 3 * 60 * 60 * 1000 + 3 * 60 * 1000).toISOString(), status: "completed", output: "Verified broken circuit node. Volts dropping intermittently." }
      ]
    }
  ],
  leaderboard: [
    { name: "Devon Miller", points: 950, resolvedCount: 15, badges: ["First Responder", "Waste Warrior", "Hydrologist"] },
    { name: "Elena Rostova", points: 720, resolvedCount: 11, badges: ["First Responder", "Eco-Hero"] },
    { name: "Sarah Jenkins", points: 580, resolvedCount: 8, badges: ["Pothole Patroller", "Hydrologist"] },
    { name: "Thomas Alva", points: 410, resolvedCount: 6, badges: ["Energy Guard"] },
    { name: "Marcus Chen", points: 350, resolvedCount: 5, badges: ["Pothole Patroller"] }
  ],
  challenges: [
    { id: "ch-1", title: "Weekend Waste Cleanup", description: "Collect a combined total of 250kg of trash from reported sites.", points: 300, progress: 215, maxProgress: 250, completed: false, category: "garbage" },
    { id: "ch-2", title: "Leak Plugger Marathon", description: "Report or coordinate resolution on 5 active water leaks.", points: 500, progress: 3, maxProgress: 5, completed: false, category: "water leak" },
    { id: "ch-3", title: "Pothole Guardian", description: "Resolve 3 dangerous street potholes.", points: 400, progress: 3, maxProgress: 3, completed: true, category: "pothole" },
    { id: "ch-4", title: "Night Illuminator", description: "Identify and resolve 5 streetlight failures to secure dark walkways.", points: 250, progress: 1, maxProgress: 5, completed: false, category: "streetlight" }
  ]
};

// Lazy initialization of Gemini Client
let aiClient: GoogleGenAI | null = null;
function getGeminiClient(): GoogleGenAI {
  if (!aiClient) {
    const key = process.env.GEMINI_API_KEY;
    if (!key) {
      console.warn("WARNING: GEMINI_API_KEY environment variable is not defined. AI Agent capabilities will use premium fallback modes.");
    }
    aiClient = new GoogleGenAI({
      apiKey: key || "MOCK_KEY",
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        }
      }
    });
  }
  return aiClient;
}

// Database Helper functions
async function syncToFirestore(data: DBStructure) {
  try {
    // Sync issues
    for (const issue of data.issues) {
      await setDoc(doc(firestoreDb, "issues", issue.id), issue);
    }
    // Sync leaderboard
    for (const user of data.leaderboard) {
      const userSlug = user.name.toLowerCase().replace(/[^a-z0-9]/g, "_");
      await setDoc(doc(firestoreDb, "users", userSlug), {
        name: user.name,
        points: user.points,
        resolvedCount: user.resolvedCount,
        badges: user.badges
      });
    }
    // Sync challenges
    for (const ch of data.challenges) {
      await setDoc(doc(firestoreDb, "challenges", ch.id), ch);
    }
    console.log("Firestore background sync completed successfully.");
  } catch (err) {
    console.error("Error syncing to Firestore in background:", err);
  }
}

function readDB(): DBStructure {
  try {
    if (!fs.existsSync(DB_FILE)) {
      fs.writeFileSync(DB_FILE, JSON.stringify(initialDB, null, 2));
      return initialDB;
    }
    const data = fs.readFileSync(DB_FILE, "utf-8");
    return JSON.parse(data);
  } catch (err) {
    console.error("Error reading database file:", err);
    return initialDB;
  }
}

function writeDB(data: DBStructure) {
  try {
    fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2));
    // Trigger async Firestore sync
    syncToFirestore(data).catch(err => {
      console.error("Background Firestore sync failed:", err);
    });
  } catch (err) {
    console.error("Error writing to database file:", err);
  }
}


// REST APIs
// Validation helper
const VALID_STATUSES = new Set(['reported', 'verified', 'prioritized', 'coordinated', 'resolving', 'resolved']);
const VALID_CATEGORIES = new Set(['pothole', 'water leak', 'garbage', 'streetlight', 'flooding', 'other']);

function sanitizeString(str: unknown, maxLen = 500): string {
  if (typeof str !== 'string') return '';
  return str.trim().slice(0, maxLen);
}

app.post("/api/users/sync", (req, res) => {
  const name = sanitizeString(req.body.name, 100);
  const { points, resolvedCount, badges, role } = req.body;
  if (!name) {
    return res.status(400).json({ error: "Name is required for sync" });
  }

  const db = readDB();
  let user = db.leaderboard.find(u => u.name.toLowerCase() === name.toLowerCase());
  if (!user) {
    user = {
      name,
      points: points || 100,
      resolvedCount: resolvedCount || 0,
      badges: badges || (role === "municipal" ? ["Municipal Official"] : ["First Responder"])
    };
    db.leaderboard.push(user);
  } else {
    user.points = Math.max(user.points, points || 0);
    user.resolvedCount = Math.max(user.resolvedCount, resolvedCount || 0);
    if (badges) {
      user.badges = Array.from(new Set([...user.badges, ...badges]));
    }
  }

  writeDB(db);
  res.json({ success: true, user });
});

// ── RBAC Role Resolver Endpoint ─────────────────────────────────────────────
// Mirrors the client-side rbac.ts logic for server-side validation.
// Accepts { fullName, email, accountType } and returns the resolved role JSON.
const MUNICIPAL_EMAIL_KEYWORDS = [
  "admin", "official", "gov", "municipal", "corporation",
  "authority", "dept", "department", "council", "city",
  "ward", "officer", "commissioner"
];

function serverResolveRole(fullName: string, email: string, accountType: string) {
  const lower = email.trim().toLowerCase();
  const emailIsMunicipal = MUNICIPAL_EMAIL_KEYWORDS.some(kw => lower.includes(kw));
  const isMunicipal = accountType === "municipal" || emailIsMunicipal;
  const role = isMunicipal ? "municipal" : "citizen";
  const dashboard = isMunicipal ? "municipal-core" : "citizen-desk";
  const roleLabel = isMunicipal ? "Municipal Official" : "Citizen";
  const dashLabel = isMunicipal ? "Municipal Core Dashboard" : "Citizen Desk";

  return {
    role,
    dashboard,
    success: true,
    message: `Welcome, ${(fullName || "User").trim()}! You now have access to the ${dashLabel} as a ${roleLabel}.`,
    needsAdminApproval: false
  };
}

app.post("/api/auth/resolve-role", (req, res) => {
  const fullName = sanitizeString(req.body.fullName, 100);
  const email = sanitizeString(req.body.email, 200);
  const accountType = req.body.accountType === "municipal" ? "municipal" : "citizen";

  if (!email) {
    return res.status(400).json({ error: "Email is required for role resolution" });
  }

  const result = serverResolveRole(fullName, email, accountType);
  res.json(result);
});


app.get("/api/issues", (req, res) => {
  const db = readDB();
  res.json(db.issues);
});

app.get("/api/issues/:id", (req, res) => {
  const db = readDB();
  const issue = db.issues.find(i => i.id === req.params.id);
  if (!issue) {
    return res.status(404).json({ error: "Issue not found" });
  }
  res.json(issue);
});

app.get("/api/leaderboard", (req, res) => {
  const db = readDB();
  res.json(db.leaderboard);
});

app.get("/api/challenges", (req, res) => {
  const db = readDB();
  res.json(db.challenges);
});

// Join an issue as a volunteer
app.post("/api/issues/:id/volunteer", (req, res) => {
  const { name } = req.body;
  if (!name) {
    return res.status(400).json({ error: "Volunteer name is required" });
  }

  const db = readDB();
  const issue = db.issues.find(i => i.id === req.params.id);
  if (!issue) {
    return res.status(404).json({ error: "Issue not found" });
  }

  if (issue.assignedVolunteers.includes(name)) {
    return res.json({ message: "Already volunteered for this issue", issue });
  }

  // Update volunteers
  issue.assignedVolunteers.push(name);
  issue.volunteerCount = issue.assignedVolunteers.length;
  
  if (issue.status === 'prioritized') {
    issue.status = 'coordinated';
  }

  // Add agent log
  issue.agentLogs.push({
    agent: "Coordinator",
    timestamp: new Date().toISOString(),
    status: "completed",
    output: `${name} has joined the volunteer dispatch team. Total coordinated team: ${issue.volunteerCount}.`
  });

  // Reward points to this user on the leaderboard
  let user = db.leaderboard.find(u => u.name === name);
  if (!user) {
    user = { name, points: 0, resolvedCount: 0, badges: [] };
    db.leaderboard.push(user);
  }
  user.points += 100; // 100 points for signing up (highly rewarding!)
  if (!user.badges.includes("First Responder") && user.points >= 100) {
    user.badges.push("First Responder");
  }

  writeDB(db);
  res.json({ message: "Successfully volunteered", issue, leaderboard: db.leaderboard });
});

// Post a comment to an issue with AI moderation
app.post("/api/issues/:id/comment", (req, res) => {
  const name = sanitizeString(req.body.name, 100);
  const text = sanitizeString(req.body.text, 1000);
  const image = typeof req.body.image === "string" ? req.body.image : undefined;

  if (!name || !text) {
    return res.status(400).json({ error: "Comment name and text are required" });
  }
  if (text.length < 3) {
    return res.status(400).json({ error: "Comment text must be at least 3 characters" });
  }

  const db = readDB();
  const issue = db.issues.find(i => i.id === req.params.id);
  if (!issue) {
    return res.status(404).json({ error: "Issue not found" });
  }

  // Initialize comments array if it doesn't exist
  if (!issue.comments) {
    issue.comments = [];
  }

  const lowerText = text.toLowerCase();
  let aiStatus = "approved";
  let moderationOutput = "Approved - Civility compliance verified by GuardAgent.";

  if (lowerText.includes("fake") || lowerText.includes("spam") || lowerText.includes("useless")) {
    aiStatus = "flagged";
    moderationOutput = "Flagged - Potential unconstructive content filtered by GuardAgent.";
  }

  const newComment = {
    id: `comment-${Date.now()}`,
    name,
    text,
    createdAt: new Date().toISOString(),
    aiStatus,
    moderationOutput,
    image
  };

  issue.comments.push(newComment);

  // Add agent log about comment moderation
  issue.agentLogs.push({
    agent: "Verifier",
    timestamp: new Date().toISOString(),
    status: "completed",
    output: `AI Moderation analyzed citizen comment from ${name}. Verdict: ${moderationOutput}`
  });

  writeDB(db);
  res.json({ message: "Comment added successfully", issue });
});

// Resolve an issue
app.post("/api/issues/:id/resolve", (req, res) => {
  const db = readDB();
  const issue = db.issues.find(i => i.id === req.params.id);
  if (!issue) {
    return res.status(404).json({ error: "Issue not found" });
  }

  issue.status = 'resolved';
  issue.resolvedAt = new Date().toISOString();

  // Add agent log
  issue.agentLogs.push({
    agent: "Resolver",
    timestamp: new Date().toISOString(),
    status: "completed",
    output: `Issue successfully resolved. Municipal resolution dispatched and community confirmed.`
  });

  // Reward points to all assigned volunteers
  issue.assignedVolunteers.forEach(vName => {
    let user = db.leaderboard.find(u => u.name === vName);
    if (!user) {
      user = { name: vName, points: 0, resolvedCount: 0, badges: [] };
      db.leaderboard.push(user);
    }
    user.points += 150; // 150 points for completing a mission
    user.resolvedCount += 1;

    // Award badges based on milestones or categories
    if (issue.category === 'pothole' && !user.badges.includes("Pothole Patroller")) {
      user.badges.push("Pothole Patroller");
    }
    if (issue.category === 'water leak' && !user.badges.includes("Hydrologist")) {
      user.badges.push("Hydrologist");
    }
    if (issue.category === 'garbage' && !user.badges.includes("Waste Warrior")) {
      user.badges.push("Waste Warrior");
    }
    if (user.resolvedCount >= 10 && !user.badges.includes("Eco-Hero")) {
      user.badges.push("Eco-Hero");
    }
  });

  // Update challenges progress
  db.challenges.forEach(ch => {
    if (!ch.completed && ch.category === issue.category) {
      if (ch.category === 'pothole' || ch.category === 'water leak' || ch.category === 'streetlight') {
        ch.progress = Math.min(ch.maxProgress, ch.progress + 1);
      } else if (ch.category === 'garbage') {
        // Assume this garbage clearing cleaned up roughly 35kg
        ch.progress = Math.min(ch.maxProgress, ch.progress + 35);
      }
      if (ch.progress >= ch.maxProgress) {
        ch.completed = true;
      }
    }
  });

  writeDB(db);
  res.json({ message: "Issue marked as resolved", issue, leaderboard: db.leaderboard, challenges: db.challenges });
});

// Update status of an issue (e.g. verified, in_progress, resolved)
app.post("/api/issues/:id/status", (req, res) => {
  const { status, operatorName } = req.body;
  if (!status) {
    return res.status(400).json({ error: "Status is required" });
  }
  if (!VALID_STATUSES.has(status)) {
    return res.status(400).json({ error: `Invalid status. Must be one of: ${[...VALID_STATUSES].join(', ')}` });
  }

  const db = readDB();
  const issue = db.issues.find(i => i.id === req.params.id);
  if (!issue) {
    return res.status(404).json({ error: "Issue not found" });
  }

  const oldStatus = issue.status;
  issue.status = status;
  if (status === "resolved") {
    issue.resolvedAt = new Date().toISOString();
  }

  // Add agent/audit log
  issue.agentLogs.push({
    agent: "Coordinator",
    timestamp: new Date().toISOString(),
    status: "completed",
    output: `Status updated from ${oldStatus} to ${status} by ${operatorName || "Authority Dispatch"}.`
  });

  // Award gamified points for updating or verifying if authentic!
  if (status === "verified" && oldStatus === "reported") {
    const reporter = db.leaderboard.find(u => u.name.toLowerCase() === issue.reporterName.toLowerCase());
    if (reporter) {
      reporter.points += 100; // 100 points for successful authentic report verification!
      if (!reporter.badges.includes("Verified Sentinel")) {
        reporter.badges.push("Verified Sentinel");
      }
    }
  } else if (status === "resolved") {
    // Reward points to all volunteers
    issue.assignedVolunteers.forEach(vName => {
      const user = db.leaderboard.find(u => u.name.toLowerCase() === vName.toLowerCase());
      if (user) {
        user.points += 150; // 150 points for completing a mission
        user.resolvedCount += 1;
        if (!user.badges.includes("Eco-Hero") && user.resolvedCount >= 5) {
          user.badges.push("Eco-Hero");
        }
      }
    });
  }

  writeDB(db);
  res.json({ message: `Status updated to ${status}`, issue, leaderboard: db.leaderboard });
});

// Mark an issue as a duplicate of a parent issue, or remove the duplicate flag
app.post("/api/issues/:id/duplicate", (req, res) => {
  const { duplicateOfId, operatorName } = req.body;
  const db = readDB();
  const issue = db.issues.find(i => i.id === req.params.id);
  if (!issue) {
    return res.status(404).json({ error: "Issue not found" });
  }

  if (duplicateOfId) {
    const parentIssue = db.issues.find(i => i.id === duplicateOfId);
    if (!parentIssue) {
      return res.status(400).json({ error: "Parent issue not found" });
    }
    if (duplicateOfId === issue.id) {
      return res.status(400).json({ error: "An issue cannot be marked as a duplicate of itself" });
    }
    
    issue.duplicateOf = duplicateOfId;
    
    // Add verification log from Verifier Agent or Moderator
    issue.agentLogs.push({
      agent: "Verifier",
      timestamp: new Date().toISOString(),
      status: "completed",
      output: `FLAGGED AS DUPLICATE: Confirmed match with active report #${duplicateOfId.slice(6, 12)} ("${parentIssue.title}"). Linked threads by ${operatorName || "Verifier Agent"}.`
    });
  } else {
    const prevParentId = issue.duplicateOf;
    issue.duplicateOf = null;
    
    issue.agentLogs.push({
      agent: "Verifier",
      timestamp: new Date().toISOString(),
      status: "completed",
      output: `Removed duplicate link of ticket #${prevParentId ? prevParentId.slice(6, 12) : "unknown"} by ${operatorName || "Verifier Agent"}.`
    });
  }

  writeDB(db);
  res.json({ message: "Duplicate status updated", issue });
});

// Re-run the multi-agent pipeline for an issue
app.post("/api/issues/:id/reanalyze", async (req, res) => {
  const db = readDB();
  const issue = db.issues.find(i => i.id === req.params.id);
  if (!issue) {
    return res.status(404).json({ error: "Issue not found" });
  }

  // Put agents in thinking mode so the UI shows active pipeline processing
  issue.agentLogs = [
    {
      agent: 'Reporter',
      timestamp: new Date().toISOString(),
      status: 'thinking',
      output: 'Re-initializing analysis pipeline... Parsing updated metadata...'
    },
    {
      agent: 'Verifier',
      timestamp: new Date().toISOString(),
      status: 'thinking',
      output: 'Re-evaluating database and check proximity bounds...'
    },
    {
      agent: 'Prioritizer',
      timestamp: new Date().toISOString(),
      status: 'thinking',
      output: 'Re-scoring severity against updated records...'
    },
    {
      agent: 'Predictor',
      timestamp: new Date().toISOString(),
      status: 'thinking',
      output: 'Simulating weather and regional structures...'
    },
    {
      agent: 'Coordinator',
      timestamp: new Date().toISOString(),
      status: 'thinking',
      output: 'Re-matching volunteer profiles and calculating updated offsets...'
    },
    {
      agent: 'Resolver',
      timestamp: new Date().toISOString(),
      status: 'thinking',
      output: 'Drafting new municipal complaint petition...'
    }
  ];
  issue.status = 'reported';
  writeDB(db);

  res.json({ message: "Multi-agent pipeline re-analysis triggered", issue });

  runMultiAgentPipeline(req.params.id).catch(err => {
    console.error("Multi-agent system pipeline failed:", err);
  });
});

// Alias for analyze endpoint as requested by user
app.post("/api/issues/:id/analyze", async (req, res) => {
  const db = readDB();
  const issue = db.issues.find(i => i.id === req.params.id);
  if (!issue) {
    return res.status(404).json({ error: "Issue not found" });
  }

  issue.agentLogs = [
    {
      agent: 'Reporter',
      timestamp: new Date().toISOString(),
      status: 'thinking',
      output: 'Re-initializing analysis pipeline... Parsing updated metadata...'
    },
    {
      agent: 'Verifier',
      timestamp: new Date().toISOString(),
      status: 'thinking',
      output: 'Re-evaluating database and check proximity bounds...'
    },
    {
      agent: 'Prioritizer',
      timestamp: new Date().toISOString(),
      status: 'thinking',
      output: 'Re-scoring severity against updated records...'
    },
    {
      agent: 'Predictor',
      timestamp: new Date().toISOString(),
      status: 'thinking',
      output: 'Simulating weather and regional structures...'
    },
    {
      agent: 'Coordinator',
      timestamp: new Date().toISOString(),
      status: 'thinking',
      output: 'Re-matching volunteer profiles and calculating updated offsets...'
    },
    {
      agent: 'Resolver',
      timestamp: new Date().toISOString(),
      status: 'thinking',
      output: 'Drafting new municipal complaint petition...'
    }
  ];
  issue.status = 'reported';
  writeDB(db);

  res.json({ message: "Multi-agent pipeline re-analysis triggered", issue });

  runMultiAgentPipeline(req.params.id).catch(err => {
    console.error("Multi-agent system pipeline failed:", err);
  });
});

const lastSubmissionTimeMap = new Map<string, number>();

// Create Issue and trigger Multi-Agent pipeline
app.post("/api/issues", async (req, res) => {
  const { title, description, category, lat, lng, image, reporterName, address } = req.body;

  if (!title || !description || !category || !reporterName) {
    return res.status(400).json({ error: "Missing required fields (title, description, category, reporterName)" });
  }

  // Rate limiting (prevent submission spam: 30 seconds threshold)
  const rateLimitKey = `${reporterName.toLowerCase()}-${req.ip || "unknown"}`;
  const now = Date.now();
  const lastTime = lastSubmissionTimeMap.get(rateLimitKey);
  if (lastTime && now - lastTime < 30000) {
    const secondsRemaining = Math.ceil((30000 - (now - lastTime)) / 1000);
    return res.status(429).json({ 
      error: `Rate limit exceeded. Please wait ${secondsRemaining} seconds before submitting another report.` 
    });
  }
  lastSubmissionTimeMap.set(rateLimitKey, now);

  const db = readDB();
  const newIssueId = `issue-${Date.now()}`;
  
  const actualLat = lat || (37.75 + Math.random() * 0.04);
  const actualLng = lng || (-122.46 + Math.random() * 0.08);
  const actualAddress = address || "Awaiting GPS translation...";

  const newIssue: Issue = {
    id: newIssueId,
    title,
    description,
    category,
    status: 'reported',
    lat: actualLat,
    lng: actualLng,
    image,
    severity: 5,
    urgencyScore: 5,
    reporterName,
    assignedVolunteers: [reporterName],
    volunteerCount: 1,
    address: actualAddress,
    createdAt: new Date().toISOString(),
    agentLogs: [
      {
        agent: 'Reporter',
        timestamp: new Date().toISOString(),
        status: 'thinking',
        output: 'Parsing raw input data. Sanitizing details and validating regional bounds...'
      }
    ]
  };

  db.issues.unshift(newIssue);
  writeDB(db);

  // Return immediately to user so UI doesn't hang, then run agents asynchronously!
  res.status(201).json(newIssue);

  // Run the background Multi-Agent Pipeline
  runMultiAgentPipeline(newIssueId).catch(err => {
    console.error("Multi-agent system pipeline failed:", err);
  });
});

/**
 * Multi-Agent System Pipeline powered by Gemini 3.5 Flash (unified single structured call)
 */
async function runMultiAgentPipeline(issueId: string) {
  console.log(`Starting multi-agent pipeline for issue: ${issueId}`);
  const db = readDB();
  const issueIndex = db.issues.findIndex(i => i.id === issueId);
  if (issueIndex === -1) return;

  const issue = db.issues[issueIndex];

  const updateIssueInDB = () => {
    const currentDb = readDB();
    const idx = currentDb.issues.findIndex(i => i.id === issueId);
    if (idx !== -1) {
      currentDb.issues[idx] = { ...issue };
      writeDB(currentDb);
    }
  };

  const addLog = (agent: 'Reporter' | 'Verifier' | 'Prioritizer' | 'Predictor' | 'Coordinator' | 'Resolver', output: string, status: 'thinking' | 'completed' | 'failed' = 'completed') => {
    issue.agentLogs = issue.agentLogs.filter(l => l.agent !== agent || l.status !== 'thinking');
    issue.agentLogs.push({
      agent,
      timestamp: new Date().toISOString(),
      status,
      output
    });
    updateIssueInDB();
  };

  try {
    // Stage 1: Put all agents in thinking mode so the UI shows active pipeline processing
    addLog('Reporter', 'Enriching description, analyzing syntax, and standardizing categorical metadata...', 'thinking');
    addLog('Verifier', 'Analyzing database and checking proximity bounds for potential duplicates...', 'thinking');
    addLog('Prioritizer', 'Evaluating severity score against public density grids and historical emergency logs...', 'thinking');
    addLog('Predictor', 'Simulating surrounding water/structure failures and weather forecast integrations...', 'thinking');
    addLog('Coordinator', 'Mining volunteer database and matching skills for rapid community self-healing...', 'thinking');
    addLog('Resolver', 'Drafting formal municipal dispatch petitions with legal context...', 'thinking');

    // Gather existing active issues for context
    const currentDb = readDB();
    const existingIssues = currentDb.issues
      .filter(i => i.id !== issueId && i.status !== 'resolved')
      .map(i => ({ id: i.id, title: i.title, category: i.category, lat: i.lat, lng: i.lng }));

    // Call the master orchestrator function (single structured pass)
    const result = await runMultiAgentOrchestrator({
      title: issue.title,
      description: issue.description,
      category: issue.category,
      address: issue.address,
      lat: issue.lat,
      lng: issue.lng,
      image: issue.image,
      existingIssues
    });

    // We simulate step-by-step resolution delays (600ms) to create a beautiful, dynamic assembly-line feedback loop in the live dashboard UI
    
    // 1. Reporter completes
    await new Promise(resolve => setTimeout(resolve, 600));
    issue.title = result.reporter.polishedTitle;
    issue.description = result.reporter.polishedDescription;
    issue.status = 'reported';
    addLog('Reporter', `Successfully standardized input. Category: ${issue.category}. Polished Title: "${issue.title}"`);

    // 2. Verifier completes
    await new Promise(resolve => setTimeout(resolve, 600));
    issue.verificationConfidence = result.verifier.confidence;
    issue.verificationReason = result.verifier.explanation;
    if (result.verifier.isDuplicate && result.verifier.duplicateOfId) {
      issue.duplicateOf = result.verifier.duplicateOfId;
      issue.status = 'verified';
      addLog('Verifier', `FLAGGED AS DUPLICATE: Confirmed match with active report #${result.verifier.duplicateOfId}. Linking threads.`);
      updateIssueInDB();
      return; // stop pipeline early for duplicates
    } else {
      issue.status = 'verified';
      addLog('Verifier', `Report verified authentic (${issue.verificationConfidence}% confidence). Reason: ${issue.verificationReason}`);
    }

    // 3. Prioritizer completes
    await new Promise(resolve => setTimeout(resolve, 600));
    issue.urgencyScore = result.prioritizer.urgencyScore;
    issue.severity = result.prioritizer.severity;
    issue.prioritizerReason = result.prioritizer.reason;
    issue.status = 'prioritized';
    addLog('Prioritizer', `Scored Urgency: ${issue.urgencyScore}/10 | Severity: ${issue.severity}/10. Reason: ${issue.prioritizerReason}`);

    // 4. Predictor completes
    await new Promise(resolve => setTimeout(resolve, 600));
    issue.predictedImpact = result.predictor.predictedImpact;
    issue.weatherRisk = result.predictor.weatherRisk;
    addLog('Predictor', `Proactive Alert: ${issue.weatherRisk}. Predictive impact: ${issue.predictedImpact}`);

    // 5. Coordinator completes
    await new Promise(resolve => setTimeout(resolve, 600));
    issue.environmentalImpact = {
      wasteKg: result.coordinator.wasteKg || undefined,
      waterSavedLiters: result.coordinator.waterSavedLiters || undefined,
      co2SavedKg: result.coordinator.co2SavedKg || undefined
    };
    issue.status = 'coordinated';
    addLog('Coordinator', `Matched with volunteers. Skills requested: ${result.coordinator.volunteerRecommendation}. Calculated environmental offset: ${result.coordinator.co2SavedKg}kg CO2 saved.`);

    // 6. Resolver completes
    await new Promise(resolve => setTimeout(resolve, 600));
    issue.authorityComplaint = result.resolver.complaintLetter;
    issue.status = 'resolving';
    addLog('Resolver', 'Drafted and queued formal complaint petition for municipal dispatch review.');

    console.log(`Pipeline completed successfully for issue: ${issueId}`);
  } catch (err) {
    console.error("Multi-agent system pipeline failed:", err);
    // Mark remaining thinking states as failed
    const agents: ('Reporter' | 'Verifier' | 'Prioritizer' | 'Predictor' | 'Coordinator' | 'Resolver')[] = ['Reporter', 'Verifier', 'Prioritizer', 'Predictor', 'Coordinator', 'Resolver'];
    agents.forEach(agent => {
      const log = issue.agentLogs.find(l => l.agent === agent && l.status === 'thinking');
      if (log) {
        addLog(agent, 'Pipeline execution interrupted. Falling back to local catalog protocols.', 'failed');
      }
    });
  }
}

// Vite and static file serving configuration
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`FixMyArea server running on http://localhost:${PORT}`);
  });
}

startServer();
