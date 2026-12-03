"""Read-only Fitatu catalog bridge. The backend owns the Fitatu session."""
import json
import sys
import os
import hashlib
import tempfile
from pathlib import Path

from fitatu_api import FitatuApiClient

query = json.load(sys.stdin)["query"]
# Preserve refreshed tokens across searches within this server instance.
# Only the server process can read the temporary session directory.
inline = os.environ.get("FITATU_SESSION_JSON")
session_path = None
if inline:
    session_directory = Path(tempfile.gettempdir()) / f"sm1goal-fitatu-{os.getuid()}"
    session_directory.mkdir(mode=0o700, exist_ok=True)
    session_path = session_directory / (hashlib.sha256(inline.encode()).hexdigest() + ".json")
    try:
        descriptor = os.open(session_path, os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600)
    except FileExistsError:
        pass
    else:
        with os.fdopen(descriptor, "w") as session_file:
            json.dump(json.loads(inline), session_file)

with FitatuApiClient.from_session(session_path, timeout_seconds=4) as client:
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
