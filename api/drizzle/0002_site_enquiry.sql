CREATE TABLE "site_enquiry" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"type" text NOT NULL,
	"name" text,
	"firm" text,
	"email" text NOT NULL,
	"phone" text,
	"city" text,
	"team_size" text,
	"firm_type" text,
	"preferred_time" text,
	"message" text,
	"utm" text,
	"status" text DEFAULT 'new' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "site_enquiry_created_idx" ON "site_enquiry" USING btree ("created_at");