CREATE TABLE "campaign" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"name" text NOT NULL,
	"channel" text NOT NULL,
	"status" text DEFAULT 'draft' NOT NULL,
	"audience" jsonb NOT NULL,
	"content" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"scheduled_at" timestamp with time zone,
	"started_at" timestamp with time zone,
	"finished_at" timestamp with time zone,
	"left_out" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"resume_at" timestamp with time zone,
	"note" text,
	"sent_by" text,
	"created_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "campaign_recipient" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"campaign_id" uuid NOT NULL,
	"lead_id" uuid,
	"contact_id" uuid,
	"name" text NOT NULL,
	"address" text NOT NULL,
	"params" text[] DEFAULT '{}' NOT NULL,
	"status" text DEFAULT 'queued' NOT NULL,
	"message_id" text,
	"reason" text,
	"detail" text,
	"claimed_at" timestamp with time zone,
	"sent_at" timestamp with time zone,
	"delivered_at" timestamp with time zone,
	"read_at" timestamp with time zone,
	"replied_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "marketing_choice" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"channel" text NOT NULL,
	"address" text NOT NULL,
	"opted_out" boolean NOT NULL,
	"source" text NOT NULL,
	"changed_by" text,
	"changed_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "social_chat" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"meta_page_id" uuid NOT NULL,
	"channel" text NOT NULL,
	"person_id" text NOT NULL,
	"name" text,
	"username" text,
	"lead_id" uuid,
	"contact_id" uuid,
	"last_received_at" timestamp with time zone,
	"reply_until" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "social_message" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"chat_id" uuid NOT NULL,
	"mid" text NOT NULL,
	"activity_id" uuid,
	"document_ids" uuid[],
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "meta_page" ADD COLUMN "messages" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "meta_page" ADD COLUMN "instagram_id" text;--> statement-breakpoint
ALTER TABLE "meta_page" ADD COLUMN "instagram_name" text;--> statement-breakpoint
ALTER TABLE "campaign" ADD CONSTRAINT "campaign_workspace_id_workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspace"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "campaign" ADD CONSTRAINT "campaign_sent_by_user_id_fk" FOREIGN KEY ("sent_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "campaign" ADD CONSTRAINT "campaign_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "campaign_recipient" ADD CONSTRAINT "campaign_recipient_workspace_id_workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspace"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "campaign_recipient" ADD CONSTRAINT "campaign_recipient_campaign_id_campaign_id_fk" FOREIGN KEY ("campaign_id") REFERENCES "public"."campaign"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "campaign_recipient" ADD CONSTRAINT "campaign_recipient_lead_id_lead_id_fk" FOREIGN KEY ("lead_id") REFERENCES "public"."lead"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "campaign_recipient" ADD CONSTRAINT "campaign_recipient_contact_id_contact_id_fk" FOREIGN KEY ("contact_id") REFERENCES "public"."contact"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "marketing_choice" ADD CONSTRAINT "marketing_choice_workspace_id_workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspace"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "marketing_choice" ADD CONSTRAINT "marketing_choice_changed_by_user_id_fk" FOREIGN KEY ("changed_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "social_chat" ADD CONSTRAINT "social_chat_workspace_id_workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspace"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "social_chat" ADD CONSTRAINT "social_chat_meta_page_id_meta_page_id_fk" FOREIGN KEY ("meta_page_id") REFERENCES "public"."meta_page"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "social_chat" ADD CONSTRAINT "social_chat_lead_id_lead_id_fk" FOREIGN KEY ("lead_id") REFERENCES "public"."lead"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "social_chat" ADD CONSTRAINT "social_chat_contact_id_contact_id_fk" FOREIGN KEY ("contact_id") REFERENCES "public"."contact"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "social_message" ADD CONSTRAINT "social_message_workspace_id_workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspace"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "social_message" ADD CONSTRAINT "social_message_chat_id_social_chat_id_fk" FOREIGN KEY ("chat_id") REFERENCES "public"."social_chat"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "campaign_ws_idx" ON "campaign" USING btree ("workspace_id","created_at");--> statement-breakpoint
CREATE INDEX "campaign_due_idx" ON "campaign" USING btree ("status","scheduled_at");--> statement-breakpoint
CREATE UNIQUE INDEX "campaign_recipient_once_idx" ON "campaign_recipient" USING btree ("campaign_id","address");--> statement-breakpoint
CREATE INDEX "campaign_recipient_status_idx" ON "campaign_recipient" USING btree ("campaign_id","status");--> statement-breakpoint
CREATE INDEX "campaign_recipient_message_idx" ON "campaign_recipient" USING btree ("message_id");--> statement-breakpoint
CREATE INDEX "campaign_recipient_address_idx" ON "campaign_recipient" USING btree ("workspace_id","address","sent_at");--> statement-breakpoint
CREATE INDEX "campaign_recipient_lead_idx" ON "campaign_recipient" USING btree ("lead_id");--> statement-breakpoint
CREATE INDEX "campaign_recipient_contact_idx" ON "campaign_recipient" USING btree ("contact_id");--> statement-breakpoint
CREATE UNIQUE INDEX "marketing_choice_once_idx" ON "marketing_choice" USING btree ("workspace_id","channel","address");--> statement-breakpoint
CREATE UNIQUE INDEX "social_chat_person_idx" ON "social_chat" USING btree ("meta_page_id","channel","person_id");--> statement-breakpoint
CREATE INDEX "social_chat_lead_idx" ON "social_chat" USING btree ("lead_id");--> statement-breakpoint
CREATE INDEX "social_chat_contact_idx" ON "social_chat" USING btree ("contact_id");--> statement-breakpoint
CREATE UNIQUE INDEX "social_message_mid_idx" ON "social_message" USING btree ("chat_id","mid");--> statement-breakpoint
CREATE INDEX "meta_page_instagram_idx" ON "meta_page" USING btree ("instagram_id");--> statement-breakpoint
UPDATE "role" SET "permissions" = (SELECT array_agg(DISTINCT p) FROM unnest("permissions" || ARRAY['campaigns.view','campaigns.create','campaigns.edit','campaigns.delete']::text[]) AS p) WHERE "key" IN ('owner','admin');
--> statement-breakpoint
UPDATE "role" SET "permissions" = (SELECT array_agg(DISTINCT p) FROM unnest("permissions" || ARRAY['campaigns.view']::text[]) AS p) WHERE "key" = 'sales';
