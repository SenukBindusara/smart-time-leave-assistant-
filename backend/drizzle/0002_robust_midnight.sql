ALTER TABLE "users" DROP CONSTRAINT "users_microsoft_id_unique";--> statement-breakpoint
ALTER TABLE "users" ALTER COLUMN "employment_type" SET DEFAULT 'full-time';--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "password_hash" text NOT NULL;--> statement-breakpoint
ALTER TABLE "users" DROP COLUMN "microsoft_id";--> statement-breakpoint
ALTER TABLE "users" DROP COLUMN "active";--> statement-breakpoint
ALTER TABLE "departments" ADD CONSTRAINT "departments_name_unique" UNIQUE("name");