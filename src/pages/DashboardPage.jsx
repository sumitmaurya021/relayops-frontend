import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { apiFetch, clearToken } from "../lib/api";

const TABS = [
  { id: "events", label: "Events & Overview" },
  { id: "endpoints", label: "Endpoints" },
  { id: "api_keys", label: "API Keys" },
  { id: "alerts", label: "Alert Channels" },
  { id: "billing", label: "Billing & Usage" },
];

export function DashboardPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState("events");
  const [statusFilter, setStatusFilter] = useState("");
  const [selectedEventId, setSelectedEventId] = useState(null);

  const [epName, setEpName] = useState("");
  const [epTargetUrl, setEpTargetUrl] = useState("");
  const [copiedId, setCopiedId] = useState(null);

  const [keyName, setKeyName] = useState("");
  const [newRawKey, setNewRawKey] = useState(null);

  const [slackUrl, setSlackUrl] = useState("");

  const meQuery = useQuery({
    queryKey: ["me"],
    queryFn: () => apiFetch("/api/v1/auth/me"),
  });

  const workspace = meQuery.data?.workspaces?.[0];
  const wsId = workspace?.id;

  const endpointsQuery = useQuery({
    queryKey: ["endpoints", wsId],
    enabled: Boolean(wsId),
    queryFn: () => apiFetch(`/api/v1/workspaces/${wsId}/endpoints`),
  });

  const eventsQuery = useQuery({
    queryKey: ["events", wsId, statusFilter],
    enabled: Boolean(wsId),
    queryFn: () => {
      const qs = statusFilter ? `?status=${encodeURIComponent(statusFilter)}` : "";
      return apiFetch(`/api/v1/workspaces/${wsId}/events${qs}`);
    },
  });

  const eventDetailQuery = useQuery({
    queryKey: ["event-detail", wsId, selectedEventId],
    enabled: Boolean(wsId && selectedEventId),
    queryFn: () => apiFetch(`/api/v1/workspaces/${wsId}/events/${selectedEventId}`),
  });

  const apiKeysQuery = useQuery({
    queryKey: ["api-keys", wsId],
    enabled: Boolean(wsId && activeTab === "api_keys"),
    queryFn: () => apiFetch(`/api/v1/workspaces/${wsId}/api_keys`),
  });

  const alertsQuery = useQuery({
    queryKey: ["alerts", wsId],
    enabled: Boolean(wsId && activeTab === "alerts"),
    queryFn: () => apiFetch(`/api/v1/workspaces/${wsId}/alert_channels`),
  });

  const billingQuery = useQuery({
    queryKey: ["billing", wsId],
    enabled: Boolean(wsId && activeTab === "billing"),
    queryFn: () => apiFetch(`/api/v1/workspaces/${wsId}/billing`),
  });

  const createEndpoint = useMutation({
    mutationFn: () =>
      apiFetch(`/api/v1/workspaces/${wsId}/endpoints`, {
        method: "POST",
        body: JSON.stringify({ name: epName, target_url: epTargetUrl }),
      }),
    onSuccess: () => {
      setEpName("");
      setEpTargetUrl("");
      queryClient.invalidateQueries({ queryKey: ["endpoints", wsId] });
    },
  });

  const toggleEndpoint = useMutation({
    mutationFn: (ep) =>
      apiFetch(`/api/v1/workspaces/${wsId}/endpoints/${ep.id}`, {
        method: "PATCH",
        body: JSON.stringify({ is_active: !ep.is_active }),
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["endpoints", wsId] }),
  });

  const deleteEndpoint = useMutation({
    mutationFn: (id) => apiFetch(`/api/v1/workspaces/${wsId}/endpoints/${id}`, { method: "DELETE" }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["endpoints", wsId] }),
  });

  const replayEvent = useMutation({
    mutationFn: (eventId) =>
      apiFetch(`/api/v1/workspaces/${wsId}/events/${eventId}/replay`, { method: "POST" }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["events", wsId] });
    },
  });

  const createApiKey = useMutation({
    mutationFn: () =>
      apiFetch(`/api/v1/workspaces/${wsId}/api_keys`, {
        method: "POST",
        body: JSON.stringify({ name: keyName }),
      }),
    onSuccess: (data) => {
      setKeyName("");
      setNewRawKey(data.api_key?.raw_key || null);
      queryClient.invalidateQueries({ queryKey: ["api-keys", wsId] });
    },
  });

  const revokeApiKey = useMutation({
    mutationFn: (id) => apiFetch(`/api/v1/workspaces/${wsId}/api_keys/${id}`, { method: "DELETE" }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["api-keys", wsId] }),
  });

  const createAlert = useMutation({
    mutationFn: () =>
      apiFetch(`/api/v1/workspaces/${wsId}/alert_channels`, {
        method: "POST",
        body: JSON.stringify({ channel_type: "slack", target: slackUrl, is_active: true }),
      }),
    onSuccess: () => {
      setSlackUrl("");
      queryClient.invalidateQueries({ queryKey: ["alerts", wsId] });
    },
  });

  const deleteAlert = useMutation({
    mutationFn: (id) => apiFetch(`/api/v1/workspaces/${wsId}/alert_channels/${id}`, { method: "DELETE" }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["alerts", wsId] }),
  });

  function handleLogout() {
    clearToken();
    navigate("/login");
  }

  function copyIngestUrl(ep) {
    navigator.clipboard?.writeText(`http://localhost:3000/v1/ingest/${ep.ingest_token}`);
    setCopiedId(ep.id);
    setTimeout(() => setCopiedId(null), 1500);
  }

  if (meQuery.isLoading) return <p style={{ padding: 32 }}>Loading workspace...</p>;
  if (meQuery.isError) {
    return (
      <div className="auth-wrapper">
        <div className="auth-card">
          <div className="error-banner">Session expired. Please sign in again.</div>
          <button className="btn" onClick={handleLogout}>Go to Login</button>
        </div>
      </div>
    );
  }

  const endpoints = endpointsQuery.data?.endpoints || [];
  const events = eventsQuery.data?.events || [];
  const deliveredCount = events.filter((e) => e.status === "delivered").length;
  const dlqCount = events.filter((e) => e.status === "dlq").length;

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div>
          <div style={{ padding: "0 12px" }}>
            <div style={{ fontSize: 18, fontWeight: 700 }}>RelayOps</div>
            <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 2 }}>
              {workspace?.name} · {workspace?.plan_tier?.toUpperCase()}
            </div>
          </div>

          <nav className="nav-list">
            {TABS.map((tab) => (
              <button
                key={tab.id}
                className={`nav-item ${activeTab === tab.id ? "active" : ""}`}
                onClick={() => setActiveTab(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </nav>
        </div>

        <button className="btn btn-secondary" onClick={handleLogout}>Logout</button>
      </aside>

      <main className="main-content">
        {activeTab === "events" && (
          <>
            <div className="stats-grid">
              <div className="stat-card">
                <div className="stat-label">Active Endpoints</div>
                <div className="stat-value">{endpoints.length}</div>
              </div>
              <div className="stat-card">
                <div className="stat-label">Recent Events</div>
                <div className="stat-value">{events.length}</div>
              </div>
              <div className="stat-card">
                <div className="stat-label">Delivered</div>
                <div className="stat-value" style={{ color: "#34d399" }}>{deliveredCount}</div>
              </div>
              <div className="stat-card">
                <div className="stat-label">In DLQ</div>
                <div className="stat-value" style={{ color: dlqCount > 0 ? "#f87171" : "var(--text)" }}>{dlqCount}</div>
              </div>
            </div>

            <section className="card">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
                <h2 style={{ margin: 0, fontSize: 18 }}>Event Explorer</h2>
                <select className="input" style={{ width: "auto" }} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                  <option value="">All Statuses</option>
                  <option value="queued">Queued</option>
                  <option value="delivered">Delivered</option>
                  <option value="failed">Failed</option>
                  <option value="dlq">DLQ</option>
                </select>
              </div>

              <table className="table">
                <thead>
                  <tr>
                    <th>Event Type</th>
                    <th>Status</th>
                    <th>Attempts</th>
                    <th>Received</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {events.map((ev) => (
                    <tr key={ev.id}>
                      <td><code>{ev.event_type}</code></td>
                      <td><span className={`badge badge-${ev.status}`}>{ev.status}</span></td>
                      <td>{ev.attempts_count}</td>
                      <td style={{ color: "var(--text-muted)" }}>{new Date(ev.received_at).toLocaleString()}</td>
                      <td style={{ display: "flex", gap: 8 }}>
                        <button className="btn btn-secondary btn-sm" onClick={() => setSelectedEventId(ev.id)}>Inspect</button>
                        <button className="btn btn-secondary btn-sm" onClick={() => replayEvent.mutate(ev.id)} disabled={replayEvent.isPending}>
                          Replay
                        </button>
                      </td>
                    </tr>
                  ))}
                  {events.length === 0 && (
                    <tr><td colSpan={5} style={{ color: "var(--text-muted)" }}>No events ingested yet.</td></tr>
                  )}
                </tbody>
              </table>
            </section>
          </>
        )}

        {activeTab === "endpoints" && (
          <section className="card">
            <h2 style={{ marginTop: 0, fontSize: 18 }}>Ingest Endpoints</h2>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                createEndpoint.mutate();
              }}
              style={{ display: "flex", gap: 10, marginBottom: 18 }}
            >
              <input className="input" style={{ maxWidth: 220 }} placeholder="Endpoint Name (e.g. Stripe)" value={epName} onChange={(e) => setEpName(e.target.value)} required />
              <input className="input" placeholder="Target URL (https://...)" value={epTargetUrl} onChange={(e) => setEpTargetUrl(e.target.value)} required />
              <button className="btn" type="submit" disabled={createEndpoint.isPending} style={{ whiteSpace: "nowrap" }}>
                {createEndpoint.isPending ? "Creating..." : "+ Add Endpoint"}
              </button>
            </form>

            <table className="table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Ingest Token</th>
                  <th>Target URL</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {endpoints.map((ep) => (
                  <tr key={ep.id}>
                    <td><strong>{ep.name}</strong></td>
                    <td><code>{ep.ingest_token}</code></td>
                    <td style={{ color: "var(--text-muted)" }}>{ep.target_url}</td>
                    <td>
                      <span className={`badge ${ep.is_active ? "badge-delivered" : "badge-failed"}`}>
                        {ep.is_active ? "Active" : "Paused"}
                      </span>
                    </td>
                    <td style={{ display: "flex", gap: 6 }}>
                      <button className="btn btn-secondary btn-sm" onClick={() => copyIngestUrl(ep)}>
                        {copiedId === ep.id ? "Copied!" : "Copy URL"}
                      </button>
                      <button className="btn btn-secondary btn-sm" onClick={() => toggleEndpoint.mutate(ep)}>
                        {ep.is_active ? "Pause" : "Resume"}
                      </button>
                      <button className="btn btn-secondary btn-sm" onClick={() => deleteEndpoint.mutate(ep.id)}>
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}

        {activeTab === "api_keys" && (
          <section className="card">
            <h2 style={{ marginTop: 0, fontSize: 18 }}>API Keys</h2>
            {newRawKey && (
              <div className="code-block" style={{ marginBottom: 16 }}>
                <strong>Copy your new API key now (shown once):</strong> <code>{newRawKey}</code>
              </div>
            )}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                createApiKey.mutate();
              }}
              style={{ display: "flex", gap: 10, marginBottom: 18 }}
            >
              <input className="input" style={{ maxWidth: 300 }} placeholder="Key Name (e.g. Production CI)" value={keyName} onChange={(e) => setKeyName(e.target.value)} required />
              <button className="btn" type="submit" disabled={createApiKey.isPending}>Generate Key</button>
            </form>
            <table className="table">
              <thead>
                <tr><th>Name</th><th>Prefix</th><th>Status</th><th>Action</th></tr>
              </thead>
              <tbody>
                {(apiKeysQuery.data?.api_keys || []).map((k) => (
                  <tr key={k.id}>
                    <td>{k.name}</td>
                    <td><code>{k.key_prefix}...</code></td>
                    <td>{k.revoked_at ? "Revoked" : "Active"}</td>
                    <td>
                      {!k.revoked_at && (
                        <button className="btn btn-secondary btn-sm" onClick={() => revokeApiKey.mutate(k.id)}>Revoke</button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}

        {activeTab === "alerts" && (
          <section className="card">
            <h2 style={{ marginTop: 0, fontSize: 18 }}>Slack Alert Channels</h2>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                createAlert.mutate();
              }}
              style={{ display: "flex", gap: 10, marginBottom: 18 }}
            >
              <input className="input" placeholder="https://hooks.slack.com/services/..." value={slackUrl} onChange={(e) => setSlackUrl(e.target.value)} required />
              <button className="btn" type="submit" disabled={createAlert.isPending}>Add Slack Webhook</button>
            </form>
            <table className="table">
              <thead>
                <tr><th>Type</th><th>Target</th><th>Action</th></tr>
              </thead>
              <tbody>
                {(alertsQuery.data?.alert_channels || []).map((c) => (
                  <tr key={c.id}>
                    <td><code>{c.channel_type}</code></td>
                    <td style={{ color: "var(--text-muted)" }}>{c.target}</td>
                    <td><button className="btn btn-secondary btn-sm" onClick={() => deleteAlert.mutate(c.id)}>Remove</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        )}

        {activeTab === "billing" && (
          <section className="card">
            <h2 style={{ marginTop: 0, fontSize: 18 }}>Billing &amp; Monthly Quota</h2>
            {billingQuery.data && (
              <div className="stats-grid">
                <div className="stat-card">
                  <div className="stat-label">Current Plan</div>
                  <div className="stat-value" style={{ textTransform: "uppercase" }}>{billingQuery.data.plan_tier}</div>
                </div>
                <div className="stat-card">
                  <div className="stat-label">Monthly Events</div>
                  <div className="stat-value">
                    {billingQuery.data.usage.monthly_events_used} / {billingQuery.data.usage.monthly_events_limit.toLocaleString()}
                  </div>
                </div>
                <div className="stat-card">
                  <div className="stat-label">Endpoints Used</div>
                  <div className="stat-value">
                    {billingQuery.data.usage.endpoints_used} / {billingQuery.data.usage.max_endpoints}
                  </div>
                </div>
              </div>
            )}

            <h3 style={{ marginTop: 24, marginBottom: 12, fontSize: 16 }}>Available Plans</h3>
            <div className="stats-grid">
              {[
                { tier: "free", name: "Free", price: "$0/mo", desc: "10,000 events/mo · 2 endpoints · 3-day retention" },
                { tier: "pro", name: "Pro", price: "$29/mo", desc: "250,000 events/mo · 15 endpoints · 14-day retention", url: import.meta.env.VITE_CHECKOUT_PRO_URL },
                { tier: "business", name: "Business", price: "$99/mo", desc: "2,000,000 events/mo · Unlimited endpoints · Schema Drift", url: import.meta.env.VITE_CHECKOUT_BUSINESS_URL },
              ].map((plan) => {
                const isCurrent = billingQuery.data?.plan_tier === plan.tier;
                return (
                  <div key={plan.tier} className="stat-card" style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", gap: 12 }}>
                    <div>
                      <div className="stat-label">{plan.name}</div>
                      <div className="stat-value">{plan.price}</div>
                      <p style={{ fontSize: 13, color: "var(--text-muted)", margin: "8px 0 0" }}>{plan.desc}</p>
                    </div>
                    {isCurrent ? (
                      <button className="btn btn-secondary btn-sm" disabled>Current Plan</button>
                    ) : plan.tier === "free" ? null : (
                      <button
                        className="btn btn-sm"
                        onClick={() => {
                          if (plan.url) {
                            window.open(`${plan.url}?workspace_id=${wsId}`, "_blank", "noopener,noreferrer");
                          } else {
                            alert(`Set VITE_CHECKOUT_${plan.tier.toUpperCase()}_URL in frontend/.env to open Paddle/Stripe checkout for workspace ${wsId}`);
                          }
                        }}
                      >
                        Upgrade to {plan.name}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </main>

      {selectedEventId && (
        <div className="modal-backdrop" onClick={() => setSelectedEventId(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
              <h3 style={{ margin: 0 }}>Event Inspector</h3>
              <button className="btn btn-secondary btn-sm" onClick={() => setSelectedEventId(null)}>Close</button>
            </div>
            {eventDetailQuery.data?.event ? (
              <>
                <p><strong>Payload:</strong></p>
                <pre className="code-block">{JSON.stringify(eventDetailQuery.data.event.payload, null, 2)}</pre>
                <p style={{ marginTop: 16 }}><strong>Delivery Attempts ({eventDetailQuery.data.event.delivery_attempts.length}):</strong></p>
                <pre className="code-block">{JSON.stringify(eventDetailQuery.data.event.delivery_attempts, null, 2)}</pre>
              </>
            ) : (
              <p>Loading event details...</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
