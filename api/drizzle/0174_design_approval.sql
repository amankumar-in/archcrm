CREATE TABLE "design_set" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"token" text NOT NULL,
	"document_ids" jsonb NOT NULL,
	"created_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "design_set_token_unique" UNIQUE("token")
);
--> statement-breakpoint
ALTER TABLE "document" ADD COLUMN "reviewer_id" text;--> statement-breakpoint
ALTER TABLE "document" ADD COLUMN "review_status" text;--> statement-breakpoint
ALTER TABLE "document" ADD COLUMN "review_revision" integer;--> statement-breakpoint
ALTER TABLE "document" ADD COLUMN "review_note" text;--> statement-breakpoint
ALTER TABLE "document" ADD COLUMN "reviewed_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "design_set" ADD CONSTRAINT "design_set_workspace_id_workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspace"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "design_set" ADD CONSTRAINT "design_set_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "document" ADD CONSTRAINT "document_reviewer_id_user_id_fk" FOREIGN KEY ("reviewer_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;