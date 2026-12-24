"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/client";

export default function Groups() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [err, setErr] = useState("");

  async function run(fn: "create_group" | "join_group", args: Record<string, string>) {
    const { error } = await supabaseBrowser().rpc(fn, args);
    if (error) return setErr(error.message);
    router.push("/");
    router.refresh();
  }
  const input = "w-full rounded-xl bg-white/10 px-4 py-3 outline-none";
  const btn = "w-full rounded-xl bg-amber-500 py-3 font-bold text-black";

  return (
    <div className="space-y-8">
      <section className="space-y-3">
        <h2 className="text-xl font-bold">Create a group</h2>
        <input className={input} placeholder="Group name" value={name} onChange={(e) => setName(e.target.value)} />
        <button className={btn} onClick={() => run("create_group", { group_name: name })}>Create</button>
      </section>
      <section className="space-y-3">
        <h2 className="text-xl font-bold">Join with invite code</h2>
        <input className={input} placeholder="Invite code" value={code} onChange={(e) => setCode(e.target.value)} />
        <button className={btn} onClick={() => run("join_group", { code })}>Join</button>
      </section>
      {err && <p className="text-red-400 text-sm">{err}</p>}
    </div>
  );
}
