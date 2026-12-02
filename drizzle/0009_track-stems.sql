CREATE TABLE "track_stem" (
	"id" text PRIMARY KEY NOT NULL,
	"version_id" text NOT NULL,
	"label" text NOT NULL,
	"audio_url" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "track_stem_audio_url_unique" UNIQUE("audio_url")
);
--> statement-breakpoint
ALTER TABLE "track_stem" ADD CONSTRAINT "track_stem_version_id_track_version_id_fk" FOREIGN KEY ("version_id") REFERENCES "public"."track_version"("id") ON DELETE cascade ON UPDATE no action;