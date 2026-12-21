CREATE TABLE "gmail_log" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"user_id" text NOT NULL,
	"message_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "google_calendar_link" ADD COLUMN "gmail" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "google_calendar_link" ADD COLUMN "gmail_history_id" text;--> statement-breakpoint
ALTER TABLE "google_calendar_link" ADD COLUMN "gmail_synced_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "gmail_log" ADD CONSTRAINT "gmail_log_workspace_id_workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspace"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "gmail_log" ADD CONSTRAINT "gmail_log_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "gmail_log_msg_idx" ON "gmail_log" USING btree ("workspace_id","user_id","message_id");