CREATE TABLE "company" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"name" text NOT NULL,
	"gstin" text,
	"city" text,
	"phone" text,
	"website" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "contact_tag" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"name" text NOT NULL,
	"color" text DEFAULT 'gray' NOT NULL,
	"position" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "contact_tag_link" (
	"contact_id" uuid NOT NULL,
	"tag_id" uuid NOT NULL,
	CONSTRAINT "contact_tag_link_contact_id_tag_id_pk" PRIMARY KEY("contact_id","tag_id")
);
--> statement-breakpoint
ALTER TABLE "lead" ADD COLUMN "archived_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "deal" ADD COLUMN "archived_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "site_visit" ADD COLUMN "contact_id" uuid;--> statement-breakpoint
ALTER TABLE "contact" ADD COLUMN "company_id" uuid;--> statement-breakpoint
ALTER TABLE "contact" ADD COLUMN "archived_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "project" ADD COLUMN "archived_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "company" ADD CONSTRAINT "company_workspace_id_workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspace"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contact_tag" ADD CONSTRAINT "contact_tag_workspace_id_workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspace"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contact_tag_link" ADD CONSTRAINT "contact_tag_link_contact_id_contact_id_fk" FOREIGN KEY ("contact_id") REFERENCES "public"."contact"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contact_tag_link" ADD CONSTRAINT "contact_tag_link_tag_id_contact_tag_id_fk" FOREIGN KEY ("tag_id") REFERENCES "public"."contact_tag"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "company_workspace_name_idx" ON "company" USING btree ("workspace_id","name");--> statement-breakpoint
CREATE INDEX "contact_tag_workspace_idx" ON "contact_tag" USING btree ("workspace_id","position");--> statement-breakpoint
CREATE INDEX "contact_tag_link_tag_idx" ON "contact_tag_link" USING btree ("tag_id");--> statement-breakpoint
ALTER TABLE "site_visit" ADD CONSTRAINT "site_visit_contact_id_contact_id_fk" FOREIGN KEY ("contact_id") REFERENCES "public"."contact"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
-- Starter relationship tags for every firm; each contact's old type becomes its first tag.
INSERT INTO "contact_tag" ("workspace_id", "name", "color", "position")
SELECT w.id, t.name, t.color, t.pos FROM "workspace" w
CROSS JOIN (VALUES ('Client','green',0),('Past client','teal',1),('Lead','blue',2),('Lost','red',3),('Vendor','orange',4),('Supplier','orange',5),('Contractor','yellow',6),('Labour','yellow',7),('Architect or consultant','magenta',8),('Builder or developer','gray',9),('Channel partner','lime',10),('Referrer','teal',11)) AS t(name, color, pos);
--> statement-breakpoint
INSERT INTO "contact_tag_link" ("contact_id", "tag_id")
SELECT c.id, t.id FROM "contact" c JOIN "contact_tag" t ON t.workspace_id = c.workspace_id AND t.name = CASE c.type
  WHEN 'client' THEN 'Client' WHEN 'builder' THEN 'Builder or developer' WHEN 'channel_partner' THEN 'Channel partner'
  WHEN 'referrer' THEN 'Referrer' WHEN 'consultant' THEN 'Architect or consultant' WHEN 'vendor' THEN 'Vendor'
  WHEN 'contractor' THEN 'Contractor' ELSE NULL END
ON CONFLICT DO NOTHING;
--> statement-breakpoint
-- Companies from the free-text company names.
INSERT INTO "company" ("workspace_id", "name")
SELECT DISTINCT c.workspace_id, trim(c.company) FROM "contact" c WHERE c.company IS NOT NULL AND trim(c.company) <> '';
--> statement-breakpoint
UPDATE "contact" c SET "company_id" = co.id FROM "company" co WHERE co.workspace_id = c.workspace_id AND co.name = trim(c.company) AND c.company_id IS NULL;
--> statement-breakpoint
-- Every lead is a person in Contacts: link by phone, or add them.
DO $$
DECLARE r record; cid uuid; num int;
BEGIN
  FOR r IN SELECT * FROM lead WHERE contact_id IS NULL ORDER BY created_at LOOP
    SELECT c.id INTO cid FROM contact c WHERE c.workspace_id = r.workspace_id AND ((r.phone IS NOT NULL AND (c.phone = r.phone OR c.alt_phone = r.phone)) OR (r.email IS NOT NULL AND lower(c.email) = lower(r.email))) LIMIT 1;
    IF cid IS NULL THEN
      SELECT coalesce(max(number), 0) + 1 INTO num FROM contact WHERE workspace_id = r.workspace_id;
      INSERT INTO contact (workspace_id, number, type, name, phone, email, city, owner_id, created_by, created_at)
      VALUES (r.workspace_id, num, 'client', r.name, r.phone, r.email, r.city, r.owner_id, r.owner_id, r.created_at) RETURNING id INTO cid;
    END IF;
    UPDATE lead SET contact_id = cid WHERE id = r.id;
  END LOOP;
END $$;
--> statement-breakpoint
UPDATE "site_visit" v SET "contact_id" = l.contact_id FROM "lead" l WHERE v.lead_id = l.id AND v.contact_id IS NULL;
--> statement-breakpoint
UPDATE "site_visit" v SET "contact_id" = p.contact_id FROM "project" p WHERE v.project_id = p.id AND v.contact_id IS NULL;
