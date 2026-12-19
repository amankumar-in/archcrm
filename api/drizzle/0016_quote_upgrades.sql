CREATE TABLE "quote_library_item" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"category" text DEFAULT '' NOT NULL,
	"description" text NOT NULL,
	"hsn_sac" text,
	"unit" text DEFAULT 'nos' NOT NULL,
	"rate" numeric(14, 2) DEFAULT 0 NOT NULL,
	"gst_rate" numeric(5, 2) DEFAULT 18 NOT NULL,
	"created_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "workspace" ADD COLUMN "gst_rates" numeric(5, 2)[] DEFAULT '{0,5,18,40}'::numeric[] NOT NULL;--> statement-breakpoint
ALTER TABLE "quotation" ADD COLUMN "client_phone" text;--> statement-breakpoint
ALTER TABLE "quotation" ADD COLUMN "share_token" text;--> statement-breakpoint
ALTER TABLE "quote_library_item" ADD CONSTRAINT "quote_library_item_workspace_id_workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspace"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quote_library_item" ADD CONSTRAINT "quote_library_item_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "quote_library_workspace_idx" ON "quote_library_item" USING btree ("workspace_id","category");--> statement-breakpoint
ALTER TABLE "quotation" ADD CONSTRAINT "quotation_share_token_unique" UNIQUE("share_token");