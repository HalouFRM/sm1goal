ALTER TABLE "food_products" ADD COLUMN "external_catalog_id" TEXT;
CREATE UNIQUE INDEX "food_products_external_catalog_id_key" ON "food_products"("external_catalog_id");
