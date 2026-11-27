import pytest

from pipeline.load import EventDecoder, strip_suffix


@pytest.mark.parametrize("raw", [b"Position", bytearray(b"Position"), "Position", b" Position\n"])
def test_decoder_accepts_bytes_and_str(raw):
    assert EventDecoder.decode(raw) == "Position"


def test_decoder_rejects_other_types():
    with pytest.raises(TypeError):
        EventDecoder.decode(42)


def test_decoder_rejects_invalid_utf8():
    with pytest.raises(UnicodeDecodeError):
        EventDecoder.decode(b"\xff\xfe")


def test_strip_suffix():
    assert strip_suffix("abc.nakama-0") == "abc"
    assert strip_suffix("abc") == "abc"
