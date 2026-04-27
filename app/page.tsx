"use client";

import { useEffect, useState } from "react";
import { useSession, signOut } from "next-auth/react";
import { useRouter } from "next/navigation";

type Requirement = {
  id: number;
  title: string;
  description: string;
  status: string;
  createdAt: string;
};

export default function HomePage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [requirements, setRequirements] = useState<Requirement[]>([]);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (status === "unauthenticated") {
      router.push("/login");
    }
  }, [status, router]);

  useEffect(() => {
    if (status === "authenticated") {
      loadRequirements();
    }
  }, [status]);

  async function loadRequirements() {
    const res = await fetch("/api/requirements");
    const data = await res.json();
    setRequirements(data);
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);

    const res = await fetch("/api/requirements", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, description }),
    });

    if (res.ok) {
      setTitle("");
      setDescription("");
      await loadRequirements();
    } else {
      alert("Failed to save requirement");
    }

    setLoading(false);
  }

  if (status === "loading" || status === "unauthenticated") {
    return null;
  }

  return (
    <main style={{ maxWidth: 600, margin: "2rem auto", padding: "0 1rem", fontFamily: "system-ui, sans-serif" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <h1 style={{ margin: 0 }}>Hello Anforderungs-Tool</h1>
        <div style={{ fontSize: "0.9rem", color: "#666" }}>
          {session?.user?.email}
          <button
            onClick={() => signOut({ callbackUrl: "/login" })}
            style={{ marginLeft: "1rem", padding: "0.25rem 0.75rem", fontSize: "0.9rem", cursor: "pointer" }}
          >
            Sign out
          </button>
        </div>
      </div>
      <p>Submit a requirement, see it stored in the database.</p>

      <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "0.5rem", marginBottom: "2rem" }}>
        <input
          type="text"
          placeholder="Title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          required
          style={{ padding: "0.5rem", fontSize: "1rem" }}
        />
        <textarea
          placeholder="Description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          required
          rows={3}
          style={{ padding: "0.5rem", fontSize: "1rem" }}
        />
        <button type="submit" disabled={loading} style={{ padding: "0.5rem", fontSize: "1rem" }}>
          {loading ? "Saving..." : "Submit"}
        </button>
      </form>

      <h2>All Requirements ({requirements.length})</h2>
      {requirements.length === 0 ? (
        <p>No requirements yet. Submit one above.</p>
      ) : (
        <ul style={{ listStyle: "none", padding: 0 }}>
          {requirements.map((r) => (
            <li key={r.id} style={{ border: "1px solid #ccc", padding: "1rem", marginBottom: "0.5rem", borderRadius: "4px" }}>
              <strong>#{r.id} -- {r.title}</strong> <em>({r.status})</em>
              <p style={{ margin: "0.25rem 0" }}>{r.description}</p>
              <small style={{ color: "#666" }}>{new Date(r.createdAt).toLocaleString()}</small>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
