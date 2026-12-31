import csv
import unittest
from pathlib import Path
from zipfile import ZipFile


class Archive(unittest.TestCase):
    def test_map(self):
        with Path("delivery-map/deliveries.csv").open() as f:
            data = list(csv.DictReader(f))
        self.assertEqual(len(set(x["DeliveryID"] for x in data)),29614)
        self.assertEqual(round(100*sum(int(x["OnTime"]) for x in data)/len(data),2),91.34)
        self.assertTrue(all(int(x["OnTime"])+int(x["Late"])==1 for x in data))

    def test_workbooks(self):
        workbooks = list(Path(".").glob("*/*.twbx"))
        self.assertEqual(len(workbooks),4)
        for path in workbooks:
            with ZipFile(path) as archive:
                self.assertIsNone(archive.testzip())
                self.assertTrue(any(name.endswith(".twb") for name in archive.namelist()))
