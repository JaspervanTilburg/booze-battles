"use client";
import { useEffect, useLayoutEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { Camera, MapPin, SendHorizontal } from "lucide-react";
import { useRouter } from "next/navigation";
import { CATEGORY_ICONS } from "@/components/category-icons";
import { ELSEWHERE, NOWHERE, PlacePicker } from "@/components/place-picker";
import { button, field, PageTitle } from "@/components/ui";
import { MAX_REPLY_LENGTH, type Judgement } from "@/lib/ai/judgement";
import type { Position, Surroundings } from "@/lib/places";
import { supabaseBrowser } from "@/lib/supabase/client";
import { standardDrinksIn } from "@/lib/stats";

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

const LOCATION_LIMIT_MS = 15_000;
type NoPosition = "denied" | "failed";

function position(): Promise<Position | NoPosition> {
  return new Promise((res) => {
    if (!navigator.geolocation) return res("failed");
    // Home-screen apps on iPhone sometimes never answer, not even with a timeout.
    setTimeout(() => res("failed"), LOCATION_LIMIT_MS);
    const found = ({ coords: c }: GeolocationPosition) => res({ lat: c.latitude, lng: c.longitude, accuracy: c.accuracy });
    const denied = (e: GeolocationPositionError) => e.code === e.PERMISSION_DENIED;
    navigator.geolocation.getCurrentPosition(found, (e) => {
      if (denied(e)) return res("denied");
      // GPS often fails indoors. A rough position still gives the city.
      navigator.geolocation.getCurrentPosition(found, (e2) => res(denied(e2) ? "denied" : "failed"),
        { enableHighAccuracy: false, timeout: 5000, maximumAge: 300_000 });
    }, { enableHighAccuracy: true, timeout: 8000, maximumAge: 60_000 });
  });
}

const NO_POSITION: Record<NoPosition, string> = {
  denied: "Geen toegang tot je locatie. Op iPhone zet je die aan via Instellingen > Privacy en beveiliging > "
    + "Locatievoorzieningen > Safari-websites. Zonder locatie telt je drankje gewoon mee.",
  failed: "Geen locatie gevonden. Zonder locatie telt je drankje gewoon mee.",
};

type Spot = { position: Position; surroundings: Surroundings };

/** The reason when there is no position. A failed lookup only leaves the surroundings empty. */
async function findSpot(): Promise<Spot | NoPosition> {
  const pos = await position();
  if (typeof pos === "string") return pos;
  try {
    const res = await fetch("/api/places", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify(pos), signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) throw new Error();
    return { position: pos, surroundings: await res.json() };
  } catch {
    return { position: pos, surroundings: { city: null, country_code: null, places: [] } };
  }
}

/** The location part of a drink, following what the user picked. */
function locationFields(spot: Spot | NoPosition | null, choice: string) {
  if (!spot || typeof spot === "string" || choice === NOWHERE) return {};
  const { position: { lat, lng, accuracy }, surroundings: { city, country_code } } = spot;
  return {
    lat, lng, location_accuracy_m: Math.round(accuracy), city, country_code,
    place_id: choice === ELSEWHERE ? null : choice,
  };
}

async function askJappie(photo: Blob, reply?: { first: Judgement; message: string }) {
  const body = new FormData();
  body.append("image", photo, "drink.jpg");
  if (reply) body.append("reply", JSON.stringify(reply));
  const res = await fetch("/api/analyze", { method: "POST", body });
  const json = await res.json();
  if (!res.ok) throw new Error(json.error);
  return json as { judgement: Judgement; model: string };
}

function Bubble({ mine = false, children }: { mine?: boolean; children: ReactNode }) {
  return (
    <div className={`w-fit max-w-[85%] rounded-3xl px-4 py-3 break-words whitespace-pre-wrap ${
      mine ? "ml-auto rounded-br-md bg-accent text-on-accent" : "rounded-bl-md bg-surface"}`}
    >
      <span className="sr-only">{mine ? "Jij: " : "Jappie: "}</span>
      {children}
    </div>
  );
}

function Typing() {
  return (
    <div role="status" className="flex w-fit gap-1.5 rounded-3xl rounded-bl-md bg-surface px-4 py-4.5">
      <span className="sr-only">Jappie is aan het typen…</span>
      {[0, 150, 300].map((ms) => (
        <span key={ms} className="size-2 rounded-full bg-muted motion-safe:animate-bounce" style={{ animationDelay: `${ms}ms` }} />
      ))}
    </div>
  );
}

function DrinkCard({ drink }: { drink: Judgement }) {
  const Icon = CATEGORY_ICONS[drink.category];
  const number = (n: number) => n.toLocaleString("nl-NL", { maximumFractionDigits: 1 });
  return (
    <div className="flex w-fit max-w-[85%] items-center gap-3 rounded-3xl border border-line px-4 py-3">
      <Icon aria-hidden size={26} className="shrink-0 text-accent" />
      <div className="min-w-0">
        <p className="font-semibold break-words">{drink.name}</p>
        <p className="text-sm text-muted">
          {drink.volume_ml} ml · {number(drink.abv_pct)}% · {number(standardDrinksIn(drink.volume_ml, drink.abv_pct))} std
        </p>
      </div>
    </div>
  );
}

function PhotoButton({ label, primary, disabled, onPick }: {
  label: string; primary: boolean; disabled: boolean; onPick: (file: File) => void;
}) {
  return (
    <label
      className={`w-full cursor-pointer focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-accent
        ${primary ? button.primary : button.secondary} ${disabled ? "opacity-50" : ""}`}
    >
      <input
        type="file" accept="image/*" capture="environment" disabled={disabled} className="sr-only"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = ""; // so the same photo can be picked again
          if (file) onPick(file);
        }}
      />
      <Camera aria-hidden size={20} />{label}
    </label>
  );
}

/** A chat: the user sends a photo, Jappie judges it, and the user may answer once before saving. */
export function UploadForm({ groupId, groupName }: { groupId: string; groupName: string }) {
  const router = useRouter();
  const end = useRef<HTMLDivElement>(null);
  const [photo, setPhoto] = useState<Blob | null>(null);
  const [preview, setPreview] = useState("");
  const [judgements, setJudgements] = useState<Judgement[]>([]); // the first one, and the one after the reply
  const [model, setModel] = useState("");
  const [draft, setDraft] = useState("");
  const [sent, setSent] = useState("");
  const [busy, setBusy] = useState<"asking" | "saving" | null>(null);
  const [err, setErr] = useState("");
  const search = useRef<Promise<Spot | NoPosition>>(null); // runs while Jappie is thinking
  const [spot, setSpot] = useState<Spot | NoPosition | undefined>(undefined); // undefined while searching
  const [choice, setChoice] = useState(ELSEWHERE);

  const [first, second] = judgements;
  const drink = second ?? first;

  function clearChat() {
    // Not in an effect cleanup: that also runs when the page is hidden, and would break the photo on return.
    setPreview((url) => { URL.revokeObjectURL(url); return ""; });
    setErr(""); setJudgements([]); setDraft(""); setSent(""); setPhoto(null); setSpot(undefined); setChoice(ELSEWHERE);
  }

  // Next.js keeps this page's state when the user leaves. That is right for an unfinished chat, but a saved
  // one has to go. Clearing it while the page is being hidden avoids a flash of the empty chat.
  const saved = useRef(false);
  useLayoutEffect(() => () => {
    if (!saved.current) return;
    saved.current = false;
    search.current = null;
    clearChat(); setBusy(null);
  }, []);
  useEffect(() => {
    if (preview) end.current?.scrollIntoView({ block: "end" });
  }, [preview, judgements, sent, err, spot]);

  function locate() {
    const current = findSpot();
    search.current = current;
    current.then((found) => { if (search.current === current) setSpot(found); }); // ignore an earlier photo's answer
  }

  async function sendPhoto(file: File) {
    clearChat(); setBusy("asking");
    locate();
    try {
      const blob = await resize(file);
      setPhoto(blob); setPreview(URL.createObjectURL(blob));
      const answer = await askJappie(blob);
      setJudgements([answer.judgement]); setModel(answer.model);
    } catch (e) { setErr((e as Error).message); } finally { setBusy(null); }
  }

  async function sendReply(e: FormEvent) {
    e.preventDefault();
    const message = draft.trim();
    if (!photo || !first || !message) return;
    setErr(""); setSent(message); setBusy("asking");
    try {
      const answer = await askJappie(photo, { first, message });
      setJudgements([first, answer.judgement]); setModel(answer.model);
    } catch (e) {
      setSent(""); // the draft is still there to send again
      setErr((e as Error).message);
    } finally { setBusy(null); }
  }

  async function save() {
    if (!drink || !photo) return;
    setBusy("saving"); setErr("");
    try {
      const sb = supabaseBrowser();
      const { data: { user } } = await sb.auth.getUser();
      if (!user) throw new Error("Je bent niet ingelogd");
      const hash = await sha256(photo);
      const path = `${user.id}/${hash}.jpg`;
      await sb.storage.from("drinks").upload(path, photo, { contentType: "image/jpeg", upsert: true });
      const found = await search.current;
      const res = await fetch("/api/drinks", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({
          group_id: groupId, image_path: path, image_hash: hash,
          name: drink.name, category: drink.category, volume_ml: drink.volume_ml,
          abv_pct: drink.abv_pct, confidence: drink.confidence,
          ai_raw: { model, judgements, reply: second ? sent : null }, ...locationFields(found, choice),
        }),
      });
      if (res.status === 409) throw new Error("Deze foto staat al op de teller");
      if (!res.ok) throw new Error("Opslaan is niet gelukt. Probeer het nog eens");
      saved.current = true;
      router.push("/"); router.refresh();
    } catch (e) { setErr((e as Error).message); setBusy(null); }
  }

  return (
    <div lang="nl" className="space-y-4">
      <PageTitle>Jappie</PageTitle>
      <p className="-mt-3 text-sm text-muted">Telt mee voor {groupName}</p>

      <div role="log" aria-label="Chat met Jappie" className="space-y-3">
        <Bubble>Laat maar zien, wat drinken we?</Bubble>
        {preview && (
          // eslint-disable-next-line @next/next/no-img-element -- a local blob needs no optimizing
          <img src={preview} alt="Jouw drankje" className="ml-auto max-h-80 max-w-[75%] rounded-3xl rounded-br-md" />
        )}
        {first && <Bubble>{first.comment}</Bubble>}
        {first?.approved && !second && <DrinkCard drink={first} />}
        {sent && <Bubble mine>{sent}</Bubble>}
        {second && <Bubble>{second.comment}</Bubble>}
        {second?.approved && <DrinkCard drink={second} />}
        {busy === "asking" && <Typing />}
      </div>

      {err && <p role="alert" className="text-sm text-danger">{err}</p>}

      {first && !sent && (
        <form onSubmit={sendReply} className="flex gap-2">
          <input
            aria-label="Bericht aan Jappie" placeholder="Zeg iets terug (kan één keer)" enterKeyHint="send" autoComplete="off"
            maxLength={MAX_REPLY_LENGTH} disabled={busy !== null} value={draft} onChange={(e) => setDraft(e.target.value)}
            className={field}
          />
          <button aria-label="Verstuur" disabled={busy !== null || !draft.trim()} className={`shrink-0 ${button.secondary} px-4`}>
            <SendHorizontal aria-hidden size={20} />
          </button>
        </form>
      )}
      {drink?.approved && busy !== "asking" && (typeof spot === "object" ? (
        <PlacePicker surroundings={spot.surroundings} value={choice} disabled={busy !== null} onChange={setChoice} />
      ) : (
        <div className="space-y-2">
          <p role="status" className="text-sm text-muted">{spot ? NO_POSITION[spot] : "Even kijken waar je zit…"}</p>
          {spot && (
            <button
              type="button" disabled={busy !== null} className={button.small}
              onClick={() => { setSpot(undefined); locate(); }}
            >
              <MapPin aria-hidden size={18} />Probeer opnieuw
            </button>
          )}
        </div>
      ))}
      {drink?.approved && busy !== "asking" && (
        <button disabled={busy !== null} onClick={save} className={`w-full ${button.primary}`}>
          {busy === "saving" ? "Momentje…" : "Zet op de teller"}
        </button>
      )}
      {busy !== "asking" && (
        <PhotoButton
          label={preview ? "Nieuwe foto" : "Maak een foto"} primary={!drink?.approved} disabled={busy !== null} onPick={sendPhoto}
        />
      )}
      <div ref={end} className="scroll-mb-32" />
    </div>
  );
}
