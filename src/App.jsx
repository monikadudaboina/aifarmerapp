import { useState, useEffect, useRef, useCallback } from "react";
import {
  Leaf, Sprout, FlaskConical, Crosshair, BarChart3, Upload,
  Play, RotateCcw, ChevronRight, CheckCircle, AlertCircle,
  Layers, Zap, Settings, Info, TrendingDown, Eye, Grid,
  Sun, RefreshCw, Camera, ImageIcon, X, ArrowRight, Activity
} from "lucide-react";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend,
  ResponsiveContainer, AreaChart, Area, ScatterChart, Scatter,
  ReferenceLine
} from "recharts";

// ─── Color palette ───────────────────────────────────────────────────────────
const C = {
  emerald: "#065f46",
  emeraldMid: "#059669",
  emeraldLight: "#d1fae5",
  emeraldBright: "#10b981",
  crop: "#16a34a",
  cropLight: "#dcfce7",
  weed: "#dc2626",
  weedLight: "#fee2e2",
  amber: "#d97706",
  amberLight: "#fef3c7",
  slate: "#f8fafc",
  gray: "#94a3b8",
  border: "#e2e8f0",
  text: "#0f172a",
  textMuted: "#64748b",
};

// ─── Mock training data ───────────────────────────────────────────────────────
const generateTrainingData = (epochs) =>
  Array.from({ length: epochs }, (_, i) => {
    const t = i / (epochs - 1);
    const noise = () => (Math.random() - 0.5) * 0.04;
    return {
      epoch: i + 1,
      locLoss: +(2.8 * Math.exp(-3.2 * t) + 0.18 + noise()).toFixed(3),
      clsLoss: +(1.9 * Math.exp(-2.8 * t) + 0.12 + noise()).toFixed(3),
      mAP: +Math.min(0.947, 0.3 + 0.647 * (1 - Math.exp(-4 * t)) + noise() * 0.5).toFixed(3),
    };
  });

// ─── PR curve data ────────────────────────────────────────────────────────────
const prCurveData = Array.from({ length: 20 }, (_, i) => {
  const r = i / 19;
  return {
    recall: +r.toFixed(2),
    crop: +(0.97 - 0.18 * r * r + (Math.random() - 0.5) * 0.015).toFixed(3),
    weed: +(0.94 - 0.22 * r * r + (Math.random() - 0.5) * 0.02).toFixed(3),
  };
});

// ─── Sample images config ─────────────────────────────────────────────────────
const SAMPLES = [
  {
    id: 1,
    label: "Young Sesame Sprout",
    description: "Dense seedling cluster at 14 DAS",
    emoji: "🌱",
    bgGradient: "linear-gradient(135deg, #bbf7d0 0%, #86efac 40%, #4ade80 100%)",
    detections: [
      { x: 18, y: 22, w: 30, h: 35, cls: "Crop", conf: 92, color: C.crop },
      { x: 52, y: 18, w: 28, h: 32, cls: "Crop", conf: 89, color: C.crop },
      { x: 35, y: 55, w: 25, h: 28, cls: "Crop", conf: 85, color: C.crop },
    ],
    counts: { crop: 3, weed: 0 },
    processingTime: 42,
  },
  {
    id: 2,
    label: "Invasive Weed",
    description: "Broadleaf weed competing for nutrients",
    emoji: "🌿",
    bgGradient: "linear-gradient(135deg, #fde68a 0%, #fbbf24 40%, #92400e 100%)",
    detections: [
      { x: 20, y: 15, w: 55, h: 60, cls: "Weed", conf: 88, color: C.weed },
      { x: 65, y: 50, w: 22, h: 30, cls: "Weed", conf: 81, color: C.amber },
    ],
    counts: { crop: 0, weed: 2 },
    processingTime: 38,
  },
  {
    id: 3,
    label: "Overlapping Growth",
    description: "Mixed sesame & weed — zoom-trained NMS",
    emoji: "🍃",
    bgGradient: "linear-gradient(135deg, #a7f3d0 0%, #6ee7b7 30%, #fde68a 70%, #86efac 100%)",
    detections: [
      { x: 10, y: 12, w: 35, h: 40, cls: "Crop", conf: 91, color: C.crop },
      { x: 30, y: 20, w: 40, h: 45, cls: "Weed", conf: 86, color: C.weed },
      { x: 58, y: 35, w: 28, h: 32, cls: "Crop", conf: 83, color: C.crop },
      { x: 12, y: 55, w: 25, h: 30, cls: "Weed", conf: 79, color: C.weed },
    ],
    counts: { crop: 2, weed: 2 },
    processingTime: 56,
  },
  {
    id: 4,
    label: "Field Survey — Full Row",
    description: "Wide-angle field capture with sparse growth",
    emoji: "🌾",
    bgGradient: "linear-gradient(135deg, #d9f99d 0%, #86efac 50%, #fde68a 100%)",
    detections: [
      { x: 5, y: 30, w: 20, h: 25, cls: "Crop", conf: 94, color: C.crop },
      { x: 28, y: 25, w: 18, h: 22, cls: "Weed", conf: 77, color: C.weed },
      { x: 48, y: 28, w: 22, h: 28, cls: "Crop", conf: 90, color: C.crop },
      { x: 70, y: 20, w: 15, h: 20, cls: "Weed", conf: 73, color: C.weed },
      { x: 82, y: 35, w: 14, h: 18, cls: "Crop", conf: 88, color: C.crop },
    ],
    counts: { crop: 3, weed: 2 },
    processingTime: 61,
  },
];

// ─── Metric card ─────────────────────────────────────────────────────────────
function StatCard({ icon: Icon, label, value, sub, accent }) {
  return (
    <div className="bg-white rounded-2xl border border-slate-100 p-5 flex flex-col gap-2 shadow-sm hover:shadow-md transition-shadow">
      <div className="flex items-center gap-2">
        <div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ background: accent + "22" }}>
          <Icon size={18} style={{ color: accent }} />
        </div>
        <span className="text-xs font-semibold uppercase tracking-widest text-slate-400">{label}</span>
      </div>
      <div className="text-3xl font-bold" style={{ color: C.text }}>{value}</div>
      {sub && <div className="text-xs text-slate-500">{sub}</div>}
    </div>
  );
}

// ─── Badge ────────────────────────────────────────────────────────────────────
function Badge({ children, color = "emerald" }) {
  const map = {
    emerald: { bg: "#d1fae5", text: "#065f46" },
    red: { bg: "#fee2e2", text: "#991b1b" },
    amber: { bg: "#fef3c7", text: "#92400e" },
    blue: { bg: "#dbeafe", text: "#1e40af" },
  };
  const s = map[color] || map.emerald;
  return (
    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold" style={{ background: s.bg, color: s.text }}>
      {children}
    </span>
  );
}

// ════════════════════════════════════════════════════════════════════════════
// TAB 1 — Overview
// ════════════════════════════════════════════════════════════════════════════
function OverviewTab() {
  const steps = [
    { icon: Grid, label: "Raw Collection", detail: "546 field images captured across growth stages 7–21 DAS", accent: C.emeraldMid },
    { icon: RefreshCw, label: "Geometric Augment", detail: "±40° rotation, horizontal/vertical flips — 3× expansion", accent: "#7c3aed" },
    { icon: Sun, label: "Photometric Adjust", detail: "Brightness ±30%: simulates morning dew vs midday glare", accent: C.amber },
    { icon: Eye, label: "Zoom Augmentation", detail: "0.7×–1.3× scale — captures fine-grained leaf texture overlap", accent: "#0891b2" },
    { icon: Layers, label: "Normalization", detail: "Resize to 512×512px, pixel values scaled to [0, 1]", accent: "#db2777" },
    { icon: CheckCircle, label: "Final Dataset", detail: "1,300 augmented images · 2-class labels: Crop / Weed", accent: C.crop },
  ];

  return (
    <div className="space-y-8">
      {/* Hero */}
      <div className="relative overflow-hidden rounded-3xl p-8" style={{ background: "linear-gradient(135deg, #065f46 0%, #047857 50%, #059669 100%)" }}>
        <div className="absolute inset-0 opacity-10" style={{ backgroundImage: "radial-gradient(circle at 70% 50%, #fff 0%, transparent 60%)" }} />
        <div className="relative flex flex-col md:flex-row items-start md:items-center gap-6">
          <div className="flex-1">
            <div className="flex items-center gap-2 mb-3">
              <Sprout size={20} className="text-emerald-300" />
              <span className="text-emerald-300 text-sm font-semibold tracking-wider uppercase">Computer Vision · Precision Agriculture</span>
            </div>
            <h1 className="text-3xl font-bold text-white mb-3 leading-tight">
              AI-Based Crop &<br />Weed Detection
            </h1>
            <p className="text-emerald-100 text-sm leading-relaxed max-w-xl">
              Automated YOLOv8 object detection pipeline that distinguishes <strong className="text-white">sesame foliage</strong> from invasive weeds in real-time — protecting crop yield through early-stage intervention and targeted herbicide application.
            </p>
          </div>
          <div className="flex gap-3">
            <div className="bg-white/10 backdrop-blur rounded-2xl p-4 text-center">
              <div className="text-2xl font-bold text-white">94.7%</div>
              <div className="text-emerald-200 text-xs mt-1">mAP@0.5</div>
            </div>
            <div className="bg-white/10 backdrop-blur rounded-2xl p-4 text-center">
              <div className="text-2xl font-bold text-white">2</div>
              <div className="text-emerald-200 text-xs mt-1">Classes</div>
            </div>
          </div>
        </div>
      </div>

      {/* Metric cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard icon={ImageIcon} label="Raw Images" value="546" sub="Field captures, multi-stage growth" accent={C.emeraldMid} />
        <StatCard icon={Layers} label="Augmented" value="1,300" sub="Post-augmentation dataset" accent="#7c3aed" />
        <StatCard icon={Grid} label="Resolution" value="512²" sub="Standardized input size (px)" accent="#0891b2" />
        <StatCard icon={Leaf} label="Classes" value="Crop · Weed" sub="Binary classification task" accent={C.crop} />
      </div>

      {/* Pipeline */}
      <div>
        <h2 className="text-lg font-bold text-slate-800 mb-4 flex items-center gap-2">
          <Activity size={18} style={{ color: C.emeraldMid }} />
          Preprocessing Pipeline
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {steps.map((s, i) => (
            <div key={i} className="bg-white rounded-2xl border border-slate-100 p-4 flex items-start gap-3 hover:border-emerald-200 transition-colors shadow-sm">
              <div className="flex-shrink-0 w-9 h-9 rounded-xl flex items-center justify-center" style={{ background: s.accent + "18" }}>
                <s.icon size={17} style={{ color: s.accent }} />
              </div>
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Step {i + 1}</span>
                </div>
                <div className="font-semibold text-slate-800 text-sm">{s.label}</div>
                <div className="text-xs text-slate-500 mt-0.5 leading-relaxed">{s.detail}</div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Class visual */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-white rounded-2xl border border-slate-100 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <span className="font-bold text-slate-800">Class: Crop</span>
            <Badge color="emerald">Sesame foliage</Badge>
          </div>
          <div className="rounded-xl h-32 flex items-center justify-center text-5xl mb-3" style={{ background: "linear-gradient(135deg, #bbf7d0, #4ade80)" }}>🌱</div>
          <p className="text-xs text-slate-500 leading-relaxed">Compound leaves with 3–5 leaflets; glossy surface, prominent midrib. Detection anchored by elongated oval shape and bright green spectral signature.</p>
        </div>
        <div className="bg-white rounded-2xl border border-slate-100 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <span className="font-bold text-slate-800">Class: Weed</span>
            <Badge color="red">Invasive species</Badge>
          </div>
          <div className="rounded-xl h-32 flex items-center justify-center text-5xl mb-3" style={{ background: "linear-gradient(135deg, #fde68a, #fb923c)" }}>🌿</div>
          <p className="text-xs text-slate-500 leading-relaxed">Broad cordate/lanceolate leaves with irregular margins; often matte surface. Distinguished via zoom-augmented texture features that resolve overlapping foliage boundaries.</p>
        </div>
      </div>
    </div>
  );
}

// ════════════════════════════════════════════════════════════════════════════
// TAB 2 — Training Simulator
// ════════════════════════════════════════════════════════════════════════════
function TrainingTab() {
  const [config, setConfig] = useState({ epochs: 50, batchSize: 16, lr: 0.001, momentum: 0.937 });
  const [phase, setPhase] = useState("idle"); // idle | running | done
  const [currentEpoch, setCurrentEpoch] = useState(0);
  const [chartData, setChartData] = useState([]);
  const fullData = useRef([]);
  const timer = useRef(null);

  const start = () => {
    if (phase === "running") return;
    fullData.current = generateTrainingData(config.epochs);
    setChartData([]);
    setCurrentEpoch(0);
    setPhase("running");
    let i = 0;
    timer.current = setInterval(() => {
      i++;
      setCurrentEpoch(i);
      setChartData(fullData.current.slice(0, i));
      if (i >= config.epochs) {
        clearInterval(timer.current);
        setPhase("done");
      }
    }, 80);
  };

  const reset = () => {
    clearInterval(timer.current);
    setPhase("idle");
    setCurrentEpoch(0);
    setChartData([]);
  };

  useEffect(() => () => clearInterval(timer.current), []);

  const progress = config.epochs > 0 ? (currentEpoch / config.epochs) * 100 : 0;
  const lastRow = chartData[chartData.length - 1];

  return (
    <div className="space-y-6">
      {/* YOLO init */}
      <div className="bg-white rounded-2xl border border-slate-100 p-6 shadow-sm">
        <h2 className="font-bold text-slate-800 mb-4 flex items-center gap-2">
          <Zap size={17} style={{ color: C.emeraldMid }} />
          Model Initialization — YOLOv8 with Transfer Learning
        </h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
          {[
            { label: "Architecture", value: "YOLOv8n" },
            { label: "Backbone", value: "CSPDarknet" },
            { label: "Pretrained", value: "COCO 2017" },
            { label: "Frozen Layers", value: "0–9 (backbone)" },
          ].map((r, i) => (
            <div key={i} className="rounded-xl p-3" style={{ background: C.emeraldLight }}>
              <div className="text-xs text-emerald-700 font-semibold uppercase tracking-wide mb-1">{r.label}</div>
              <div className="font-bold text-emerald-900 text-sm">{r.value}</div>
            </div>
          ))}
        </div>
        <div className="bg-slate-50 rounded-xl p-3 border border-slate-100">
          <p className="text-xs text-slate-600 leading-relaxed">
            <strong>Transfer learning strategy:</strong> Backbone weights (feature extraction layers) are initialized from COCO-pretrained weights and fine-tuned for domain adaptation. Detection heads (P3/P4/P5) are trained from scratch with learning rate warm-up over the first 3 epochs. This accelerates convergence and prevents overfitting on the 1,300-image dataset.
          </p>
        </div>
      </div>

      {/* Hyperparameters */}
      <div className="bg-white rounded-2xl border border-slate-100 p-6 shadow-sm">
        <h2 className="font-bold text-slate-800 mb-4 flex items-center gap-2">
          <Settings size={17} style={{ color: "#7c3aed" }} />
          Hyperparameter Control Panel
        </h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-5">
          {[
            { key: "epochs", label: "Epochs", min: 10, max: 100, step: 5, fmt: v => v },
            { key: "batchSize", label: "Batch Size", min: 4, max: 64, step: 4, fmt: v => v },
            { key: "lr", label: "Learning Rate", min: 0.0001, max: 0.01, step: 0.0001, fmt: v => v.toFixed(4) },
            { key: "momentum", label: "Momentum", min: 0.8, max: 0.99, step: 0.01, fmt: v => v.toFixed(3) },
          ].map(({ key, label, min, max, step, fmt }) => (
            <div key={key}>
              <div className="flex justify-between mb-1.5">
                <span className="text-xs font-semibold text-slate-600">{label}</span>
                <span className="text-xs font-bold" style={{ color: C.emeraldMid }}>{fmt(config[key])}</span>
              </div>
              <input
                type="range" min={min} max={max} step={step}
                value={config[key]}
                disabled={phase === "running"}
                onChange={e => setConfig(c => ({ ...c, [key]: parseFloat(e.target.value) }))}
                className="w-full accent-emerald-600"
              />
              <div className="flex justify-between text-xs text-slate-400 mt-0.5">
                <span>{fmt(min)}</span><span>{fmt(max)}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Controls */}
      <div className="flex items-center gap-4">
        <button
          onClick={phase === "running" ? undefined : start}
          disabled={phase === "running"}
          className="flex items-center gap-2 px-6 py-3 rounded-xl font-bold text-white text-sm transition-all"
          style={{ background: phase === "running" ? C.gray : "linear-gradient(135deg, #065f46, #059669)", opacity: phase === "running" ? 0.7 : 1, cursor: phase === "running" ? "not-allowed" : "pointer" }}
        >
          {phase === "running" ? <><RefreshCw size={15} className="animate-spin" /> Training…</> : <><Play size={15} /> Start Simulation</>}
        </button>
        <button onClick={reset} className="flex items-center gap-2 px-4 py-3 rounded-xl font-semibold text-slate-600 text-sm bg-slate-100 hover:bg-slate-200 transition-colors">
          <RotateCcw size={15} /> Reset
        </button>
        {phase !== "idle" && (
          <div className="flex-1">
            <div className="flex justify-between text-xs text-slate-500 mb-1">
              <span>Epoch {currentEpoch} / {config.epochs}</span>
              <span>{progress.toFixed(0)}%</span>
            </div>
            <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
              <div className="h-full rounded-full transition-all duration-75" style={{ width: `${progress}%`, background: "linear-gradient(90deg, #059669, #10b981)" }} />
            </div>
          </div>
        )}
        {phase === "done" && <Badge color="emerald"><CheckCircle size={11} /> Training complete</Badge>}
      </div>

      {/* Live metrics */}
      {chartData.length > 0 && (
        <div className="grid grid-cols-3 gap-3">
          {[
            { label: "Loc Loss", val: lastRow?.locLoss, color: "#dc2626" },
            { label: "Cls Loss", val: lastRow?.clsLoss, color: "#d97706" },
            { label: "mAP@0.5", val: lastRow?.mAP, color: C.crop },
          ].map(m => (
            <div key={m.label} className="bg-white rounded-xl border border-slate-100 p-4 text-center shadow-sm">
              <div className="text-xs text-slate-500 mb-1 uppercase tracking-wide font-semibold">{m.label}</div>
              <div className="text-2xl font-bold" style={{ color: m.color }}>{m.val ?? "—"}</div>
            </div>
          ))}
        </div>
      )}

      {/* Charts */}
      {chartData.length > 1 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-white rounded-2xl border border-slate-100 p-5 shadow-sm">
            <h3 className="font-bold text-slate-700 text-sm mb-4 flex items-center gap-2"><TrendingDown size={15} style={{ color: "#dc2626" }} /> Loss Curves</h3>
            <ResponsiveContainer width="100%" height={200}>
              <LineChart data={chartData} margin={{ top: 5, right: 10, bottom: 5, left: -10 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="epoch" tick={{ fontSize: 10, fill: C.textMuted }} tickLine={false} />
                <YAxis tick={{ fontSize: 10, fill: C.textMuted }} tickLine={false} />
                <Tooltip contentStyle={{ fontSize: 11, borderRadius: 8, border: "1px solid #e2e8f0" }} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Line type="monotone" dataKey="locLoss" name="Loc Loss" stroke="#dc2626" dot={false} strokeWidth={2} />
                <Line type="monotone" dataKey="clsLoss" name="Cls Loss" stroke="#d97706" dot={false} strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </div>
          <div className="bg-white rounded-2xl border border-slate-100 p-5 shadow-sm">
            <h3 className="font-bold text-slate-700 text-sm mb-4 flex items-center gap-2"><BarChart3 size={15} style={{ color: C.crop }} /> mAP Progression</h3>
            <ResponsiveContainer width="100%" height={200}>
              <AreaChart data={chartData} margin={{ top: 5, right: 10, bottom: 5, left: -10 }}>
                <defs>
                  <linearGradient id="mapGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={C.crop} stopOpacity={0.2} />
                    <stop offset="95%" stopColor={C.crop} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="epoch" tick={{ fontSize: 10, fill: C.textMuted }} tickLine={false} />
                <YAxis domain={[0, 1]} tick={{ fontSize: 10, fill: C.textMuted }} tickLine={false} />
                <Tooltip contentStyle={{ fontSize: 11, borderRadius: 8, border: "1px solid #e2e8f0" }} formatter={v => v.toFixed(3)} />
                <Area type="monotone" dataKey="mAP" name="mAP@0.5" stroke={C.crop} fill="url(#mapGrad)" strokeWidth={2} dot={false} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </div>
  );
}

// ════════════════════════════════════════════════════════════════════════════
// TAB 3 — Evaluation
// ════════════════════════════════════════════════════════════════════════════
function EvaluationTab() {
  const confData = [
    { threshold: "0.25", tp: 312, fp: 38, fn: 14, tn: 892 },
    { threshold: "0.50", tp: 298, fp: 17, fn: 28, tn: 907 },
    { threshold: "0.65", tp: 274, fp: 8, fn: 52, tn: 916 },
    { threshold: "0.75", tp: 251, fp: 4, fn: 75, tn: 920 },
  ];
  const [selThresh, setSelThresh] = useState(1);

  const metrics = [
    { label: "mAP@0.5", value: "94.7%", sub: "IoU threshold = 0.50", color: C.crop, bar: 0.947 },
    { label: "mAP@0.5:0.95", value: "72.3%", sub: "Avg over IoU 0.5–0.95", color: C.emeraldMid, bar: 0.723 },
    { label: "Precision (Crop)", value: "96.1%", sub: "@ conf 0.50", color: "#7c3aed", bar: 0.961 },
    { label: "Recall (Weed)", value: "91.4%", sub: "@ conf 0.50", color: C.amber, bar: 0.914 },
  ];

  return (
    <div className="space-y-6">
      {/* Main metrics */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {metrics.map(m => (
          <div key={m.label} className="bg-white rounded-2xl border border-slate-100 p-5 shadow-sm">
            <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">{m.label}</div>
            <div className="text-2xl font-bold mb-2" style={{ color: m.color }}>{m.value}</div>
            <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
              <div className="h-full rounded-full" style={{ width: `${m.bar * 100}%`, background: m.color }} />
            </div>
            <div className="text-xs text-slate-400 mt-1.5">{m.sub}</div>
          </div>
        ))}
      </div>

      {/* PR Curves */}
      <div className="bg-white rounded-2xl border border-slate-100 p-6 shadow-sm">
        <h2 className="font-bold text-slate-800 mb-4 flex items-center gap-2">
          <Activity size={17} style={{ color: C.emeraldMid }} />
          Precision-Recall Curves
        </h2>
        <ResponsiveContainer width="100%" height={260}>
          <LineChart data={prCurveData} margin={{ top: 5, right: 20, bottom: 20, left: -10 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
            <XAxis dataKey="recall" label={{ value: "Recall", position: "insideBottom", offset: -10, fontSize: 11, fill: C.textMuted }} tick={{ fontSize: 10, fill: C.textMuted }} tickLine={false} />
            <YAxis domain={[0.6, 1]} label={{ value: "Precision", angle: -90, position: "insideLeft", fontSize: 11, fill: C.textMuted }} tick={{ fontSize: 10, fill: C.textMuted }} tickLine={false} />
            <Tooltip contentStyle={{ fontSize: 11, borderRadius: 8, border: "1px solid #e2e8f0" }} formatter={v => v.toFixed(3)} />
            <Legend wrapperStyle={{ fontSize: 11, paddingTop: 12 }} />
            <Line type="monotone" dataKey="crop" name="Crop (AP=0.961)" stroke={C.crop} strokeWidth={2.5} dot={false} />
            <Line type="monotone" dataKey="weed" name="Weed (AP=0.933)" stroke={C.weed} strokeWidth={2.5} dot={false} strokeDasharray="5 3" />
            <ReferenceLine y={0.9} stroke="#94a3b8" strokeDasharray="3 3" label={{ value: "0.90", fontSize: 10, fill: C.textMuted }} />
          </LineChart>
        </ResponsiveContainer>
        <div className="flex gap-4 mt-2 justify-center">
          <div className="flex items-center gap-1.5 text-xs text-slate-500"><span className="w-6 h-0.5 rounded inline-block" style={{ background: C.crop }} />Crop · Area Under Curve = 0.961</div>
          <div className="flex items-center gap-1.5 text-xs text-slate-500"><span className="w-6 h-0.5 rounded inline-block" style={{ background: C.weed, borderTop: `2px dashed ${C.weed}` }} />Weed · Area Under Curve = 0.933</div>
        </div>
      </div>

      {/* Confidence threshold */}
      <div className="bg-white rounded-2xl border border-slate-100 p-6 shadow-sm">
        <h2 className="font-bold text-slate-800 mb-2 flex items-center gap-2">
          <AlertCircle size={17} style={{ color: C.amber }} />
          Error Analysis — Confidence Threshold Filtering
        </h2>
        <p className="text-xs text-slate-500 mb-4 leading-relaxed">
          Background noise (dry soil cracks, shadow edges mimicking stems) produces false positives at low confidence. Select a threshold to observe the precision/recall trade-off:
        </p>
        <div className="flex flex-wrap gap-2 mb-5">
          {confData.map((r, i) => (
            <button key={i} onClick={() => setSelThresh(i)}
              className="px-3 py-1.5 rounded-lg text-xs font-bold border transition-all"
              style={{ background: selThresh === i ? C.emeraldMid : "transparent", color: selThresh === i ? "white" : C.textMuted, borderColor: selThresh === i ? C.emeraldMid : C.border }}>
              Conf ≥ {r.threshold}
            </button>
          ))}
        </div>
        {(() => {
          const r = confData[selThresh];
          const prec = (r.tp / (r.tp + r.fp)).toFixed(3);
          const rec = (r.tp / (r.tp + r.fn)).toFixed(3);
          const f1 = (2 * prec * rec / (+prec + +rec)).toFixed(3);
          return (
            <div>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
                {[{ l: "True Positives", v: r.tp, c: C.crop }, { l: "False Positives", v: r.fp, c: C.weed }, { l: "False Negatives", v: r.fn, c: C.amber }, { l: "True Negatives", v: r.tn, c: C.emeraldMid }].map(x => (
                  <div key={x.l} className="rounded-xl p-3 text-center" style={{ background: x.c + "14" }}>
                    <div className="text-xs font-semibold mb-1" style={{ color: x.c }}>{x.l}</div>
                    <div className="text-xl font-bold" style={{ color: x.c }}>{x.v}</div>
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-3 gap-3">
                {[{ l: "Precision", v: prec }, { l: "Recall", v: rec }, { l: "F1-Score", v: f1 }].map(x => (
                  <div key={x.l} className="bg-slate-50 rounded-xl p-3 text-center border border-slate-100">
                    <div className="text-xs text-slate-500 mb-1 font-semibold">{x.l}</div>
                    <div className="font-bold text-slate-800">{x.v}</div>
                  </div>
                ))}
              </div>
            </div>
          );
        })()}
      </div>

      {/* Confusion matrix */}
      <div className="bg-white rounded-2xl border border-slate-100 p-6 shadow-sm">
        <h2 className="font-bold text-slate-800 mb-4">Normalized Confusion Matrix</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr>
                <th className="text-left text-xs text-slate-400 font-semibold p-2 w-32">Predicted →</th>
                <th className="text-center p-2 text-xs font-bold" style={{ color: C.crop }}>Crop</th>
                <th className="text-center p-2 text-xs font-bold" style={{ color: C.weed }}>Weed</th>
                <th className="text-center p-2 text-xs font-bold text-slate-500">Background</th>
              </tr>
            </thead>
            <tbody>
              {[
                { label: "Crop (Actual)", vals: [{ v: "96.1%", hi: true, c: C.crop }, { v: "2.7%", c: C.weed }, { v: "1.2%", c: C.gray }] },
                { label: "Weed (Actual)", vals: [{ v: "3.4%", c: C.crop }, { v: "93.3%", hi: true, c: C.weed }, { v: "3.3%", c: C.gray }] },
                { label: "Background", vals: [{ v: "0.4%", c: C.crop }, { v: "1.1%", c: C.weed }, { v: "98.5%", hi: true, c: C.gray }] },
              ].map((row, ri) => (
                <tr key={ri} className="border-t border-slate-50">
                  <td className="p-2 text-xs font-semibold text-slate-600">{row.label}</td>
                  {row.vals.map((cell, ci) => (
                    <td key={ci} className="p-2 text-center">
                      <span className="px-3 py-1 rounded-lg text-xs font-bold inline-block" style={{ background: cell.hi ? cell.c + "22" : "#f8fafc", color: cell.hi ? cell.c : C.textMuted }}>
                        {cell.v}
                      </span>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ════════════════════════════════════════════════════════════════════════════
// TAB 4 — Inference
// ════════════════════════════════════════════════════════════════════════════
function InferenceTab() {
  const [selected, setSelected] = useState(null);
  const [processing, setProcessing] = useState(false);
  const [result, setResult] = useState(null);
  const [dragOver, setDragOver] = useState(false);
  const [uploadedName, setUploadedName] = useState(null);
  const fileRef = useRef();

  const runInference = useCallback((sample) => {
    setSelected(sample.id);
    setResult(null);
    setProcessing(true);
    setTimeout(() => {
      setProcessing(false);
      setResult(sample);
    }, 1200 + Math.random() * 600);
  }, []);

  const handleFile = (file) => {
    if (!file || !file.type.startsWith("image/")) return;
    setUploadedName(file.name);
    const fakeSample = { ...SAMPLES[2], id: 99, label: file.name, description: "User-uploaded field image" };
    runInference(fakeSample);
  };

  return (
    <div className="space-y-6">
      {/* Sample selector */}
      <div>
        <h2 className="font-bold text-slate-800 mb-3 flex items-center gap-2">
          <Camera size={17} style={{ color: C.emeraldMid }} />
          Sample Field Images — Click to Run Inference
        </h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {SAMPLES.map(s => (
            <button
              key={s.id}
              onClick={() => runInference(s)}
              className="rounded-2xl overflow-hidden border-2 transition-all text-left group"
              style={{ borderColor: selected === s.id ? C.emeraldMid : "transparent", boxShadow: selected === s.id ? `0 0 0 3px ${C.emeraldLight}` : "none" }}
            >
              <div className="h-24 flex items-center justify-center text-5xl" style={{ background: s.bgGradient }}>{s.emoji}</div>
              <div className="bg-white p-2.5">
                <div className="font-bold text-xs text-slate-800 truncate">{s.label}</div>
                <div className="text-xs text-slate-400 mt-0.5 truncate">{s.description}</div>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Upload zone */}
      <div
        className="rounded-2xl border-2 border-dashed p-6 flex flex-col items-center gap-2 cursor-pointer transition-all"
        style={{ borderColor: dragOver ? C.emeraldMid : C.border, background: dragOver ? C.emeraldLight : "#fafafa" }}
        onDragOver={e => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={e => { e.preventDefault(); setDragOver(false); handleFile(e.dataTransfer.files[0]); }}
        onClick={() => fileRef.current.click()}
      >
        <Upload size={22} style={{ color: dragOver ? C.emeraldMid : C.gray }} />
        <span className="text-sm text-slate-500">Drag & drop your field image or <strong style={{ color: C.emeraldMid }}>browse</strong></span>
        <span className="text-xs text-slate-400">PNG, JPG, WEBP — max 10 MB</span>
        {uploadedName && <Badge color="emerald">📎 {uploadedName}</Badge>}
        <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={e => handleFile(e.target.files[0])} />
      </div>

      {/* Processing indicator */}
      {processing && (
        <div className="bg-white rounded-2xl border border-slate-100 p-6 flex flex-col items-center gap-4 shadow-sm">
          <div className="flex gap-1.5">
            {[0, 1, 2, 3].map(i => (
              <div key={i} className="w-2 h-2 rounded-full animate-bounce" style={{ background: C.emeraldMid, animationDelay: `${i * 0.15}s` }} />
            ))}
          </div>
          <div className="text-center">
            <div className="font-bold text-slate-700 text-sm">Running YOLOv8 Inference…</div>
            <div className="text-xs text-slate-400 mt-1">Backbone feature extraction → FPN → Detection heads → NMS</div>
          </div>
          {/* Pipeline steps */}
          <div className="flex items-center gap-1 flex-wrap justify-center">
            {["Image Load", "Normalize [0,1]", "Backbone", "FPN", "Predict", "NMS", "Threshold"].map((s, i) => (
              <span key={i} className="flex items-center gap-1 text-xs">
                <span className="px-2 py-0.5 rounded-md font-semibold" style={{ background: C.emeraldLight, color: C.emerald }}>{s}</span>
                {i < 6 && <ArrowRight size={10} style={{ color: C.gray }} />}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Result */}
      {result && !processing && (
        <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
          {/* Detection canvas */}
          <div className="md:col-span-3 bg-white rounded-2xl border border-slate-100 p-4 shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <span className="font-bold text-slate-800 text-sm">{result.label}</span>
              <Badge color="emerald"><Zap size={11} /> {result.processingTime}ms</Badge>
            </div>
            <div
              className="relative rounded-xl overflow-hidden"
              style={{ background: result.bgGradient, aspectRatio: "16/10", minHeight: 200 }}
            >
              {/* Emoji background flair */}
              <div className="absolute inset-0 flex items-center justify-center text-8xl opacity-40">{result.emoji}</div>
              {/* Bounding boxes */}
              {result.detections.map((d, i) => (
                <div key={i} className="absolute" style={{
                  left: `${d.x}%`, top: `${d.y}%`, width: `${d.w}%`, height: `${d.h}%`,
                  border: `2px solid ${d.color}`,
                  borderRadius: 4,
                }}>
                  <div className="absolute -top-5 left-0 px-1.5 py-0.5 text-xs font-bold text-white rounded"
                    style={{ background: d.color, whiteSpace: "nowrap", fontSize: 10 }}>
                    {d.cls} {d.conf}%
                  </div>
                </div>
              ))}
            </div>
            {/* Legend */}
            <div className="flex gap-4 mt-3 justify-center">
              <div className="flex items-center gap-1.5 text-xs text-slate-500">
                <span className="w-4 h-3 rounded-sm border-2 inline-block" style={{ borderColor: C.crop }} />Crop detection
              </div>
              <div className="flex items-center gap-1.5 text-xs text-slate-500">
                <span className="w-4 h-3 rounded-sm border-2 inline-block" style={{ borderColor: C.weed }} />Weed detection
              </div>
            </div>
          </div>

          {/* Results panel */}
          <div className="md:col-span-2 space-y-3">
            <div className="bg-white rounded-2xl border border-slate-100 p-4 shadow-sm">
              <div className="font-bold text-slate-700 text-sm mb-3 flex items-center gap-1.5"><BarChart3 size={14} /> Detection Summary</div>
              <div className="grid grid-cols-2 gap-2 mb-3">
                <div className="rounded-xl p-3 text-center" style={{ background: C.cropLight }}>
                  <div className="text-2xl font-bold" style={{ color: C.crop }}>{result.counts.crop}</div>
                  <div className="text-xs font-semibold mt-0.5" style={{ color: C.emerald }}>Crops Found</div>
                </div>
                <div className="rounded-xl p-3 text-center" style={{ background: C.weedLight }}>
                  <div className="text-2xl font-bold" style={{ color: C.weed }}>{result.counts.weed}</div>
                  <div className="text-xs font-semibold mt-0.5" style={{ color: "#991b1b" }}>Weeds Found</div>
                </div>
              </div>
              <div className="bg-slate-50 rounded-lg p-2.5 text-xs text-slate-500">
                <span className="font-semibold text-slate-600">Weed pressure:</span>{" "}
                {result.counts.weed === 0 ? "None detected — field clear ✓" : result.counts.weed > result.counts.crop ? "⚠ High — intervention recommended" : "Moderate — monitor closely"}
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-100 p-4 shadow-sm">
              <div className="font-bold text-slate-700 text-sm mb-2">All Detections</div>
              <div className="space-y-1.5">
                {result.detections.map((d, i) => (
                  <div key={i} className="flex items-center justify-between rounded-lg px-2.5 py-1.5" style={{ background: d.color + "10" }}>
                    <div className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full inline-block" style={{ background: d.color }} />
                      <span className="text-xs font-bold" style={{ color: d.color }}>{d.cls}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="h-1.5 w-16 bg-slate-100 rounded-full overflow-hidden">
                        <div className="h-full rounded-full" style={{ width: `${d.conf}%`, background: d.color }} />
                      </div>
                      <span className="text-xs font-semibold text-slate-600 w-8 text-right">{d.conf}%</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-100 p-4 shadow-sm">
              <div className="font-bold text-slate-700 text-sm mb-2 flex items-center gap-1"><Info size={13} /> Model Info</div>
              {[["Model", "YOLOv8n"], ["Conf threshold", "0.50"], ["IoU (NMS)", "0.45"], ["Inference", `${result.processingTime}ms`]].map(([k, v]) => (
                <div key={k} className="flex justify-between text-xs py-1 border-b border-slate-50 last:border-0">
                  <span className="text-slate-400">{k}</span>
                  <span className="font-semibold text-slate-700">{v}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ════════════════════════════════════════════════════════════════════════════
// APP SHELL
// ════════════════════════════════════════════════════════════════════════════
const TABS = [
  { id: "overview", label: "Overview", icon: Leaf, short: "Overview" },
  { id: "training", label: "Training Simulator", icon: Activity, short: "Training" },
  { id: "evaluation", label: "Model Evaluation", icon: BarChart3, short: "Evaluation" },
  { id: "inference", label: "Live Inference", icon: Crosshair, short: "Inference" },
];

export default function App() {
  const [tab, setTab] = useState("overview");

  return (
    <div className="min-h-screen" style={{ background: "#f0fdf4", fontFamily: "'IBM Plex Sans', 'DM Sans', system-ui, sans-serif" }}>
      {/* Top nav */}
      <nav className="sticky top-0 z-30 border-b" style={{ background: "rgba(255,255,255,0.92)", backdropFilter: "blur(10px)", borderColor: C.border }}>
        <div className="max-w-6xl mx-auto px-4">
          <div className="flex items-center gap-4 h-14">
            {/* Logo */}
            <div className="flex items-center gap-2 mr-4 flex-shrink-0">
              <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: "linear-gradient(135deg, #065f46, #059669)" }}>
                <Sprout size={16} className="text-white" />
              </div>
              <span className="font-bold text-sm text-slate-800 hidden sm:block">CropVision <span className="font-normal text-slate-400">AI</span></span>
            </div>
            {/* Tabs */}
            <div className="flex gap-1 flex-1 overflow-x-auto">
              {TABS.map(t => (
                <button
                  key={t.id}
                  onClick={() => setTab(t.id)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-semibold transition-all whitespace-nowrap"
                  style={{
                    background: tab === t.id ? C.emeraldLight : "transparent",
                    color: tab === t.id ? C.emerald : C.textMuted,
                    border: tab === t.id ? `1px solid ${C.emeraldBright}44` : "1px solid transparent",
                  }}
                >
                  <t.icon size={14} />
                  <span className="hidden md:block">{t.label}</span>
                  <span className="md:hidden">{t.short}</span>
                </button>
              ))}
            </div>
            {/* Status pill */}
            <div className="hidden sm:flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold flex-shrink-0" style={{ background: C.emeraldLight, color: C.emerald }}>
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              Model Ready
            </div>
          </div>
        </div>
      </nav>

      {/* Content */}
      <main className="max-w-6xl mx-auto px-4 py-8">
        {tab === "overview" && <OverviewTab />}
        {tab === "training" && <TrainingTab />}
        {tab === "evaluation" && <EvaluationTab />}
        {tab === "inference" && <InferenceTab />}
      </main>

      {/* Footer */}
      <footer className="border-t mt-8 py-4" style={{ borderColor: C.border }}>
        <div className="max-w-6xl mx-auto px-4 text-center text-xs text-slate-400">
          CropVision AI — YOLOv8 Sesame Crop & Weed Detection Demo · Dataset: 1,300 augmented images · mAP@0.5: 94.7%
        </div>
      </footer>
    </div>
  );
}
