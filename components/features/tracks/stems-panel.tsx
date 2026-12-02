"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type Stem = { id: string; label: string; downloadUrl: string };

async function check(response: Response) {
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.error || "Request failed");
  }
  return response.json();
}

export function StemsPanel({ trackId, versionId }: { trackId: string; versionId: string }) {
  const url = `/api/tracks/${encodeURIComponent(trackId)}/versions/${encodeURIComponent(versionId)}/stems`;
  const key = ["stems", trackId, versionId];
  const client = useQueryClient();
  const [label, setLabel] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [inputKey, setInputKey] = useState(0);
  const stems = useQuery<Stem[]>({ queryKey: key, queryFn: async () => check(await fetch(url)) });
  const upload = useMutation({
    mutationFn: async () => {
      if (!file) throw new Error("Choose an audio file");
      const init = await check(await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "initiate", fileName: file.name, fileType: file.type }) }));
      const result = await fetch(init.uploadUrl, { method: "PUT", headers: { "Content-Type": file.type }, body: file });
      if (!result.ok) throw new Error("Upload failed");
      await check(await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ key: init.key, token: init.token, expires: init.expires, label }) }));
    },
    onSuccess: () => { setLabel(""); setFile(null); setInputKey((n) => n + 1); client.invalidateQueries({ queryKey: key }); toast.success("Stem added"); },
    onError: (error) => toast.error(error.message),
  });
  const remove = useMutation({
    mutationFn: async (id: string) => check(await fetch(`${url}/${encodeURIComponent(id)}`, { method: "DELETE" })),
    onSuccess: () => { client.invalidateQueries({ queryKey: key }); toast.success("Stem deleted"); },
    onError: (error) => toast.error(error.message),
  });
  return (
    <section className="space-y-3" aria-label="Version stems">
      <div><h2 className="text-lg font-semibold">Stems</h2><p className="text-sm text-muted-foreground">Optional audio files for this version.</p></div>
      {stems.isLoading && <p className="text-sm text-muted-foreground">Loading stems…</p>}
      {stems.isError && <p className="text-sm text-destructive">Could not load stems.</p>}
      {stems.data?.length === 0 && <p className="text-sm text-muted-foreground">No stems added yet.</p>}
      <ul className="space-y-2">{stems.data?.map((stem) => <li key={stem.id} className="flex items-center justify-between gap-2"><a href={stem.downloadUrl} className="text-sm underline break-all">{stem.label}</a><Button variant="ghost" size="sm" disabled={remove.isPending} onClick={() => { if (window.confirm(`Delete stem “${stem.label}”?`)) remove.mutate(stem.id); }}>Delete<span className="sr-only"> {stem.label}</span></Button></li>)}</ul>
      <form className="flex flex-col gap-2 sm:flex-row" onSubmit={(event) => { event.preventDefault(); upload.mutate(); }}>
        <Input aria-label="Stem label" placeholder="Stem label" maxLength={100} value={label} onChange={(event) => setLabel(event.target.value)} required />
        <Input key={inputKey} aria-label="Stem audio file" type="file" accept="audio/*,.wav,.flac,.aiff,.aif,.mp3,.m4a,.ogg,.opus" onChange={(event) => setFile(event.target.files?.[0] || null)} required />
        <Button type="submit" disabled={upload.isPending}>{upload.isPending ? "Uploading…" : "Add stem"}</Button>
      </form>
    </section>
  );
}
