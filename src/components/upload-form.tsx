"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/client";
import { CATEGORIES, type Category } from "@/lib/categories";

type DrinkAnalysis = {
  is_drink: boolean; name: string; category: Category; volume_ml: number;
  abv_pct: number; container: string; confidence: number; notes?: string;
};

async function resize(file: File, max = 1024): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = bmp.width * scale; c.height = bmp.height * scale;
  c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
  return new Promise((r) => c.toBlob((b) => r(b!), "image/jpeg", 0.85));
}

async function sha256(blob: Blob) {
  const buf = await crypto.subtle.digest("SHA-256", await blob.arrayBuffer());
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function position(): Promise<{ lat: number; lng: number } | null> {
  return new Promise((res) => {
    if (!navigator.geolocation) return res(null);
    navigator.geolocation.getCurrentPosition(
      (p) => res({ lat: p.coords.latitude, lng: p.coords.longitude }),
      () => res(null), { timeout: 5000 });
  });
}

export function UploadForm({ groupId, groupName }: { groupId: string; groupName: string }) {
  const router = useRouter();
  const [blob, setBlob] = useState<Blob | null>(null);
  const [a, setA] = useState<DrinkAnalysis | null>(null);
  const [raw, setRaw] = useState<unknown>();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  async function pick(file?: File) {
    if (!file) return;
    setErr(""); setBusy(true); setA(null);
    try {
      const b = await resize(file);
      setBlob(b);
      const fd = new FormData(); fd.append("image", b, "drink.jpg");
      const res = await fetch("/api/analyze", { method: "POST", body: fd });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      setA(json.analysis); setRaw(json);
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  }

  async function save() {
    if (!a || !blob) return;
    setBusy(true); setErr("");
    try {
      const sb = supabaseBrowser();
      const { data: { user } } = await sb.auth.getUser();
      if (!user) throw new Error("Sign in first");
      const hash = await sha256(blob);
      const path = `${user.id}/${hash}.jpg`;
      await sb.storage.from("drinks").upload(path, blob, { contentType: "image/jpeg", upsert: true });
      const pos = await position();
      const res = await fetch("/api/drinks", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({
          group_id: groupId, image_path: path, image_hash: hash,
          name: a.name, category: a.category, volume_ml: Math.round(a.volume_ml),
          abv_pct: a.abv_pct, confidence: a.confidence, ai_raw: raw, ...pos,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(typeof json.error === "string" ? json.error : "Invalid drink data");
      router.push("/"); router.refresh();
    } catch (e) { setErr((e as Error).message); setBusy(false); }
  }

  const field = "w-full rounded-xl bg-white/10 px-3 py-2 outline-none";
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-black">📸 Log a drink</h1>
      <p className="text-sm text-white/60">Counts for {groupName}</p>
      <input type="file" accept="image/*" capture="environment" onChange={(e) => pick(e.target.files?.[0])}
        className="w-full rounded-xl border border-dashed border-white/30 p-6" />
      {busy && <p className="text-white/60">Working…</p>}
      {a && !a.is_drink && <p className="text-amber-400">That doesn&apos;t look like a drink. Try another photo.</p>}
      {a?.is_drink && (
        <div className="space-y-3 rounded-2xl bg-white/5 p-4">
          <p className="text-xs text-white/50">Confidence {Math.round(a.confidence * 100)}%. Fix anything that&apos;s off.</p>
          <input className={field} value={a.name} onChange={(e) => setA({ ...a, name: e.target.value })} />
          <select className={field} value={a.category}
            onChange={(e) => setA({ ...a, category: e.target.value as Category })}>
            {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <div className="flex gap-3">
            <label className="flex-1 text-xs">ml
              <input type="number" className={field} value={a.volume_ml}
                onChange={(e) => setA({ ...a, volume_ml: +e.target.value })} /></label>
            <label className="flex-1 text-xs">ABV %
              <input type="number" step="0.1" className={field} value={a.abv_pct}
                onChange={(e) => setA({ ...a, abv_pct: +e.target.value })} /></label>
          </div>
          <button disabled={busy} onClick={save} className="w-full rounded-xl bg-amber-500 py-3 font-bold text-black">
            Add to leaderboard
          </button>
        </div>
      )}
      {err && <p className="text-red-400 text-sm">{err}</p>}
    </div>
  );
}
