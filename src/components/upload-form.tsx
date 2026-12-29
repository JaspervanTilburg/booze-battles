"use client";
import { useEffect, useState } from "react";
import { Camera, LoaderCircle, RotateCcw } from "lucide-react";
import { useRouter } from "next/navigation";
import { CATEGORY_ICONS } from "@/components/category-icons";
import { IconTiles } from "@/components/chips";
import { button, field, PageTitle } from "@/components/ui";
import { supabaseBrowser } from "@/lib/supabase/client";
import { CATEGORIES, type Category } from "@/lib/categories";
import { standardDrinksIn } from "@/lib/stats";

type DrinkAnalysis = {
  is_drink: boolean; name: string; category: Category; volume_ml: number;
  abv_pct: number; container: string; confidence: number; notes?: string;
};

const CATEGORY_LABELS: Record<Category, string> = {
  beer: "Beer", wine: "Wine", cocktail: "Cocktail", spirit: "Spirit", shot: "Shot",
  seltzer: "Seltzer", cider: "Cider", non_alcoholic: "No alcohol", other: "Other",
};
const CATEGORY_OPTIONS = CATEGORIES.map((value) => ({ value, label: CATEGORY_LABELS[value], icon: CATEGORY_ICONS[value] }));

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
  const [preview, setPreview] = useState("");
  const [a, setA] = useState<DrinkAnalysis | null>(null);
  const [raw, setRaw] = useState<unknown>();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => () => URL.revokeObjectURL(preview), [preview]);

  async function pick(file?: File) {
    if (!file) return;
    setErr(""); setBusy(true); setA(null);
    try {
      const b = await resize(file);
      setBlob(b); setPreview(URL.createObjectURL(b));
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

  const standard = a ? standardDrinksIn(a.volume_ml, a.abv_pct) : 0;
  return (
    <div className="space-y-4">
      <PageTitle>Log a drink</PageTitle>
      <p className="-mt-3 text-sm text-muted">Counts for {groupName}</p>
      <label
        className="relative flex aspect-4/3 cursor-pointer flex-col items-center justify-center gap-3 overflow-hidden rounded-3xl bg-surface
          font-semibold focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-accent"
      >
        <input
          type="file" accept="image/*" capture="environment" disabled={busy} className="sr-only"
          onChange={(e) => pick(e.target.files?.[0])}
        />
        {preview ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element -- a local blob needs no optimizing */}
            <img src={preview} alt="Your drink" className="absolute inset-0 size-full object-cover" />
            {!busy && (
              <span className="absolute top-3 right-3 flex min-h-11 items-center gap-2 rounded-2xl bg-canvas px-4 text-sm">
                <RotateCcw aria-hidden size={17} />Retake
              </span>
            )}
          </>
        ) : !busy && (
          <>
            <span className="rounded-full bg-accent p-5 text-on-accent"><Camera aria-hidden size={32} /></span>
            Take a photo
          </>
        )}
        {busy && (
          <span role="status" className="relative flex items-center gap-2 rounded-2xl bg-canvas px-4 py-3 text-sm">
            <LoaderCircle aria-hidden size={18} className="motion-safe:animate-spin" />Working…
          </span>
        )}
      </label>
      {a && !a.is_drink && <p role="status" className="text-accent">That doesn&apos;t look like a drink. Try another photo.</p>}
      {a?.is_drink && (
        <div className="space-y-4">
          <p className="text-sm text-muted">Confidence {Math.round(a.confidence * 100)}%. Fix anything that&apos;s off.</p>
          <label className="block text-sm text-muted">Drink
            <input className={`mt-1.5 ${field}`} value={a.name} onChange={(e) => setA({ ...a, name: e.target.value })} />
          </label>
          <IconTiles
            label="Category" options={CATEGORY_OPTIONS} value={a.category} onChange={(category) => setA({ ...a, category })}
            columns="grid-cols-3 min-[360px]:grid-cols-5"
          />
          <div className="flex gap-3">
            <label className="flex-1 text-sm text-muted">Volume (ml)
              <input type="number" inputMode="numeric" className={`mt-1.5 ${field}`} value={a.volume_ml}
                onChange={(e) => setA({ ...a, volume_ml: +e.target.value })} /></label>
            <label className="flex-1 text-sm text-muted">ABV (%)
              <input type="number" inputMode="decimal" step="0.1" className={`mt-1.5 ${field}`} value={a.abv_pct}
                onChange={(e) => setA({ ...a, abv_pct: +e.target.value })} /></label>
          </div>
          <button disabled={busy} onClick={save} className={`w-full ${button.primary}`}>
            Add {standard.toLocaleString("en-US", { maximumFractionDigits: 1 })} std drinks
          </button>
        </div>
      )}
      {err && <p role="alert" className="text-sm text-danger">{err}</p>}
    </div>
  );
}
