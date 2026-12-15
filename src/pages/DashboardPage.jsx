import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { apiFetch, clearToken } from "../lib/api";

export function DashboardPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState("");
  const [epName, setEpName] = useState("");
  const [epTargetUrl, setEpTargetUrl] = useState("");

  const meQuery = useQuery({
    queryKey: ["me"],
    queryFn: () => apiFetch("/api/v1/auth/me"),
  });

  const workspace = meQuery.data?.workspaces?.[0];

  const endpointsQuery = useQuery({
    queryKey: ["endpoints", workspace?.id],
    enabled: Boolean(workspace?.id),
    queryFn: () => apiFetch(`/api/v1/workspaces/${workspace.id}/endpoints`),
  });

  const eventsQuery = useQuery({
    queryKey: ["events", workspace?.id, statusFilter],
    enabled: Boolean(workspace?.id),
    queryFn: () => {
      const qs = statusFilter ? `?status=${encodeURIComponent(statusFilter)}` : "";
      return apiFetch(`/api/v1/workspaces/${workspace.id}/events${qs}`);
    },
  });

  const createEndpoint = useMutation({
    mutationFn: () =>
      apiFetch(`/api/v1/workspaces/${workspace.id}/endpoints`, {
        method: "POST",
        body: JSON.stringify({ name: epName, target_url: epTargetUrl }),
      }),
    onSuccess: () => {
      setEpName("");
      setEpTargetUrl("");
      queryClient.invalidateQueries({ queryKey: ["endpoints", workspace?.id] });
    },
  });

  const replayEvent = useMutation({
    mutationFn: (eventId) =>
      apiFetch(`/api/v1/workspaces/${workspace.id}/events/${eventId}/replay`, { method: "POST" }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["events", workspace?.id] });
    },
  });

  function handleLogout() {
    clearToken();
    navigate("/login");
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

  return (
    <div className="dashboard-container">
      <header className="topbar">
        <div>
          <h1 style={{ margin: 0, fontSize: 22 }}>RelayOps</h1>
          <small style={{ color: "var(--text-muted)" }}>
            Workspace: <strong style={{ color: "var(--text)" }}>{workspace?.name}</strong> ({workspace?.plan_tier})
          </small>
        </div>
        <button className="btn btn-secondary" onClick={handleLogout}>Logout</button>
      </header>

      <section className="card">
        <h2 style={{ marginTop: 0, fontSize: 18 }}>Ingest Endpoints</h2>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createEndpoint.mutate();
          }}
          style={{ display: "flex", gap: 10, marginBottom: 16 }}
        >
          <input className="input" style={{ maxWidth: 220 }} placeholder="Endpoint Name (e.g. Stripe)" value={epName} onChange={(e) => setEpName(e.target.value)} required />
          <input className="input" placeholder="Target URL (https://...)" value={epTargetUrl} onChange={(e) => setEpTargetUrl(e.target.value)} required />
          <button className="btn" type="submit" disabled={createEndpoint.isPending} style={{ whiteSpace: "nowrap" }}>
            {createEndpoint.isPending ? "Creating..." : "Add Endpoint"}
          </button>
        </form>

        <table className="table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Ingest Token</th>
              <th>Target URL</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {endpointsQuery.data?.endpoints?.map((ep) => (
              <tr key={ep.id}>
                <td>{ep.name}</td>
                <td><code>{ep.ingest_token}</code></td>
                <td style={{ color: "var(--text-muted)" }}>{ep.target_url}</td>
                <td>
                  <span className={`badge ${ep.is_active ? "badge-delivered" : "badge-failed"}`}>
                    {ep.is_active ? "Active" : "Paused"}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section className="card">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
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
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {eventsQuery.data?.events?.map((ev) => (
              <tr key={ev.id}>
                <td><code>{ev.event_type}</code></td>
                <td><span className={`badge badge-${ev.status}`}>{ev.status}</span></td>
                <td>{ev.attempts_count}</td>
                <td style={{ color: "var(--text-muted)" }}>{new Date(ev.received_at).toLocaleString()}</td>
                <td>
                  <button className="btn btn-secondary" onClick={() => replayEvent.mutate(ev.id)} disabled={replayEvent.isPending}>
                    Replay
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
