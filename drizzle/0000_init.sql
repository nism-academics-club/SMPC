CREATE TABLE "indicator_entries" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "indicator_entries_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"indicator_id" text NOT NULL,
	"value" text NOT NULL,
	"as_of" text NOT NULL,
	"change" text,
	"trend" text,
	"note" text NOT NULL,
	"fetched_at" timestamp with time zone NOT NULL,
	"fetched_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "indicator_entries_trend_check" CHECK ("indicator_entries"."trend" in ('up', 'down', 'flat')),
	CONSTRAINT "indicator_entries_fetched_by_check" CHECK ("indicator_entries"."fetched_by" in ('auto', 'manual'))
);
--> statement-breakpoint
ALTER TABLE "indicator_entries" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE INDEX "indicator_entries_indicator_id_id_idx" ON "indicator_entries" USING btree ("indicator_id","id");