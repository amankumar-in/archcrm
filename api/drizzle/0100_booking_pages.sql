CREATE TABLE "booking_page" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"host_id" text NOT NULL,
	"token" text NOT NULL,
	"name" text NOT NULL,
	"kind" text DEFAULT 'meeting' NOT NULL,
	"duration_minutes" integer DEFAULT 60 NOT NULL,
	"buffer_minutes" integer DEFAULT 15 NOT NULL,
	"days" integer[] DEFAULT '{1,2,3,4,5,6}' NOT NULL,
	"start_time" text DEFAULT '10:00' NOT NULL,
	"end_time" text DEFAULT '18:00' NOT NULL,
	"notice_hours" integer DEFAULT 4 NOT NULL,
	"days_ahead" integer DEFAULT 14 NOT NULL,
	"location" text,
	"intro" text,
	"enabled" boolean DEFAULT true NOT NULL,
	"bookings" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "booking_page" ADD CONSTRAINT "booking_page_workspace_id_workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspace"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "booking_page" ADD CONSTRAINT "booking_page_host_id_user_id_fk" FOREIGN KEY ("host_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "booking_page_token_idx" ON "booking_page" USING btree ("token");--> statement-breakpoint
CREATE INDEX "booking_page_ws_idx" ON "booking_page" USING btree ("workspace_id");