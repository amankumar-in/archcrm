CREATE TABLE "site_room_feature" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"room_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"wall" integer,
	"width_ft" numeric(8, 2),
	"height_ft" numeric(8, 2),
	"level_ft" numeric(8, 2),
	"offset_ft" numeric(8, 2),
	"count" integer DEFAULT 1 NOT NULL,
	"notes" text,
	"position" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "site_media" ADD COLUMN "sketch_of" uuid;--> statement-breakpoint
ALTER TABLE "site_visit" ADD COLUMN "check_out_lat" double precision;--> statement-breakpoint
ALTER TABLE "site_visit" ADD COLUMN "check_out_lng" double precision;--> statement-breakpoint
ALTER TABLE "site_room_feature" ADD CONSTRAINT "site_room_feature_room_id_site_room_id_fk" FOREIGN KEY ("room_id") REFERENCES "public"."site_room"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "site_room_feature_room_idx" ON "site_room_feature" USING btree ("room_id","position");