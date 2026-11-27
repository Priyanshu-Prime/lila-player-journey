import numpy as np
import pytest

from pipeline.config import MAPS
from pipeline.mapping import uv_to_cell, uv_to_pixel, world_to_uv_arrays


def test_readme_worked_example():
    """LILA README: AmbroseValley x=-301.45, z=-355.55 is about pixel (78, 890) on a 1024 image."""
    u, v = MAPS["AmbroseValley"].world_to_uv(-301.45, -355.55)
    px, py = uv_to_pixel(u, v, 1024, 1024)
    assert px == pytest.approx(78, abs=0.5)
    assert py == pytest.approx(890, abs=0.5)


@pytest.mark.parametrize("map_id", list(MAPS))
def test_origin_is_bottom_left_and_far_corner_is_top_right(map_id):
    c = MAPS[map_id]
    assert c.world_to_uv(c.origin_x, c.origin_z) == pytest.approx((0, 1))
    assert c.world_to_uv(c.origin_x + c.scale, c.origin_z + c.scale) == pytest.approx((1, 0))
    assert c.world_to_uv(c.origin_x + c.scale / 2, c.origin_z + c.scale / 2) == pytest.approx((0.5, 0.5))


@pytest.mark.parametrize("map_id", list(MAPS))
def test_vectorised_matches_scalar(map_id):
    c = MAPS[map_id]
    xs, zs = np.array([c.origin_x, 0.0, 123.4]), np.array([c.origin_z, 0.0, -56.7])
    u, v = world_to_uv_arrays(c, xs, zs)
    for i in range(3):
        assert (u[i], v[i]) == pytest.approx(c.world_to_uv(xs[i], zs[i]))


def test_pixel_scales_with_rendered_size():
    assert uv_to_pixel(0.25, 0.75, 4096, 4096) == (1024, 3072)
    assert uv_to_pixel(0.25, 0.75, 2160, 2158) == (540, 1618.5)


def test_cells_are_row_major_from_top_and_clamp_edges():
    assert uv_to_cell(np.array([0.0]), np.array([0.0]), 4).tolist() == [0]
    assert uv_to_cell(np.array([0.99]), np.array([0.0]), 4).tolist() == [3]
    assert uv_to_cell(np.array([0.0]), np.array([0.3]), 4).tolist() == [4]
    assert uv_to_cell(np.array([1.0, -0.1]), np.array([1.0, 1.2]), 4).tolist() == [15, 12]
