import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { apiFetch, clearToken, type Endpoint, type WebhookEvent, type Workspace } from "../lib/api";

export function DashboardPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [epName, setEpName] = useState("");
  const [epTargetUrl, setEpTargetUrl] = useState("");

  const meQuery = useQuery({
    queryKey: ["me"],
    queryFn: () => apiFetch<{ user: { name: string; email: string }; workspaces: Workspace[] }>("/api/v1/auth/me"),
  });

  const workspace = meQuery.data?.workspaces[0];

  const endpointsQuery = useQuery({
    queryKey: ["endpoints", workspace?.id],
    enabled: Boolean(workspace?.id),
    queryFn: () => apiFetch<{ endpoints: Endpoint[] }>(`/api/v1/workspaces/${workspace!.id}/endpoints`),
  });

  const eventsQuery = useQuery({
    queryKey: ["events", workspace?.id, statusFilter],
    enabled: Boolean(workspace?.id),
    queryFn: () => {
      const qs = statusFilter ? `?status=${encodeURIComponent(statusFilter)}` : "";
      return apiFetch<{ events: WebhookEvent[] }>(`/api/v1/workspaces/${workspace!.id}/events${qs}`);
    },
  });

  const createEndpoint = useMutation({
    mutationFn: () =>
      apiFetch(`/api/v1/workspaces/${workspace!.id}/endpoints`, {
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
    mutationFn: (eventId: string) =>
      apiFetch(`/api/v1/workspaces/${workspace!.id}/events/${eventId}/replay`, { method: "POST" }),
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
      <div style={{ padding: 32 }}>
        <p style={{ color: "crimson" }}>Session expired. Please sign in again.</p>
        <button onClick={handleLogout}>Go to Login</button>
      </div>
    );
  }

  return (
    <div style={{ maxWidth: 1040, margin: "24px auto", padding: "0 16px", fontFamily: "system-ui, sans-serif" }}>
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "1px solid #e5e7eb", paddingBottom: 12 }}>
        <div>
          <h1 style={{ margin: 0 }}>RelayOps</h1>
          <small>
            Workspace: <strong>{workspace?.name}</strong> ({workspace?.plan_tier})
          </small>
        </div>
        <button onClick={handleLogout}>Logout</button>
      </header>

      <section style={{ marginTop: 24 }}>
        <h2>Ingest Endpoints</h2>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createEndpoint.mutate();
          }}
          style={{ display: "flex", gap: 8, marginBottom: 16 }}
        >
          <input placeholder="Endpoint Name (e.g. Stripe)" value={epName} onChange={(e) => setEpName(e.target.value)} required />
          <input placeholder="Target URL (https://...)" value={epTargetUrl} onChange={(e) => setEpTargetUrl(e.target.value)} required style={{ flex: 1 }} />
          <button type="submit" disabled={createEndpoint.isPending}>
            {createEndpoint.isPending ? "Creating..." : "Add Endpoint"}
          </button>
        </form>

        <table width="100%" cellPadding={8} style={{ borderCollapse: "collapse", border: "1px solid #e5e7eb" }}>
          <thead>
            <tr style={{ background: "#f9fafb", textAlign: "left" }}>
              <th>Name</th>
              <th>Ingest Token</th>
              <th>Target URL</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {endpointsQuery.data?.endpoints.map((ep) => (
              <tr key={ep.id} style={{ borderTop: "1px solid #e5e7eb" }}>
                <td>{ep.name}</td>
                <td><code>{ep.ingest_token}</code></td>
                <td>{ep.target_url}</td>
                <td>{ep.is_active ? "Active" : "Paused"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <section style={{ marginTop: 32 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <h2>Event Explorer</h2>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="">All Statuses</option>
            <option value="queued">Queued</option>
            <option value="delivered">Delivered</option>
            <option value="failed">Failed</option>
            <option value="dlq">DLQ</option>
          </select>
        </div>

        <table width="100%" cellPadding={8} style={{ borderCollapse: "collapse", border: "1px solid #e5e7eb", marginTop: 12 }}>
          <thead>
            <tr style={{ background: "#f9fafb", textAlign: "left" }}>
              <th>Event Type</th>
              <th>Status</th>
              <th>Attempts</th>
              <th>Received</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {eventsQuery.data?.events.map((ev) => (
              <tr key={ev.id} style={{ borderTop: "1px solid #e5e7eb" }}>
                <td><code>{ev.event_type}</code></td>
                <td><strong>{ev.status.toUpperCase()}</strong></td>
                <td>{ev.attempts_count}</td>
                <td>{new Date(ev.received_at).toLocaleString()}</td>
                <td>
                  <button onClick={() => replayEvent.mutate(ev.id)} disabled={replayEvent.isPending}>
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
