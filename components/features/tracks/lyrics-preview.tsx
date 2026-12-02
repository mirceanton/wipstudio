"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { HocuspocusProvider } from "@hocuspocus/provider";
import { XmlElement, XmlText } from "yjs";
import { authClient } from "@/lib/auth/auth-client";
import { getWebSocketUrl } from "@/lib/websocket-client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

function LiveLyrics({ trackId, token }: { trackId: string; token: string }) {
  const [status, setStatus] = useState<"loading" | "ready" | "unavailable">("loading");
  const [lyrics, setLyrics] = useState("");

  useEffect(() => {
    const provider = new HocuspocusProvider({
      url: `${getWebSocketUrl()}/ws`,
      name: trackId,
      token,
      onSynced: () => setStatus("ready"),
      onAuthenticationFailed: () => setStatus("unavailable"),
    });
    const timeout = setTimeout(() => setStatus((current) => current === "loading" ? "unavailable" : current), 10000);
    const fragment = provider.document.getXmlFragment("default");
    const readNode = (node: XmlElement | XmlText): string => {
      if (node instanceof XmlText) {
        return node.toDelta().map((part: { insert: unknown }) => typeof part.insert === "string" ? part.insert : "").join("");
      }
      if (node.nodeName === "hardBreak") return "\n";
      const separator = ["bulletList", "orderedList", "listItem", "blockquote"].includes(node.nodeName) ? "\n" : "";
      return node.toArray().map((child) => readNode(child as XmlElement | XmlText)).join(separator);
    };
    const updateLyrics = () => setLyrics(fragment.toArray().map((node) => readNode(node as XmlElement | XmlText)).join("\n"));
    fragment.observeDeep(updateLyrics);
    updateLyrics();
    return () => {
      clearTimeout(timeout);
      fragment.unobserveDeep(updateLyrics);
      provider.destroy();
    };
  }, [trackId, token]);

  if (status === "loading") return <p className="text-sm text-muted-foreground">Loading lyrics...</p>;
  if (status === "unavailable") return <p className="text-sm text-muted-foreground">Lyrics are unavailable. Open the editor to try again.</p>;
  return lyrics.trim()
    ? <p className="whitespace-pre-wrap break-words text-sm">{lyrics}</p>
    : <p className="text-sm text-muted-foreground">No lyrics yet.</p>;
}

export function LyricsPreview({ trackId, projectId }: { trackId: string; projectId: string }) {
  const { data: session } = authClient.useSession();
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-2">
        <CardTitle>Lyrics</CardTitle>
        <Button variant="outline" size="sm" asChild>
          <Link href={`/projects/${projectId}/tracks/${trackId}/lyrics`}>Open editor</Link>
        </Button>
      </CardHeader>
      <CardContent className="max-h-[36rem] overflow-y-auto">
        {session?.session.token ? <LiveLyrics key={`${trackId}:${session.session.token}`} trackId={trackId} token={session.session.token} /> : <p className="text-sm text-muted-foreground">Loading lyrics...</p>}
      </CardContent>
    </Card>
  );
}
