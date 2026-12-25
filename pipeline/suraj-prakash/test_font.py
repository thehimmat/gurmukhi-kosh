"""python3 pipeline/suraj-prakash/test_font.py"""

import unittest

from font import ascii_of, convert


def isher(*glyphs):
    return "".join(chr(0xAC00 + g - 4) for g in glyphs)


class Font(unittest.TestCase):
    def test_ik_oankar_in_all_three_codes(self):
        for g in (260, 263):
            self.assertEqual(convert(ascii_of(isher(g), "Isher")), "ੴ")
        self.assertEqual(convert(ascii_of("@", "ShriAngad")), "ੴ")

    def test_one_glyph_nu(self):
        self.assertEqual(convert(ascii_of(isher(305), "Isher")), "ਨੂੰ")
        self.assertEqual(convert(ascii_of("L", "ShriAngad")), "ਨੂੰ")

    def test_isher_question_mark(self):
        self.assertEqual(convert(ascii_of("<", "Isher")), "?")

    def test_marks_in_unicode_order_however_typed(self):
        self.assertEqual(convert("cmMU"), "ਚਮੂੰ")  # tippi typed before dulainkar
        self.assertEqual(convert("ikzRC"), "ਕ੍ਰਿੱਛ")  # addak typed before the subjoined ਰ
        self.assertEqual(convert("phuÀcy"), "ਪਹੁਂਚੇ")

    def test_half_ya_after_kanna_is_a_full_ya(self):
        self.assertEqual(convert("KwÎo"), "ਖਾਯੋ")

    def test_note_marks_dropped_or_kept(self):
        self.assertEqual(convert("jl¹"), "ਜਲ")
        self.assertEqual(convert("jl¹", keep_marks=True), "ਜਲ¹")


if __name__ == "__main__":
    unittest.main()
