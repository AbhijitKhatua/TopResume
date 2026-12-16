CREATE TABLE "linkedin_import" (
	"user_id" text PRIMARY KEY NOT NULL,
	"profile_url" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "linkedin_import" ADD CONSTRAINT "linkedin_import_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;