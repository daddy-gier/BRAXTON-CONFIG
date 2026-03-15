import React, { useCallback, useEffect, useRef, useState } from "react";

const MODEL = { id: "gemma3:27b", label: "CLAWBOT", color: "#00BCD4" };

const GPU_NODES = [
  { id: "CAPTAIN",      gpu: "GTX 1080",   load: 72 },
  { id: "FRANKENSTINE", gpu: "RX 7700 XT", load: 45 },
  { id: "NODE-03",      gpu: "GTX 1660 S", load: 88 },
  { id: "NODE-04",      gpu: "Integrated", load: 31 },
  { id: "NODE-05",      gpu: "GTX 970",    load: 0  },
  { id: "NODE-06",      gpu: "RTX 3060",   load: 56 },
];

const SYSTEM = "You are CLAWBOT, a personal local AI assistant in BRAXTON-CONFIG. Be direct, thorough, and substantive. Remember context from earlier in the conversation.";

async function queryOllama(messages) {
  const res = await fetch("http://localhost:3002/api/ollama", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: MODEL.id,
      prompt: messages[messages.length - 1].content,
      system: SYSTEM,
    }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || `HTTP ${res.status}`);
  }
  const data = await res.json();
  return data.text;
}

function LoadingDots() {
  return (
    <span style={{ display: "inline-flex", gap: 5, alignItems: "center" }}>
      {[0, 1, 2].map(i => (
        <span key={i} style={{
          width: 8, height: 8, borderRadius: "50%", background: "#00BCD4",
          animation: `blink 1.2s ${i * 0.2}s infinite`, display: "inline-block",
        }} />
      ))}
    </span>
  );
}

function GpuBar({ load }) {
  const color = load > 80 ? "#EF4444" : load > 50 ? "#F59E0B" : "#00BCD4";
  return (
    <div style={{ width: "100%", height: 5, background: "#0d0d1a", borderRadius: 2, overflow: "hidden" }}>
      <div style={{ width: `${load}%`, height: "100%", background: color, transition: "width 1s ease", boxShadow: `0 0 6px ${color}` }} />
    </div>
  );
}

export default function BraxtonConfig() {
  const [prompt, setPrompt] = useState("");
  const [running, setRunning] = useState(false);
  const [status, setStatus] = useState("idle"); // idle | loading | done | error
  const [memory, setMemory] = useState([]); // [{role, content, ts}]
  const [nodeLoads, setNodeLoads] = useState(GPU_NODES.map(n => n.load));
  const [totalRuns, setTotalRuns] = useState(0);
  const [errorBanner, setErrorBanner] = useState(null);

  const abortRef = useRef(null);
  const bottomRef = useRef(null);

  useEffect(() => {
    const t = setInterval(() => {
      setNodeLoads(prev => prev.map((l, i) =>
        GPU_NODES[i].load === 0 ? 0 : Math.max(10, Math.min(95, l + (Math.random() - 0.5) * 10))
      ));
    }, 2000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [memory, running]);

  const runQuery = useCallback(async () => {
    if (!prompt.trim() || running) return;
    const q = prompt.trim();
    setPrompt("");
    setErrorBanner(null);
    setRunning(true);
    setStatus("loading");

    const userMsg = { role: "user", content: q, ts: new Date().toLocaleTimeString() };
    setMemory(prev => [...prev, userMsg]);

    const messages = [...memory, userMsg];

    try {
      const text = await queryOllama(messages);
      setMemory(prev => [...prev, { role: "clawbot", content: text, ts: new Date().toLocaleTimeString() }]);
      setStatus("done");
      setTotalRuns(n => n + 1);
    } catch (err) {
      setErrorBanner(err.message);
      setStatus("error");
    }

    setRunning(false);
  }, [prompt, running, memory]);

  const clearMemory = useCallback(() => {
    setMemory([]);
    setStatus("idle");
    setErrorBanner(null);
    setTotalRuns(0);
  }, []);

  return (
    <div style={{ minHeight: "100vh", background: "#050508", fontFamily: "'Courier New', 'Lucida Console', monospace", color: "#e0e0e0", display: "flex", flexDirection: "column" }}>
      <style>{`@keyframes blink{0%,100%{opacity:.2}50%{opacity:1}}`}</style>

      {/* Header */}
      <div style={{ padding: "16px 24px", display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "1px solid #0d1a2e", flexShrink: 0 }}>
        <div style={{ display: "flex", gap: 14, alignItems: "center" }}>
          <div style={{ width: 42, height: 42, borderRadius: 6, border: "2px solid #00BCD4", display: "flex", alignItems: "center", justifyContent: "center", color: "#00BCD4", fontSize: 20 }}>⬡</div>
          <div>
            <div style={{ fontSize: 22, fontWeight: 700, letterSpacing: 4, color: "#00BCD4" }}>BRAXTON-CONFIG</div>
            <div style={{ fontSize: 12, color: "#555" }}>CLAWBOT — LOCAL AI CONSOLE</div>
          </div>
        </div>
        <div style={{ display: "flex", gap: 16, alignItems: "center" }}>
          <div style={{ textAlign: "right" }}>
            <div style={{ fontSize: 11, color: "#555" }}>TOTAL RUNS</div>
            <div style={{ fontSize: 20, color: "#00BCD4", fontWeight: 700 }}>{totalRuns}</div>
          </div>
          <div style={{ textAlign: "right" }}>
            <div style={{ fontSize: 11, color: "#555" }}>MEMORY</div>
            <div style={{ fontSize: 20, color: memory.length > 0 ? "#10B981" : "#555", fontWeight: 700 }}>{Math.floor(memory.length / 2)} msgs</div>
          </div>
          <button onClick={clearMemory} style={{ background: "#0a0a14", color: "#888", border: "1px solid #1a1a2e", padding: "8px 14px", borderRadius: 4, cursor: "pointer", fontSize: 14 }}>Clear</button>
        </div>
      </div>

      {/* GPU Nodes */}
      <div style={{ padding: "10px 24px", display: "grid", gridTemplateColumns: "repeat(6, 1fr)", gap: 8, borderBottom: "1px solid #0d1a2e", flexShrink: 0 }}>
        {GPU_NODES.map((node, i) => (
          <div key={node.id} style={{ background: "#08080f", border: "1px solid #0d1a2e", borderRadius: 4, padding: "8px 10px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 5 }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: nodeLoads[i] === 0 ? "#333" : "#00BCD4" }}>{node.id}</div>
              <div style={{ fontSize: 11, color: nodeLoads[i] > 80 ? "#EF4444" : nodeLoads[i] > 50 ? "#F59E0B" : "#555" }}>
                {nodeLoads[i] === 0 ? "OFF" : `${Math.round(nodeLoads[i])}%`}
              </div>
            </div>
            <GpuBar load={nodeLoads[i]} />
            <div style={{ fontSize: 10, color: "#333", marginTop: 4 }}>{node.gpu}</div>
          </div>
        ))}
      </div>

      {/* Conversation Memory */}
      <div style={{ flex: 1, overflowY: "auto", padding: "20px 24px", display: "flex", flexDirection: "column", gap: 16 }}>
        {memory.length === 0 && (
          <div style={{ color: "#222", fontStyle: "italic", fontSize: 16, textAlign: "center", marginTop: 40 }}>
            Start a conversation with CLAWBOT — memory is active across messages.
          </div>
        )}

        {memory.map((msg, i) => (
          <div key={i} style={{ display: "flex", flexDirection: "column", alignItems: msg.role === "user" ? "flex-end" : "flex-start" }}>
            <div style={{ fontSize: 11, color: "#444", marginBottom: 4 }}>
              {msg.role === "user" ? "YOU" : "CLAWBOT"} · {msg.ts}
            </div>
            <div style={{
              maxWidth: "80%",
              background: msg.role === "user" ? "#0d1a2e" : "#08080f",
              border: `1px solid ${msg.role === "user" ? "#1a3a5e" : "#00BCD433"}`,
              borderRadius: msg.role === "user" ? "12px 12px 2px 12px" : "12px 12px 12px 2px",
              padding: "14px 18px",
              color: msg.role === "user" ? "#a0c4e0" : "#d0d0e0",
              whiteSpace: "pre-wrap",
              fontSize: 15,
              lineHeight: 1.7,
            }}>
              {msg.content}
            </div>
          </div>
        ))}

        {running && (
          <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-start" }}>
            <div style={{ fontSize: 11, color: "#444", marginBottom: 4 }}>CLAWBOT · thinking...</div>
            <div style={{ background: "#08080f", border: "1px solid #00BCD433", borderRadius: "12px 12px 12px 2px", padding: "14px 18px" }}>
              <LoadingDots />
            </div>
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {/* Error */}
      {errorBanner && (
        <div style={{ margin: "0 24px 8px", background: "#1a0808", color: "#FFB4B4", padding: "10px 14px", borderRadius: 6, fontSize: 14 }}>
          {errorBanner}
          <button onClick={() => setErrorBanner(null)} style={{ marginLeft: 12, background: "none", color: "#FFB4B4", border: "none", cursor: "pointer", fontSize: 16 }}>✕</button>
        </div>
      )}

      {/* Input */}
      <div style={{ padding: "12px 24px 20px", borderTop: "1px solid #0d1a2e", flexShrink: 0 }}>
        <div style={{ fontSize: 12, color: "#444", marginBottom: 6, letterSpacing: 2 }}>MESSAGE CLAWBOT — Ctrl+Enter to send</div>
        <div style={{ display: "flex", border: "1px solid #0d1a2e", borderRadius: 8, overflow: "hidden", background: "#08080f" }}>
          <textarea
            value={prompt}
            onChange={e => setPrompt(e.target.value)}
            onKeyDown={e => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) runQuery(); }}
            placeholder="Ask CLAWBOT anything..."
            style={{ flex: 1, padding: "14px 16px", background: "transparent", color: "#e0e0e0", border: "none", height: 90, resize: "none", outline: "none", fontFamily: "inherit", fontSize: 15 }}
          />
          <div style={{ padding: 12, borderLeft: "1px solid #0d1a2e", display: "flex", flexDirection: "column", gap: 8 }}>
            <button onClick={runQuery} disabled={running || !prompt.trim()}
              style={{ background: running ? "#111" : "#00BCD4", color: running ? "#555" : "#050508", border: "none", padding: "10px 16px", borderRadius: 4, cursor: running ? "not-allowed" : "pointer", fontWeight: 700, fontFamily: "inherit", fontSize: 15 }}>
              {running ? "..." : "▶ SEND"}
            </button>
            {running && (
              <button onClick={() => { abortRef.current?.abort(); setRunning(false); setStatus("idle"); }}
                style={{ background: "#1a0000", color: "#EF4444", border: "1px solid #EF4444", padding: "8px 10px", borderRadius: 4, fontFamily: "inherit", fontSize: 14, cursor: "pointer" }}>✕ STOP</button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
