CREATE TABLE "refresh_runs" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "refresh_runs_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"trigger" text NOT NULL,
	"started_by" text,
	"started_at" timestamp with time zone NOT NULL,
	"finished_at" timestamp with time zone,
	"results" jsonb DEFAULT '[]'::jsonb NOT NULL,
	CONSTRAINT "refresh_runs_trigger_check" CHECK ("refresh_runs"."trigger" in ('cron', 'api', 'admin'))
);
--> statement-breakpoint
ALTER TABLE "refresh_runs" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE INDEX "refresh_runs_started_at_idx" ON "refresh_runs" USING btree ("started_at");