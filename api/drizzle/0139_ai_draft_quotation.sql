CREATE TABLE "quotation_ai_note" (
	"quotation_id" uuid PRIMARY KEY NOT NULL,
	"not_priced" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"to_check" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"created_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "quotation_ai_note" ADD CONSTRAINT "quotation_ai_note_quotation_id_quotation_id_fk" FOREIGN KEY ("quotation_id") REFERENCES "public"."quotation"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quotation_ai_note" ADD CONSTRAINT "quotation_ai_note_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;