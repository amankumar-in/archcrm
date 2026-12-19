CREATE TABLE "capture_event" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"source_id" uuid NOT NULL,
	"outcome" text NOT NULL,
	"external_id" text,
	"lead_id" uuid,
	"summary" text,
	"message" text,
	"payload" jsonb,
	"received_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "lead_assignment_rule" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"position" integer NOT NULL,
	"name" text NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"sources" text[] DEFAULT '{}'::text[] NOT NULL,
	"cities" text[] DEFAULT '{}'::text[] NOT NULL,
	"services" text[] DEFAULT '{}'::text[] NOT NULL,
	"method" text DEFAULT 'round_robin' NOT NULL,
	"user_ids" text[] DEFAULT '{}'::text[] NOT NULL,
	"last_index" integer DEFAULT -1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "lead_source" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"name" text NOT NULL,
	"token" text NOT NULL,
	"secret" text,
	"key_hash" text,
	"key_hint" text,
	"paused" boolean DEFAULT false NOT NULL,
	"config" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"lead_count" integer DEFAULT 0 NOT NULL,
	"last_lead_at" timestamp with time zone,
	"last_event_at" timestamp with time zone,
	"last_error" text,
	"last_error_at" timestamp with time zone,
	"created_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "meta_connection" (
	"workspace_id" uuid PRIMARY KEY NOT NULL,
	"source_id" uuid NOT NULL,
	"meta_user_id" text NOT NULL,
	"meta_user_name" text,
	"user_token" text NOT NULL,
	"token_expires_at" timestamp with time zone,
	"connected_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "meta_page" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"source_id" uuid NOT NULL,
	"page_id" text NOT NULL,
	"page_name" text NOT NULL,
	"page_token" text NOT NULL,
	"subscribed" boolean DEFAULT false NOT NULL,
	"last_error" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "lead" ADD COLUMN "lead_source_id" uuid;--> statement-breakpoint
ALTER TABLE "lead" ADD COLUMN "external_id" text;--> statement-breakpoint
ALTER TABLE "lead" ADD COLUMN "is_test" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "lead" ADD COLUMN "campaign" text;--> statement-breakpoint
ALTER TABLE "lead" ADD COLUMN "ad_set" text;--> statement-breakpoint
ALTER TABLE "lead" ADD COLUMN "ad_name" text;--> statement-breakpoint
ALTER TABLE "lead" ADD COLUMN "form_name" text;--> statement-breakpoint
ALTER TABLE "lead" ADD COLUMN "utm_source" text;--> statement-breakpoint
ALTER TABLE "lead" ADD COLUMN "utm_medium" text;--> statement-breakpoint
ALTER TABLE "lead" ADD COLUMN "utm_campaign" text;--> statement-breakpoint
ALTER TABLE "lead" ADD COLUMN "utm_term" text;--> statement-breakpoint
ALTER TABLE "lead" ADD COLUMN "utm_content" text;--> statement-breakpoint
ALTER TABLE "lead" ADD COLUMN "landing_page" text;--> statement-breakpoint
ALTER TABLE "lead" ADD COLUMN "referrer" text;--> statement-breakpoint
ALTER TABLE "lead" ADD COLUMN "click_id" text;--> statement-breakpoint
ALTER TABLE "capture_event" ADD CONSTRAINT "capture_event_workspace_id_workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspace"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "capture_event" ADD CONSTRAINT "capture_event_source_id_lead_source_id_fk" FOREIGN KEY ("source_id") REFERENCES "public"."lead_source"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "capture_event" ADD CONSTRAINT "capture_event_lead_id_lead_id_fk" FOREIGN KEY ("lead_id") REFERENCES "public"."lead"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lead_assignment_rule" ADD CONSTRAINT "lead_assignment_rule_workspace_id_workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspace"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lead_source" ADD CONSTRAINT "lead_source_workspace_id_workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspace"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "lead_source" ADD CONSTRAINT "lead_source_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "meta_connection" ADD CONSTRAINT "meta_connection_workspace_id_workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspace"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "meta_connection" ADD CONSTRAINT "meta_connection_source_id_lead_source_id_fk" FOREIGN KEY ("source_id") REFERENCES "public"."lead_source"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "meta_connection" ADD CONSTRAINT "meta_connection_connected_by_user_id_fk" FOREIGN KEY ("connected_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "meta_page" ADD CONSTRAINT "meta_page_workspace_id_workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspace"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "meta_page" ADD CONSTRAINT "meta_page_source_id_lead_source_id_fk" FOREIGN KEY ("source_id") REFERENCES "public"."lead_source"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "capture_event_source_idx" ON "capture_event" USING btree ("source_id","received_at");--> statement-breakpoint
CREATE UNIQUE INDEX "capture_event_external_idx" ON "capture_event" USING btree ("source_id","external_id") WHERE "capture_event"."external_id" is not null;--> statement-breakpoint
CREATE INDEX "lead_assignment_rule_ws_idx" ON "lead_assignment_rule" USING btree ("workspace_id","position");--> statement-breakpoint
CREATE UNIQUE INDEX "lead_source_token_idx" ON "lead_source" USING btree ("token");--> statement-breakpoint
CREATE INDEX "lead_source_workspace_idx" ON "lead_source" USING btree ("workspace_id","kind");--> statement-breakpoint
CREATE UNIQUE INDEX "meta_page_ws_page_idx" ON "meta_page" USING btree ("workspace_id","page_id");--> statement-breakpoint
CREATE INDEX "meta_page_page_idx" ON "meta_page" USING btree ("page_id");--> statement-breakpoint
CREATE INDEX "lead_workspace_email_idx" ON "lead" USING btree ("workspace_id","email");--> statement-breakpoint
CREATE INDEX "lead_source_idx" ON "lead" USING btree ("lead_source_id");--> statement-breakpoint
ALTER TABLE "lead" ADD CONSTRAINT "lead_lead_source_id_lead_source_id_fk" FOREIGN KEY ("lead_source_id") REFERENCES "public"."lead_source"("id") ON DELETE set null ON UPDATE no action;