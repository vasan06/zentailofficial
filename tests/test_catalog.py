from io import BytesIO
from uuid import uuid4

from conftest import csrf


def product(**updates):
    return {
        "name": "Food",
        "price": 249.5,
        "category": "Dog",
        "type": "Food",
        "brand": "Test",
        "quantity": 1,
        "unit": "kg",
        "image": "/static/images/3.jpg",
        "marketplaces": [],
        **updates,
    }


def test_numeric_and_objectid_products_can_be_read(client, db, admin_headers):
    for identifier in [17, uuid4()]:
        db.products.insert_one({"_id": identifier, **product()})
        response = client.get(f"/api/products/{identifier}")
        assert response.status_code == 200
        assert "Food" in response.get_data(as_text=True)
    assert client.get("/api/products/not-an-id").status_code == 400
    assert client.get(f"/api/products/{uuid4()}").status_code == 404


def test_product_validation_and_safe_urls(client, db, admin_headers):
    for payload in [
        product(price=-1),
        product(price="NaN"),
        product(name={"$ne": None}),
        product(image="javascript:alert(1)"),
    ]:
        response = client.post("/api/product/add", json=payload, headers=csrf(client))
        assert response.status_code == 400, response.get_json()
    assert db.products.count_documents({}) == 0


def test_create_delete_product_and_missing_delete(client, db, admin_headers):
    response = client.post("/api/product/add", json=product(), headers=csrf(client))
    assert response.status_code == 201, response.get_json()
    identifier = db.products.find_one()["_id"]
    assert (
        client.delete(f"/api/products/delete/{identifier}", headers=csrf(client)).status_code == 200
    )
    assert (
        client.delete(f"/api/products/delete/{identifier}", headers=csrf(client)).status_code == 404
    )


def test_upload_rejects_disguised_non_image(client, db, admin_headers):
    response = client.post(
        "/api/breeds",
        data={
            "name": "Retriever",
            "species": "Dog",
            "image": (BytesIO(b"<script>alert(1)</script>"), "photo.jpg"),
        },
        headers=csrf(client),
    )
    assert response.status_code == 400
    assert db.breeds.count_documents({}) == 0


def test_valid_upload_gets_unique_safe_name(client, db, admin_headers):
    from PIL import Image

    for _ in range(2):
        stream = BytesIO()
        Image.new("RGB", (4, 4), "green").save(stream, format="PNG")
        stream.seek(0)
        response = client.post(
            "/api/breeds",
            data={"name": "Retriever", "species": "Dog", "image": (stream, "../../same.png")},
            headers=csrf(client),
        )
        assert response.status_code in (200, 201), response.get_json()
    paths = [row["image"] for row in db.breeds.find()]
    assert len(set(paths)) == 2
    assert all(".." not in path for path in paths)


def test_malformed_url_hosts_are_validation_errors(client, db, admin_headers):
    for payload in [
        product(image="https://[broken/image.png"),
        product(marketplaces=[{"name": "Store", "url": "https://[broken/shop"}]),
    ]:
        response = client.post("/api/product/add", json=payload, headers=csrf(client))
        assert response.status_code == 400, response.get_json()
    assert db.products.count_documents({}) == 0


def test_uploaded_images_are_served_from_configured_folder(client, db, admin_headers):
    from PIL import Image

    stream = BytesIO()
    Image.new("RGB", (3, 3), "blue").save(stream, format="PNG")
    stream.seek(0)
    response = client.post(
        "/api/breeds",
        data={"name": "Retriever", "species": "Dog", "image": (stream, "breed.png")},
        headers=csrf(client),
    )
    assert response.status_code == 201, response.get_json()
    image = client.get(db.breeds.find_one()["image"])
    assert image.status_code == 200
    assert image.mimetype == "image/webp"
    assert Image.open(BytesIO(image.data)).size == (3, 3)
