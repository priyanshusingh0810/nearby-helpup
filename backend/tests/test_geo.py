import math
import os

os.environ.setdefault("SECRET_KEY", "nearby-helpup-test-secret-key-not-for-production")

from app.routers.listings import haversine_distance


def test_same_coordinate_has_zero_distance():
    assert haversine_distance(19.2183, 73.0868, 19.2183, 73.0868) == 0.0


def test_one_degree_latitude_is_about_111_km():
    distance = haversine_distance(0.0, 0.0, 1.0, 0.0)
    assert math.isclose(distance, 111.19, rel_tol=0.002)


def test_one_degree_longitude_at_equator_is_about_111_km():
    distance = haversine_distance(0.0, 0.0, 0.0, 1.0)
    assert math.isclose(distance, 111.19, rel_tol=0.002)


def test_missing_coordinates_are_excluded_from_nearby_results():
    assert math.isinf(haversine_distance(19.2, 73.0, None, 73.1))
