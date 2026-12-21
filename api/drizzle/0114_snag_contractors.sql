CREATE TABLE "punch_share" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"project_id" uuid NOT NULL,
	"vendor_id" uuid NOT NULL,
	"token" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "punch_share_token_unique" UNIQUE("token")
);
--> statement-breakpoint
ALTER TABLE "punch_item" ADD COLUMN "vendor_id" uuid;--> statement-breakpoint
ALTER TABLE "punch_item" ADD COLUMN "fix_photo_id" uuid;--> statement-breakpoint
ALTER TABLE "punch_item" ADD COLUMN "fixed_note" text;--> statement-breakpoint
ALTER TABLE "punch_item" ADD COLUMN "fixed_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "punch_share" ADD CONSTRAINT "punch_share_workspace_id_workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspace"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "punch_share" ADD CONSTRAINT "punch_share_project_id_project_id_fk" FOREIGN KEY ("project_id") REFERENCES "public"."project"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "punch_share" ADD CONSTRAINT "punch_share_vendor_id_contact_id_fk" FOREIGN KEY ("vendor_id") REFERENCES "public"."contact"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "punch_share_project_vendor_idx" ON "punch_share" USING btree ("project_id","vendor_id");--> statement-breakpoint
ALTER TABLE "punch_item" ADD CONSTRAINT "punch_item_vendor_id_contact_id_fk" FOREIGN KEY ("vendor_id") REFERENCES "public"."contact"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "punch_item" ADD CONSTRAINT "punch_item_fix_photo_id_project_photo_id_fk" FOREIGN KEY ("fix_photo_id") REFERENCES "public"."project_photo"("id") ON DELETE set null ON UPDATE no action;