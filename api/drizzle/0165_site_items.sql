CREATE TABLE "site_item" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"room_id" uuid NOT NULL,
	"name" text NOT NULL,
	"material" text,
	"brand" text,
	"height_ft" numeric(8, 2),
	"width_ft" numeric(8, 2),
	"count" integer DEFAULT 1 NOT NULL,
	"quantity" numeric(12, 3),
	"unit" text,
	"notes" text,
	"position" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "site_item" ADD CONSTRAINT "site_item_room_id_site_room_id_fk" FOREIGN KEY ("room_id") REFERENCES "public"."site_room"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "site_item_room_idx" ON "site_item" USING btree ("room_id","position");