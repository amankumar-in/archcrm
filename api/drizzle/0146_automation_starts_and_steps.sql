CREATE TABLE "automation_approval" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"run_id" uuid NOT NULL,
	"object" text NOT NULL,
	"record_id" uuid NOT NULL,
	"record_label" text NOT NULL,
	"message" text NOT NULL,
	"approver_ids" jsonb NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"comment" text,
	"decided_by" text,
	"decided_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "automation_run" ALTER COLUMN "record_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "automation" ADD COLUMN "hook_token" text;--> statement-breakpoint
ALTER TABLE "automation" ADD COLUMN "last_hook" jsonb;--> statement-breakpoint
ALTER TABLE "automation" ADD COLUMN "active_since" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "automation_run" ADD COLUMN "key" text;--> statement-breakpoint
ALTER TABLE "automation_run" ADD COLUMN "steps" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "automation_run" ADD COLUMN "next_step" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "automation_run" ADD COLUMN "actor_id" text;--> statement-breakpoint
ALTER TABLE "automation_run" ADD COLUMN "message" jsonb;--> statement-breakpoint
ALTER TABLE "automation_run" ADD COLUMN "active_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "automation_run" ADD COLUMN "failed" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "automation_run" ADD COLUMN "worked" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "automation_approval" ADD CONSTRAINT "automation_approval_workspace_id_workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspace"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "automation_approval" ADD CONSTRAINT "automation_approval_run_id_automation_run_id_fk" FOREIGN KEY ("run_id") REFERENCES "public"."automation_run"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "automation_approval" ADD CONSTRAINT "automation_approval_decided_by_user_id_fk" FOREIGN KEY ("decided_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "automation_approval_idx" ON "automation_approval" USING btree ("workspace_id","status");--> statement-breakpoint
ALTER TABLE "automation_run" ADD CONSTRAINT "automation_run_actor_id_user_id_fk" FOREIGN KEY ("actor_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "automation_run_key" ON "automation_run" USING btree ("automation_id","record_id","key");--> statement-breakpoint
CREATE INDEX "automation_run_active_idx" ON "automation_run" USING btree ("status","active_at");--> statement-breakpoint
ALTER TABLE "automation" ADD CONSTRAINT "automation_hook_token_unique" UNIQUE("hook_token");