ALTER TABLE "quotation" ADD COLUMN "confirmation_text" text;--> statement-breakpoint
ALTER TABLE "quotation_item" ADD COLUMN "finish" text;--> statement-breakpoint
ALTER TABLE "document_response" ADD COLUMN "confirmation_text" text;--> statement-breakpoint
ALTER TABLE "change_order" ADD COLUMN "confirmation_text" text;--> statement-breakpoint
ALTER TABLE "project_selection" ADD COLUMN "confirmation_text" text;