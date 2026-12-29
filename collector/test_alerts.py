import datetime as dt
import sys
import types
import unittest

sys.modules.setdefault("upload", types.SimpleNamespace(client=lambda: None))
from alerts import pick  # noqa: E402

ON = {"change": True, "eve": True, "due": True}
PLAN = {"key": "golf a 2027-01-02T08:00", "kind": "golf", "slug": "a", "date": "2027-01-02", "tee": "2027-01-02T08:00", "due": "2026-12-31"}
MSG = {"change": {"title": "c"}, "eve": {"title": "e"}, "due": {"title": "d"}}
at = lambda s: dt.datetime.fromisoformat(s)  # noqa: E731


class TestPick(unittest.TestCase):
    def t(self, when, plan=PLAN, msg=MSG, on=ON, sent=()):
        text, tags = pick(plan, msg, on, list(sent), at(when))
        return text and text["title"], tags

    def test_due_evening_before_once(self):
        tag = "due golf a 2027-01-02T08:00 2026-12-31"
        self.assertEqual(self.t("2026-12-30T18:00"), ("d", [tag]))
        self.assertEqual(self.t("2026-12-30T18:30", sent=[tag]), ("c", []))
        self.assertEqual(self.t("2026-12-30T06:00"), ("c", []))
        # 저녁에 못 보냈으면 그날 아침
        self.assertEqual(self.t("2026-12-31T06:00"), ("d", [tag]))
        self.assertEqual(self.t("2026-12-31T06:00", sent=[tag]), ("c", []))

    def test_eve(self):
        self.assertEqual(self.t("2027-01-01T18:00"), ("e", ["eve golf a 2027-01-02T08:00"]))
        self.assertEqual(self.t("2027-01-01T18:00", on={**ON, "eve": False}), ("c", []))

    def test_change_not_at_night_or_after(self):
        self.assertEqual(self.t("2026-12-29T04:40"), (None, []))
        self.assertEqual(self.t("2027-01-02T06:00"), ("c", []))
        self.assertEqual(self.t("2027-01-02T18:00"), (None, []))
        self.assertEqual(self.t("2027-01-02T18:00", plan={**PLAN, "kind": "camp"}), ("c", []))
        self.assertEqual(self.t("2026-12-29T18:00", msg={**MSG, "change": None}), (None, []))


if __name__ == "__main__":
    unittest.main()
