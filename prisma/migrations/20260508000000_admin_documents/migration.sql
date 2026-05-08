CREATE TABLE "admin_documents" (
  "id" SERIAL PRIMARY KEY,
  "original_name" TEXT NOT NULL,
  "mime_type" TEXT NOT NULL DEFAULT '',
  "size_bytes" INTEGER NOT NULL DEFAULT 0,
  "status" TEXT NOT NULL DEFAULT 'PENDING',
  "uploaded_by_id" INTEGER NOT NULL,
  "uploaded_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "admin_documents_uploaded_by_id_fkey"
    FOREIGN KEY ("uploaded_by_id") REFERENCES "users"("id")
    ON DELETE RESTRICT ON UPDATE CASCADE
);
