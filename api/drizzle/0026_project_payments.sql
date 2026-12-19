CREATE TABLE "project_milestone" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"project_id" uuid NOT NULL,
	"label" text NOT NULL,
	"percent" numeric(5, 2) NOT NULL,
	"stage_id" uuid,
	"position" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "project_payment" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"project_id" uuid NOT NULL,
	"milestone_id" uuid,
	"amount" bigint NOT NULL,
	"received_on" date NOT NULL,
	"mode" text NOT NULL,
	"reference" text,
	"note" text,
	"created_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "project" ADD COLUMN "job_type" text DEFAULT 'full_home' NOT NULL;--> statement-breakpoint
ALTER TABLE "project_milestone" ADD CONSTRAINT "project_milestone_project_id_project_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."project"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "project_milestone" ADD CONSTRAINT "project_milestone_stage_id_project_stage_id_fk" FOREIGN KEY ("stage_id") REFERENCES "public"."project_stage"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "project_payment" ADD CONSTRAINT "project_payment_project_id_project_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."project"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "project_payment" ADD CONSTRAINT "project_payment_milestone_id_project_milestone_id_fk" FOREIGN KEY ("milestone_id") REFERENCES "public"."project_milestone"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "project_payment" ADD CONSTRAINT "project_payment_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "project_milestone_project_idx" ON "project_milestone" USING btree ("project_id","position");--> statement-breakpoint
CREATE INDEX "project_payment_project_idx" ON "project_payment" USING btree ("project_id","received_on");--> statement-breakpoint
INSERT INTO "project_milestone" ("project_id", "label", "percent", "stage_id", "position") SELECT "project_id", "name", "payment_percent", "id", "position" + 1 FROM "project_stage" WHERE "payment_percent" IS NOT NULL;--> statement-breakpoint
INSERT INTO "project_milestone" ("project_id", "label", "percent", "stage_id", "position") SELECT "project_id", 'Booking advance', 100 - SUM("percent"), NULL, 0 FROM "project_milestone" GROUP BY "project_id" HAVING SUM("percent") < 100;--> statement-breakpoint
ALTER TABLE "project_stage" DROP COLUMN "payment_percent";