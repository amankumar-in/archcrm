CREATE TABLE "close_reason" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"key" text NOT NULL,
	"label" text NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"archived" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
ALTER TABLE "lead" ADD COLUMN "reengage_on" date;--> statement-breakpoint
ALTER TABLE "lead" ADD COLUMN "close_note" text;--> statement-breakpoint
ALTER TABLE "lead" ADD COLUMN "returned_from_lead_id" uuid;--> statement-breakpoint
ALTER TABLE "deal" ADD COLUMN "lost_to" text;--> statement-breakpoint
ALTER TABLE "deal" ADD COLUMN "revisit_on" date;--> statement-breakpoint
ALTER TABLE "close_reason" ADD CONSTRAINT "close_reason_workspace_id_workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspace"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "close_reason_workspace_idx" ON "close_reason" USING btree ("workspace_id","kind","position");--> statement-breakpoint
-- Each firm starts with the standard reasons, which it can then edit in Settings.
INSERT INTO "close_reason" ("workspace_id", "kind", "key", "label", "position")
SELECT w.id, r.kind, r.key, r.label, r.pos FROM "workspace" w CROSS JOIN (VALUES
  ('unqualified','not_reachable','Not reachable',0),('unqualified','budget','Budget too low',1),('unqualified','timing','Not starting soon',2),
  ('unqualified','location','Outside service area',3),('unqualified','scope','Service not offered',4),('unqualified','chose_other','Chose another firm',5),
  ('unqualified','not_interested','Not interested',6),('unqualified','duplicate','Duplicate',7),('unqualified','spam','Spam or wrong number',8),('unqualified','other','Other',9),
  ('lost','price','Price too high',0),('lost','budget','Budget changed or cut',1),('lost','chose_other','Chose another firm',2),('lost','postponed','Project postponed',3),
  ('lost','design','Did not like the design',4),('lost','not_responding','Stopped responding',5),('lost','diy','Doing it themselves or with a contractor',6),('lost','other','Other',7)
) AS r(kind, key, label, pos);
