export const TRACK_STATUSES = [
  { value: "todo", label: "Not started" },
  { value: "in_progress", label: "In progress" },
  { value: "done", label: "Done" },
] as const;

export type TrackStatus = (typeof TRACK_STATUSES)[number]["value"];
