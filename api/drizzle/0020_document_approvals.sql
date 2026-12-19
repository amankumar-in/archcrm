CREATE TABLE "document_response" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"document_id" uuid NOT NULL,
	"revision" integer NOT NULL,
	"decision" text NOT NULL,
	"name" text NOT NULL,
	"note" text,
	"verified_by" text DEFAULT 'none' NOT NULL,
	"ip" text,
	"user_agent" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "document" ADD COLUMN "shared_revision" integer;--> statement-breakpoint
ALTER TABLE "document" ADD COLUMN "sent_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "document" ADD COLUMN "client_response_revision" integer;--> statement-breakpoint
ALTER TABLE "document_response" ADD CONSTRAINT "document_response_document_id_document_id_fk" FOREIGN KEY ("document_id") REFERENCES "public"."document"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "document_response_doc_idx" ON "document_response" USING btree ("document_id","created_at");--> statement-breakpoint
UPDATE "document" SET "shared_revision" = "current_revision", "client_response_revision" = CASE WHEN "client_response_at" IS NOT NULL THEN "current_revision" END WHERE "status" <> 'draft';
