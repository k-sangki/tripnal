import datetime as dt
import unittest

from verify import MIN_BUCKET_SAMPLES, MIN_STATION_SAMPLES, compute_accuracy_report


class TestVerifyAccuracy(unittest.TestCase):
    def test_lead_time_mae_and_precip_calibration(self):
        stations = [{"id": 108, "name": "서울", "lat": 37.5714, "lon": 126.9658, "elevation": 85.7}]
        # 2026-12-01 ~ 2026-12-10 관측 (매시 temp=10.0, wind=2.0, 짝수날 09~11시 강수 0.5mm)
        obs_days = []
        for day_num in range(1, 13):
            day_str = f"202612{day_num:02d}"
            hours = {}
            for h in range(24):
                rain = 0.5 if (day_num % 2 == 0 and 9 <= h <= 11) else 0.0
                hours[f"{h:02d}"] = {"temp": 10.0, "dew": 2.0, "wind": 2.0, "precip": rain}
            obs_days.append({"date": day_str, "stations": {"108": hours}})

        # 2026-12-01 ~ 2026-12-10 매일 00:00 KST (전날 15:00 UTC) 발표된 사이트 스냅샷 생성
        # d1(24시간 앞): temp=11.0 (+1.0 bias, 1.0 MAE), wind=2.5 (+0.5 bias, 0.5 MAE), prob=65% (짝수날 09시만 실제 비)
        snaps = []
        for day_num in range(1, 11):
            gen_utc = dt.datetime(2026, 12, day_num, 0, 0, tzinfo=dt.timezone.utc) - dt.timedelta(hours=9)
            t0 = f"2026-12-{day_num:02d}T00:00"
            # 16개 슬롯(=48시간) -> 슬롯 4~11이 12~36시간 앞(d1)
            temps = [11.0] * 64
            winds = [2.5] * 64
            probs = [65 if (i % 8 == 3) else 10 for i in range(64)]  # 09시 슬롯만 65%, 나머지 10%
            snaps.append(
                {
                    "generated": gen_utc.isoformat(),
                    "step": "3h",
                    "stations": {"108": {"t0": t0, "temp": temps, "wind": winds, "prob": probs}},
                }
            )

        report = compute_accuracy_report(
            snaps,
            obs_days,
            stations=stations,
            now_kst=dt.datetime(2026, 12, 14, 9, 0),
            days=30,
        )
        self.assertIn("108", report["stations"])
        st = report["stations"]["108"]
        self.assertIn("d1", st["leads"])
        self.assertAlmostEqual(st["leads"]["d1"]["tempMaeC"], 1.0, places=2)
        self.assertAlmostEqual(st["leads"]["d1"]["tempBiasC"], 1.0, places=2)
        self.assertAlmostEqual(st["leads"]["d1"]["windMaeMs"], 0.5, places=2)
        self.assertGreaterEqual(st["leads"]["d1"]["tempSamples"], MIN_STATION_SAMPLES)
        # d3(60~84h)도 64슬롯(=192h)에 포함됨
        self.assertIn("d3", st["leads"])
        self.assertIn("d7", st["leads"])
        # 강수확률 0-19% 구간은 실제 비 0%
        buckets = {b["bucket"]: b for b in st["precipCalibration"]}
        self.assertIn("0-19", buckets)
        self.assertEqual(buckets["0-19"]["rainRatePct"], 0.0)
        self.assertGreaterEqual(buckets["0-19"]["samples"], MIN_BUCKET_SAMPLES)

    def test_insufficient_samples_omits_station_and_never_fabricates(self):
        stations = [{"id": 108, "name": "서울", "lat": 37.5714, "lon": 126.9658, "elevation": 85.7}]
        obs_days = [{"date": "20261212", "stations": {"108": {"00": {"temp": 5.0, "wind": 1.0, "precip": 0.0}}}}]
        snaps = [
            {
                "generated": "2026-12-10T15:00:00+00:00",
                "step": "3h",
                "stations": {"108": {"t0": "2026-12-11T00:00", "temp": [6.0] * 10, "wind": [2.0] * 10, "prob": [30] * 10}},
            }
        ]
        report = compute_accuracy_report(snaps, obs_days, stations=stations, now_kst=dt.datetime(2026, 12, 14, 9, 0))
        self.assertEqual(report["stations"], {})
        self.assertEqual(report["overall"]["leads"], {})


if __name__ == "__main__":
    unittest.main()
