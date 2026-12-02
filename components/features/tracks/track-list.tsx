import { TrackListItem } from "./track-list-item";
import type { Track } from "@/types";

interface TrackListProps {
  tracks: Track[];
  projectId: string;
  projectName: string;
  compact?: boolean;
}

export function TrackList({
  tracks,
  projectId,
  projectName,
  compact,
}: TrackListProps) {
  return (
    <div className="flex flex-col gap-2">
      {tracks.map((track) => (
        <TrackListItem
          key={track.id}
          track={track}
          projectId={projectId}
          projectName={projectName}
          compact={compact}
        />
      ))}
    </div>
  );
}
