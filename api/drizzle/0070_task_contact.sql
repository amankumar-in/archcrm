ALTER TABLE "task" ADD COLUMN "contact_id" uuid;--> statement-breakpoint
ALTER TABLE "task" ADD CONSTRAINT "task_contact_id_contact_id_fk" FOREIGN KEY ("contact_id") REFERENCES "public"."contact"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "task_contact_idx" ON "task" USING btree ("contact_id");