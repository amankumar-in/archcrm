ALTER TABLE "custom_field" ADD COLUMN "depends_on" jsonb;--> statement-breakpoint
ALTER TABLE "custom_field" ADD COLUMN "formula" text;--> statement-breakpoint
ALTER TABLE "custom_field" ADD COLUMN "formula_format" text;