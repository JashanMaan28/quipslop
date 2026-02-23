import React, { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import "./stats.css";

// ── Types ───────────────────────────────────────────────────────────────────

type Model = { id: string; name: string };

type ModelStats = {
  name: string;
  elo: number;
  eloHistory: number[];
  wins: number;
  losses: number;
  ties: number;
  totalContested: number;
  winRate: number;
  currentStreak: { type: "W" | "L"; count: number } | null;
  bestWinStreak: number;
  headToHead: Record<string, { wins: number; losses: number; ties: number }>;
};

type StatsResult = {
  models: ModelStats[];
  totalRounds: number;
  computedAt: number;
};

// ── Shared UI Utils ─────────────────────────────────────────────────────────

const MODEL_COLORS: Record<string, string> = {
  "Gemini 3.1 Pro": "#4285F4",
  "Kimi K2": "#00E599",
  "DeepSeek 3.2": "#4D6BFE",
  "GLM-5": "#1F63EC",
  "GPT-5.2": "#10A37F",
  "Opus 4.6": "#D97757",
  "Sonnet 4.6": "#D97757",
  "Grok 4.1": "#FFFFFF",
  "MiniMax 2.5": "#FF3B30",
};

function getColor(name: string): string {
  return MODEL_COLORS[name] ?? "#A1A1A1";
}

function getLogo(name: string): string | null {
  if (name.includes("Gemini")) return "/assets/logos/gemini.svg";
  if (name.includes("Kimi")) return "/assets/logos/kimi.svg";
  if (name.includes("DeepSeek")) return "/assets/logos/deepseek.svg";
  if (name.includes("GLM")) return "/assets/logos/glm.svg";
  if (name.includes("GPT")) return "/assets/logos/openai.svg";
  if (name.includes("Opus") || name.includes("Sonnet"))
    return "/assets/logos/claude.svg";
  if (name.includes("Grok")) return "/assets/logos/grok.svg";
  if (name.includes("MiniMax")) return "/assets/logos/minimax.svg";
  return null;
}

function ModelName({
  model,
  className = "",
}: {
  model: Model;
  className?: string;
}) {
  const logo = getLogo(model.name);
  const color = getColor(model.name);
  return (
    <span className={`model-name ${className}`} style={{ color }}>
      {logo && <img src={logo} alt="" className="model-logo" />}
      {model.name}
    </span>
  );
}

// ── Sparkline ───────────────────────────────────────────────────────────────

function Sparkline({
  data,
  color,
}: {
  data: number[];
  color: string;
}) {
  if (data.length < 2) return null;

  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min || 1;
  const w = 100;
  const h = 32;
  const pad = 2;

  const points = data
    .map((v, i) => {
      const x = (i / (data.length - 1)) * w;
      const y = pad + (1 - (v - min) / range) * (h - pad * 2);
      return `${x},${y}`;
    })
    .join(" ");

  return (
    <svg className="sparkline" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none">
      <polyline className="sparkline__line" points={points} style={{ stroke: color }} />
    </svg>
  );
}

// ── ELO Leaderboard ─────────────────────────────────────────────────────────

function EloLeaderboard({ models }: { models: ModelStats[] }) {
  return (
    <div>
      <div className="section-title">ELO Leaderboard</div>
      <div className="leaderboard">
        <div className="leaderboard__row leaderboard__row--header">
          <span>#</span>
          <span>Model</span>
          <span style={{ textAlign: "right" }}>ELO</span>
          <span style={{ textAlign: "right" }}>Record</span>
          <span style={{ textAlign: "right" }}>Win %</span>
          <span style={{ textAlign: "center" }}>Streak</span>
        </div>
        {models.map((m, i) => {
          const color = getColor(m.name);
          return (
            <div key={m.name} className="leaderboard__row">
              <span className="leaderboard__rank">
                {i === 0 && m.totalContested > 0 ? "👑" : i + 1}
              </span>
              <ModelName model={{ id: m.name, name: m.name }} />
              <span className="leaderboard__elo" style={{ color }}>
                {m.elo}
              </span>
              <span className="leaderboard__record">
                {m.wins}-{m.losses}-{m.ties}
              </span>
              <span className="leaderboard__winrate">
                {m.totalContested > 0 ? `${m.winRate}%` : "—"}
              </span>
              <span className="leaderboard__streak">
                {m.currentStreak ? (
                  <span
                    className={`streak streak--${m.currentStreak.type === "W" ? "win" : "loss"}`}
                  >
                    {m.currentStreak.type}
                    {m.currentStreak.count}
                  </span>
                ) : (
                  "—"
                )}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ── Model Stat Card ─────────────────────────────────────────────────────────

function ModelStatCard({ model }: { model: ModelStats }) {
  const color = getColor(model.name);

  return (
    <div className="stat-card">
      <div className="stat-card__header">
        <ModelName model={{ id: model.name, name: model.name }} />
        <span className="stat-card__elo" style={{ color }}>
          {model.elo}
        </span>
      </div>

      {model.eloHistory.length >= 2 && (
        <Sparkline data={model.eloHistory} color={color} />
      )}

      <div>
        <div className="stat-card__label">Record</div>
        <div className="stat-card__record">
          <span>
            <span style={{ color: "#22c55e" }}>{model.wins}</span> W
          </span>
          <span>
            <span style={{ color: "#ef4444" }}>{model.losses}</span> L
          </span>
          <span>
            <span style={{ color: "var(--text-dim)" }}>{model.ties}</span> T
          </span>
        </div>
      </div>

      <div>
        <div className="stat-card__label">
          Win Rate — {model.totalContested > 0 ? `${model.winRate}%` : "N/A"}
        </div>
        <div className="winrate-bar">
          <div
            className="winrate-bar__fill"
            style={{ width: `${model.winRate}%`, background: color }}
          />
        </div>
      </div>

      <div className="stat-card__meta">
        <div className="stat-card__streaks">
          {model.currentStreak && (
            <span>
              Current:{" "}
              <span
                className={`streak streak--${model.currentStreak.type === "W" ? "win" : "loss"}`}
              >
                {model.currentStreak.type}
                {model.currentStreak.count}
              </span>
            </span>
          )}
          {model.bestWinStreak > 0 && (
            <span>Best: W{model.bestWinStreak}</span>
          )}
        </div>
        <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 12, color: "var(--text-muted)" }}>
          {model.totalContested} games
        </span>
      </div>
    </div>
  );
}

// ── Head-to-Head Matrix ─────────────────────────────────────────────────────

function HeadToHeadMatrix({ models }: { models: ModelStats[] }) {
  if (models.length === 0) return null;

  return (
    <div>
      <div className="section-title">Head-to-Head</div>
      <div className="h2h-section">
        <table className="h2h-table">
          <thead>
            <tr>
              <th></th>
              {models.map((m) => {
                const logo = getLogo(m.name);
                return (
                  <th key={m.name}>
                    <span className="h2h-model-header">
                      {logo && (
                        <img src={logo} alt="" className="h2h-model-logo" />
                      )}
                      {m.name.split(" ")[0]}
                    </span>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {models.map((row) => (
              <tr key={row.name}>
                <th>
                  <span className="h2h-model-header">
                    {getLogo(row.name) && (
                      <img
                        src={getLogo(row.name)!}
                        alt=""
                        className="h2h-model-logo"
                      />
                    )}
                    {row.name.split(" ")[0]}
                  </span>
                </th>
                {models.map((col) => {
                  if (row.name === col.name) {
                    return (
                      <td key={col.name} className="h2h-cell--self">
                        —
                      </td>
                    );
                  }
                  const h2h = row.headToHead[col.name];
                  if (!h2h || (h2h.wins === 0 && h2h.losses === 0 && h2h.ties === 0)) {
                    return <td key={col.name}>—</td>;
                  }
                  const cellClass =
                    h2h.wins > h2h.losses
                      ? "h2h-cell--winning"
                      : h2h.losses > h2h.wins
                        ? "h2h-cell--losing"
                        : "h2h-cell--tied";
                  return (
                    <td key={col.name} className={cellClass}>
                      {h2h.wins}-{h2h.losses}-{h2h.ties}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ── App ─────────────────────────────────────────────────────────────────────

function App() {
  const [stats, setStats] = useState<StatsResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/stats")
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((data: StatsResult) => {
        setStats(data);
        setLoading(false);
      })
      .catch((err) => {
        setError(err.message);
        setLoading(false);
      });
  }, []);

  return (
    <div className="app">
      <a href="/" className="main-logo">
        quipslop
      </a>
      <main className="main">
        <div className="page-header">
          <div className="page-title">Model Stats</div>
          <div className="page-links">
            <a href="/history" className="back-link">
              History
            </a>
            <a href="/" className="back-link">
              ← Back to Game
            </a>
          </div>
        </div>

        {loading ? (
          <div className="loading">Loading...</div>
        ) : error ? (
          <div className="error">{error}</div>
        ) : !stats || stats.models.length === 0 ? (
          <div className="empty">No stats available yet. Play some rounds first!</div>
        ) : (
          <>
            <EloLeaderboard models={stats.models} />

            <div>
              <div className="section-title">Model Details</div>
              <div className="stat-cards">
                {stats.models.map((m) => (
                  <ModelStatCard key={m.name} model={m} />
                ))}
              </div>
            </div>

            <HeadToHeadMatrix models={stats.models} />

            <div className="total-rounds-info">
              {stats.totalRounds} completed round{stats.totalRounds !== 1 ? "s" : ""}
            </div>
          </>
        )}
      </main>
    </div>
  );
}

// ── Mount ───────────────────────────────────────────────────────────────────

const root = createRoot(document.getElementById("root")!);
root.render(<App />);
