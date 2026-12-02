"""Read-only Fitatu catalog bridge. The backend owns the Fitatu session."""
import json
import sys

from fitatu_api import FitatuApiClient

query = json.load(sys.stdin)["query"]
with FitatuApiClient.from_session(timeout_seconds=4) as client:
    hits = client.search_food(query, locale="pl_PL", limit=5)
    products = []
    for hit in hits:
        if hit.get("type") != "PRODUCT" or hit.get("accessType") != 1:
            continue
        food_id = hit["foodId"]
        details = client.get_product_details(food_id)
        if details.get("private") or details.get("deleted"):
            continue
        products.append({
            "external_catalog_id": f"FITATU:{food_id}",
            "name": details.get("name"),
            "kcal_per_100g": details.get("energyCalories"),
            "protein_per_100g": details.get("protein"),
            "fat_per_100g": details.get("fat"),
            "carbs_per_100g": details.get("carbohydrate"),
        })

json.dump(products, sys.stdout, allow_nan=False)
