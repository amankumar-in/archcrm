CREATE TABLE "quote_template" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"name" text NOT NULL,
	"work_type_id" uuid,
	"description" text,
	"title" text,
	"notes" text,
	"terms" text,
	"payment_terms" text,
	"valid_days" integer DEFAULT 15 NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "quote_template_item" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"template_id" uuid NOT NULL,
	"position" integer NOT NULL,
	"section" text DEFAULT '' NOT NULL,
	"material" text,
	"description" text NOT NULL,
	"hsn_sac" text,
	"unit" text DEFAULT 'nos' NOT NULL,
	"quantity_basis" text DEFAULT 'fixed' NOT NULL,
	"quantity" numeric(12, 4) NOT NULL,
	"rate" numeric(14, 2) DEFAULT 0 NOT NULL,
	"gst_rate" numeric(5, 2) DEFAULT 18 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "quote_tier" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"position" integer DEFAULT 0 NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "quote_tier_rate" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"work_type_id" uuid NOT NULL,
	"tier_id" uuid NOT NULL,
	"rate_per_sqft" numeric(14, 2) DEFAULT 0 NOT NULL,
	"inclusions" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "quote_work_type" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"name" text NOT NULL,
	"area_basis" text DEFAULT 'built_up' NOT NULL,
	"sac" text,
	"gst_rate" numeric(5, 2) DEFAULT 18 NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "workspace" ADD COLUMN "quote_catalogue_seeded_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "quotation" ADD COLUMN "work_type_id" uuid;--> statement-breakpoint
ALTER TABLE "quotation" ADD COLUMN "tier_id" uuid;--> statement-breakpoint
ALTER TABLE "quotation" ADD COLUMN "area" numeric(12, 2);--> statement-breakpoint
ALTER TABLE "quotation" ADD COLUMN "template_id" uuid;--> statement-breakpoint
ALTER TABLE "quotation" ADD COLUMN "reference_number" text;--> statement-breakpoint
ALTER TABLE "quotation" ADD COLUMN "salesperson_id" text;--> statement-breakpoint
ALTER TABLE "quotation" ADD COLUMN "viewed_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "quotation_item" ADD COLUMN "material" text;--> statement-breakpoint
ALTER TABLE "quotation_item" ADD COLUMN "brand" text;--> statement-breakpoint
ALTER TABLE "quotation_item" ADD COLUMN "library_item_id" uuid;--> statement-breakpoint
ALTER TABLE "quote_library_item" ADD COLUMN "material" text;--> statement-breakpoint
ALTER TABLE "quote_library_item" ADD COLUMN "brand" text;--> statement-breakpoint
ALTER TABLE "quote_library_item" ADD COLUMN "tier_id" uuid;--> statement-breakpoint
ALTER TABLE "quote_library_item" ADD COLUMN "work_type_id" uuid;--> statement-breakpoint
ALTER TABLE "quote_library_item" ADD COLUMN "preferred" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "quote_library_item" ADD COLUMN "sku" text;--> statement-breakpoint
ALTER TABLE "quote_library_item" ADD COLUMN "purchase_rate" numeric(14, 2);--> statement-breakpoint
ALTER TABLE "quote_library_item" ADD COLUMN "active" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "quote_template" ADD CONSTRAINT "quote_template_workspace_id_workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspace"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quote_template" ADD CONSTRAINT "quote_template_work_type_id_quote_work_type_id_fk" FOREIGN KEY ("work_type_id") REFERENCES "public"."quote_work_type"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quote_template" ADD CONSTRAINT "quote_template_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quote_template_item" ADD CONSTRAINT "quote_template_item_template_id_quote_template_id_fk" FOREIGN KEY ("template_id") REFERENCES "public"."quote_template"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quote_tier" ADD CONSTRAINT "quote_tier_workspace_id_workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspace"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quote_tier_rate" ADD CONSTRAINT "quote_tier_rate_workspace_id_workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspace"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quote_tier_rate" ADD CONSTRAINT "quote_tier_rate_work_type_id_quote_work_type_id_fk" FOREIGN KEY ("work_type_id") REFERENCES "public"."quote_work_type"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quote_tier_rate" ADD CONSTRAINT "quote_tier_rate_tier_id_quote_tier_id_fk" FOREIGN KEY ("tier_id") REFERENCES "public"."quote_tier"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quote_work_type" ADD CONSTRAINT "quote_work_type_workspace_id_workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspace"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "quote_template_ws_idx" ON "quote_template" USING btree ("workspace_id");--> statement-breakpoint
CREATE INDEX "quote_template_item_idx" ON "quote_template_item" USING btree ("template_id","position");--> statement-breakpoint
CREATE INDEX "quote_tier_ws_idx" ON "quote_tier" USING btree ("workspace_id","position");--> statement-breakpoint
CREATE INDEX "quote_tier_rate_idx" ON "quote_tier_rate" USING btree ("workspace_id","work_type_id","tier_id");--> statement-breakpoint
CREATE INDEX "quote_work_type_ws_idx" ON "quote_work_type" USING btree ("workspace_id","position");--> statement-breakpoint
ALTER TABLE "quotation" ADD CONSTRAINT "quotation_work_type_id_quote_work_type_id_fk" FOREIGN KEY ("work_type_id") REFERENCES "public"."quote_work_type"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quotation" ADD CONSTRAINT "quotation_tier_id_quote_tier_id_fk" FOREIGN KEY ("tier_id") REFERENCES "public"."quote_tier"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quotation" ADD CONSTRAINT "quotation_template_id_quote_template_id_fk" FOREIGN KEY ("template_id") REFERENCES "public"."quote_template"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quotation" ADD CONSTRAINT "quotation_salesperson_id_user_id_fk" FOREIGN KEY ("salesperson_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quotation_item" ADD CONSTRAINT "quotation_item_library_item_id_quote_library_item_id_fk" FOREIGN KEY ("library_item_id") REFERENCES "public"."quote_library_item"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quote_library_item" ADD CONSTRAINT "quote_library_item_tier_id_quote_tier_id_fk" FOREIGN KEY ("tier_id") REFERENCES "public"."quote_tier"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quote_library_item" ADD CONSTRAINT "quote_library_item_work_type_id_quote_work_type_id_fk" FOREIGN KEY ("work_type_id") REFERENCES "public"."quote_work_type"("id") ON DELETE set null ON UPDATE no action;