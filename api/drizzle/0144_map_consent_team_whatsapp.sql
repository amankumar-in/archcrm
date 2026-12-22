CREATE TABLE "consent_record" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"lead_id" uuid,
	"contact_id" uuid,
	"phone" text,
	"email" text,
	"purpose" text NOT NULL,
	"agreed" boolean NOT NULL,
	"way" text NOT NULL,
	"place" text,
	"page_url" text,
	"told" text,
	"note" text,
	"recorded_by" text,
	"given_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "membership" ADD COLUMN "alert_phone" text;--> statement-breakpoint
ALTER TABLE "workspace" ADD COLUMN "consent_wording" jsonb DEFAULT '{}'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "workspace" ADD COLUMN "team_whatsapp" jsonb DEFAULT '{"on":false}'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "lead" ADD COLUMN "lat" double precision;--> statement-breakpoint
ALTER TABLE "lead" ADD COLUMN "lng" double precision;--> statement-breakpoint
ALTER TABLE "site_visit" ADD COLUMN "lat" double precision;--> statement-breakpoint
ALTER TABLE "site_visit" ADD COLUMN "lng" double precision;--> statement-breakpoint
ALTER TABLE "site_visit" ADD COLUMN "geo_from" text;--> statement-breakpoint
ALTER TABLE "project" ADD COLUMN "lat" double precision;--> statement-breakpoint
ALTER TABLE "project" ADD COLUMN "lng" double precision;--> statement-breakpoint
ALTER TABLE "consent_record" ADD CONSTRAINT "consent_record_workspace_id_workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspace"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "consent_record" ADD CONSTRAINT "consent_record_lead_id_lead_id_fk" FOREIGN KEY ("lead_id") REFERENCES "public"."lead"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "consent_record" ADD CONSTRAINT "consent_record_contact_id_contact_id_fk" FOREIGN KEY ("contact_id") REFERENCES "public"."contact"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "consent_record" ADD CONSTRAINT "consent_record_recorded_by_user_id_fk" FOREIGN KEY ("recorded_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "consent_record_phone_idx" ON "consent_record" USING btree ("workspace_id","phone");--> statement-breakpoint
CREATE INDEX "consent_record_email_idx" ON "consent_record" USING btree ("workspace_id","email");--> statement-breakpoint
CREATE INDEX "consent_record_lead_idx" ON "consent_record" USING btree ("lead_id");--> statement-breakpoint
CREATE INDEX "consent_record_contact_idx" ON "consent_record" USING btree ("contact_id");--> statement-breakpoint
CREATE INDEX "consent_record_time_idx" ON "consent_record" USING btree ("workspace_id","given_at");--> statement-breakpoint
-- Opt-outs made before the consent log existed, so a person's history starts with them.
INSERT INTO "consent_record" ("workspace_id", "lead_id", "contact_id", "phone", "purpose", "agreed", "way", "recorded_by", "given_at", "created_at")
SELECT m."workspace_id", l."id", coalesce(l."contact_id", c."id"), m."address", 'offers', NOT m."opted_out",
  CASE m."source" WHEN 'reply' THEN 'whatsapp_reply' WHEN 'provider' THEN 'whatsapp_setting' ELSE 'switch' END, m."changed_by", m."changed_at", m."changed_at"
FROM "marketing_choice" m
LEFT JOIN LATERAL (SELECT "id", "contact_id" FROM "lead" WHERE "workspace_id" = m."workspace_id" AND ("phone" = m."address" OR "alt_phone" = m."address") ORDER BY "created_at" DESC LIMIT 1) l ON true
LEFT JOIN LATERAL (SELECT "id" FROM "contact" WHERE "workspace_id" = m."workspace_id" AND ("phone" = m."address" OR "alt_phone" = m."address") LIMIT 1) c ON true
WHERE m."channel" = 'whatsapp';
