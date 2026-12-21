CREATE TABLE "rfi_response" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"rfi_id" uuid NOT NULL,
	"body" text NOT NULL,
	"author_name" text NOT NULL,
	"user_id" text,
	"external" boolean DEFAULT false NOT NULL,
	"official" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "rfi" ADD COLUMN "drawing_ref" text;--> statement-breakpoint
ALTER TABLE "rfi" ADD COLUMN "asked_to_email" text;--> statement-breakpoint
ALTER TABLE "rfi" ADD COLUMN "share_token" text;--> statement-breakpoint
ALTER TABLE "rfi" ADD COLUMN "sent_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "rfi_response" ADD CONSTRAINT "rfi_response_rfi_id_rfi_id_fk" FOREIGN KEY ("rfi_id") REFERENCES "public"."rfi"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "rfi_response" ADD CONSTRAINT "rfi_response_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "rfi_response_rfi_idx" ON "rfi_response" USING btree ("rfi_id");--> statement-breakpoint
ALTER TABLE "rfi" ADD CONSTRAINT "rfi_share_token_unique" UNIQUE("share_token");